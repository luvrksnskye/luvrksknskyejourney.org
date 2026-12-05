const WORKER = 'https://now-playing.luvrksnskye.workers.dev';

export const endpoints = {
  live: `${WORKER}/now-playing`,
  stats: `${WORKER}/music-stats`
};

export async function getJson(url) {
  const res = await fetch(url, { headers: { accept: 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

export function cover(src, alt = '') {
  if (!src) return el('span', 'mj-thumb-blank ab-hatch');
  const img = el('img');
  img.src = src;
  img.alt = alt;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', () => img.replaceWith(el('span', 'mj-thumb-blank ab-hatch')), { once: true });
  return img;
}

export function spotifySource(url) {
  const match = typeof url === 'string' && url.match(/^https:\/\/open\.spotify\.com\/(track|album|artist)\/([0-9A-Za-z]{22})$/);
  return match ? { kind: 'spotify', type: match[1], id: match[2] } : null;
}

export function ago(seconds) {
  if (!seconds) return 'NOW';
  const diff = Math.max(0, Date.now() / 1000 - seconds);
  if (diff < 60) return 'JUST NOW';
  if (diff < 3600) return `${Math.floor(diff / 60)}M AGO`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}H AGO`;
  return `${Math.floor(diff / 86400)}D AGO`;
}

export function number(value) {
  return Number.isFinite(value) ? value.toLocaleString('en-US') : '--';
}
