const KEY = 'bf-sound-2';
const DLG_FILES = ['text'];

function noise(ctx, seconds, brown = false) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else {
        d[i] = w;
      }
    }
  }
  return buf;
}

export class Sound {
  constructor(tracks) {
    this.tracks = tracks;
    this.index = 0;
    this.ctx = null;
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    this.vol = { music: saved.music ?? 0.5, rain: saved.rain ?? 0.1 };
    this.repeat = !!saved.repeat;
    this.index = Math.min(Math.max(saved.index ?? 1, 0), tracks.length - 1);
    this.resumeAt = saved.time || 0;
    this.audio = new Audio();
    this.audio.preload = 'none';
    this.audio.src = tracks[this.index].src;
    this.audio.addEventListener('ended', () => (this.repeat ? this.restart() : this.next()));
    this.audio.addEventListener('loadedmetadata', () => {
      if (this.resumeAt && this.resumeAt < this.audio.duration - 2) this.audio.currentTime = this.resumeAt;
      this.resumeAt = 0;
    });
    let lastSave = 0;
    this.audio.addEventListener('timeupdate', () => {
      const now = Date.now();
      if (now - lastSave > 4000) {
        lastSave = now;
        this.save();
      }
    });
    this.media();
    this.listeners = new Set();
    for (const ev of ['play', 'pause', 'timeupdate', 'loadedmetadata']) {
      this.audio.addEventListener(ev, () => this.emit());
    }
  }

  on(fn) {
    this.listeners.add(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this);
  }

  save() {
    localStorage.setItem(KEY, JSON.stringify({ ...this.vol, repeat: this.repeat, index: this.index, time: this.audio.currentTime || 0 }));
  }

  media() {
    const ms = navigator.mediaSession;
    if (!ms) return;
    const handlers = {
      play: () => this.play(),
      pause: () => this.pause(),
      previoustrack: () => this.prev(),
      nexttrack: () => this.next(),
      seekto: (e) => {
        if (this.audio.duration) this.audio.currentTime = e.seekTime;
      }
    };
    for (const [k, fn] of Object.entries(handlers)) {
      try {
        ms.setActionHandler(k, fn);
      } catch {}
    }
  }

  describe() {
    const ms = navigator.mediaSession;
    if (!ms || typeof MediaMetadata === 'undefined') return;
    const t = this.tracks[this.index];
    ms.metadata = new MediaMetadata({ title: t.title, artist: t.artist || '', album: 'rain room' });
  }

  restart() {
    this.audio.currentTime = 0;
    this.play();
  }

  setRepeat(on) {
    this.repeat = on;
    this.save();
    this.emit();
  }

  async start(withSound) {
    if (!withSound || this.ctx) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.levels = new Uint8Array(this.analyser.frequencyBinCount);
    const src = ctx.createMediaElementSource(this.audio);
    src.connect(this.musicGain).connect(this.analyser).connect(this.master);
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    this.rainGain.connect(this.master);
    const white = noise(ctx, 4);
    const brown = noise(ctx, 6, true);
    const hiss = ctx.createBufferSource();
    hiss.buffer = white;
    hiss.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 500;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.06;
    hiss.connect(hp).connect(lp).connect(hissGain).connect(this.rainGain);
    const rumble = ctx.createBufferSource();
    rumble.buffer = brown;
    rumble.loop = true;
    const rlp = ctx.createBiquadFilter();
    rlp.type = 'lowpass';
    rlp.frequency.value = 420;
    const rg = ctx.createGain();
    rg.gain.value = 0.38;
    rumble.connect(rlp).connect(rg).connect(this.rainGain);
    hiss.start();
    rumble.start();
    this.white = white;
    this.brown = brown;
    this.dripAt = ctx.currentTime;
    this.dripTimer = setInterval(() => this.drips(), 120);
    this.setRain(this.vol.rain, 2.5);
    this.play();
  }

  drips() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const until = ctx.currentTime + 0.25;
    while (this.dripAt < until) {
      this.dripAt = Math.max(this.dripAt, ctx.currentTime) + 0.08 + Math.random() * 0.34;
      const s = ctx.createBufferSource();
      s.buffer = this.white;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400 + Math.random() * 2600;
      bp.Q.value = 6 + Math.random() * 8;
      const g = ctx.createGain();
      const peak = 0.02 + Math.random() * 0.06;
      g.gain.setValueAtTime(0, this.dripAt);
      g.gain.linearRampToValueAtTime(peak, this.dripAt + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, this.dripAt + 0.05 + Math.random() * 0.05);
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.random() * 1.6 - 0.8;
      s.connect(bp).connect(g).connect(pan).connect(this.rainGain);
      s.start(this.dripAt, Math.random() * 3, 0.12);
    }
  }

  thunder() {
    const ctx = this.ctx;
    if (!ctx) return;
    const at = ctx.currentTime + 0.6 + Math.random() * 1.8;
    const s = ctx.createBufferSource();
    s.buffer = this.brown;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, at);
    lp.frequency.exponentialRampToValueAtTime(90, at + 5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(1.4, at + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, at + 5.5);
    s.connect(lp).connect(g).connect(this.rainGain);
    s.start(at, Math.random() * 0.5, 5.8);
  }

  purr() {
    const ctx = this.ctx;
    if (!ctx) return;
    const at = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.brown;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const am = ctx.createGain();
    am.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 24;
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(am.gain);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(1.6, at + 0.3);
    g.gain.linearRampToValueAtTime(0, at + 1.8);
    s.connect(lp).connect(am).connect(g).connect(this.master);
    s.start(at, Math.random(), 2);
    lfo.start(at);
    lfo.stop(at + 2);
  }

  sfx(name, volume = 0.35) {
    const a = new Audio(`/assets/audio/sfx/${name}`);
    a.volume = volume;
    a.play().catch(() => {});
  }

  dlg(name) {
    const ctx = this.ctx;
    if (!ctx) return;
    this.dlgBufs = this.dlgBufs || {};
    const b = this.dlgBufs[name];
    if (b === undefined && DLG_FILES.includes(name)) {
      this.dlgBufs[name] = null;
      fetch(`/personal/boyfriend/assets/audio/sfx/omori/${name}.ogg`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((a) => ctx.decodeAudioData(a))
        .then((buf) => (this.dlgBufs[name] = buf))
        .catch(() => (this.dlgBufs[name] = false));
    }
    const at = ctx.currentTime;
    const out = ctx.createGain();
    out.connect(this.master);
    if (b) {
      const s = ctx.createBufferSource();
      s.buffer = b;
      if (name === 'text') s.playbackRate.value = 0.96 + Math.random() * 0.08;
      out.gain.value = name === 'text' ? 0.35 : 0.5;
      s.connect(out);
      s.start(at);
      return;
    }
    const tone = { text: [620, 0.028, 0.035], next: [880, 0.06, 0.04], open: [520, 0.12, 0.04], cursor: [760, 0.04, 0.035], select: [990, 0.09, 0.045] }[name];
    if (!tone) return;
    const [f, len, vol] = tone;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(f * (name === 'text' ? 0.97 + Math.random() * 0.06 : 1), at);
    if (name === 'open') o.frequency.exponentialRampToValueAtTime(f * 1.6, at + len);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    out.gain.setValueAtTime(vol, at);
    out.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(lp).connect(out);
    o.start(at);
    o.stop(at + len + 0.02);
  }

  duck(on) {
    this.ducked = on;
    if (this.ctx && !this.audio.paused) this.fade(this.musicGain.gain, this.vol.music * (on ? 0.45 : 1), 0.8);
  }

  level() {
    if (!this.analyser || this.audio.paused) return 0;
    this.analyser.getByteFrequencyData(this.levels);
    let sum = 0;
    for (let i = 0; i < 8; i++) sum += this.levels[i];
    return sum / (8 * 255);
  }

  bars(out) {
    if (!this.analyser) return out.fill(0);
    this.analyser.getByteFrequencyData(this.levels);
    for (let i = 0; i < out.length; i++) out[i] = this.audio.paused ? 0 : this.levels[i + 1] / 255;
    return out;
  }

  fade(param, value, seconds) {
    const t = this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(value, t + seconds);
  }

  setRain(v, seconds = 0.2) {
    this.vol.rain = v;
    this.save();
    if (this.ctx) this.fade(this.rainGain.gain, v * 0.9, seconds);
  }

  setMusic(v) {
    this.vol.music = v;
    this.save();
    if (this.ctx && !this.audio.paused) this.fade(this.musicGain.gain, v * (this.ducked ? 0.45 : 1), 0.2);
  }

  async play() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    try {
      await this.audio.play();
      this.describe();
      this.fade(this.musicGain.gain, this.vol.music * (this.ducked ? 0.45 : 1), 1.5);
    } catch {
      this.emit();
    }
  }

  pause() {
    if (!this.ctx) return;
    this.fade(this.musicGain.gain, 0, 0.4);
    setTimeout(() => this.audio.pause(), 420);
  }

  toggle() {
    if (!this.ctx) return false;
    if (this.audio.paused) this.play();
    else this.pause();
    return true;
  }

  select(i) {
    this.index = (i + this.tracks.length) % this.tracks.length;
    this.resumeAt = 0;
    this.save();
    if (!this.ctx) {
      this.audio.src = this.tracks[this.index].src;
      this.emit();
      return;
    }
    this.fade(this.musicGain.gain, 0, 0.5);
    setTimeout(() => {
      this.audio.src = this.tracks[this.index].src;
      this.play();
    }, 520);
  }

  next() {
    this.select(this.index + 1);
  }

  prev() {
    if (this.audio.currentTime > 4) return this.restart();
    this.select(this.index - 1);
  }

  seek(r) {
    if (this.audio.duration) this.audio.currentTime = r * this.audio.duration;
  }
}
