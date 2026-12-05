const API = 'https://api.stats.fm/api/v1/users/';
const TRACKS = 'https://open.spotify.com/track/';
const USER_AGENT = 'SkyeJourney/2.0 ( https://luvrksknskyejourney.org )';
const TIMEOUT_MS = 4_000;
const SPOTIFY_ID = /^[0-9A-Za-z]{22}$/;
const COVER_SIZE = /\/image\/ab67616d0000b273/;

function clean(value, max = 256) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function cover(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'i.scdn.co') return null;
    return { image: url.href, thumb: url.href.replace(COVER_SIZE, '/image/ab67616d00001e02') };
  } catch {
    return null;
  }
}

function normalize(item) {
  const track = item?.track ?? {};
  const album = Array.isArray(track.albums) ? track.albums[0] : null;
  const artists = Array.isArray(track.artists) ? track.artists.map((artist) => clean(artist?.name)).filter(Boolean) : [];
  const spotify = Array.isArray(track.externalIds?.spotify) ? track.externalIds.spotify.find((id) => SPOTIFY_ID.test(id)) : null;
  const art = cover(album?.image);
  return {
    name: clean(track.name),
    artist: clean(artists.join(', ')),
    album: clean(album?.name),
    url: spotify ? `${TRACKS}${spotify}` : null,
    image: art?.image ?? null,
    thumb: art?.thumb ?? null,
    playedAt: null,
    live: true
  };
}

export async function currentTrack(env) {
  if (!env.STATSFM_USER) return null;
  const response = await fetch(`${API}${encodeURIComponent(env.STATSFM_USER)}/streams/current`, {
    headers: { accept: 'application/json', 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`statsfm ${response.status}`);
  const data = await response.json();
  const item = data?.item;
  if (!item || item.isPlaying !== true) return null;
  const track = normalize(item);
  return track.name && track.artist ? track : null;
}
