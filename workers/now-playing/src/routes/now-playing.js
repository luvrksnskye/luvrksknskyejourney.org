import { fail, clientIp, throttled, sendSnapshot } from '../lib/http.js';
import { snapshot } from '../services/listenbrainz.js';

const EPOCH_MIN = 1_000_000_000;

function parseBefore(url) {
  const raw = url.searchParams.get('before');
  if (raw === null) return { ok: true, before: null };
  if (!/^\d{10,12}$/.test(raw)) return { ok: false };
  const before = Number(raw);
  return before >= EPOCH_MIN && before <= Math.floor(Date.now() / 1000) + 86_400 ? { ok: true, before } : { ok: false };
}

export async function handleNowPlaying(request, env, ctx, { url, access }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return fail(405, 'method_not_allowed', { allow: 'GET, HEAD, OPTIONS', ...access });
  }
  if (!access) return fail(403, 'origin_not_allowed');

  const parsed = parseBefore(url);
  if (!parsed.ok) return fail(400, 'invalid_cursor', access);
  if (await throttled(env.LIMITER, clientIp(request))) return fail(429, 'rate_limited', { 'retry-after': '60', ...access });

  let result;
  try {
    result = await snapshot(env, ctx, parsed.before);
  } catch {
    return fail(502, 'upstream_unavailable', { 'retry-after': '30', ...access });
  }

  const { entry, state, timing } = result;
  return sendSnapshot(request, entry, {
    ...access,
    'cache-control': `private, max-age=${timing.browser}`,
    'x-snapshot': state
  });
}
