import { rise, sink, sweep, burst } from './motion.js?v=1';

const ALLOW = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';

function address(source) {
  const id = encodeURIComponent(source.id);
  switch (source.kind) {
    case 'youtube':
      return { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`, className: 'is-video' };
    case 'youtube-list':
      return { src: `https://www.youtube-nocookie.com/embed/videoseries?list=${id}&autoplay=1&rel=0`, className: 'is-video' };
    case 'spotify':
      return { src: `https://open.spotify.com/embed/${source.type}/${id}?theme=0`, className: 'is-spotify' };
    default:
      return null;
  }
}

export class Deck {
  constructor({ host, title, screen, close }) {
    this.host = host;
    this.title = title;
    this.screen = screen;
    this.listeners = new Set();
    this.closing = null;
    close.addEventListener('click', () => this.eject());
  }

  load(source, label) {
    const target = source && address(source);
    if (!target) return;
    const frame = document.createElement('iframe');
    frame.src = target.src;
    frame.className = target.className;
    frame.allow = ALLOW;
    frame.loading = 'lazy';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.title = label;

    const opening = this.host.hidden || this.closing;
    this.closing = null;
    this.screen.replaceChildren(frame);
    this.title.textContent = label;
    this.host.hidden = false;
    if (opening) rise(this.host, [this.screen]);
    else sweep(this.host);
    burst(this.host);

    this.current = source;
    this.emit();
  }

  async eject() {
    if (this.host.hidden || this.closing) return;
    const closing = sink(this.host);
    this.closing = closing;
    this.current = null;
    this.emit();
    await closing;
    if (this.closing !== closing) return;
    this.closing = null;
    this.screen.replaceChildren();
    this.host.hidden = true;
  }

  playing(source) {
    return Boolean(this.current && source && this.current.kind === source.kind && this.current.id === source.id);
  }

  onChange(fn) {
    this.listeners.add(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.current);
  }
}
