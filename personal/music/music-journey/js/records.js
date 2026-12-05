import { albums, songs, channels } from './archive.js?v=1';
import { el, cover } from './feed.js?v=1';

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
      this.file.dialog.close();
    });
    this.file.close.addEventListener('click', () => this.file.dialog.close());
    this.file.dialog.addEventListener('click', (e) => {
      if (e.target === this.file.dialog) this.file.dialog.close();
    });

    this.renderChannels();
    this.renderShelf($('records'), albums, 'RECORD', 'R');
    this.renderShelf($('songs'), songs, 'SIGNAL', 'S');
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

  open(entry, kind, code) {
    this.entry = entry;
    this.file.cover.src = entry.cover;
    this.file.cover.alt = `${entry.title} cover`;
    this.file.kind.textContent = kind;
    this.file.code.textContent = code;
    this.file.title.textContent = entry.title;
    this.file.artist.textContent = entry.year ? `${entry.artist} · ${entry.year}` : entry.artist;
    this.file.note.textContent = entry.note || '';
    this.file.dialog.showModal();
  }
}
