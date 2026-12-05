import { motion, still } from '/personal/about-me/js/fx.js?v=8';
import { endpoints, getJson, el, cover, number, spotifySource } from './feed.js?v=1';

const LABELS = { weeks: '4 WEEKS', months: '6 MONTHS', lifetime: 'ALL TIME' };
const TRENDS = { UP: 'is-up', DOWN: 'is-down', SAME: 'is-same', NEW: 'is-new' };

const $ = (id) => document.getElementById(id);

function trend(value) {
  const name = TRENDS[value];
  if (!name) return null;
  const mark = el('i', `mj-trend ${name}`, value === 'NEW' ? 'NEW' : '');
  mark.setAttribute('aria-label', value.toLowerCase());
  return mark;
}

function minutes(seconds) {
  if (!Number.isFinite(seconds)) return '--';
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export class Charts {
  constructor(deck) {
    this.deck = deck;
    this.cache = new Map();
    this.range = 'weeks';
    this.ui = {
      range: $('range'),
      note: $('rangeNote'),
      tiles: $('tiles'),
      listens: $('listens'),
      genres: $('genres'),
      artists: $('artists'),
      tracks: $('tracks'),
      chartRange: $('chartRange'),
      albums: $('albums')
    };

    this.ui.range.addEventListener('click', (e) => {
      const button = e.target.closest('button[data-range]');
      if (button) this.select(button.dataset.range);
    });

    this.ui.range.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const buttons = [...this.ui.range.querySelectorAll('button[data-range]')];
      const index = buttons.findIndex((b) => b.dataset.range === this.range);
      const next = buttons[(index + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length];
      next.focus();
      this.select(next.dataset.range);
    });

    this.select('weeks');
  }

  async select(range) {
    if (!LABELS[range]) return;
    this.range = range;
    for (const button of this.ui.range.querySelectorAll('button[data-range]')) {
      const on = button.dataset.range === range;
      button.setAttribute('aria-checked', String(on));
      button.tabIndex = on ? 0 : -1;
    }
    this.ui.chartRange.textContent = LABELS[range];
    this.ui.note.textContent = 'SYNCING';

    try {
      if (!this.cache.has(range)) {
        this.cache.set(range, getJson(`${endpoints.stats}?range=${range}`).catch((error) => {
          this.cache.delete(range);
          throw error;
        }));
      }
      const data = await this.cache.get(range);
      if (this.range !== range) return;
      this.render(data);
    } catch {
      if (this.range === range) this.ui.note.textContent = 'SIGNAL LOST';
    }
  }

  render(data) {
    const time = data.updatedAt ? new Date(data.updatedAt * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
    this.ui.note.textContent = time ? `UPDATED ${time}` : '';
    this.renderTiles(data.totals);
    this.ui.listens.textContent = number(data.listens);
    this.renderGenres(data.genres || []);
    this.renderArtists(data.artists || []);
    this.renderTracks(data.tracks || []);
    this.renderAlbums(data.albums || []);
  }

  async renderTiles(totals) {
    const gsap = still ? null : await motion();
    for (const node of this.ui.tiles.querySelectorAll('dd[data-key]')) {
      const key = node.dataset.key;
      const value = totals ? totals[key] : null;
      if (key === 'average') {
        node.textContent = minutes(value);
        continue;
      }
      if (!Number.isFinite(value)) {
        node.textContent = '--';
        continue;
      }
      if (!gsap) {
        node.textContent = number(value);
        continue;
      }
      const state = { n: Number(node.dataset.n) || 0 };
      node.dataset.n = value;
      gsap.to(state, {
        n: value,
        duration: 1.2,
        ease: 'expo.out',
        onUpdate: () => {
          node.textContent = number(Math.round(state.n));
        }
      });
    }
  }

  renderGenres(genres) {
    const items = genres.map((genre) => {
      const row = el('li');
      row.append(el('b', '', genre.tag), el('span', '', genre.artists.join(' · ')));
      return row;
    });
    if (!items.length) items.push(el('li', 'mj-empty', 'NO READINGS'));
    this.ui.genres.replaceChildren(...items);
  }

  renderArtists(artists) {
    const cards = artists.map((artist, index) => {
      const card = el(artist.url ? 'a' : 'div', 'mj-artist');
      if (artist.url) {
        card.href = artist.url;
        card.target = '_blank';
        card.rel = 'noopener noreferrer';
      }
      if (artist.image || artist.thumb) card.append(cover(index === 0 ? artist.image || artist.thumb : artist.thumb || artist.image, artist.name));
      const rank = el('span', 'mj-artist-rank');
      rank.append(el('span', '', String(index + 1).padStart(2, '0')));
      const meta = el('span', 'mj-artist-meta');
      const name = el('span', 'mj-artist-name');
      name.append(el('span', 'ab-glitch', artist.name));
      const mark = trend(artist.trend);
      if (mark) name.append(mark);
      meta.append(name, el('span', 'mj-artist-tags', artist.genres.join(' · ')));
      card.append(rank, meta);
      return card;
    });
    if (!cards.length) cards.push(el('p', 'mj-empty', 'NO ARTISTS IN RANGE'));
    this.ui.artists.replaceChildren(...cards);
  }

  renderTracks(tracks) {
    const rows = tracks.map((track, index) => {
      const row = el('li');
      const source = spotifySource(track.url);
      const label = `${track.name} · ${track.artist}`;
      if (source) {
        row.tabIndex = 0;
        row.setAttribute('role', 'button');
        row.setAttribute('aria-label', `Load ${label} to deck`);
        const play = () => this.deck.load(source, label);
        row.addEventListener('click', play);
        row.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            play();
          }
        });
      }
      const text = el('div');
      text.append(el('b', '', track.name), el('span', '', track.artist));
      const side = el('span', 'mj-chart-side', track.duration ? minutes(Math.round(track.duration / 1000)) : '');
      const mark = trend(track.trend);
      if (mark) side.append(mark);
      row.append(el('span', 'mj-chart-rank', String(index + 1).padStart(2, '0')), cover(track.thumb || track.image, ''), text, side);
      return row;
    });
    if (!rows.length) rows.push(el('li', 'mj-empty', 'NO TRACKS IN RANGE'));
    this.ui.tracks.replaceChildren(...rows);
  }

  renderAlbums(albums) {
    const sleeves = albums.map((album) => {
      const button = el('button', 'mj-sleeve');
      button.type = 'button';
      const source = spotifySource(album.url);
      const label = `${album.name} · ${album.artist}`;
      button.setAttribute('aria-label', source ? `Load ${label} to deck` : label);
      if (source) button.addEventListener('click', () => this.deck.load(source, label));
      else button.disabled = true;

      const art = el('span', 'mj-sleeve-art');
      art.append(cover(album.thumb || album.image, `${album.name} cover`));
      const meta = el('span', 'mj-sleeve-meta');
      const facts = [album.year, album.tracks ? `${album.tracks} TRACKS` : null].filter(Boolean).join(' · ');
      const plays = [
        Number.isFinite(album.streams) ? `${album.streams} ${album.streams === 1 ? 'PLAY' : 'PLAYS'}` : null,
        Number.isFinite(album.minutes) ? `${album.minutes} MIN` : null
      ].filter(Boolean).join(' · ');
      meta.append(el('b', '', album.name), el('span', '', album.artist), el('em', '', [facts, plays].filter(Boolean).join(' / ')));
      button.append(art, meta);
      return button;
    });
    if (!sleeves.length) sleeves.push(el('p', 'mj-empty', 'SHELF EMPTY'));
    this.ui.albums.replaceChildren(...sleeves);
  }
}
