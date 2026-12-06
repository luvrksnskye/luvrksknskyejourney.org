import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as G from './glsl.js?v=4';

const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.177.0/examples/jsm/libs/draco/gltf/';

export const SPOTS = {
  books: { center: [-0.12, 0.8, 0.48], cam: [-0.4, 1.3, -0.34], look: [-0.12, 0.84, 0.5] },
  boxes: { center: [0.06, 0.9, 0.84], cam: [-0.16, 1.4, -0.06], look: [0.06, 0.94, 0.8] },
  plant: { center: [0.42, 1.02, 0.66], cam: [0.14, 1.4, -0.24], look: [0.4, 1.04, 0.64] },
  computer: { center: [0.12, 0.96, 0.54], cam: [-0.08, 1.28, -0.5], look: [0.12, 1.0, 0.58] },
  cat: { center: [0.08, 1.19, 0.57], cam: [-0.08, 1.44, -0.2], look: [0.08, 1.17, 0.57] },
  window: { center: [0.04, 1.79, 1.0], cam: [0.04, 1.7, -0.55], look: [0.04, 1.76, 1.0] }
};

const HOME = { cam: [-0.8, 2.1, -3.65], look: [0.02, 1.05, 0.3] };
const AWAY = { cam: [-2.6, 3.4, -7.6], look: [0.1, 1.0, 0.4] };
const ROOM_BOX = { min: [-1.08, -0.3, -1.05], max: [1.08, 2.75, 1.2] };
const WIN_MIN = new THREE.Vector2(-0.375, 1.375);
const WIN_MAX = new THREE.Vector2(0.45, 2.2);
const WIN_Z = 1.0;
const GLASS = { x0: -0.62, x1: 0.7, y0: 1.2, y1: 2.38, z: 1.08 };
const FAIRY_A = new THREE.Vector3(0.6, 2.27, 0.9);
const FAIRY_B = new THREE.Vector3(-0.52, 2.27, 0.9);
const LAMP_POS = new THREE.Vector3(0.06, 2.12, -0.36);
const SHELL = { x0: -1.1, x1: 1.1, z0: -0.93, z1: 1.04, h: 2.6 };
const GLOW_POS = new THREE.Vector3(0.12, 1.02, 0.42);

const ease = (a, b, k) => a + (b - a) * k;
const raw = (hex) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);

export class Room {
  constructor(canvas, hooks = {}) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x15142a, 1);
    this.lite = matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
    this.dpr = Math.min(devicePixelRatio || 1, 1.75);
    this.renderer.setPixelRatio(this.dpr);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 30);
    this.camPos = new THREE.Vector3(...(this.still ? HOME : AWAY).cam);
    this.camLook = new THREE.Vector3(...(this.still ? HOME : AWAY).look);
    this.pace = 0.0015;
    this.goalPos = this.camPos.clone();
    this.velPos = new THREE.Vector3();
    this.velLook = new THREE.Vector3();
    this.drift = new THREE.Vector2(0, 0);
    this.goalLook = this.camLook.clone();
    this.pointer = new THREE.Vector2(0, 0);
    this.parallax = new THREE.Vector2(0, 0);
    this.ray = new THREE.Raycaster();
    this.ray.params.Line.threshold = 0.004;
    this.hover = null;
    this.focused = null;
    this.timeScale = this.still ? 0 : 1;
    this.day = 0;
    this.dayGoal = 0;
    this.flash = 0;
    this.nextFlash = 18 + Math.random() * 20;
    this.purr = 0;
    this.level = 0;
    this.u = {
      uTime: { value: 0 },
      uDay: { value: 0 },
      uFlash: { value: 0 },
      uGlow: { value: 0.35 },
      uFairy: { value: 1 },
      uGlowPos: { value: GLOW_POS },
      uLampPos: { value: LAMP_POS },
      uLamp: { value: 0.55 },
      uFairyA: { value: FAIRY_A },
      uFairyB: { value: FAIRY_B },
      uWinMin: { value: WIN_MIN },
      uWinMax: { value: WIN_MAX },
      uWinZ: { value: WIN_Z }
    };
    this.spotMeshes = new Map(Object.keys(SPOTS).map((k) => [k, []]));
    this.spotHover = new Map(Object.keys(SPOTS).map((k) => [k, { value: 0 }]));
    this.proxies = [];
    this.things = [];
    this.frames = [];
    this.running = false;
    this.resize();
    addEventListener('resize', () => this.resize());
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerleave', () => this.setHover(null));
    canvas.addEventListener('click', (e) => this.click(e));
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
  }

  async load(url) {
    const draco = new DRACOLoader().setDecoderPath(DRACO);
    const loader = new GLTFLoader().setDRACOLoader(draco);
    const gltf = await loader.loadAsync(url, (e) => {
      if (e.total) this.hooks.onProgress?.(e.loaded / e.total);
    });
    this.build(gltf.scene);
    this.addSky();
    this.addWater();
    this.addRain();
    this.addFloor();
    this.addCeiling();
    this.addFurniture();
    this.addGlass();
    this.addShaft();
    this.addFairy();
    this.addMotes();
    this.makeProxies();
    this.setupPost();
    draco.dispose();
  }

  patch(src, opts = {}) {
    const m = new THREE.MeshBasicMaterial({
      map: src.map || null,
      color: src.color ? src.color.clone() : new THREE.Color(1, 1, 1),
      vertexColors: !!src.vertexColors,
      transparent: !!src.transparent,
      opacity: src.opacity ?? 1,
      alphaTest: src.alphaTest || 0,
      side: opts.side ?? src.side
    });
    if (src.map) m.map.anisotropy = 4;
    m.name = src.name;
    if (opts.strokes) m.defines = { ...(m.defines || {}), BF_STROKES: '' };
    if (opts.planks) m.defines = { ...(m.defines || {}), BF_PLANKS: '' };
    if (opts.stars) m.defines = { ...(m.defines || {}), BF_STARS: '' };
    const local = { uHover: opts.hover || { value: 0 }, uSway: { value: opts.sway ? 1 : 0 } };
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.u, local);
      shader.vertexShader = G.roomVertHead + shader.vertexShader.replace('#include <project_vertex>', G.roomVertBody);
      shader.fragmentShader = G.roomFragHead + shader.fragmentShader.replace('#include <opaque_fragment>', G.roomFragBody);
    };
    m.customProgramCacheKey = () => 'bf-room';
    return m;
  }

  sheet(map, frag, spot, glow) {
    if (map) map.anisotropy = 4;
    return new THREE.ShaderMaterial({
      vertexShader: G.leafVert,
      fragmentShader: frag,
      uniforms: {
        uMap: { value: map },
        uTime: this.u.uTime,
        uDay: this.u.uDay,
        uFlash: this.u.uFlash,
        uGlow: this.u.uGlow,
        uHover: this.spotHover.get(spot),
        uDark: { value: raw(0x3a8070) },
        uMid: { value: raw(0x6fc29f) },
        uLight: { value: raw(0xc8f2d4) }
      },
      side: THREE.DoubleSide,
      transparent: glow,
      depthWrite: !glow,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending
    });
  }

  addSky() {
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: G.skyVert,
      fragmentShader: G.skyFrag,
      uniforms: { uTime: this.u.uTime, uDay: this.u.uDay, uFlash: this.u.uFlash },
      side: THREE.BackSide,
      depthWrite: false
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 48, 24), this.skyMat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.scene.add(sky);
  }

  addWater() {
    const geo = new THREE.CircleGeometry(8, 64).rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: G.waterVert,
      fragmentShader: G.waterFrag,
      uniforms: { uTime: this.u.uTime, uDay: this.u.uDay, uFlash: this.u.uFlash, uGlow: this.u.uGlow },
      transparent: true,
      depthWrite: false
    }));
    water.position.y = -0.42;
    water.renderOrder = -5;
    this.scene.add(water);
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.25, 0.22, 2.05),
      this.patch(new THREE.MeshBasicMaterial({ color: new THREE.Color('#6d5fa6') }), { strokes: true, side: THREE.FrontSide })
    );
    base.position.set(0, -0.112, 0.06);
    base.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(base.geometry),
      new THREE.LineBasicMaterial({ color: 0x2b2550, transparent: true, opacity: 0.8 })
    ));
    this.scene.add(base);
  }

  addRain() {
    const n = this.lite ? 380 : 760;
    const pos = [];
    const seeds = [];
    const tails = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.6 + Math.sqrt(Math.random()) * 6.5;
      const x = Math.cos(a) * r;
      const z = 0.3 + Math.sin(a) * r;
      const y = Math.random() * 8;
      const s = Math.random();
      pos.push(x, y, z, x, y, z);
      seeds.push(s, s);
      tails.push(0, 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    geo.setAttribute('aTail', new THREE.Float32BufferAttribute(tails, 1));
    const rain = new THREE.LineSegments(geo, new THREE.ShaderMaterial({
      vertexShader: G.rainVert,
      fragmentShader: G.rainFrag,
      uniforms: {
        uTime: this.u.uTime,
        uDay: this.u.uDay,
        uFlash: this.u.uFlash,
        uBoxMin: { value: new THREE.Vector3(...ROOM_BOX.min) },
        uBoxMax: { value: new THREE.Vector3(...ROOM_BOX.max) }
      },
      transparent: true,
      depthWrite: false
    }));
    rain.frustumCulled = false;
    this.scene.add(rain);
  }

  setupPost() {
    if (this.lite) return;
    const w = innerWidth;
    const h = innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(w, h);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.3, 0.55, 0.84);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.finish = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uTime: this.u.uTime, uFlash: this.u.uFlash, uAspect: { value: w / h } },
      vertexShader: G.finishVert,
      fragmentShader: G.finishFrag
    });
    this.composer.addPass(this.finish);
  }

  intro() {
    if (this.still) return;
    this.pace = 0.12;
    this.goalPos.set(...HOME.cam);
    this.goalLook.set(...HOME.look);
    this.wake();
  }

  nearestSpot(point) {
    let best = null;
    let dist = Infinity;
    for (const key of ['books', 'boxes', 'plant', 'computer']) {
      const d = point.distanceTo(new THREE.Vector3(...SPOTS[key].center));
      if (d < dist) {
        dist = d;
        best = key;
      }
    }
    return best;
  }

  build(root) {
    root.updateMatrixWorld(true);
    const cache = new Map();
    const meshes = [];
    root.traverse((o) => {
      if (o.isMesh) meshes.push(o);
    });
    const box = new THREE.Box3();
    const center = new THREE.Vector3();
    for (const mesh of meshes) {
      const name = mesh.name || '';
      const src = mesh.material;
      if (name.startsWith('room')) {
        mesh.material = this.patch(src, { side: THREE.DoubleSide });
        continue;
      }
      if (name === 'desk') {
        mesh.material = this.patch(src, { strokes: true });
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(mesh.geometry, 30),
          new THREE.LineBasicMaterial({ color: 0x6f72c4, transparent: true, opacity: 0.75 })
        );
        mesh.add(edges);
        continue;
      }
      if (name.startsWith('leaf_') && src.name === 'transparent sheet') {
        this.leafMat = this.leafMat || this.sheet(src.map, G.leafFrag, 'plant', false);
        mesh.material = this.leafMat;
        this.spotMeshes.get('plant').push(mesh);
        continue;
      }
      if (name.startsWith('holo_') || src.name === 'transparent sheet') {
        this.holoMat = this.holoMat || this.sheet(src.map, G.holoFrag, 'computer', true);
        mesh.material = this.holoMat;
        mesh.renderOrder = 2;
        this.spotMeshes.get('computer').push(mesh);
        continue;
      }
      const isCat = name.startsWith('cat_') || mesh.parent?.name === 'cat';
      if (isCat && src.name === 'cat') {
        this.ghost = this.ghost || new THREE.ShaderMaterial({
          vertexShader: G.ghostVert,
          fragmentShader: G.ghostFrag,
          uniforms: { uTime: this.u.uTime, uHover: this.spotHover.get('cat'), uPurr: { value: 0 } },
          transparent: true,
          depthWrite: false
        });
        mesh.material = this.ghost;
        this.spotMeshes.get('cat').push(mesh);
        continue;
      }
      box.setFromObject(mesh).getCenter(center);
      const spot = isCat ? 'cat' : name.includes('stars') ? null : this.nearestSpot(center);
      const plant = /leaf|Cylinder0(07|08|09|10|23)|Cube01[2-8]/.test(name);
      const key = `${spot}|${src.uuid}|${plant}`;
      if (!cache.has(key)) {
        cache.set(key, this.patch(src, {
          hover: spot ? this.spotHover.get(spot) : undefined,
          sway: plant,
          stars: src.name === 'stars'
        }));
      }
      mesh.material = cache.get(key);
      if (spot) {
        this.spotMeshes.get(spot).push(mesh);
        mesh.userData.baseY = mesh.position.y;
      }
    }
    this.cat = root.getObjectByName('cat');
    if (this.cat) this.cat.userData.base = this.cat.position.clone();
    this.scene.add(root);
    this.root = root;
  }

  tone(hex, opts = {}) {
    this.tones = this.tones || new Map();
    const key = `${hex}|${opts.planks ? 1 : 0}|${opts.both ? 1 : 0}`;
    if (!this.tones.has(key)) {
      this.tones.set(key, this.patch(new THREE.MeshBasicMaterial({ color: new THREE.Color(hex) }), { side: opts.both ? THREE.DoubleSide : THREE.FrontSide, planks: opts.planks }));
    }
    return this.tones.get(key);
  }

  block(parent, size, pos, hex, opts = {}) {
    const geo = opts.geo || new THREE.BoxGeometry(...size);
    const mesh = new THREE.Mesh(geo, this.tone(hex, opts));
    mesh.position.set(...pos);
    if (opts.rot) mesh.rotation.set(...opts.rot);
    if (opts.ink !== false) {
      this.ink = this.ink || new THREE.LineBasicMaterial({ color: 0x2b2550, transparent: true, opacity: 0.7 });
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), this.ink));
    }
    parent.add(mesh);
    return mesh;
  }

  addFloor() {
    const S = SHELL;
    this.walls = { right: S.x0 + 0.1, left: S.x1 - 0.12, back: S.z1 - 0.08 };
    const g = new THREE.Group();
    this.scene.add(g);
    const w = S.x1 - S.x0;
    const d = S.z1 - S.z0;
    const cx = (S.x0 + S.x1) / 2;
    const cz = (S.z0 + S.z1) / 2;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), this.tone('#c7a48f', { planks: true }));
    floor.position.set(cx, 0.002, cz);
    g.add(floor);
    const wallHex = '#bcaed8';
    const t = 0.04;
    this.block(g, [t, S.h, d], [S.x0 - t / 2, S.h / 2, cz], wallHex, { ink: false });
    this.block(g, [t, S.h, d], [S.x1 + t / 2, S.h / 2, cz], wallHex, { ink: false });
    const bz = S.z1 + t / 2;
    const wx0 = WIN_MIN.x;
    const wx1 = WIN_MAX.x;
    this.block(g, [wx0 - S.x0 + t, S.h, t], [(S.x0 - t + wx0) / 2, S.h / 2, bz], wallHex, { ink: false });
    this.block(g, [S.x1 + t - wx1, S.h, t], [(wx1 + S.x1 + t) / 2, S.h / 2, bz], wallHex, { ink: false });
    this.block(g, [wx1 - wx0, WIN_MIN.y, t], [(wx0 + wx1) / 2, WIN_MIN.y / 2, bz], wallHex, { ink: false });
    this.block(g, [wx1 - wx0, S.h - WIN_MAX.y, t], [(wx0 + wx1) / 2, (S.h + WIN_MAX.y) / 2, bz], wallHex, { ink: false });
    const trim = '#ece4f4';
    this.block(g, [0.025, 0.07, d], [S.x0 + 0.0125, 0.035, cz], trim);
    this.block(g, [0.025, 0.07, d], [S.x1 - 0.0125, 0.035, cz], trim);
    this.block(g, [w, 0.07, 0.025], [cx, 0.035, S.z1 - 0.0125], trim);
    this.block(g, [0.9, 0.012, 0.62], [0.06, 0.008, -0.36], '#efc3d1');
    for (const dz of [-0.24, 0.24]) this.block(g, [0.9, 0.014, 0.05], [0.06, 0.009, -0.36 + dz], '#c9bdf0', { ink: false });
  }

  addCeiling() {
    const S = SHELL;
    const g = new THREE.Group();
    this.scene.add(g);
    const w = S.x1 - S.x0 + 0.08;
    const d = S.z1 - S.z0 + 0.04;
    const cx = (S.x0 + S.x1) / 2;
    this.block(g, [w, 0.1, d], [cx, S.h + 0.05, S.z0 + d / 2], '#7a6cb0');
    for (const z of [-0.62, -0.05, 0.52]) this.block(g, [S.x1 - S.x0, 0.06, 0.08], [cx, S.h - 0.03, z], '#b9958a');
    this.block(g, [S.x1 - S.x0, 0.05, 0.03], [cx, S.h - 0.025, S.z1 - 0.015], '#ece4f4');
    const string = (x, z, y0, y1) => {
      g.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y0, z), new THREE.Vector3(x, y1, z)]),
        this.thread || (this.thread = new THREE.LineBasicMaterial({ color: 0x3d3566, transparent: true, opacity: 0.8 }))
      ));
    };
    this.swayers = [];
    const r1 = 0.15;
    const r2 = 0.125;
    const off = 0.075;
    const xi = (r1 * r1 - r2 * r2 + off * off) / (2 * off);
    const yi = Math.sqrt(r1 * r1 - xi * xi);
    const ao = Math.atan2(yi, xi);
    const ai = Math.atan2(yi, xi - off);
    const moonShape = new THREE.Shape();
    moonShape.absarc(0, 0, r1, ao, Math.PI * 2 - ao, false);
    moonShape.absarc(off, 0, r2, -ai, ai, true);
    const moonGeo = new THREE.ExtrudeGeometry(moonShape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 28 });
    moonGeo.center();
    this.lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1c9') });
    const moon = new THREE.Group();
    moon.position.copy(LAMP_POS);
    const moonMesh = new THREE.Mesh(moonGeo, this.lampMat);
    moonMesh.rotation.z = -0.35;
    moonMesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(moonGeo, 40), new THREE.LineBasicMaterial({ color: 0xd9a98f })));
    moon.add(moonMesh);
    g.add(moon);
    string(LAMP_POS.x - 0.02, LAMP_POS.z, S.h - 0.03, LAMP_POS.y + 0.13);
    this.swayers.push({ obj: moon, amp: 0.06, speed: 0.5, phase: 0 });
    this.moon = moon;
    this.thing(moon, 'moon');
    const starShape = new THREE.Shape();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 0.4 : 1;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.25, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
    starGeo.center();
    const starEdges = new THREE.EdgesGeometry(starGeo, 40);
    const starMats = ['#ffe7a3', '#ffd0dd', '#e3dcff'].map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c) }));
    const starInk = new THREE.LineBasicMaterial({ color: 0xc9a36f, transparent: true, opacity: 0.8 });
    const stars = [[-0.55, 1.95, -0.5, 0.05], [-0.25, 2.25, -0.75, 0.04], [0.42, 2.0, -0.62, 0.05], [0.72, 2.22, -0.3, 0.035], [-0.75, 2.12, 0.1, 0.04], [0.62, 1.82, 0.05, 0.035], [-0.05, 1.86, -0.72, 0.03], [0.25, 2.3, 0.2, 0.03]];
    stars.forEach(([x, y, z, s], i) => {
      const star = new THREE.Group();
      star.position.set(x, y, z);
      const m = new THREE.Mesh(starGeo, starMats[i % 3]);
      m.scale.setScalar(s);
      m.add(new THREE.LineSegments(starEdges, starInk));
      star.add(m);
      g.add(star);
      string(x, z, S.h - 0.03, y + s);
      this.swayers.push({ obj: star, amp: 0.25, speed: 0.6 + (i % 4) * 0.15, phase: i * 1.7, spin: true });
      this.thing(star, 'star');
    });
  }

  leaf(parent, len, wid, hex, yaw, tilt, y = 0, roll = 0) {
    const key = `${len.toFixed(2)}|${wid.toFixed(2)}`;
    this.leafGeos = this.leafGeos || new Map();
    if (!this.leafGeos.has(key)) {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(wid, len * 0.42, 0, len);
      s.quadraticCurveTo(-wid, len * 0.42, 0, 0);
      const geo = new THREE.ShapeGeometry(s, 8);
      this.leafGeos.set(key, [geo, new THREE.EdgesGeometry(geo, 1)]);
    }
    const [geo, edges] = this.leafGeos.get(key);
    const pivot = new THREE.Group();
    pivot.position.y = y;
    pivot.rotation.y = yaw;
    const m = new THREE.Mesh(geo, this.tone(hex, { both: true }));
    m.rotation.x = tilt;
    m.rotation.y = roll;
    this.ink = this.ink || new THREE.LineBasicMaterial({ color: 0x2b2550, transparent: true, opacity: 0.7 });
    m.add(new THREE.LineSegments(edges, this.ink));
    pivot.add(m);
    parent.add(pivot);
    return pivot;
  }

  plant(parent, pos, kind, scale = 1) {
    const p = new THREE.Group();
    p.position.set(...pos);
    p.scale.setScalar(scale);
    parent.add(p);
    const greens = ['#6fb894', '#86c9a6', '#5aa383', '#9ad6b3'];
    if (kind === 'big') {
      this.block(p, null, [0, 0.12, 0], '#f2b6c9', { geo: new THREE.CylinderGeometry(0.14, 0.11, 0.24, 20) });
      this.block(p, null, [0, 0.245, 0], '#e9a1b8', { geo: new THREE.CylinderGeometry(0.15, 0.15, 0.03, 20) });
      for (let i = 0; i < 11; i++) {
        const yaw = i * 2.4;
        const len = 0.3 + (i % 3) * 0.08;
        this.leaf(p, len, 0.09 + (i % 2) * 0.03, greens[i % 4], yaw, -0.25 - (i % 4) * 0.18, 0.25);
      }
    } else if (kind === 'tall') {
      this.block(p, null, [0, 0.1, 0], '#cbbcf6', { geo: new THREE.CylinderGeometry(0.1, 0.085, 0.2, 18) });
      for (let i = 0; i < 9; i++) {
        this.leaf(p, 0.42 + (i % 3) * 0.12, 0.035, greens[(i + 1) % 4], i * 0.7, -0.08 - (i % 3) * 0.1, 0.2, 0.4);
      }
    } else if (kind === 'bush') {
      this.block(p, null, [0, 0.09, 0], '#b4e3df', { geo: new THREE.CylinderGeometry(0.11, 0.09, 0.18, 18) });
      for (let i = 0; i < 14; i++) {
        this.leaf(p, 0.16 + (i % 3) * 0.04, 0.07, greens[i % 4], i * 1.9, -0.5 - (i % 3) * 0.3, 0.18);
      }
    } else if (kind === 'small') {
      this.block(p, null, [0, 0.045, 0], '#f7dca3', { geo: new THREE.CylinderGeometry(0.05, 0.04, 0.09, 14) });
      for (let i = 0; i < 7; i++) this.leaf(p, 0.08 + (i % 2) * 0.03, 0.035, greens[i % 4], i * 0.9, -0.35 - (i % 2) * 0.4, 0.09);
    } else if (kind === 'hang') {
      this.block(p, null, [0, 0, 0], '#f2b6c9', { geo: new THREE.CylinderGeometry(0.09, 0.06, 0.12, 16) });
      for (let i = 0; i < 8; i++) this.leaf(p, 0.11, 0.05, greens[i % 4], i * 0.8, -0.9, 0.05);
      for (let v = 0; v < 5; v++) {
        const a = v * 1.25;
        const vine = new THREE.Group();
        vine.position.set(Math.cos(a) * 0.08, -0.02, Math.sin(a) * 0.08);
        p.add(vine);
        const n = 4 + (v % 3);
        for (let j = 0; j < n; j++) this.leaf(vine, 0.06, 0.035, greens[(v + j) % 4], a + j * 1.3, Math.PI - 0.6, -j * 0.075);
      }
    }
    this.swayers.push({ obj: p, amp: kind === 'hang' ? 0.05 : 0.02, speed: 0.7, phase: pos[0] * 3, base: p.rotation.clone() });
    this.thing(p, { big: 'bigplant', tall: 'tallplant', bush: 'bush', small: 'smallplant', hang: 'hanging' }[kind]);
    return p;
  }

  addFurniture() {
    const g = new THREE.Group();
    this.scene.add(g);
    const S = SHELL;
    this.plant(g, [S.x1 - 0.24, 0, S.z0 + 0.3], 'big', 1.15);
    this.plant(g, [S.x1 - 0.18, 0, S.z0 + 0.72], 'small', 1.2);
    this.plant(g, [S.x0 + 0.22, 0, S.z0 + 0.32], 'tall', 1.1);
    this.plant(g, [-0.7, 0, 0.02], 'bush', 1.15);
    this.plant(g, [S.x0 + 0.55, 0, S.z0 + 0.2], 'small', 1);
    this.plant(g, [-0.5, 0.72, 0.8], 'small', 0.9);
    const hang = this.plant(g, [0.62, 2.12, -0.1], 'hang', 1.1);
    const hp = hang.position;
    g.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(hp.x, S.h - 0.03, hp.z), new THREE.Vector3(hp.x, hp.y + 0.06, hp.z)]),
      this.thread
    ));
    this.thing(this.block(g, null, [0.06, 0.035, -0.36], '#b4e3df', { geo: new THREE.CylinderGeometry(0.15, 0.15, 0.06, 24) }), 'cushion');
    this.thing(this.block(g, null, [0.38, 0.035, -0.5], '#f7d2b6', { geo: new THREE.CylinderGeometry(0.13, 0.13, 0.06, 24) }), 'cushion');
    this.photoWall = new THREE.Group();
    g.add(this.photoWall);
  }

  addPhotos(urls) {
    if (!this.photoWall) return;
    const loader = new THREE.TextureLoader();
    const x = 0.885;
    const s = 0.2;
    const spots = [[-0.34, 1.62], [-0.08, 1.62], [-0.34, 1.35], [-0.08, 1.35]];
    urls.slice(0, spots.length).forEach((url, i) => {
      const [z, y] = spots[i];
      const frame = this.block(this.photoWall, [0.02, s + 0.04, s + 0.04], [x, y, z], '#f6f0e8');
      this.thing(frame, 'photo' + i);
      loader.load(url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const a = tex.image.width / tex.image.height;
        if (a > 1) {
          tex.repeat.set(1 / a, 1);
          tex.offset.set((1 - 1 / a) / 2, 0);
        } else {
          tex.repeat.set(1, a);
          tex.offset.set(0, (1 - a) / 2);
        }
        const pic = new THREE.Mesh(new THREE.PlaneGeometry(s, s), this.patch(new THREE.MeshBasicMaterial({ map: tex }), { side: THREE.FrontSide }));
        pic.rotation.y = -Math.PI / 2;
        pic.position.x = -0.0115;
        frame.add(pic);
      });
    });
  }

  addGlass() {
    const w = GLASS.x1 - GLASS.x0;
    const h = GLASS.y1 - GLASS.y0;
    const fog = document.createElement('canvas');
    fog.width = 512;
    fog.height = Math.round(512 * h / w);
    this.fog = fog;
    this.fogCtx = fog.getContext('2d');
    this.fogCtx.fillStyle = '#fff';
    this.fogCtx.fillRect(0, 0, fog.width, fog.height);
    this.fogTex = new THREE.CanvasTexture(fog);
    this.fogTex.colorSpace = THREE.NoColorSpace;
    this.glassMat = new THREE.ShaderMaterial({
      vertexShader: G.glassVert,
      fragmentShader: G.glassFrag,
      uniforms: {
        uTime: this.u.uTime,
        uDay: this.u.uDay,
        uFlash: this.u.uFlash,
        uFogAmt: { value: 1.0 },
        uAspect: { value: w / h },
        uFog: { value: this.fogTex }
      }
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.glassMat);
    glass.rotation.y = Math.PI;
    glass.position.set((GLASS.x0 + GLASS.x1) / 2, (GLASS.y0 + GLASS.y1) / 2, GLASS.z);
    this.scene.add(glass);
    this.glass = glass;
    this.winUv = {
      u0: (GLASS.x1 - WIN_MAX.x) / w,
      u1: (GLASS.x1 - WIN_MIN.x) / w,
      v0: (WIN_MIN.y - GLASS.y0) / h,
      v1: (WIN_MAX.y - GLASS.y0) / h
    };
  }

  writeOnGlass(text) {
    this.message = text;
    this.drawMessage(1);
  }

  drawMessage(alpha) {
    if (!this.message) return;
    const c = this.fogCtx;
    const { u0, u1, v0, v1 } = this.winUv;
    const cx = ((u0 + u1) / 2) * this.fog.width;
    const cy = (1 - (v0 + v1) / 2) * this.fog.height;
    const size = (u1 - u0) * this.fog.width * 0.13;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = '#000';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 ${size}px Gaegu, cursive`;
    c.translate(cx, cy);
    c.rotate(-0.05);
    c.fillText(this.message, 0, -size * 0.2);
    c.font = `700 ${size * 1.2}px Gaegu, cursive`;
    c.fillText('♡', 0, size * 0.95);
    c.restore();
  }

  wipe(uv) {
    const c = this.fogCtx;
    const x = uv.x * this.fog.width;
    const y = (1 - uv.y) * this.fog.height;
    const r = this.fog.width * 0.035;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    this.fogTex.needsUpdate = true;
  }

  regrowFog(dt) {
    this.fogTimer = (this.fogTimer || 0) + dt;
    if (this.fogTimer < 0.12) return;
    this.fogTimer = 0;
    const c = this.fogCtx;
    c.fillStyle = 'rgba(255,255,255,0.012)';
    c.fillRect(0, 0, this.fog.width, this.fog.height);
    this.drawMessage(0.03);
    this.fogTex.needsUpdate = true;
  }

  addShaft() {
    const dir = new THREE.Vector3(-0.16, -0.58, -1).normalize().multiplyScalar(1.7);
    const z = WIN_Z - 0.02;
    const c = [
      new THREE.Vector3(WIN_MIN.x, WIN_MIN.y, z),
      new THREE.Vector3(WIN_MAX.x, WIN_MIN.y, z),
      new THREE.Vector3(WIN_MAX.x, WIN_MAX.y, z),
      new THREE.Vector3(WIN_MIN.x, WIN_MAX.y, z)
    ];
    const pos = [];
    const uv = [];
    for (let i = 0; i < 4; i++) {
      const a = c[i];
      const b = c[(i + 1) % 4];
      const a2 = a.clone().add(dir);
      const b2 = b.clone().add(dir);
      const u0 = i / 4;
      const u1 = (i + 1) / 4;
      pos.push(...a.toArray(), ...b.toArray(), ...b2.toArray(), ...a.toArray(), ...b2.toArray(), ...a2.toArray());
      uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const shaft = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: G.shaftVert,
      fragmentShader: G.shaftFrag,
      uniforms: { uTime: this.u.uTime, uDay: this.u.uDay, uFlash: this.u.uFlash },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    }));
    shaft.renderOrder = 3;
    this.scene.add(shaft);
  }

  addFairy() {
    const n = 18;
    const pts = [];
    const seeds = [];
    const line = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const p = FAIRY_A.clone().lerp(FAIRY_B, t);
      p.y -= Math.sin(t * Math.PI) * 0.1;
      line.push(p);
    }
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const p = FAIRY_A.clone().lerp(FAIRY_B, t);
      p.y -= Math.sin(t * Math.PI) * 0.1 + 0.012;
      pts.push(p.x, p.y, p.z);
      seeds.push(Math.random());
    }
    const wire = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(line),
      new THREE.LineBasicMaterial({ color: 0x3d3566, transparent: true, opacity: 0.8 })
    );
    this.scene.add(wire);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    this.bulbU = { uTime: this.u.uTime, uPx: { value: 1000 }, uOn: { value: 1 } };
    const bulbs = new THREE.Points(geo, new THREE.ShaderMaterial({
      vertexShader: G.bulbVert,
      fragmentShader: G.bulbFrag,
      uniforms: this.bulbU,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    this.scene.add(bulbs);
  }

  addMotes() {
    const n = 140;
    const pos = [];
    const seeds = [];
    for (let i = 0; i < n; i++) {
      pos.push(-0.9 + Math.random() * 1.9, 0.3 + Math.random() * 2.1, -0.8 + Math.random() * 1.7);
      seeds.push(Math.random());
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    this.moteU = { uTime: this.u.uTime, uPx: { value: 1000 }, uColor: { value: raw(0xffd9ec) } };
    this.scene.add(new THREE.Points(geo, new THREE.ShaderMaterial({
      vertexShader: G.moteVert,
      fragmentShader: G.moteFrag,
      uniforms: this.moteU,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })));
  }

  makeProxies() {
    const hidden = new THREE.MeshBasicMaterial({ visible: false });
    for (const [spot, meshes] of this.spotMeshes) {
      if (!meshes.length) continue;
      const b = new THREE.Box3();
      for (const m of meshes) b.expandByObject(m);
      if (spot === 'plant') b.min.y = Math.max(b.min.y, 0.78);
      const size = b.getSize(new THREE.Vector3());
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), hidden);
      b.getCenter(proxy.position);
      proxy.userData.spot = spot;
      this.scene.add(proxy);
      this.proxies.push(proxy);
    }
  }

  resize() {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    const hfov = aspect < 1 ? 64 : 62;
    const v = 2 * Math.atan(Math.tan((hfov * Math.PI) / 360) / aspect) * (180 / Math.PI);
    this.camera.fov = Math.min(78, Math.max(36, v));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    const px = h * this.dpr;
    if (this.bulbU) this.bulbU.uPx.value = px;
    if (this.moteU) this.moteU.uPx.value = px;
    this.portrait = aspect < 0.85;
    if (this.composer) {
      this.composer.setPixelRatio(this.dpr);
      this.composer.setSize(w, h);
      this.bloom.resolution.set(w / 2, h / 2);
      this.finish.uniforms.uAspect.value = aspect;
    }
  }

  pick(e) {
    const r = this.canvas.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.pointer, this.camera);
    const hits = this.ray.intersectObjects(this.proxies, false);
    const near = this.things.length ? this.ray.intersectObjects(this.things, true)[0] : null;
    if (near && (!hits.length || near.distance < hits[0].distance)) {
      let o = near.object;
      while (o && !o.userData.thing) o = o.parent;
      if (o) return { thing: o.userData.thing, obj: o };
    }
    if (hits.length) {
      const close = hits.filter((h) => h.distance - hits[0].distance < 0.18).map((h) => h.object.userData.spot);
      const spot = ['cat', 'books', 'boxes', 'computer', 'plant'].find((s) => close.includes(s));
      return { spot };
    }
    if (this.glass) {
      const g = this.ray.intersectObject(this.glass, false)[0];
      if (g) {
        const { u0, u1, v0, v1 } = this.winUv;
        if (g.uv.x > u0 && g.uv.x < u1 && g.uv.y > v0 && g.uv.y < v1) return { spot: 'window', uv: g.uv };
      }
    }
    return null;
  }

  move(e) {
    const hit = this.pick(e);
    this.parallax.copy(this.pointer);
    if (hit?.uv) this.wipe(hit.uv);
    this.setHover(hit?.spot || null, e, hit?.thing || null);
    this.wake();
  }

  click(e) {
    const hit = this.pick(e);
    if (hit?.thing) {
      this.poke(hit.obj);
      this.hooks.onThing?.(hit.thing);
    } else if (hit?.spot) this.hooks.onPick?.(hit.spot);
  }

  setHover(spot, e, thing = null) {
    if (spot !== this.hover || thing !== this.hoverThing) {
      this.hover = spot;
      this.hoverThing = thing;
      this.canvas.style.cursor = spot || thing ? 'pointer' : '';
    }
    this.hooks.onHover?.(spot, e, thing);
  }

  thing(obj, name) {
    obj.userData.thing = name;
    this.things.push(obj);
  }

  poke(obj) {
    const w = this.swayers.find((s) => s.obj === obj);
    if (w) w.kick = 1;
    if (obj === this.moon) this.glowKick = 1;
    this.wake();
  }

  setCalling(on) {
    this.calling = on;
    this.wake();
  }

  highlight(spot) {
    this.forced = spot;
    this.wake();
  }

  focus(spot) {
    this.focused = spot;
    this.pace = 0.0015;
    const s = spot ? SPOTS[spot] : HOME;
    this.goalPos.set(...s.cam);
    this.goalLook.set(...s.look);
    this.shiftGoal = spot && !this.portrait ? (spot === 'books' ? 0.36 : 0.24) : 0;
    this.liftGoal = spot && this.portrait ? 0.3 : 0;
    if (spot && this.portrait) {
      const back = this.goalPos.clone().sub(this.goalLook).multiplyScalar(0.45);
      this.goalPos.add(back);
    }
    this.wake();
  }

  setDay(on) {
    this.dayGoal = on ? 1 : 0;
    this.wake();
  }

  petCat() {
    this.purr = 1;
    this.wake();
  }

  strike() {
    if (this.still) return;
    this.flash = 1;
    this.hooks.onThunder?.();
  }

  setLevel(v) {
    this.level = v;
  }

  start() {
    if (this.running || document.hidden) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.tick(dt, now);
      if (this.still && !this.settling()) {
        this.running = false;
        return;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
  }

  wake() {
    if (!this.running) this.start();
  }

  settling() {
    return this.camPos.distanceTo(this.goalPos) > 0.002 || this.velPos.lengthSq() > 1e-6 || Math.abs(this.day - this.dayGoal) > 0.002 || this.purr > 0.01 || Math.abs((this.shift || 0) - (this.shiftGoal || 0)) > 0.001 || Math.abs((this.lift || 0) - (this.liftGoal || 0)) > 0.001;
  }

  spring(pos, vel, goal, w, dt) {
    const steps = Math.ceil(dt / 0.012);
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      vel.x += ((goal.x - pos.x) * w * w - 2 * w * vel.x) * h;
      vel.y += ((goal.y - pos.y) * w * w - 2 * w * vel.y) * h;
      vel.z += ((goal.z - pos.z) * w * w - 2 * w * vel.z) * h;
      pos.addScaledVector(vel, h);
    }
  }

  tick(dt, now) {
    const t = this.u.uTime.value + dt * this.timeScale;
    this.u.uTime.value = t;
    const w = -Math.log(this.pace) * 0.8;
    const kv = 1 - Math.pow(0.0015, dt);
    this.spring(this.camPos, this.velPos, this.goalPos, w, dt);
    this.spring(this.camLook, this.velLook, this.goalLook, w, dt);
    this.day = ease(this.day, this.dayGoal, 1 - Math.pow(0.02, dt));
    this.u.uDay.value = this.day;
    this.u.uFairy.value = 1 - this.day * 0.7;
    this.glowKick = Math.max(0, (this.glowKick || 0) - dt * 0.8);
    const call = this.calling ? 0.1 + 0.08 * Math.sin(t * 2.2) : 0;
    this.u.uLamp.value = 0.55 * (1 - this.day * 0.75) + this.level * 0.15 + this.glowKick * 0.35 + call;
    if (this.moon) this.moon.scale.setScalar(1 + call * 0.5 + this.glowKick * 0.08);
    this.bulbU.uOn.value = 1 - this.day * 0.6;
    if (!this.still) {
      this.nextFlash -= dt;
      if (this.nextFlash <= 0 && this.day < 0.5) {
        this.strike();
        this.nextFlash = 25 + Math.random() * 35;
      }
    }
    this.flash = Math.max(0, this.flash - dt * 1.6);
    const f = this.flash;
    this.u.uFlash.value = f > 0 ? f * f * (0.6 + 0.4 * Math.sin(now * 0.05)) : 0;
    this.u.uGlow.value = 0.28 + this.level * 0.5 + 0.04 * Math.sin(t * 1.7);
    if (!this.still) this.drift.lerp(this.parallax, 1 - Math.pow(0.04, dt));
    const px = this.still ? 0 : this.drift.x * 0.07;
    const py = this.still ? 0 : this.drift.y * 0.04;
    this.camera.position.set(this.camPos.x - px, this.camPos.y + py, this.camPos.z);
    this.camera.lookAt(this.camLook);
    this.shift = ease(this.shift || 0, this.shiftGoal || 0, kv);
    this.lift = ease(this.lift || 0, this.liftGoal || 0, kv);
    const cw = innerWidth;
    const ch = innerHeight;
    if (this.shift > 0.001 || this.lift > 0.001) this.camera.setViewOffset(cw, ch, this.shift * cw, this.lift * ch, cw, ch);
    else if (this.camera.view?.enabled) this.camera.clearViewOffset();
    const active = this.hover || this.forced;
    for (const [spot, u] of this.spotHover) {
      const goal = spot === active ? 1 : 0;
      u.value = ease(u.value, goal, 1 - Math.pow(0.001, dt));
      for (const m of this.spotMeshes.get(spot)) {
        if (m.userData.baseY !== undefined) m.position.y = m.userData.baseY + u.value * 0.012;
      }
    }
    if (this.cat) {
      const b = this.cat.userData.base;
      this.purr = Math.max(0, this.purr - dt * 0.6);
      const bob = Math.sin(t * 1.4) * 0.006;
      const squish = Math.sin(this.purr * Math.PI * 6) * this.purr * 0.05;
      this.cat.position.set(b.x, b.y + bob + this.spotHover.get('cat').value * 0.01, b.z);
      this.cat.scale.set(1 + squish, 1 - squish, 1 + squish);
      this.cat.rotation.y = this.still ? 0 : this.drift.x * 0.25;
      this.cat.rotation.z = Math.sin(t * 0.7) * 0.03;
      if (this.ghost) this.ghost.uniforms.uPurr.value = this.purr;
    }
    if (this.swayers && !this.still) {
      for (const w of this.swayers) {
        w.kick = Math.max(0, (w.kick || 0) - dt * 0.45);
        const amp = w.amp * (1 + w.kick * 5);
        const a = Math.sin(t * w.speed * (1 + w.kick * 2) + w.phase);
        w.obj.rotation.z = a * amp * 0.4;
        w.obj.rotation.x = Math.cos(t * w.speed * 0.8 + w.phase) * amp * 0.3;
        if (w.spin) {
          w.turn = (w.turn || 0) + w.kick * w.kick * dt * 14;
          w.obj.rotation.y = a * w.amp * 2.4 + w.turn;
        }
      }
    }
    if (this.fogCtx && !this.still) this.regrowFog(dt);
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
    this.adapt(dt);
  }

  adapt(dt) {
    this.frames.push(dt);
    if (this.frames.length < 90) return;
    const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
    this.frames.length = 0;
    if (avg > 0.024 && this.composer) {
      this.composer.dispose();
      this.composer = null;
      return;
    }
    if (avg > 0.024 && this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.25);
      this.renderer.setPixelRatio(this.dpr);
      this.resize();
    }
  }
}
