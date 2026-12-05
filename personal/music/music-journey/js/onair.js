import { motion, still } from '/personal/about-me/js/fx.js?v=8';
import { endpoints, getJson, el, cover, ago, spotifySource } from './feed.js?v=1';
import { swap, sweep, develop } from './motion.js?v=1';

const REFRESH_MS = 30_000;
const LOG_SIZE = 14;

const $ = (id) => document.getElementById(id);

export class OnAir {
  constructor(deck) {
    this.deck = deck;
    this.key = '';
    this.logKey = '';
    this.track = null;
    this.ui = {
      live: $('live'),
      beacon: $('beacon'),
      cover: $('liveCover'),
      blank: $('liveBlank'),
      state: $('liveState'),
      label: $('liveLabel'),
      title: $('liveTitle'),
      artist: $('liveArtist'),
      album: $('liveAlbum'),
      deckButton: $('liveDeck'),
      link: $('liveLink'),
      log: $('logList'),
      count: $('logCount'),
      beaconState: $('beaconState'),
      beaconTrack: $('beaconTrack'),
      readout: $('readoutSignal')
    };

    this.ui.deckButton.addEventListener('click', () => {
      const source = spotifySource(this.track?.url);
      if (source) this.deck.load(source, `${this.track.name} · ${this.track.artist}`);
    });

    this.load();
    setInterval(() => {
      if (!document.hidden) this.load();
    }, REFRESH_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.load();
    });
  }

  async load() {
    try {
      const data = await getJson(endpoints.live);
      this.render(data);
    } catch {
      if (!this.track) this.offline();
    }
  }

  offline() {
    this.ui.state.textContent = 'SIGNAL LOST';
    this.ui.title.textContent = 'no transmission';
    this.ui.beaconState.textContent = 'OFFLINE';
    this.ui.beaconTrack.textContent = 'try again later';
    this.ui.readout.textContent = 'SIGNAL LOST';
  }

  render(data) {
    const tracks = Array.isArray(data?.tracks) ? data.tracks : [];
    const live = Boolean(data?.live && data.track);
    const track = data?.track || tracks[0] || null;
    document.body.toggleAttribute('data-live', live);

    this.ui.state.textContent = live ? 'ON AIR · NOW PLAYING' : `LAST HEARD · ${ago(track?.playedAt)}`;
    this.ui.label.textContent = live ? 'LIVE FEED' : 'STANDBY';
    this.ui.beaconState.textContent = live ? 'ON AIR' : 'STANDBY';
    this.ui.readout.textContent = live ? 'SIGNAL LIVE' : 'SIGNAL IDLE';

    if (track) this.show(track);
    this.renderLog(live ? tracks.slice(1) : tracks.slice(track === tracks[0] ? 1 : 0), data?.total);
  }

  show(track) {
    this.track = track;
    const key = `${track.name}|${track.artist}`;
    this.ui.beaconTrack.textContent = `${track.name} · ${track.artist}`;
    if (key === this.key) return;
    const changed = Boolean(this.key);
    this.key = key;

    const image = track.image || track.thumb;
    this.ui.cover.hidden = !image;
    this.ui.blank.hidden = Boolean(image);
    if (image) {
      this.ui.cover.src = image;
      this.ui.cover.alt = `${track.album || track.name} cover`;
    }

    this.write(this.ui.title, track.name);
    this.ui.artist.textContent = track.artist || '';
    this.ui.album.textContent = track.album || '';

    const source = spotifySource(track.url);
    this.ui.deckButton.hidden = !source;
    this.ui.link.hidden = !track.url;
    if (track.url) this.ui.link.href = track.url;

    if (changed) {
      sweep(this.ui.live);
      sweep(this.ui.beacon);
      if (image) develop(this.ui.cover);
    }
  }

  async write(node, text) {
    const gsap = still ? null : await motion();
    if (gsap) gsap.to(node, { duration: 0.9, scrambleText: { text, chars: 'upperAndLowerCase', speed: 0.6 } });
    else node.textContent = text;
  }

  renderLog(tracks, total) {
    const shown = tracks.slice(0, LOG_SIZE);
    this.ui.count.textContent = total > 0 ? `${total.toLocaleString('en-US')} LOGGED` : 'RECENT';

    const key = shown.map((track) => `${track.playedAt}|${track.name}`).join('/');
    if (key === this.logKey) {
      this.ui.log.querySelectorAll('time').forEach((time, index) => {
        time.textContent = ago(shown[index]?.playedAt);
      });
      return;
    }
    this.logKey = key;

    const items = shown.map((track) => {
      const row = el('li');
      const text = el('div');
      text.append(el('b', '', track.name), el('span', '', track.artist));
      const time = el('time', '', ago(track.playedAt));
      if (track.playedAt) time.dateTime = new Date(track.playedAt * 1000).toISOString();
      row.append(cover(track.thumb || track.image, ''), text, time);
      return row;
    });
    if (!items.length) items.push(el('li', 'mj-empty', 'NO TRANSMISSIONS YET'));
    swap(this.ui.log, items);
  }
}
