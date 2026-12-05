import { albums, songs, channels, ann } from './archive.js?v=2';
import { el, cover } from './feed.js?v=1';
import { openDialog, closeDialog } from './motion.js?v=1';

const $ = (id) => document.getElementById(id);

export class Records {
  constructor(deck) {
    this.deck = deck;
    this.entry = null;
    this.file = {
      dialog: $('file'),
      cover: $('fileCover'),
      kind: $('fileKind'),
      code: $('fileCode'),
      title: $('fileTitle'),
      artist: $('fileArtist'),
      note: $('fileNote'),
      play: $('filePlay'),
      close: $('fileClose')
    };

    this.file.play.addEventListener('click', () => {
      if (!this.entry) return;
      this.deck.load(this.entry.source, `${this.entry.title} · ${this.entry.artist}`);
      closeDialog(this.file.dialog);
    });
    this.file.close.addEventListener('click', () => closeDialog(this.file.dialog));
    this.file.dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeDialog(this.file.dialog);
    });
    this.file.dialog.addEventListener('click', (e) => {
      if (e.target === this.file.dialog) closeDialog(this.file.dialog);
    });

    this.renderChannels();
    this.renderShelf($('records'), albums, 'RECORD', 'R');
    this.renderShelf($('songs'), songs, 'SIGNAL', 'S');
    this.renderFriend();
  }

  renderChannels() {
    const host = $('channels');
    const buttons = channels.map((channel) => {
      const button = el('button', 'mj-channel');
      button.type = 'button';
      button.setAttribute('aria-label', `Tune to ${channel.title}`);
      const banner = el('img');
      banner.src = channel.banner;
      banner.alt = '';
      banner.loading = 'lazy';
      button.append(banner, el('span', '', channel.code), el('b', '', channel.title));
      button.addEventListener('click', () => this.deck.load(channel.source, `${channel.code} · ${channel.title}`));
      return { button, channel };
    });
    host.replaceChildren(...buttons.map(({ button }) => button));
    this.deck.onChange(() => {
      for (const { button, channel } of buttons) button.classList.toggle('is-playing', this.deck.playing(channel.source));
    });
  }

  renderShelf(host, entries, kind, prefix) {
    const sleeves = entries.map((entry, index) => {
      const code = `${prefix}-${String(index + 1).padStart(2, '0')}`;
      const button = el('button', 'mj-sleeve');
      button.type = 'button';
      button.setAttribute('aria-label', `Open ${entry.title} by ${entry.artist}`);
      const art = el('span', 'mj-sleeve-art');
      art.append(cover(entry.cover, `${entry.title} cover`));
      if (entry.fresh) button.append(el('span', 'mj-sleeve-tag', 'NEW'));
      const meta = el('span', 'mj-sleeve-meta');
      meta.append(el('b', '', entry.title), el('span', '', entry.artist), el('em', '', entry.year ? `${code} · ${entry.year}` : code));
      button.append(art, meta);
      button.addEventListener('click', () => this.open(entry, kind, code));
      return button;
    });
    host.replaceChildren(...sleeves);
  }

  renderFriend() {
    $('annBanner').src = ann.banner;
    $('annAvatar').src = ann.avatar;
    $('annName').textContent = ann.name;
    $('annPronouns').textContent = ann.pronouns;
    $('annAka').textContent = `AKA ${ann.aka}`;

    $('annReadings').replaceChildren(...ann.readings.map(({ label, value }) => {
      const tile = el('div', 'mj-tile');
      tile.append(el('dt', '', label), el('dd', '', value));
      return tile;
    }));

    for (const button of document.querySelectorAll('[data-ann]')) {
      const source = ann.sources[button.dataset.ann];
      const label = { best: 'Ann · popular uploads', all: 'Ann · every upload', spotify: 'Ann · Spotify' }[button.dataset.ann];
      button.addEventListener('click', () => this.deck.load(source, label));
    }

    $('annLinks').replaceChildren(...ann.links.map(({ label, url }) => {
      const link = el('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.append(el('span', 'ab-glitch', label));
      return link;
    }));

    $('annTracks').replaceChildren(...ann.tracks.map((track, index) => {
      const row = el('li');
      const label = `${track.title} · Ann`;
      const play = () => this.deck.load({ kind: 'youtube', id: track.id }, label);
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      row.setAttribute('aria-label', `Load ${track.title} to deck`);
      row.addEventListener('click', play);
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          play();
        }
      });
      const text = el('div');
      text.append(el('b', '', track.title), el('span', '', 'ANN'));
      row.append(
        el('span', 'mj-chart-rank', String(index + 1).padStart(2, '0')),
        cover(`https://i.ytimg.com/vi/${track.id}/mqdefault.jpg`, ''),
        text,
        el('span', 'mj-chart-side', `${track.views} VIEWS`)
      );
      return row;
    }));
  }

  open(entry, kind, code) {
    this.entry = entry;
    this.file.cover.src = entry.cover;
    this.file.cover.alt = `${entry.title} cover`;
    this.file.kind.textContent = kind;
    this.file.code.textContent = code;
    this.file.title.textContent = entry.title;
    this.file.artist.textContent = entry.year ? `${entry.artist} · ${entry.year}` : entry.artist;
    this.file.note.textContent = entry.note || '';
    openDialog(this.file.dialog);
  }
}
