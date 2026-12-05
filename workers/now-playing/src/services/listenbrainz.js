import { readCache, writeCache, remember } from '../lib/http.js';
import { fingerprint } from '../lib/crypto.js';
import { currentTrack, recentTracks } from './statsfm.js';

const API = 'https://api.listenbrainz.org/1/user/';
const COVERS = 'https://coverartarchive.org/release/';
const RECORDINGS = 'https://musicbrainz.org/recording/';
const ITUNES = 'https://itunes.apple.com/search';
const DEEZER = 'https://api.deezer.com/search';
const USER_AGENT = 'SkyeJourney/2.0 ( https://luvrksknskyejourney.org )';
const PER_PAGE = 30;
const TIMEOUT_MS = 6_000;
const ART_BUDGET = 8;
const ART_TTL_MS = 7 * 86_400_000;
const ART_MISS_TTL_MS = 3_600_000;
const ART_MEMO_LIMIT = 800;
const MEMO_PAGES = 6;
const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CAA_ID = /^\d{1,20}$/;
const TRACK_HOSTS = new Set([
  'open.spotify.com',
  'music.youtube.com',
  'www.youtube.com',
  'music.apple.com',
  'musicbrainz.org',
  'listenbrainz.org'
]);

const TIMING = Object.freeze({
  head: { fresh: 12_000, revalidate: 60_000, fallback: 7 * 86_400_000, browser: 10 },
  tail: { fresh: 1_800_000, revalidate: 21_600_000, fallback: 86_400_000, browser: 600 }
});

const memo = new Map();
const inflight = new Map();
const artMemo = new Map();

function safeUrl(value, allow) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && allow(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

const trackUrl = (value) => safeUrl(value, (host) => TRACK_HOSTS.has(host));
const imageUrl = (value) => safeUrl(value, (host) => host === 'coverartarchive.org' || host === 'i.scdn.co' || host.endsWith('.mzstatic.com') || host.endsWith('.dzcdn.net'));

function clean(value, max = 256) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function linkOf(info, mapping) {
  const candidates = [info.origin_url, ...(Array.isArray(mapping.url_rels) ? mapping.url_rels.map((rel) => rel?.url) : [])];
  for (const candidate of candidates) {
    const url = typeof candidate === 'string' ? trackUrl(candidate) : null;
    if (url) return url;
  }
  const recording = mapping.recording_mbid ?? info.recording_mbid;
  return typeof recording === 'string' && MBID.test(recording) ? `${RECORDINGS}${recording}` : null;
}

function coverOf(mapping) {
  const release = mapping.caa_release_mbid;
  const id = String(mapping.caa_id ?? '');
  if (typeof release !== 'string' || !MBID.test(release) || !CAA_ID.test(id)) return null;
  return {
    image: imageUrl(`${COVERS}${release}/${id}-500.jpg`),
    thumb: imageUrl(`${COVERS}${release}/${id}-250.jpg`)
  };
}

function normalize(listen, live) {
  const meta = listen?.track_metadata ?? {};
  const info = meta.additional_info ?? {};
  const mapping = meta.mbid_mapping ?? {};
  const playedAt = Number.parseInt(listen?.listened_at, 10);
  const art = coverOf(mapping);
  return {
    name: clean(meta.track_name),
    artist: clean(meta.artist_name),
    album: clean(meta.release_name),
    url: linkOf(info, mapping),
    image: art?.image ?? null,
    thumb: art?.thumb ?? art?.image ?? null,
    playedAt: !live && Number.isFinite(playedAt) ? playedAt : null,
    live
  };
}

async function getJson(url, headers = {}, timeout = TIMEOUT_MS) {
  const response = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': USER_AGENT, ...headers },
    signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw new Error(`upstream ${response.status}`);
  return response.json();
}

export async function listenbrainz(env, path, params = {}, timeout = TIMEOUT_MS) {
  if (!env.LISTENBRAINZ_USER) throw new Error('config');
  const url = new URL(`${API}${encodeURIComponent(env.LISTENBRAINZ_USER)}/${path}`);
  url.search = new URLSearchParams(params).toString();
  const token = typeof env.LISTENBRAINZ_TOKEN === 'string' && env.LISTENBRAINZ_TOKEN ? { authorization: `Token ${env.LISTENBRAINZ_TOKEN}` } : {};
  const data = await getJson(url, token, timeout);
  if (!data?.payload || typeof data.payload !== 'object') throw new Error('upstream payload');
  return data.payload;
}

export function listensOf(payload) {
  return Array.isArray(payload?.listens) ? payload.listens.filter((item) => item && typeof item === 'object') : [];
}

const SCRIPT = /[぀-ヿ㐀-鿿가-힯]/;
const JUNK = /\s*[([【][^)\]】]*(soundtrack|\bost\b|official|video|audio|lyric|\bmv\b|remaster|\bhd\b|\b4k\b|visuali[sz]er|full ver|extended)[^)\]】]*[)\]】]/gi;
const STOP = new Set(['and', 'the', 'feat', 'ft', 'with']);
const MIN_SCORE = 0.8;

const escapeRe = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function cleanTrack({ name = '', artist = '' }) {
  const rawArtist = artist.trim();
  let who = rawArtist;
  const roman = rawArtist.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (roman && SCRIPT.test(roman[1])) who = roman[2].trim();

  let title = name.trim();
  for (const label of new Set([rawArtist, who])) {
    if (!label) continue;
    const pattern = escapeRe(label);
    title = title
      .replace(new RegExp(`\\s*[-–—|]\\s*${pattern}\\s*$`, 'i'), '')
      .replace(new RegExp(`^\\s*${pattern}\\s*[-–—|]\\s*`, 'i'), '');
  }

  title = title
    .replace(JUNK, '')
    .replace(/^.*?\bsoundtrack\b\s*[-–—]\s*(\d+\s*[-–—.]\s*)?/i, '')
    .replace(/\s+(feat\.?|ft\.?)\s.*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return { title: title || name.trim(), artist: who };
}

function norm(value = '') {
  return String(value)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[([【].*?[)\]】]/g, ' ')
    .replace(/\b(feat|ft)\b.*$/, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function words(value) {
  return norm(value).split(' ').filter((word) => word && !STOP.has(word) && (word.length > 1 || SCRIPT.test(word)));
}

function titleScore(want, got) {
  const a = norm(want);
  const b = norm(got);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.startsWith(b) || b.startsWith(a)) return 0.86;
  const left = new Set(a.split(' '));
  const right = new Set(b.split(' '));
  let shared = 0;
  for (const word of left) if (right.has(word)) shared++;
  return shared / (left.size + right.size - shared);
}

function artistMatch(want, got) {
  const known = new Set(words(want));
  return words(got).some((word) => known.has(word));
}

function pickBest(candidates, want) {
  let top = null;
  let score = 0;
  for (const candidate of candidates) {
    if (!candidate?.art || !candidate.title || !candidate.artist) continue;
    if (!artistMatch(want.artist, candidate.artist)) continue;
    const next = titleScore(want.title, candidate.title);
    if (next > score) {
      top = candidate;
      score = next;
    }
  }
  return score >= MIN_SCORE ? top.art : null;
}

function itunesPair(url) {
  if (typeof url !== 'string') return null;
  const image = imageUrl(url.replace(/\/\d+x\d+bb\./, '/600x600bb.'));
  if (!image) return null;
  return { image, thumb: imageUrl(url.replace(/\/\d+x\d+bb\./, '/160x160bb.')) ?? image };
}

async function itunesArt(want) {
  const url = new URL(ITUNES);
  url.search = new URLSearchParams({ term: `${want.artist} ${want.title}`, media: 'music', entity: 'song', limit: '5' }).toString();
  const data = await getJson(url);
  return pickBest((data?.results ?? []).map((item) => ({
    title: item?.trackName,
    artist: item?.artistName,
    art: itunesPair(item?.artworkUrl100)
  })), want);
}

async function deezerArt(want) {
  const url = new URL(DEEZER);
  url.search = new URLSearchParams({ q: `${want.artist} ${want.title}`, limit: '5' }).toString();
  const data = await getJson(url);
  return pickBest((data?.data ?? []).map((item) => {
    const image = imageUrl(item?.album?.cover_xl ?? item?.album?.cover_big ?? '');
    return {
      title: item?.title,
      artist: item?.artist?.name,
      art: image ? { image, thumb: imageUrl(item?.album?.cover_medium ?? '') ?? image } : null
    };
  }), want);
}

async function lookupArt(track) {
  const want = cleanTrack(track);
  for (const source of [itunesArt, deezerArt]) {
    try {
      const art = await source(want);
      if (art) return art;
    } catch {}
  }
  return null;
}

const artKey = (track) => `${track.artist} ${track.album || track.name}`.toLowerCase();

async function resolveArt(tracks, previous) {
  const carried = new Map();
  for (const old of previous ?? []) {
    if (old?.image) carried.set(artKey(old), { image: old.image, thumb: old.thumb ?? old.image });
  }

  const now = Date.now();
  const pending = new Map();
  for (const track of tracks) {
    if (track.image || !track.artist) continue;
    const key = artKey(track);
    const known = artMemo.get(key) ?? (carried.has(key) ? { ...carried.get(key), at: now } : null);
    if (known && now - known.at < (known.image ? ART_TTL_MS : ART_MISS_TTL_MS)) {
      if (known.image) Object.assign(track, { image: known.image, thumb: known.thumb });
      continue;
    }
    if (!pending.has(key) && pending.size < ART_BUDGET) pending.set(key, track);
  }

  await Promise.allSettled([...pending].map(async ([key, track]) => {
    const art = await lookupArt(track);
    remember(artMemo, key, { image: art?.image ?? null, thumb: art?.thumb ?? null, at: Date.now() }, ART_MEMO_LIMIT);
  }));

  for (const track of tracks) {
    if (track.image) continue;
    const known = artMemo.get(artKey(track));
    if (known?.image) Object.assign(track, { image: known.image, thumb: known.thumb });
  }
}

function tracksOf(entry) {
  if (!entry) return null;
  if (entry.tracks) return entry.tracks;
  try {
    return JSON.parse(entry.body)?.tracks ?? null;
  } catch {
    return null;
  }
}

function totalOf(entry) {
  try {
    return Number(JSON.parse(entry.body)?.total);
  } catch {
    return NaN;
  }
}

async function nowPlaying(env) {
  try {
    const track = await currentTrack(env);
    if (track || env.STATSFM_USER) return track;
  } catch {}
  try {
    return listensOf(await listenbrainz(env, 'playing-now')).map((item) => normalize(item, true)).find((track) => track.name) ?? null;
  } catch {
    return null;
  }
}

async function pullHead(env, previous) {
  const [current, history, count] = await Promise.allSettled([
    nowPlaying(env),
    listenbrainz(env, 'listens', { count: String(PER_PAGE) }),
    listenbrainz(env, 'listen-count')
  ]);
  const playing = current.status === 'fulfilled' ? current.value : null;
  let tracks;
  let next = null;

  if (history.status === 'fulfilled') {
    const listens = listensOf(history.value);
    tracks = listens.map((item) => normalize(item, false)).filter((track) => track.name);
    next = listens.length >= PER_PAGE ? cursorOf(listens) : null;
  } else {
    tracks = await recentTracks(env, PER_PAGE).catch(() => []);
    const oldest = tracks.at(-1)?.playedAt;
    next = tracks.length >= PER_PAGE && oldest ? oldest : null;
  }

  if (!tracks.length && !playing) throw new Error('no upstream');
  if (playing) tracks.unshift(playing);

  await resolveArt(tracks, tracksOf(previous));

  const total = count.status === 'fulfilled' ? Number(count.value?.count) : NaN;
  const known = totalOf(previous);
  return {
    tracks,
    data: {
      live: Boolean(playing),
      track: tracks[0] ?? null,
      tracks,
      next,
      total: Number.isFinite(total) ? total : Number.isFinite(known) ? known : 0
    }
  };
}

async function pullTail(env, before, previous) {
  const listens = listensOf(await listenbrainz(env, 'listens', { count: String(PER_PAGE), max_ts: String(before) }));
  const tracks = listens.map((item) => normalize(item, false)).filter((track) => track.name);
  await resolveArt(tracks, tracksOf(previous));
  return {
    tracks,
    data: { live: false, track: null, tracks, next: listens.length >= PER_PAGE ? cursorOf(listens) : null }
  };
}

function cursorOf(listens) {
  const oldest = Number.parseInt(listens.at(-1)?.listened_at, 10);
  return Number.isFinite(oldest) && oldest > 0 ? oldest : null;
}

async function pull(env, before, previous) {
  const { tracks, data } = before ? await pullTail(env, before, previous) : await pullHead(env, previous);
  const body = JSON.stringify(data);
  return { body, tracks, etag: await fingerprint(body), at: Date.now() };
}

const memoKey = (before) => (before ? `before:${before}` : 'head');
const edgeKey = (before) => `https://now-playing.cache/listens/${memoKey(before)}`;

function refresh(env, ctx, before, timing) {
  const key = memoKey(before);
  if (!inflight.has(key)) {
    const job = pull(env, before, memo.get(key))
      .then((entry) => {
        remember(memo, key, entry, MEMO_PAGES);
        ctx.waitUntil(writeCache(edgeKey(before), entry, timing.fallback));
        return entry;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, job);
  }
  return inflight.get(key);
}

export async function snapshot(env, ctx, before = null) {
  const key = memoKey(before);
  const timing = before ? TIMING.tail : TIMING.head;
  let entry = memo.get(key);
  if (!entry || Date.now() - entry.at >= timing.fresh) {
    const edge = await readCache(edgeKey(before));
    if (edge && (!entry || edge.at > entry.at)) {
      entry = edge;
      remember(memo, key, edge, MEMO_PAGES);
    }
  }

  const age = entry ? Date.now() - entry.at : Infinity;
  if (age < timing.fresh) return { entry, state: 'fresh', timing };

  if (age < timing.revalidate) {
    ctx.waitUntil(refresh(env, ctx, before, timing).catch(() => null));
    return { entry, state: 'stale', timing };
  }

  try {
    return { entry: await refresh(env, ctx, before, timing), state: 'miss', timing };
  } catch (error) {
    if (entry && age < timing.fallback) return { entry, state: 'fallback', timing };
    throw error;
  }
}

export async function latestTrack(env, ctx) {
  try {
    const { entry } = await snapshot(env, ctx);
    const track = tracksOf(entry)?.[0];
    return track?.name ? track : null;
  } catch {
    return null;
  }
}
