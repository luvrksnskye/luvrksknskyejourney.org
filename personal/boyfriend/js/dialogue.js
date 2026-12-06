const CODE = /\\(QUAKE|SINV|Com|c)\[(\d+)\]|\\fn<([^>]*)>|\\([!|.^{}])|<br>/g;
const COLORS = { 0: '', 4: '#f8bfd5', 11: '#cbbcf6', 14: '#ffe7a3' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function parse(src) {
  const steps = [];
  const labels = {};
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    if (line.startsWith('@')) {
      labels[line.slice(1).trim()] = steps.length;
    } else if (line.startsWith('> ')) {
      steps.push({ type: 'goto', to: line.slice(2).trim() });
    } else if (line.startsWith('!')) {
      const [cmd, ...rest] = line.slice(1).split(/\s+/);
      steps.push({ type: 'do', cmd, arg: rest.join(' ') });
    } else if (line.startsWith('?')) {
      const [text, ...opts] = line.slice(1).split('|').map((s) => s.trim());
      steps.push({ type: 'choice', text, options: opts.map((o) => {
        const [label, to] = o.split('>').map((s) => s.trim());
        return { label, to };
      }) });
    } else if (line.startsWith('*')) {
      steps.push({ type: 'say', name: '', text: line.slice(1).trim() });
    } else {
      const m = line.match(/^<([^>]+)>\s*(.*)$/);
      if (m) steps.push({ type: 'say', name: m[1], text: m[2] });
    }
  }
  return { steps, labels };
}

function tokens(text) {
  const out = [];
  let last = 0;
  let m;
  CODE.lastIndex = 0;
  while ((m = CODE.exec(text))) {
    if (m.index > last) out.push({ t: 'text', s: text.slice(last, m.index) });
    if (m[1]) out.push({ t: m[1].toLowerCase(), n: +m[2] });
    else if (m[3] !== undefined) out.push({ t: 'fn', name: m[3] });
    else if (m[4]) out.push({ t: m[4] });
    else out.push({ t: 'br' });
    last = CODE.lastIndex;
  }
  if (last < text.length) out.push({ t: 'text', s: text.slice(last) });
  return out;
}

export class Dialogue {
  constructor(root, hooks = {}) {
    this.root = root;
    this.hooks = hooks;
    this.busy = false;
    root.innerHTML = `
      <div class="bf-dlg-pic" aria-hidden="true"><img alt=""></div>
      <div class="bf-dlg-choice" role="listbox" hidden></div>
      <div class="bf-dlg-box" role="dialog" aria-live="polite">
        <div class="bf-dlg-name" hidden></div>
        <p class="bf-dlg-text"></p>
        <span class="bf-dlg-arrow" aria-hidden="true"></span>
        <button class="bf-dlg-skip" type="button">skip</button>
      </div>`;
    this.box = root.querySelector('.bf-dlg-box');
    this.nameEl = root.querySelector('.bf-dlg-name');
    this.textEl = root.querySelector('.bf-dlg-text');
    this.choiceEl = root.querySelector('.bf-dlg-choice');
    this.pic = root.querySelector('.bf-dlg-pic');
    this.waiter = null;
    this.rush = false;
    root.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.bf-dlg-choice, .bf-dlg-skip')) return;
      e.preventDefault();
      this.press();
    });
    root.querySelector('.bf-dlg-skip').addEventListener('click', () => this.skip());
    this.onKey = (e) => {
      if (!this.busy) return;
      if (this.choosing) return this.choiceKey(e);
      if (['Enter', ' ', 'z', 'Z'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        this.press();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.skip();
      }
    };
    addEventListener('keydown', this.onKey, true);
  }

  skip() {
    this.skipped = true;
    if (this.choosing) {
      this.choosing = false;
      this.choiceEl.hidden = true;
      this.chosen('end');
    } else {
      this.press();
    }
  }

  press() {
    if (this.choosing) return;
    if (this.waiter) {
      const w = this.waiter;
      this.waiter = null;
      this.hooks.sfx?.('next');
      w();
    } else {
      this.rush = true;
    }
  }

  input() {
    this.box.classList.add('is-waiting');
    return new Promise((r) => (this.waiter = r)).then(() => this.box.classList.remove('is-waiting'));
  }

  async play(src, { from } = {}) {
    if (this.busy) return null;
    const { steps, labels } = typeof src === 'string' ? parse(src) : src;
    this.busy = true;
    this.skipped = false;
    this.result = null;
    this.root.hidden = false;
    document.body.classList.add('is-talking');
    requestAnimationFrame(() => this.root.classList.add('is-open'));
    this.hooks.onStart?.();
    this.hooks.sfx?.('open');
    let i = from && labels[from] !== undefined ? labels[from] : 0;
    const end = from ? steps.length : Object.entries(labels).find(([k]) => k === 'again')?.[1] ?? steps.length;
    while (i < end && !this.skipped) {
      const s = steps[i];
      if (s.type === 'goto') {
        if (s.to === 'end') break;
        i = labels[s.to] ?? end;
        continue;
      }
      if (s.type === 'do') {
        await this.run(s);
      } else if (s.type === 'say') {
        await this.say(s.name, s.text);
      } else if (s.type === 'choice') {
        const to = await this.choose(s);
        if (to === 'end') break;
        i = labels[to] ?? i + 1;
        continue;
      }
      i++;
    }
    this.hidePic();
    this.root.classList.remove('is-open');
    document.body.classList.remove('is-talking');
    await wait(260);
    this.root.hidden = true;
    this.textEl.replaceChildren();
    this.busy = false;
    this.hooks.onEnd?.();
    return this.result;
  }

  async run(s) {
    if (s.cmd === 'wait') return wait(+s.arg || 600);
    if (s.cmd === 'picture') return s.arg === 'off' ? this.hidePic() : this.showPic(this.hooks.picture?.(s.arg));
    if (s.cmd === 'result') {
      this.result = s.arg;
      return;
    }
    return this.hooks.onDo?.(s.cmd, s.arg);
  }

  showPic(url) {
    if (!url) return;
    const img = this.pic.querySelector('img');
    img.src = url;
    this.pic.classList.add('is-on');
  }

  hidePic() {
    this.pic.classList.remove('is-on');
  }

  async say(name, text) {
    this.nameEl.hidden = !name;
    this.nameEl.textContent = name;
    this.box.classList.toggle('is-narration', !name);
    this.textEl.replaceChildren();
    const plan = [];
    const st = { quake: 0, sinv: 0, size: 0, color: '', alt: false };
    let auto = false;
    let line = this.textEl;
    for (const tk of tokens(text)) {
      if (tk.t === 'text') {
        for (const ch of tk.s) {
          const span = document.createElement('span');
          span.textContent = ch;
          span.className = 'bf-ch';
          if (st.quake) span.classList.add('is-quake');
          if (st.sinv) span.classList.add('is-wave');
          if (st.alt) span.classList.add('is-alt');
          if (st.size) span.style.fontSize = `${1 + st.size * 0.28}em`;
          if (st.color) span.style.color = st.color;
          span.style.setProperty('--i', plan.length % 24);
          line.append(span);
          plan.push({ span, ch });
        }
      } else if (tk.t === 'br') {
        line.append(document.createElement('br'));
      } else if (tk.t === 'quake') st.quake = tk.n;
      else if (tk.t === 'sinv') st.sinv = tk.n;
      else if (tk.t === 'c') st.color = COLORS[tk.n] ?? '';
      else if (tk.t === 'fn') st.alt = /OMORI_GAME/i.test(tk.name);
      else if (tk.t === '{') st.size = Math.min(3, st.size + 1);
      else if (tk.t === '}') st.size = Math.max(-1, st.size - 1);
      else if (tk.t === 'com') plan.push({ act: 'shake', n: tk.n });
      else if (tk.t === '!') plan.push({ act: 'input' });
      else if (tk.t === '|') plan.push({ act: 'pause', ms: 650 });
      else if (tk.t === '.') plan.push({ act: 'pause', ms: 220 });
      else if (tk.t === '^') auto = true;
    }
    this.rush = false;
    let count = 0;
    for (const p of plan) {
      if (this.skipped) return;
      if (p.span) {
        p.span.classList.add('is-on');
        if (this.rush) continue;
        if (p.ch.trim() && count++ % 2 === 0) this.hooks.sfx?.('text');
        await wait(/[.,!?]/.test(p.ch) ? 70 : 26);
      } else if (p.act === 'pause') {
        if (!this.rush) await wait(p.ms);
      } else if (p.act === 'shake') {
        this.box.classList.remove('is-shake');
        void this.box.offsetWidth;
        this.box.classList.add('is-shake');
        this.hooks.onDo?.('shake', p.n);
      } else if (p.act === 'input') {
        this.rush = false;
        await this.input();
        this.rush = false;
      }
    }
    if (this.skipped) return;
    if (auto) return wait(400);
    await this.input();
  }

  async choose(s) {
    if (s.text) await this.sayChoice(s.text);
    if (this.skipped) return 'end';
    this.choosing = true;
    this.choiceEl.replaceChildren();
    this.at = 0;
    this.opts = s.options.map((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bf-dlg-opt';
      b.textContent = o.label;
      b.addEventListener('pointerenter', () => this.mark(i));
      b.addEventListener('click', () => this.pick(i));
      this.choiceEl.append(b);
      return { el: b, to: o.to };
    });
    this.choiceEl.hidden = false;
    this.mark(0, true);
    return new Promise((r) => (this.chosen = r));
  }

  sayChoice(text) {
    const keep = this.input;
    this.input = () => Promise.resolve();
    return this.say(this.nameEl.textContent, text).finally(() => (this.input = keep));
  }

  mark(i, quiet) {
    if (i !== this.at && !quiet) this.hooks.sfx?.('cursor');
    this.at = i;
    this.opts.forEach((o, j) => o.el.classList.toggle('is-on', j === i));
  }

  choiceKey(e) {
    const n = this.opts.length;
    if (['ArrowDown', 'ArrowRight', 's'].includes(e.key)) this.mark((this.at + 1) % n);
    else if (['ArrowUp', 'ArrowLeft', 'w'].includes(e.key)) this.mark((this.at - 1 + n) % n);
    else if (['Enter', ' ', 'z', 'Z'].includes(e.key)) this.pick(this.at);
    else if (e.key === 'Escape') this.skip();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  pick(i) {
    if (!this.choosing) return;
    this.hooks.sfx?.('select');
    this.choosing = false;
    this.choiceEl.hidden = true;
    this.chosen(this.opts[i].to);
  }
}
