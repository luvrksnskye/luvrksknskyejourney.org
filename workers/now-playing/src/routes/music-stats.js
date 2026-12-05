import { fail, clientIp, throttled, readCache, writeCache, sendSnapshot } from '../lib/http.js';
import { fingerprint } from '../lib/crypto.js';
import { charts, RANGES } from '../services/statsfm.js';
import { listenbrainz } from '../services/listenbrainz.js';

const FRESH_MS = 60 * 60_000;
const FALLBACK_MS = 7 * 86_400_000;
const CACHE_KEY = 'https://now-playing.cache/music-stats/';

const memo = new Map();
const inflight = new Map();

async function listenTotal(env) {
  try {
    const payload = await listenbrainz(env, 'listen-count');
    return Number.isFinite(payload?.count) ? payload.count : null;
  } catch {
    return null;
  }
}

async function build(env, range) {
  const [data, listens] = await Promise.all([charts(env, range), listenTotal(env)]);
  const body = JSON.stringify({ ...data, listens, updatedAt: Math.floor(Date.now() / 1000) });
  return { body, etag: await fingerprint(body), at: Date.now() };
}

function refresh(env, ctx, range) {
  if (!inflight.has(range)) {
    inflight.set(range, build(env, range)
      .then((entry) => {
        memo.set(range, entry);
        ctx.waitUntil(writeCache(CACHE_KEY + range, entry, FALLBACK_MS));
        return entry;
      })
      .finally(() => {
        inflight.delete(range);
      }));
  }
  return inflight.get(range);
}

async function snapshot(env, ctx, range) {
  let entry = memo.get(range);
  if (!entry || Date.now() - entry.at >= FRESH_MS) {
    const edge = await readCache(CACHE_KEY + range);
    if (edge && (!entry || edge.at > entry.at)) {
      entry = edge;
      memo.set(range, edge);
    }
  }
  const age = entry ? Date.now() - entry.at : Infinity;
  if (age < FRESH_MS) return entry;
  if (age < FALLBACK_MS) {
    ctx.waitUntil(refresh(env, ctx, range).catch(() => null));
    return entry;
  }
  return refresh(env, ctx, range);
}

export async function handleMusicStats(request, env, ctx, { url, access }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return fail(405, 'method_not_allowed', { allow: 'GET, HEAD, OPTIONS', ...access });
  }
  if (!access) return fail(403, 'origin_not_allowed');

  const range = url.searchParams.get('range') || 'weeks';
  if (!RANGES.has(range)) return fail(400, 'invalid_range', access);
  if (await throttled(env.LIMITER, clientIp(request))) return fail(429, 'rate_limited', { 'retry-after': '60', ...access });

  try {
    const entry = await snapshot(env, ctx, range);
    return sendSnapshot(request, entry, { ...access, 'cache-control': 'private, max-age=600' });
  } catch {
    return fail(502, 'upstream_unavailable', { 'retry-after': '60', ...access });
  }
}
