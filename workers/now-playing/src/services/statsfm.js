const API = 'https://api.stats.fm/api/v1/users/';
const SPOTIFY = 'https://open.spotify.com/';
const USER_AGENT = 'SkyeJourney/2.0 ( https://luvrksknskyejourney.org )';
const TIMEOUT_MS = 4_000;
const CHART_TIMEOUT_MS = 8_000;
const SPOTIFY_ID = /^[0-9A-Za-z]{22}$/;
const COVER_SIZE = /\/image\/ab67616d0000b273/;
const ARTIST_SIZE = /\/image\/ab67616100005174/;

export const RANGES = new Set(['weeks', 'months', 'lifetime']);

const LIMITS = { artists: 12, tracks: 10, albums: 12, genres: 8 };

function clean(value, max = 256) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function count(value) {
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

function picture(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    if (url.hostname === 'i.scdn.co') {
      return { image: url.href, thumb: url.href.replace(COVER_SIZE, '/image/ab67616d00001e02') };
    }
    if (url.hostname.endsWith('.mzstatic.com')) {
      return { image: url.href, thumb: url.href.replace(/\/\d+x\d+bb\./, '/300x300bb.') };
    }
    return null;
  } catch {
    return null;
  }
}

function spotifyLink(kind, ids) {
  const id = Array.isArray(ids) ? ids.find((value) => SPOTIFY_ID.test(value)) : null;
  return id ? `${SPOTIFY}${kind}/${id}` : null;
}

function names(list) {
  return Array.isArray(list) ? list.map((entry) => clean(entry?.name)).filter(Boolean) : [];
}

async function statsfm(env, path, timeout = TIMEOUT_MS) {
  const response = await fetch(`${API}${encodeURIComponent(env.STATSFM_USER)}/${path}`, {
    headers: { accept: 'application/json', 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw new Error(`statsfm ${response.status}`);
  return response.json();
}

function normalize(item) {
  const track = item?.track ?? {};
  const album = Array.isArray(track.albums) ? track.albums[0] : null;
  const art = picture(album?.image);
  return {
    name: clean(track.name),
    artist: clean(names(track.artists).join(', ')),
    album: clean(album?.name),
    url: spotifyLink('track', track.externalIds?.spotify),
    image: art?.image ?? null,
    thumb: art?.thumb ?? null,
    playedAt: null,
    live: true
  };
}

export async function currentTrack(env) {
  if (!env.STATSFM_USER) return null;
  const data = await statsfm(env, 'streams/current');
  const item = data?.item;
  if (!item || item.isPlaying !== true) return null;
  const track = normalize(item);
  return track.name && track.artist ? track : null;
}

export async function recentTracks(env, limit) {
  if (!env.STATSFM_USER) return [];
  const data = await statsfm(env, 'streams/recent');
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.slice(0, limit).map((item) => {
    const ended = Date.parse(item?.endTime);
    return {
      ...normalize(item),
      playedAt: Number.isFinite(ended) ? Math.floor(ended / 1000) : null,
      live: false
    };
  }).filter((track) => track.name && track.artist);
}

function itemsOf(result) {
  return result.status === 'fulfilled' && Array.isArray(result.value?.items) ? result.value.items : [];
}

function artistOf(entry) {
  const artist = entry?.artist ?? {};
  const art = picture(artist.image);
  return {
    name: clean(artist.name),
    genres: Array.isArray(artist.genres) ? artist.genres.map((genre) => clean(genre, 48)).filter(Boolean).slice(0, 3) : [],
    image: art ? art.image.replace(ARTIST_SIZE, '/image/ab6761610000e5eb') : null,
    thumb: art?.image ?? null,
    url: spotifyLink('artist', artist.externalIds?.spotify),
    trend: clean(entry?.indicator, 8) || null
  };
}

function trackOf(entry) {
  const track = normalize(entry);
  return {
    name: track.name,
    artist: track.artist,
    album: track.album,
    url: track.url,
    image: track.image,
    thumb: track.thumb,
    duration: count(entry?.track?.durationMs),
    trend: clean(entry?.indicator, 8) || null
  };
}

function albumOf(entry) {
  const album = entry?.album ?? {};
  const art = picture(album.image);
  const released = Number(album.releaseDate);
  return {
    name: clean(album.name),
    artist: clean(names(album.artists).join(', ')),
    year: Number.isFinite(released) && released > 0 ? new Date(released).getUTCFullYear() : null,
    tracks: count(album.totalTracks),
    streams: count(entry?.streams),
    minutes: entry?.playedMs ? Math.round(entry.playedMs / 60_000) : null,
    url: spotifyLink('album', album.externalIds?.spotify),
    image: art?.image ?? null,
    thumb: art?.thumb ?? null
  };
}

function genreOf(entry) {
  return {
    tag: clean(entry?.genre?.tag, 48),
    artists: Array.isArray(entry?.previewArtists) ? entry.previewArtists.map((item) => clean(item?.artist?.name)).filter(Boolean).slice(0, 3) : []
  };
}

function totalsOf(result) {
  const stats = result.status === 'fulfilled' ? result.value?.items : null;
  if (!stats) return null;
  return {
    streams: count(stats.count),
    minutes: stats.durationMs ? Math.round(stats.durationMs / 60_000) : 0,
    tracks: count(stats.cardinality?.tracks),
    artists: count(stats.cardinality?.artists),
    albums: count(stats.cardinality?.albums),
    average: stats.playedMs?.avg ? Math.round(stats.playedMs.avg / 1000) : null
  };
}

export async function charts(env, range) {
  if (!env.STATSFM_USER) throw new Error('config');
  const top = (kind) => statsfm(env, `top/${kind}?range=${range}&limit=${LIMITS[kind]}`, CHART_TIMEOUT_MS);
  const [artists, tracks, albums, genres, stats] = await Promise.allSettled([
    top('artists'),
    top('tracks'),
    top('albums'),
    top('genres'),
    statsfm(env, `streams/stats?range=${range}`, CHART_TIMEOUT_MS)
  ]);
  if ([artists, tracks, albums, genres, stats].every((result) => result.status === 'rejected')) {
    throw new Error('statsfm unavailable');
  }
  return {
    range,
    totals: totalsOf(stats),
    artists: itemsOf(artists).map(artistOf).filter((item) => item.name).slice(0, LIMITS.artists),
    tracks: itemsOf(tracks).map(trackOf).filter((item) => item.name).slice(0, LIMITS.tracks),
    albums: itemsOf(albums).map(albumOf).filter((item) => item.name).slice(0, LIMITS.albums),
    genres: itemsOf(genres).map(genreOf).filter((item) => item.tag).slice(0, LIMITS.genres)
  };
}
