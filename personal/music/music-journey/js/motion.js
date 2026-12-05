import { motion, still, sparkle, wipe } from '/personal/about-me/js/fx.js?v=8';
import { pageScale } from '/assets/js/page-scale.js';

const ITEMS = [
  '.mj-onair-grid > .ab-card',
  '.mj-signal-grid > .ab-card',
  '.mj-sector > .ab-card',
  '.mj-dossiers > .ab-card',
  '.mj-range',
  '.mj-sub',
  '.mj-tile',
  '.mj-log-list > li',
  '.mj-genre-list > li',
  '.mj-orbit > *',
  '.mj-chart > li',
  '.mj-shelf > *',
  '.mj-channels > *',
  '.mj-records > *',
  '.mj-friend-links > a',
  '.mj-recommend',
  '.mj-whale'
].join(',');

const moving = !still;
const claimed = new WeakSet();
const swaps = new WeakMap();
const queue = new Set();
const pointer = { x: 0, y: 0, t: -Infinity };
let flushing = false;

if (moving) document.body.classList.add('mj-motion');

addEventListener('pointerdown', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.t = performance.now();
}, { passive: true, capture: true });

const watcher = moving
  ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      watcher.unobserve(entry.target);
      queue.add(entry.target);
    }
    flush();
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 })
  : null;

function flush() {
  if (flushing || !queue.size) return;
  flushing = true;
  requestAnimationFrame(() => {
    flushing = false;
    const list = [...queue];
    queue.clear();
    const boxes = new Map(list.map((node) => [node, node.getBoundingClientRect()]));
    list.sort((a, b) => {
      const ra = boxes.get(a);
      const rb = boxes.get(b);
      return Math.abs(ra.top - rb.top) > 8 ? ra.top - rb.top : ra.left - rb.left;
    });
    enter(list);
  });
}

function track(node) {
  if (!watcher || claimed.has(node) || node.classList.contains('is-in')) return;
  claimed.add(node);
  watcher.observe(node);
}

function scan(scope) {
  if (scope.matches?.(ITEMS)) track(scope);
  for (const node of scope.querySelectorAll?.(ITEMS) || []) track(node);
}

export function watch(root) {
  if (!moving) return;
  scan(root);
  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === 1) scan(node);
      }
    }
  }).observe(root, { childList: true, subtree: true });
}

export async function enter(nodes, { stagger = 0.055, delay = 0 } = {}) {
  const list = [...nodes].filter(Boolean);
  if (!list.length) return;
  const gsap = moving ? await motion() : null;
  if (!gsap) {
    for (const node of list) node.classList.add('is-in');
    return;
  }
  gsap.fromTo(list,
    { autoAlpha: 0, y: 26, filter: 'blur(10px) brightness(1.9)' },
    {
      autoAlpha: 1,
      y: 0,
      filter: 'blur(0px) brightness(1)',
      duration: 0.95,
      delay,
      ease: 'expo.out',
      overwrite: 'auto',
      stagger: {
        each: Math.min(stagger, 0.9 / list.length),
        onStart() {
          this.targets()[0].dispatchEvent(new CustomEvent('mj-in', { bubbles: true }));
        }
      },
      onStart: () => {
        for (const node of list) node.classList.add('is-in');
      },
      onComplete: () => gsap.set(list, { clearProps: 'opacity,visibility,transform,filter' })
    });
}

export async function leave(nodes) {
  const list = [...nodes].filter((node) => node?.isConnected);
  if (!list.length) return;
  const gsap = moving ? await motion() : null;
  if (!gsap) return;
  await gsap.to(list, {
    autoAlpha: 0,
    y: -12,
    filter: 'blur(6px)',
    duration: 0.3,
    ease: 'power2.in',
    overwrite: 'auto',
    stagger: Math.min(0.02, 0.24 / list.length)
  });
}

export async function swap(host, nodes) {
  const token = {};
  swaps.set(host, token);
  const old = [...host.children];
  for (const node of old) watcher?.unobserve(node);
  const shown = moving && old.some((node) => node.classList.contains('is-in'));
  if (!shown) {
    host.replaceChildren(...nodes);
    return;
  }
  for (const node of nodes) claimed.add(node);
  await leave(old.filter((node) => node.classList.contains('is-in')));
  if (swaps.get(host) !== token) return;
  host.replaceChildren(...nodes);
  enter(nodes, { stagger: 0.04 });
}

export async function sweep(node) {
  if (!moving || !node) return;
  if (node.classList.contains('ab-frame')) {
    node.dataset.sweep = node.dataset.sweep === 'a' ? 'b' : 'a';
    return;
  }
  const gsap = await motion();
  if (!gsap) return;
  gsap.fromTo(node,
    { filter: 'brightness(2.1) saturate(1.4)' },
    { filter: 'brightness(1) saturate(1)', duration: 1, ease: 'expo.out', clearProps: 'filter' });
}

export async function develop(image) {
  const gsap = moving ? await motion() : null;
  if (!gsap || !image) return;
  gsap.fromTo(image,
    { scale: 1.12, filter: 'blur(12px) saturate(0) brightness(1.6)' },
    { scale: 1, filter: 'blur(0px) saturate(1) brightness(1)', duration: 1.2, ease: 'expo.out', clearProps: 'transform,filter' });
}

export function burst(node) {
  if (!moving) return;
  const scale = pageScale();
  if (performance.now() - pointer.t < 700) {
    sparkle(pointer.x / scale, pointer.y / scale, 180);
    return;
  }
  if (!node) return;
  const r = node.getBoundingClientRect();
  sparkle((r.left + r.width / 2) / scale, (r.top + r.height / 2) / scale, 180);
}

export async function rise(panel, parts = []) {
  const gsap = moving ? await motion() : null;
  if (!gsap) return;
  gsap.timeline()
    .fromTo(panel,
      { autoAlpha: 0, y: 28, scale: 0.96, filter: 'blur(10px) brightness(1.7)' },
      { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px) brightness(1)', duration: 0.7, ease: 'expo.out', overwrite: 'auto', clearProps: 'opacity,visibility,transform,filter' }, 0)
    .fromTo(parts,
      { autoAlpha: 0, y: 14 },
      { autoAlpha: 1, y: 0, duration: 0.6, ease: 'expo.out', stagger: 0.06, clearProps: 'opacity,visibility,transform' }, 0.18);
}

export async function sink(panel) {
  const gsap = moving ? await motion() : null;
  if (!gsap) return;
  await gsap.to(panel, { autoAlpha: 0, y: 18, scale: 0.97, filter: 'blur(8px)', duration: 0.34, ease: 'power2.in', overwrite: 'auto' });
  gsap.set(panel, { clearProps: 'opacity,visibility,transform,filter' });
}

export async function openDialog(dialog) {
  dialog.classList.remove('is-closing');
  dialog.showModal();
  rise(dialog, dialog.querySelectorAll('.mj-file-cover, .mj-file-text > *'));
}

export async function closeDialog(dialog) {
  if (!dialog.open || dialog.classList.contains('is-closing')) return;
  dialog.classList.add('is-closing');
  await sink(dialog);
  if (!dialog.classList.contains('is-closing')) return;
  dialog.close();
  dialog.classList.remove('is-closing');
}


export function departures(links) {
  for (const link of links) {
    link.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (link.target === '_blank' || link.origin !== location.origin) return;
      e.preventDefault();
      wipe(1, () => location.assign(link.href));
    });
  }
}
