import { ScrollDriver } from '/personal/about-me/js/scroll.js?v=7';
import { motion, spotlight, frame, still } from '/personal/about-me/js/fx.js?v=8';
import { ListeningClock } from '/personal/about-me/js/clock.js?v=4';
import { pageScale } from '/assets/js/page-scale.js';
import { Deck } from './deck.js?v=1';
import { OnAir } from './onair.js?v=1';
import { Charts } from './charts.js?v=1';
import { Records } from './records.js?v=1';

const $ = (id) => document.getElementById(id);

const deck = new Deck({ host: $('deck'), title: $('deckTitle'), screen: $('deckScreen'), close: $('deckClose') });

new OnAir(deck);
new Charts(deck);
new Records(deck);
new ListeningClock($('clock'));

spotlight(document.querySelectorAll('.ab-card'));

const frames = [...document.querySelectorAll('.ab-frame')].map((el) => ({ el, view: frame(el) }));

function drawFrames(section) {
  for (const { el, view } of frames) {
    if (section.contains(el)) view.draw();
  }
}

const rail = document.querySelector('.ab-rail');
const railCursor = document.createElement('span');
railCursor.className = 'ab-rail-cursor';
railCursor.setAttribute('aria-hidden', 'true');
rail.append(railCursor);
let railStage = 'arrival';

function moveRailCursor(name = railStage) {
  railStage = name;
  const mark = rail.querySelector(`li[data-stage="${name}"]`);
  if (!mark) return;
  const y = (mark.getBoundingClientRect().top - rail.getBoundingClientRect().top) / pageScale() + mark.offsetHeight / 2 - 3.5;
  motion().then((gsap) => {
    if (gsap && !still) gsap.to(railCursor, { y, duration: 0.9, ease: 'expo.out', overwrite: true });
    else railCursor.style.transform = `translateY(${y}px)`;
  });
}

addEventListener('resize', () => moveRailCursor());

const scroll = new ScrollDriver({
  onStage: (name) => moveRailCursor(name),
  onReveal: (name) => {
    const stage = document.querySelector(`.ab-stage[data-stage="${name}"]`);
    if (stage) drawFrames(stage);
  }
});

document.querySelector('.ab-rail-marks').addEventListener('click', (e) => {
  const mark = e.target.closest('li[data-stage]');
  const stage = mark && document.querySelector(`.ab-stage[data-stage="${mark.dataset.stage}"]`);
  if (!stage) return;
  scrollTo({ top: stage.offsetTop * pageScale(), behavior: still ? 'instant' : 'smooth' });
});

moveRailCursor('arrival');
scroll.begin();
