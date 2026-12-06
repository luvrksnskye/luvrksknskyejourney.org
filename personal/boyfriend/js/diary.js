import * as data from '../data/entries.js?v=4';
import { Sound } from './sound.js?v=6';
import { Dialogue } from './dialogue.js?v=1';
import * as voice from '../data/voice.js?v=2';

const STICKERS = '/assets/images/boyfriend-diary/';
const SPOTS = [
  { id: 'books', tag: 'DIARY', label: 'the notebook' },
  { id: 'boxes', tag: 'ALBUM', label: 'memory boxes' },
  { id: 'plant', tag: 'DAYS', label: 'how long' },
  { id: 'computer', tag: 'RADIO', label: 'our songs' },
  { id: 'cat', tag: 'CAT', label: 'the little things' },
  { id: 'window', tag: 'SKY', label: 'the window' }
];
const DAY = 86400000;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
};

const sound = new Sound(data.tracks);
let room = null;
let open = null;
let selected = -1;
let cleanup = null;

const panel = $('#panel');
const panelBody = $('#panelBody');
const panelTitle = $('#panelTitle');
const panelTag = $('#panelTag');
const tip = $('#tip');
const menu = $('#menu');
const VKEY = 'bf-voice';
const memo = JSON.parse(localStorage.getItem(VKEY) || '{}');
memo.seen = memo.seen || {};
memo.star = memo.star || 0;
let calling = false;

const dlg = new Dialogue($('#dialogue'), {
  sfx: (n) => sound.dlg(n),
  picture: (i) => (data.photos[+i] ? STICKERS + data.photos[+i].src : null),
  onStart: () => {
    sound.duck(true);
    tip.classList.remove('is-on');
  },
  onEnd: () => sound.duck(false),
  onDo: (cmd) => {
    if (cmd === 'lamp' && room?.moon) room.poke(room.moon);
    if (cmd === 'purr') {
      room?.petCat();
      sound.purr();
    }
  }
});

function remember(key) {
  memo.seen[key] = 1;
  localStorage.setItem(VKEY, JSON.stringify(memo));
  count();
}

function count() {
  const n = voice.memories.filter((k) => memo.seen[k]).length;
  $('#memories').textContent = `memories ${n} / ${voice.memories.length}`;
}

const ready = () => voice.chapters.every((k) => memo.seen[k]);

async function talk(key) {
  let src = voice.scenes[key];
  if (!src) return null;
  if (Array.isArray(src)) {
    src = src[memo.star % src.length];
    memo.star++;
  }
  const again = memo.seen[key] && src.includes('@again');
  const result = await dlg.play(src, again ? { from: 'again' } : {});
  remember(key);
  if (!calling && ready() && !memo.seen.ending) {
    calling = true;
    room?.setCalling(true);
  }
  return result;
}

async function visit(id) {
  if (dlg.busy) return;
  if (voice.chapters.includes(id) && !memo.seen[id]) {
    select(-1);
    hide();
    await talk(id);
  }
  show(id);
}

async function touch(thing) {
  if (dlg.busy || open) return;
  if (thing !== 'moon') return talk(thing);
  if (memo.seen.ending) return talk('after');
  if (ready()) {
    await talk('ending');
    room?.setCalling(false);
    return;
  }
  return talk('moon');
}

function buildMenu() {
  SPOTS.forEach((s, i) => {
    const b = el('button', 'bf-menu-item', `<span class="bf-menu-num" aria-hidden="true">0${i + 1}</span><span>${s.label}</span><span class="bf-menu-dot" aria-hidden="true"></span>`);
    b.type = 'button';
    b.dataset.spot = s.id;
    b.addEventListener('click', () => visit(s.id));
    b.addEventListener('mouseenter', () => select(i));
    b.addEventListener('focus', () => select(i));
    menu.append(b);
  });
  menu.addEventListener('mouseleave', () => select(-1));
}

function select(i) {
  selected = i;
  menu.querySelectorAll('.bf-menu-item').forEach((b, j) => b.classList.toggle('is-on', j === i));
  menu.style.setProperty('--at', i);
  room?.highlight(i >= 0 ? SPOTS[i].id : null);
}

function onHover(spot, e, thing) {
  const i = SPOTS.findIndex((s) => s.id === spot);
  menu.querySelectorAll('.bf-menu-item').forEach((b, j) => b.classList.toggle('is-on', j === i));
  menu.style.setProperty('--at', i);
  const label = spot ? SPOTS[i].label : thing ? voice.labels[thing] : '';
  if (label && e && !open && !dlg.busy) {
    tip.textContent = label;
    tip.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`;
    tip.classList.add('is-on');
  } else {
    tip.classList.remove('is-on');
  }
}

function show(id) {
  const spot = SPOTS.find((s) => s.id === id);
  if (!spot && id !== 'credits') return;
  cleanup?.();
  cleanup = null;
  open = id;
  tip.classList.remove('is-on');
  panelTag.textContent = spot ? spot.tag : 'THANKS';
  panelTitle.textContent = spot ? spot.label : 'credits';
  panelBody.replaceChildren();
  panel.dataset.kind = id;
  const render = { books: diary, boxes: album, plant: days, computer: radio, cat: ghost, window: sky, credits }[id];
  render(panelBody);
  panel.hidden = false;
  requestAnimationFrame(() => panel.classList.add('is-open'));
  document.body.classList.add('is-reading');
  room?.focus(spot ? id : null);
  sound.sfx('fliptab.mp3', 0.3);
  $('#panelClose').focus({ preventScroll: true });
}

function hide() {
  if (!open) return;
  if (calling && !memo.seen.calling) {
    memo.seen.calling = 1;
    setTimeout(() => talk('calling'), 700);
  }
  cleanup?.();
  cleanup = null;
  open = null;
  panel.classList.remove('is-open');
  document.body.classList.remove('is-reading');
  setTimeout(() => {
    if (!open) panel.hidden = true;
  }, 320);
  room?.focus(null);
}

function paragraphs(list) {
  return list.map((p) => `<p>${p}</p>`).join('');
}

function pageHtml(entry, n) {
  const stickers = (entry.stickers || []).map((s, i) => `<img class="bf-sticker bf-sticker-${i}" src="${STICKERS}${s}" alt="">`).join('');
  const img = entry.image ? `<img class="bf-page-img" src="${STICKERS}${entry.image}" alt="">` : '';
  const note = entry.note ? `<p class="bf-page-note">${entry.note}</p>` : '';
  return `${stickers}<header class="bf-page-head"><span class="bf-page-num">${n}</span><span class="bf-page-title">${entry.title}</span></header><div class="bf-page-text">${paragraphs(entry.body)}${img}${note}</div><p class="bf-page-end" aria-hidden="true">~ ${n} ~</p>`;
}

function diary(root) {
  const pages = data.diary;
  const wide = () => innerWidth > 900;
  let at = 0;
  const book = el('div', 'bf-book');
  const left = el('article', 'bf-page bf-page-left');
  const right = el('article', 'bf-page bf-page-right');
  const tabs = el('div', 'bf-tabs');
  const nav = el('div', 'bf-book-nav');
  const prev = el('button', 'bf-btn', 'previous');
  const next = el('button', 'bf-btn', 'next');
  const count = el('span', 'bf-book-count');
  nav.append(prev, count, next);
  pages.forEach((p, i) => {
    const t = el('button', 'bf-tab', p.title);
    t.type = 'button';
    t.title = p.title;
    t.addEventListener('click', () => go(wide() ? i - (i % 2) : i));
    tabs.append(t);
  });
  book.append(left, right, tabs);
  root.append(book, nav);
  const paint = () => {
    const step = wide() ? 2 : 1;
    left.innerHTML = pageHtml(pages[at], at + 1);
    right.hidden = step === 1 || !pages[at + 1];
    if (step === 2 && pages[at + 1]) right.innerHTML = pageHtml(pages[at + 1], at + 2);
    prev.disabled = at === 0;
    next.disabled = at + step >= pages.length;
    count.textContent = `${at + 1}${step === 2 && pages[at + 1] ? `-${at + 2}` : ''} / ${pages.length}`;
    tabs.querySelectorAll('.bf-tab').forEach((t, i) => {
      const on = i >= at && i < at + step;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-current', String(on));
      if (on && i === at && !wide()) t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: still ? 'auto' : 'smooth' });
    });
    left.scrollTop = 0;
    right.scrollTop = 0;
  };
  const go = (i) => {
    if (i === at || i < 0 || i >= pages.length) return;
    const dir = i > at ? 1 : -1;
    sound.sfx('page-flip.mp3', 0.4);
    if (still) {
      at = i;
      paint();
      return;
    }
    book.classList.add(dir > 0 ? 'is-turn-next' : 'is-turn-prev');
    setTimeout(() => {
      at = i;
      paint();
    }, 260);
    setTimeout(() => book.classList.remove('is-turn-next', 'is-turn-prev'), 560);
  };
  prev.addEventListener('click', () => go(at - (wide() ? 2 : 1)));
  next.addEventListener('click', () => go(at + (wide() ? 2 : 1)));
  const key = (e) => {
    if (e.key === 'ArrowRight') next.click();
    if (e.key === 'ArrowLeft') prev.click();
  };
  let sx = 0;
  const ts = (e) => (sx = e.touches[0].clientX);
  const te = (e) => {
    const d = e.changedTouches[0].clientX - sx;
    if (Math.abs(d) > 50) (d < 0 ? next : prev).click();
  };
  addEventListener('keydown', key);
  book.addEventListener('touchstart', ts, { passive: true });
  book.addEventListener('touchend', te);
  cleanup = () => removeEventListener('keydown', key);
  paint();
}

function album(root) {
  const wrap = el('div', 'bf-album');
  data.photos.forEach((p, i) => {
    const card = el('button', 'bf-polaroid');
    card.type = 'button';
    card.style.setProperty('--tilt', `${[-4, 3, -2, 5][i % 4]}deg`);
    card.innerHTML = `<span class="bf-pin" aria-hidden="true"></span><span class="bf-photo"><img src="${STICKERS}${p.src}" alt="${p.caption}" loading="lazy"><span class="bf-develop" aria-hidden="true"></span></span><span class="bf-caption">${p.caption}</span>`;
    card.addEventListener('click', () => {
      if (!card.classList.contains('is-developed')) {
        card.classList.add('is-developed');
        sound.sfx('select.mp3', 0.25);
        return;
      }
      card.classList.toggle('is-big');
      wrap.classList.toggle('has-big', !!wrap.querySelector('.is-big'));
    });
    wrap.append(card);
  });
  root.append(el('p', 'bf-hint-line', 'tap a photo to develop it'), wrap);
}

function daysBetween(a, b) {
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((ub - ua) / DAY);
}

function nextDate(month, day, from) {
  let d = new Date(from.getFullYear(), month - 1, day);
  if (daysBetween(from, d) < 0) d = new Date(from.getFullYear() + 1, month - 1, day);
  return d;
}

function days(root) {
  const now = new Date();
  const [y, m, d] = data.dates.together.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const total = daysBetween(start, now);
  const anniv = nextDate(m, d, now);
  const bday = nextDate(data.dates.birthday.month, data.dates.birthday.day, now);
  const counter = el('div', 'bf-counter');
  const digits = String(total).split('');
  counter.innerHTML = digits.map(() => '<span class="bf-digit"><span>0</span></span>').join('');
  const list = el('ul', 'bf-dates');
  const until = (date) => {
    const n = daysBetween(now, date);
    return n === 0 ? 'today!' : `in ${n} day${n === 1 ? '' : 's'}`;
  };
  list.innerHTML = `
    <li><span>together since</span><b>February 5th, 2025</b></li>
    <li><span>next anniversary</span><b>${until(anniv)}</b></li>
    <li><span>his birthday</span><b>April 21st, ${until(bday)}</b></li>
    <li><span>diary started</span><b>2/15/25</b></li>
    <li><span>our song</span><b>"${data.dates.song.title}" by ${data.dates.song.artist}</b></li>`;
  root.append(el('p', 'bf-kicker', 'days together'), counter, el('p', 'bf-hint-line', 'and still growing, like the plant'), list);
  const spans = counter.querySelectorAll('.bf-digit span');
  if (still) {
    spans.forEach((s, i) => (s.textContent = digits[i]));
    return;
  }
  const t0 = performance.now();
  const dur = 1400;
  let raf = 0;
  const run = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    const v = String(Math.round(total * e)).padStart(digits.length, '0');
    spans.forEach((s, i) => {
      if (s.textContent !== v[i]) {
        s.textContent = v[i];
        s.parentElement.classList.remove('is-tick');
        void s.parentElement.offsetWidth;
        s.parentElement.classList.add('is-tick');
      }
    });
    if (k < 1) raf = requestAnimationFrame(run);
  };
  raf = requestAnimationFrame(run);
  cleanup = () => cancelAnimationFrame(raf);
}

const fmt = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

const ICONS = {
  play: '<svg viewBox="0 0 24 24" class="bf-svg-play"><path d="M8.5 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L10 4.74a1 1 0 0 0-1.5.86z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" class="bf-svg-pause"><rect x="6.5" y="5" width="4" height="14" rx="1.3"/><rect x="13.5" y="5" width="4" height="14" rx="1.3"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><rect x="5" y="6" width="2.6" height="12" rx="1.1"/><path d="M18.5 7.1v9.8a.9.9 0 0 1-1.4.75l-7.3-4.9a.9.9 0 0 1 0-1.5l7.3-4.9a.9.9 0 0 1 1.4.75z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><rect x="16.4" y="6" width="2.6" height="12" rx="1.1"/><path d="M5.5 7.1v9.8a.9.9 0 0 0 1.4.75l7.3-4.9a.9.9 0 0 0 0-1.5L6.9 6.35a.9.9 0 0 0-1.4.75z"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" class="bf-svg-line"><path d="M4.5 11.5V10a3 3 0 0 1 3-3h11"/><path d="M15.5 4l3 3-3 3"/><path d="M19.5 12.5V14a3 3 0 0 1-3 3h-11"/><path d="M8.5 20l-3-3 3-3"/></svg>',
  rain: '<svg viewBox="0 0 24 24" class="bf-svg-line"><path d="M12 3.8c2.9 3.7 5.4 6.7 5.4 9.6a5.4 5.4 0 0 1-10.8 0c0-2.9 2.5-5.9 5.4-9.6z"/><path class="bf-svg-off" d="M4.5 4.5l15 15"/></svg>',
  note: '<svg viewBox="0 0 24 24" class="bf-svg-line"><path d="M9 17.5V6.2l10-2.2v11.3"/><circle cx="6.6" cy="17.5" r="2.4"/><circle cx="16.6" cy="15.3" r="2.4"/></svg>',
  drop: '<svg viewBox="0 0 24 24" class="bf-svg-line"><path d="M12 3.8c2.9 3.7 5.4 6.7 5.4 9.6a5.4 5.4 0 0 1-10.8 0c0-2.9 2.5-5.9 5.4-9.6z"/></svg>',
  reel: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5"/><circle cx="12" cy="12" r="3.2" class="bf-reel-hub"/><path class="bf-reel-teeth" d="M12 4.5v3.4M12 16.1v3.4M5.5 8.25l2.95 1.7M15.55 14.05l2.95 1.7M5.5 15.75l2.95-1.7M15.55 9.95l2.95-1.7"/></svg>'
};

function radio(root) {
  const box = el('div', 'bf-radio');
  box.innerHTML = `
    <div class="bf-player">
      <div class="bf-player-top">
        <div class="bf-cassette" aria-hidden="true">
          <div class="bf-cassette-body">
            <div class="bf-cassette-label"><span class="bf-cassette-side"></span><span class="bf-cassette-name">our songs</span></div>
            <div class="bf-cassette-window"><span class="bf-reel">${ICONS.reel}</span><span class="bf-reel">${ICONS.reel}</span></div>
          </div>
          <div class="bf-cassette-foot"><i></i><i></i></div>
        </div>
        <div class="bf-now">
          <p class="bf-now-state"></p>
          <p class="bf-now-title"></p>
          <p class="bf-now-artist"></p>
        </div>
      </div>
      <canvas class="bf-bars" aria-hidden="true"></canvas>
      <div class="bf-progress">
        <input type="range" min="0" max="1000" value="0" aria-label="Position in the song">
        <div class="bf-progress-times"><span class="bf-time-now">0:00</span><span class="bf-time-all">0:00</span></div>
      </div>
      <div class="bf-controls">
        <button class="bf-icon bf-icon-side" data-act="repeat" type="button" aria-label="Repeat this song" aria-pressed="false">${ICONS.repeat}</button>
        <button class="bf-icon" data-act="prev" type="button" aria-label="Previous song">${ICONS.prev}</button>
        <button class="bf-icon bf-icon-main" data-act="play" type="button" aria-label="Play">${ICONS.play}${ICONS.pause}</button>
        <button class="bf-icon" data-act="next" type="button" aria-label="Next song">${ICONS.next}</button>
        <button class="bf-icon bf-icon-side" data-act="rain" type="button" aria-label="Rain sound" aria-pressed="true">${ICONS.rain}</button>
      </div>
    </div>
    <div class="bf-list">
      <p class="bf-list-head"><span>tracklist</span><span class="bf-list-count"></span></p>
      <ol class="bf-tracks"></ol>
    </div>
    <div class="bf-mixer">
      <label class="bf-mix">${ICONS.note}<span class="bf-mix-name">music</span><input type="range" min="0" max="100" data-mix="music"><output class="bf-mix-val"></output></label>
      <label class="bf-mix">${ICONS.drop}<span class="bf-mix-name">rain</span><input type="range" min="0" max="100" data-mix="rain"><output class="bf-mix-val"></output></label>
    </div>
    <p class="bf-quiet" hidden>you came in quietly. press play when you want the sound.</p>`;
  root.append(box);
  const list = $('.bf-tracks', box);
  $('.bf-list-count', box).textContent = `${data.tracks.length} songs`;
  const lengths = [];
  const start = async () => {
    await sound.start(true);
    document.body.classList.remove('is-quiet');
    $('.bf-quiet', box).hidden = true;
  };
  data.tracks.forEach((t, i) => {
    const li = el('li');
    const b = el('button', 'bf-track-btn', `<span class="bf-track-num">${String(i + 1).padStart(2, '0')}</span><span class="bf-track-name"><b>${t.title}</b><small>${t.artist || ''}</small></span><span class="bf-eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="bf-track-len">--:--</span>`);
    b.type = 'button';
    b.addEventListener('click', async () => {
      if (!sound.ctx) {
        sound.select(i);
        await start();
        return;
      }
      if (i === sound.index) sound.toggle();
      else sound.select(i);
    });
    li.append(b);
    list.append(li);
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.addEventListener('loadedmetadata', () => {
      $('.bf-track-len', b).textContent = fmt(probe.duration);
      lengths[i] = probe.duration;
      sync();
      probe.src = '';
    }, { once: true });
    probe.src = t.src;
  });
  const range = $('.bf-progress input', box);
  const now = $('.bf-time-now', box);
  const all = $('.bf-time-all', box);
  const playBtn = $('[data-act="play"]', box);
  const repeatBtn = $('[data-act="repeat"]', box);
  const rainBtn = $('[data-act="rain"]', box);
  const cassette = $('.bf-cassette', box);
  const state = $('.bf-now-state', box);
  const mixers = {};
  $('[data-act="prev"]', box).addEventListener('click', () => sound.prev());
  $('[data-act="next"]', box).addEventListener('click', () => sound.next());
  repeatBtn.addEventListener('click', () => sound.setRepeat(!sound.repeat));
  playBtn.addEventListener('click', () => (sound.ctx ? sound.toggle() : start()));
  let rainBefore = sound.vol.rain || 0.1;
  rainBtn.addEventListener('click', () => {
    if (sound.vol.rain > 0) {
      rainBefore = sound.vol.rain;
      sound.setRain(0, 0.6);
    } else {
      sound.setRain(rainBefore || 0.1, 0.6);
    }
    paint('rain');
    sync();
  });
  range.addEventListener('input', () => {
    sound.seek(range.value / 1000);
    range.style.setProperty('--p', range.value / 10 + '%');
  });
  const paint = (k) => {
    const r = mixers[k];
    r.value = Math.round(sound.vol[k] * 100);
    r.style.setProperty('--p', r.value + '%');
    r.nextElementSibling.textContent = r.value;
  };
  box.querySelectorAll('[data-mix]').forEach((r) => {
    const k = r.dataset.mix;
    mixers[k] = r;
    paint(k);
    r.addEventListener('input', () => {
      r.style.setProperty('--p', r.value + '%');
      r.nextElementSibling.textContent = r.value;
      k === 'music' ? sound.setMusic(r.value / 100) : sound.setRain(r.value / 100);
      sync();
    });
  });
  $('.bf-quiet', box).hidden = !!sound.ctx;
  const sync = () => {
    const a = sound.audio;
    const t = data.tracks[sound.index];
    const playing = !a.paused;
    $('.bf-cassette-side', box).textContent = t.side;
    $('.bf-now-title', box).textContent = t.title;
    $('.bf-now-artist', box).textContent = t.artist || '';
    state.textContent = !sound.ctx ? `side ${t.side}, waiting` : playing ? `side ${t.side}, playing` : `side ${t.side}, paused`;
    playBtn.classList.toggle('is-playing', playing);
    playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    repeatBtn.setAttribute('aria-pressed', String(sound.repeat));
    rainBtn.setAttribute('aria-pressed', String(sound.vol.rain > 0));
    cassette.classList.toggle('is-playing', playing);
    const p = a.duration ? a.currentTime / a.duration : 0;
    cassette.style.setProperty('--p', p);
    if (document.activeElement !== range) {
      range.value = Math.round(p * 1000);
      range.style.setProperty('--p', p * 100 + '%');
    }
    now.textContent = fmt(a.currentTime);
    all.textContent = fmt(a.duration || lengths[sound.index]);
    list.querySelectorAll('.bf-track-btn').forEach((b, i) => {
      b.classList.toggle('is-on', i === sound.index);
      b.classList.toggle('is-playing', i === sound.index && playing);
      b.setAttribute('aria-current', String(i === sound.index));
    });
  };
  sound.on(sync);
  sync();
  const onKey = (e) => {
    if (e.code !== 'Space' || e.target.closest('input, button')) return;
    e.preventDefault();
    sound.ctx ? sound.toggle() : start();
  };
  addEventListener('keydown', onKey);
  const canvas = $('.bf-bars', box);
  const ctx = canvas.getContext('2d');
  const count = 36;
  const bars = new Float32Array(count / 2);
  const shown = new Float32Array(count);
  let raf = 0;
  let w = 0;
  let h = 0;
  const fit = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const ro = new ResizeObserver(fit);
  ro.observe(canvas);
  fit();
  const draw = (time) => {
    sound.bars(bars);
    ctx.clearRect(0, 0, w, h);
    const step = w / count;
    const bw = Math.max(2, step * 0.5);
    const mid = h / 2;
    for (let i = 0; i < count; i++) {
      const j = i < count / 2 ? count / 2 - 1 - i : i - count / 2;
      const idle = 0.06 + 0.04 * Math.sin(time / 700 + i * 0.45);
      shown[i] += (Math.max(bars[j] * 0.95, idle) - shown[i]) * 0.22;
      const bh = Math.max(3, shown[i] * h * 0.92);
      ctx.fillStyle = shown[i] > 0.5 ? '#f8bfd5' : '#cbbcf6';
      ctx.beginPath();
      ctx.roundRect(i * step + (step - bw) / 2, mid - bh / 2, bw, bh, bw / 2);
      ctx.fill();
    }
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  cleanup = () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    removeEventListener('keydown', onKey);
    sound.listeners.delete(sync);
  };
}

function ghost(root) {
  const pool = data.littleThings.map((_, i) => i);
  let seen = 0;
  const card = el('div', 'bf-note');
  const text = el('p', 'bf-note-text', 'pet the cat and he will tell you one of the little things.');
  const meta = el('p', 'bf-note-meta', `0 / ${pool.length}`);
  card.append(text, meta);
  const pet = el('button', 'bf-btn bf-btn-main', 'pet him');
  pet.type = 'button';
  const roll = () => {
    room?.petCat();
    sound.purr();
    if (!pool.length) {
      text.textContent = data.littleThingsNote;
      meta.textContent = 'all of them, and more';
      card.classList.add('is-last');
    } else {
      const i = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      seen++;
      text.textContent = data.littleThings[i];
      meta.textContent = `${seen} / ${data.littleThings.length}`;
    }
    card.classList.remove('is-pop');
    void card.offsetWidth;
    card.classList.add('is-pop');
  };
  pet.addEventListener('click', roll);
  root.append(el('p', 'bf-kicker', 'things I love about you'), card, pet);
  ghost.roll = roll;
  cleanup = () => (ghost.roll = null);
}

function sky(root) {
  const s = data.sunlight;
  root.append(
    el('p', 'bf-hint-line', 'the glass is foggy. wipe it with your cursor or finger.'),
    el('div', 'bf-letter', `<h3>${s.title}</h3>${paragraphs(s.body)}`)
  );
}

function credits(root) {
  const ul = el('ul', 'bf-credits');
  ul.innerHTML = data.credits.map((c) => `<li><span>${c.what}</span><b>${c.url ? `<a href="${c.url}" target="_blank" rel="noopener">${c.who}</a>` : c.who}</b>${c.note ? `<small>${c.note}</small>` : ''}</li>`).join('');
  root.append(ul);
}

function keys(e) {
  if (dlg.busy) return;
  if (e.key === 'Escape') return hide();
  if (open) return;
  if (e.target.closest('input, textarea')) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
    e.preventDefault();
    select((selected + 1) % SPOTS.length);
    menu.querySelectorAll('.bf-menu-item')[selected].focus();
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
    e.preventDefault();
    select((selected - 1 + SPOTS.length) % SPOTS.length);
    menu.querySelectorAll('.bf-menu-item')[selected].focus();
  }
}

async function boot3d() {
  const canvas = $('#room');
  const bar = $('#gateBar');
  try {
    const { Room } = await import('./room.js?v=10');
    room = new Room(canvas, {
      onHover,
      onPick: (spot) => {
        if (dlg.busy) return;
        if (spot === 'cat' && open === 'cat' && ghost.roll) return ghost.roll();
        if (spot !== open) visit(spot);
      },
      onThing: touch,
      onProgress: (k) => bar.style.setProperty('--k', k),
      onThunder: () => sound.thunder()
    });
    await room.load('/personal/boyfriend/assets/models/room.glb?v=3');
    await document.fonts.load('700 20px Gaegu').catch(() => {});
    room.writeOnGlass(data.windowNote);
    room.addPhotos(data.photos.map((p) => STICKERS + p.src));
    room.start();
    if (ready() && !memo.seen.ending) {
      calling = true;
      room.setCalling(true);
    }
    document.body.classList.add('has-room');
    document.body.classList.toggle('has-post', !!room.composer);
  } catch (err) {
    document.body.classList.add('no-room');
  }
  bar.style.setProperty('--k', 1);
  $('#gate').classList.add('is-ready');
  const level = () => {
    room?.setLevel(sound.level());
    requestAnimationFrame(level);
  };
  level();
}

function gate() {
  const g = $('#gate');
  const enter = async (withSound) => {
    g.classList.add('is-gone');
    document.body.classList.add('is-in');
    document.body.classList.toggle('is-quiet', !withSound);
    setTimeout(() => g.remove(), 900);
    room?.intro();
    if (!memo.seen.intro) setTimeout(() => !dlg.busy && !open && talk('intro'), still ? 600 : 3600);
    await sound.start(withSound);
  };
  $('#enterSound').addEventListener('click', () => enter(true));
  $('#enterQuiet').addEventListener('click', () => enter(false));
}

function deck() {
  const weather = $('#weather');
  weather.addEventListener('click', () => {
    const day = !document.body.classList.contains('is-day');
    document.body.classList.toggle('is-day', day);
    weather.textContent = day ? 'grey morning' : 'night rain';
    weather.setAttribute('aria-pressed', String(day));
    room?.setDay(day);
  });
  $('#creditsBtn').addEventListener('click', () => show('credits'));
  $('#panelClose').addEventListener('click', hide);
  panel.addEventListener('click', (e) => {
    if (e.target === panel) hide();
  });
}

buildMenu();
count();
gate();
deck();
addEventListener('keydown', keys);
boot3d();
