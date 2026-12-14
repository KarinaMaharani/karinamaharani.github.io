/* =========================================================================
   KARINA'S DESK · PS1 EDITION (BENTO.EXE) v2
   Vanilla Three.js r128, no build step. All text lives in content.json.
   ========================================================================= */
const $ = s => document.querySelector(s);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const hasGL = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } })();
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const isMobile = () => innerWidth < 769;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let C = null;

/* ============================ AUDIO ============================ */
let AC = null, sfx = (localStorage.getItem("kd-sfx") ?? (coarse ? "0" : "1")) !== "0", bgmOn = false, bgmTimer = null, bgmEl = null;
const V = Object.assign({ sfx: .8, music: .5, rain: .35, purr: .7 }, (() => { try { return JSON.parse(localStorage.getItem("kd-vol")) || {}; } catch (e) { return {}; } })());
let chan = null;

function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (AC && AC.state === "suspended") AC.resume(); return AC; }
function tone(f, d, type = "square", v = .05, when = 0, slide, attack) {
  const a = ac(); if (!a) return; const t = a.currentTime + when;
  v *= (chan ?? V.sfx); if (v < .00011) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  if (attack) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + attack); } else g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + .03);
}
function noise(d, v, when = 0, fq = 2000, q = 1, mul) {
  const a = ac(); if (!a) return; const t = a.currentTime + when;
  v *= (mul ?? chan ?? V.sfx); if (v < .00011) return;
  const b = a.createBuffer(1, Math.max(1, a.sampleRate * d | 0), a.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(); s.buffer = b; const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = fq; f.Q.value = q;
  const g = a.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(f); f.connect(g); g.connect(a.destination); s.start(t);
}
const blip = () => sfx && tone(880, .05, "square", .03);
function meow() { if (!sfx) return; if (C.audio.meow) { new Audio(C.audio.meow).play().catch(() => { }); return; } tone(480, .2, "sawtooth", .05, 0, 950); tone(950, .4, "sawtooth", .04, .18, 380); }
function chug() { if (!sfx) return; for (let i = 0; i < 8; i++) tone(70 + (i % 2) * 40, .1, "square", .05, i * .17); tone(1400, .08, "square", .03, 1.5); }
function choirChime() { if (!sfx) return; [[392, 0], [494, .05], [587, .1], [784, .15]].forEach(([f, w]) => { tone(f, 2.2, "sine", .035, w, null, .35); tone(f * 2, 1.6, "sine", .008, w + .1, null, .4); }); }
function crunch() { if (!sfx) return; for (let i = 0; i < 9; i++) noise(.05 + Math.random() * .05, .12, i * .05 + Math.random() * .02, 1500 + Math.random() * 3000, 2); }
function thunk() { if (!sfx) return; tone(140, .2, "sine", .14, 0, 45); noise(.08, .08, 0, 400, 1); tone(110, .12, "sine", .06, .22, 50); }
function whoosh() { if (!sfx) return; noise(.35, .05, 0, 900, .6); }
let purrNode = null;
function purrStart() {
  if (!sfx || purrNode) return;
  if (C.audio.purr) { const el = new Audio(C.audio.purr); el.loop = true; el.volume = clamp(V.purr, 0, 1); el.play().catch(() => { }); purrNode = { el }; return; }
  const a = ac(); if (!a) return;
  const o = a.createOscillator(); o.type = "sawtooth"; o.frequency.value = 27;
  const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 220;
  const g = a.createGain(); g.gain.value = .13 * V.purr;
  const l = a.createOscillator(); l.frequency.value = .85; const lg = a.createGain(); lg.gain.value = .06;
  l.connect(lg); lg.connect(g.gain); o.connect(f); f.connect(g); g.connect(a.destination); o.start(); l.start();
  purrNode = { o, l, g, a };
}
function purrStop() {
  if (!purrNode) return; const p = purrNode; purrNode = null;
  if (p.el) { p.el.pause(); return; }
  const t = p.a.currentTime; p.g.gain.cancelScheduledValues(t); p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.linearRampToValueAtTime(0, t + .4);
  p.o.stop(t + .45); p.l.stop(t + .45);
}
let rainSnd = (localStorage.getItem("kd-rain") ?? "1") !== "0", rainNode = null;
function rainStart() {
  const a = AC; if (!a || rainNode) return;
  const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), ch = b.getChannelData(0);
  let last = 0; for (let i = 0; i < ch.length; i++) { const w = Math.random() * 2 - 1; last = (last + .04 * w) / 1.04; ch[i] = last * 3 + w * .25; }
  const s = a.createBufferSource(); s.buffer = b; s.loop = true;
  const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1800;
  const g = a.createGain(); g.gain.setValueAtTime(0, a.currentTime); g.gain.linearRampToValueAtTime(.09 * V.rain, a.currentTime + 2);
  s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  const drip = setInterval(() => { if (a.state === "running") noise(.03, .02 + Math.random() * .02, Math.random() * .3, 3000 + Math.random() * 4000, 3, V.rain); }, 180);
  rainNode = { s, g, a, drip };
}
function rainStop() {
  if (!rainNode) return; const p = rainNode; rainNode = null; clearInterval(p.drip);
  const t = p.a.currentTime; p.g.gain.cancelScheduledValues(t); p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.linearRampToValueAtTime(0, t + 1.2); p.s.stop(t + 1.3);
}
// MUSIC: drop a file named "music.mp3" next to index.html (or set content.json → audio.music to any path).
// If the file is missing/unplayable, the built-in chiptune plays instead.
const MUSIC_DEFAULT = "music.mp3";
let bgmFailed = false;
function bgmSynth() {
  if (!bgmOn) return; clearInterval(bgmTimer);
  ac();
  // swing jazz: ii–V–I–VI7 with walking bass, Charleston comping, ride + brushes, chord-tone noodles
  const BT = .52, C2 = 65.41, C3 = 130.81, F = (r, s) => r * Math.pow(2, s / 12);
  const P = [
    { b: [2, 5, 9, 12], c: [5, 9, 12, 16] },
    { b: [7, 11, 14, 13], c: [5, 9, 11, 16] },
    { b: [0, 4, 7, 9], c: [4, 7, 11, 14] },
    { b: [9, 13, 16, 14], c: [7, 10, 13, 16] }
  ];
  let beat = 0;
  bgmTimer = setInterval(() => {
    chan = V.music * 2;
    const bar = P[(beat / 4 | 0) % 4], bi = beat % 4, sw = BT * .66;
    tone(F(C2, bar.b[bi]), BT * .9, "triangle", .08, 0, null, .01);
    noise(.14, .018, 0, 8500, 1); if (bi % 2) { noise(.07, .01, sw, 8500, 1); noise(.12, .02, 0, 2500, .6); }
    const chord = w => bar.c.forEach(s => { tone(F(C3, s), .3, "sine", .014, w, null, .015); tone(F(C3, s), .25, "triangle", .005, w); });
    if (bi === 0) chord(0); if (bi === 1) chord(sw);
    if (Math.random() < .55) { const n = bar.c[Math.random() * 4 | 0] + 12 + (Math.random() < .3 ? 2 : 0); tone(F(C3, n), .32, "triangle", .018, Math.random() < .5 ? 0 : sw, null, .02); }
    beat++; chan = null;
  }, BT * 1000);
}
function bgm(on) {
  bgmOn = on; clearInterval(bgmTimer); if (bgmEl) bgmEl.pause();
  if (!on) return;
  if (bgmFailed) return bgmSynth();
  const src = (C.audio && C.audio.music) || MUSIC_DEFAULT;
  if (!bgmEl) { bgmEl = new Audio(src); bgmEl.loop = true; bgmEl.volume = clamp(.7 * V.music, 0, 1); bgmEl.onerror = () => { bgmFailed = true; bgmEl.pause(); bgmSynth(); }; }
  bgmEl.play().catch(() => { bgmFailed = true; bgmSynth(); });
}

/* ============================ PS1 MATERIALS ============================ */
// Vertex snapping (wobble) + affine texture mapping on Gouraud Lambert.
// Room surfaces pass {noAffine:true} and are subdivided so the wallpaper is locked to world space.
const U = { uSnap: { value: new THREE.Vector2(160, 120) } };
function psMat(color, map, o = {}) {
  const { noAffine, ...rest } = o;
  const m = new THREE.MeshLambertMaterial(Object.assign({ color, map: map || null }, rest));
  m.onBeforeCompile = s => {
    s.uniforms.uSnap = U.uSnap;
    const aff = !noAffine;
    s.vertexShader = "uniform vec2 uSnap;\nvarying float vAffW;\n" + s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      vAffW = gl_Position.w;
      ${aff ? "#ifdef USE_MAP\n vUv *= gl_Position.w;\n #endif" : ""}
      vec4 sp = gl_Position; sp.xy = floor(sp.xy / sp.w * uSnap + 0.5) / uSnap * sp.w; gl_Position = sp;`);
    if (aff) s.fragmentShader = "varying float vAffW;\n" + s.fragmentShader.replace("#include <map_fragment>", `#ifdef USE_MAP
      vec4 texelColor = texture2D(map, vUv / vAffW); texelColor = mapTexelToLinear(texelColor); diffuseColor *= texelColor;
    #endif`);
    else s.fragmentShader = "varying float vAffW;\n" + s.fragmentShader;
  };
  return m;
}
const mesh = (g, c, map, o) => new THREE.Mesh(g, psMat(c, map, o));
const B = (w, h, d, c, map) => mesh(new THREE.BoxGeometry(w, h, d), c, map);
const CY = (rt, rb, h, c, s = 8) => mesh(new THREE.CylinderGeometry(rt, rb, h, s), c);
const SP = (r, c, d = coarse ? 0 : 1) => mesh(new THREE.IcosahedronGeometry(r, d), c);
function at(m, x, y, z, p) { m.position.set(x, y, z); (p || scene).add(m); return m; }
// invisible, enlarged tap target for small props (raycaster ignores material.visible)
const PROXY_MAT = new THREE.MeshBasicMaterial({ visible: false });
// flat pointed decal, every vertex projected onto an ellipsoid skull of any size
function catDecal(col, o) {
  const { r, sx = 1, sy = 1, sz = 1, A, L, R, N = 12, out = 1.012 } = o;
  const a = r * sx, b = r * sy, c = r * sz, pos = [], idx = [], grid = [];
  for (let i = 0; i <= N; i++) {
    grid[i] = [];
    for (let j = 0; j <= i; j++) {
      const u = i / N, v = i ? j / i : 0;
      const bx = L[0] + (R[0] - L[0]) * v, by = L[1] + (R[1] - L[1]) * v;
      const x = A[0] + (bx - A[0]) * u, y = A[1] + (by - A[1]) * u;
      const k = Math.max(1 - (x * x) / (a * a) - (y * y) / (b * b), .002);
      grid[i][j] = pos.length / 3; pos.push(x * out, y * out, c * Math.sqrt(k) * out);
    }
  }
  for (let i = 1; i <= N; i++) for (let j = 0; j < i; j++) {
    idx.push(grid[i - 1][j], grid[i][j], grid[i][j + 1]);
    if (j < i - 1) idx.push(grid[i - 1][j], grid[i][j + 1], grid[i - 1][j + 1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = mesh(g, col); m.material.side = THREE.DoubleSide; return m;
}
function hitProxy(g, w, h, d, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), PROXY_MAT); m.position.set(x, y, z); g.add(m); return m; }
let qStep = 0, lastR = 0, fpsN = 0, fpsAcc = 0;
if (!localStorage.getItem("kd-px-v2")) { localStorage.setItem("kd-px", ".5"); localStorage.setItem("kd-px-v2", "1"); }
let pxAmt = clamp(parseFloat(localStorage.getItem("kd-px") ?? ".5"), 0, 1); if (isNaN(pxAmt)) pxAmt = .5;

/* ============================ TEXTURES ============================ */
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function ctex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingEnabled = false; draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.userData = { c, x }; return t;
}
const PX = n => `${n}px "Press Start 2P", monospace`;
// one colour for the whole board: hold, then cross-fade into the next
const KB_PAL = [[265, 88, 60], [192, 92, 56], [330, 85, 60], [150, 80, 54]];  // hsl
const KB_HOLD = 7;   // seconds per colour, including the fade
function kbColor(t) {
  const n = KB_PAL.length, p = t / KB_HOLD, i = Math.floor(p) % n, f = p - Math.floor(p);
  const e = Math.min(1, Math.max(0, (f - .72) / .28));   // steady for 72%, fade over the last 28%
  const a = KB_PAL[i], b = KB_PAL[(i + 1) % n];
  const dh = ((b[0] - a[0] + 540) % 360) - 180;          // shortest way round the wheel
  return [a[0] + dh * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
}
function drawKeys(x, w, h, ph) {
  const kc = kbColor(ph);
  const rim = `hsl(${((kc[0] % 360) + 360) % 360},${kc[1]}%,${kc[2]}%)`;
  // 65% layout, 128x44 texture; 1px RGB rim, big keycaps, squished ↑↓ stack
  x.fillStyle = "#0c0c10"; x.fillRect(0, 0, w, h);
  const U8 = 8, G = 1, key = (kx, ky, kw, kh) => {
    x.fillStyle = rim; x.fillRect(kx, ky, kw, kh);
    x.fillStyle = "#8c8c96"; x.fillRect(kx + 1, ky + 1, kw - 2, kh - 2);
    x.fillStyle = "#a8a8b2"; x.fillRect(kx + 1, ky + 1, kw - 2, 1);
    x.fillStyle = "#74747e"; x.fillRect(kx + 1, ky + kh - 2, kw - 2, 1);
  };
  const rows = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1],
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 1],
    [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25, 1],
    [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75, 1, 1]
  ];
  const sc = (w - 2) / 16, rh = 8.4;
  rows.forEach((r, ri) => { let cx = 1; r.forEach(u => { key(Math.round(cx), Math.round(1 + ri * rh), Math.round(u * sc) - G, Math.round(rh) - G); cx += u * sc; }); });
  // bottom row with arrows: ←, stacked ↑/↓ (half height), →
  const y = Math.round(1 + 4 * rh), kh = Math.round(rh) - G; let cx = 1;
  [1.25, 1.25, 1.25, 6.25, 1, 1, 1].forEach(u => { key(Math.round(cx), y, Math.round(u * sc) - G, kh); cx += u * sc; });
  const aw = Math.round(sc) - G, hh = Math.floor((kh - 1) / 2);
  key(Math.round(cx), y, aw, kh); cx += sc;
  key(Math.round(cx), y, aw, hh); key(Math.round(cx), y + hh + 1, aw, kh - hh - 1); cx += sc;
  key(Math.round(cx), y, aw, kh);
}
/* ---- sky phases (hour keyframes) ---- */
const SKY = [
  { h: 2, top: [6, 8, 26], bot: [26, 20, 52], stars: 1, sun: 0, moon: 1, lights: .4 },
  { h: 7, top: [120, 170, 230], bot: [255, 200, 160], stars: 0, sun: 1, moon: 0, lights: 0 },
  { h: 13, top: [70, 150, 240], bot: [170, 215, 255], stars: 0, sun: 1, moon: 0, lights: 0 },
  { h: 17.5, top: [70, 60, 140], bot: [255, 130, 70], stars: .2, sun: 1, moon: 0, lights: .5 },
  { h: 21, top: [11, 16, 48], bot: [58, 40, 80], stars: 1, sun: 0, moon: 1, lights: 1 }
];
const PHASES = { morning: 7, afternoon: 13, evening: 17.5, night: 21, early: 2 };
// room brightness per phase (ambient, directional)
const ROOM = { 2: [.34, .22], 7: [.6, .5], 13: [.78, .7], 17.5: [.55, .4], 21: [.42, .28] };
function roomAt(hr) { const s = skyAt(hr); const t = s._t, a = ROOM[s._a], b = ROOM[s._b]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
let wxRain = 0, rainCur = 0;
function skyAt(hr) {
  hr = ((hr % 24) + 24) % 24;
  let a = SKY[SKY.length - 1], b = SKY[0];
  for (let i = 0; i < SKY.length; i++) { const n = SKY[(i + 1) % SKY.length]; const hs = SKY[i].h, he = n.h > hs ? n.h : n.h + 24; const hh = hr < hs ? hr + 24 : hr; if (hh >= hs && hh < he) { a = SKY[i]; b = n; break; } }
  let he = b.h > a.h ? b.h : b.h + 24, hh = hr < a.h ? hr + 24 : hr; const t = clamp((hh - a.h) / (he - a.h), 0, 1);
  const L = (p, q) => p + (q - p) * t, LC = (p, q) => p.map((v, i) => Math.round(L(v, q[i])));
  return { top: LC(a.top, b.top), bot: LC(a.bot, b.bot), stars: L(a.stars, b.stars), sun: L(a.sun, b.sun), moon: L(a.moon, b.moon), lights: L(a.lights, b.lights), hr, _t: t, _a: a.h, _b: b.h };
}
// wide window backdrop: the original 64x64 phase art in the middle, sky + skyline extended outward
// sky plane: 26 x 15 m at x=-10, centre (y 2.4, z -3) → 16px/m, mapped in WORLD space
const SKY_W = 416, SKY_H = 240, SKY_OX = 0, SKY_OY = 0;
const SPX = z => Math.round((10 - z) * 16), SPY = y => Math.round((9.9 - y) * 16);
function drawSkyWide(x, hr, rain = rainCur, ph = 0) {
  const w = SKY_W, h = SKY_H, s = skyAt(hr), rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  x.imageSmoothingEnabled = false;
  if (rain > .01) { const gr = Math.round(40 + s.sun * 70), mix = (c, v) => c.map(q => Math.round(q + (v - q) * rain)); s.top = mix(s.top, gr); s.bot = mix(s.bot, gr + 20); s.sun *= 1 - rain; s.moon *= 1 - rain; s.stars *= 1 - rain; }
  // banded gradient (PS1 stepped) between y=4.4 (top) and y=0.4 (horizon)
  const y0 = SPY(4.4), y1 = SPY(.4), N = 10;
  x.fillStyle = rgb(s.top); x.fillRect(0, 0, w, y0);
  for (let i = 0; i < N; i++) { const t = i / (N - 1), c = s.top.map((v, k) => Math.round(v + (s.bot[k] - v) * t)); x.fillStyle = rgb(c); const a = y0 + Math.round((y1 - y0) * i / N), b = y0 + Math.round((y1 - y0) * (i + 1) / N); x.fillRect(0, a, w, b - a); }
  x.fillStyle = rgb(s.bot); x.fillRect(0, y1, w, h - y1);
  let sd = 3; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  if (s.stars > .02) { x.globalAlpha = s.stars; x.fillStyle = "#fff"; for (let i = 0; i < 260; i++) { const sx = r() * w | 0, sy = r() * SPY(1.6) | 0, big = r() > .93; x.fillRect(sx, sy, big ? 2 : 1, big ? 2 : 1); } x.globalAlpha = 1; }
  // sun arc across the visible band: z -6.2 → -2.2, y 1.9 → 3.9
  if (s.sun > .02) { const p = clamp((s.hr - 5) / 14, 0, 1); const sx = SPX(-6.2 + p * 4), sy = SPY(1.9 + Math.sin(p * Math.PI) * 2); x.globalAlpha = s.sun; x.fillStyle = p > .8 || p < .15 ? "#ffb060" : "#fff2b0"; x.fillRect(sx - 5, sy - 5, 11, 11); x.fillRect(sx - 7, sy - 3, 15, 7); x.fillRect(sx - 3, sy - 7, 7, 15); x.globalAlpha = 1; }
  if (s.moon > .02) { const mx = SPX(-4.6), my = SPY(3.3); x.globalAlpha = s.moon; x.fillStyle = "#ffe9a8"; x.fillRect(mx - 5, my - 5, 11, 11); x.fillRect(mx - 6, my - 3, 13, 7); x.fillStyle = rgb(s.top.map((v, k) => Math.round(v + (s.bot[k] - v) * .2))); x.fillRect(mx, my - 6, 7, 9); x.globalAlpha = 1; }
  // far skyline across full width, tops 1.2..2.6m, horizon ~0.4m
  let bs = 9; const br = () => (bs = bs * 16807 % 2147483647) / 2147483647;
  const bc = s.sun > .5 ? "#4a4560" : "#1a1530";
  for (let i = 0; i < w;) { const bw = 6 + (br() * 10 | 0), top = SPY(1.2 + br() * 1.4); x.fillStyle = bc; x.fillRect(i, top, bw, h - top); if (br() > .7) x.fillRect(i + (bw >> 1), top - 4, 1, 4);
    if (s.lights > .05) { x.globalAlpha = s.lights; x.fillStyle = "#ffd970"; for (let k = top + 2; k < SPY(.4); k += 3) for (let q = 1; q < bw - 1; q += 2) if (br() > .7) x.fillRect(i + q, k, 1, 1); x.globalAlpha = 1; } else for (let k = top + 2; k < SPY(.4); k += 3) for (let q = 1; q < bw - 1; q += 2) br();
    i += bw + (br() > .8 ? 1 : 0); }
  if (rain > .01) { x.globalAlpha = .55 * rain; x.fillStyle = "#c8d8f0"; let rs = 11; const rr = () => (rs = rs * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 700; i++) { const rx = rr() * w | 0, ry = ((rr() * h + ph * 160) % h) | 0; x.fillRect(rx, ry, 1, 4); } x.globalAlpha = 1; }
}
function drawSky(x, w, h, hr, rain = rainCur, ph = 0) {
  const s = skyAt(hr), rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  if (rain > .01) { const gr = Math.round(40 + s.sun * 70), mix = (c, v) => c.map(q => Math.round(q + (v - q) * rain)); s.top = mix(s.top, gr); s.bot = mix(s.bot, gr + 20); s.sun *= 1 - rain; s.moon *= 1 - rain; s.stars *= 1 - rain; }
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, rgb(s.top)); g.addColorStop(1, rgb(s.bot)); x.fillStyle = g; x.fillRect(0, 0, w, h);
  let sd = 3; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  if (s.stars > .02) { x.globalAlpha = s.stars; x.fillStyle = "#fff"; for (let i = 0; i < 18; i++) x.fillRect(r() * w | 0, r() * 40 | 0, 1, 1); x.globalAlpha = 1; }
  // sun arcs across the day
  if (s.sun > .02) { const hh = s.hr < 5 ? s.hr - 5 : s.hr - 5; const p = clamp(hh / 14, 0, 1); const sx = 6 + p * 50, sy = 38 - Math.sin(p * Math.PI) * 30; x.globalAlpha = s.sun; x.fillStyle = p > .8 || p < .15 ? "#ffb060" : "#fff2b0"; x.fillRect(sx - 4, sy - 4, 9, 9); x.fillRect(sx - 5, sy - 2, 11, 5); x.globalAlpha = 1; }
  if (s.moon > .02) { x.globalAlpha = s.moon; x.fillStyle = "#ffe9a8"; x.fillRect(44, 10, 8, 8); x.fillStyle = rgb(s.top); x.fillRect(48, 9, 5, 6); x.globalAlpha = 1; }
  if (rain > .01) { x.globalAlpha = .55 * rain; x.fillStyle = "#c8d8f0"; let rs = 11; const rr = () => (rs = rs * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 40; i++) { const rx = rr() * w | 0, ry = ((rr() * h + ph * 40) % h) | 0; x.fillRect(rx, ry, 1, 3); } x.globalAlpha = 1; }
  for (let i = 0; i < 8; i++) { const bh = 8 + (i * 7 % 14); x.fillStyle = s.sun > .5 ? "#3a3550" : "#1a1530"; x.fillRect(i * 8, h - bh, 7, bh); if (s.lights > .05) { x.globalAlpha = s.lights; x.fillStyle = "#ffd970"; for (let k = 0; k < 3; k++) if ((i * 3 + k) % 4) x.fillRect(i * 8 + 1 + (k % 2) * 3, h - bh + 2 + k * 3, 1, 1); x.globalAlpha = 1; } }
}
let skyMode = localStorage.getItem("kd-sky") || "auto", skyCur = null, skyDrawn = -99;
const sysHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
let geoHour = null;
const skyTarget = () => (skyMode === "auto" || skyMode === "rain") ? (geoHour != null && skyMode === "rain" ? geoHour() : sysHour()) : PHASES[skyMode];
const rainTarget = () => skyMode === "rain" ? 1 : skyMode === "auto" ? wxRain : 0;
function fetchWeather(prompt) {
  if (!navigator.geolocation) return;
  const go = () => navigator.geolocation.getCurrentPosition(p => {
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.coords.latitude}&longitude=${p.coords.longitude}&current_weather=true&timezone=auto`).then(r => r.json()).then(j => {
      const off = j.utc_offset_seconds; if (off != null) geoHour = () => { const d = new Date(Date.now() + off * 1000); return d.getUTCHours() + d.getUTCMinutes() / 60; };
      const c = j.current_weather && j.current_weather.weathercode; wxRain = (c >= 51 && c <= 67) || (c >= 80 && c <= 99) ? 1 : 0;
    }).catch(() => { });
  }, () => { }, { timeout: 8000, maximumAge: 6e5 });
  if (prompt) return go();
  if (navigator.permissions) navigator.permissions.query({ name: "geolocation" }).then(s => { if (s.state === "granted") go(); }).catch(() => { });
}
const T = {};
function makeTextures() {
  T.wood = ctex(64, 64, (x, w, h) => { x.fillStyle = "#8a5a34"; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.fillStyle = rnd() > .5 ? "#7a4c2a" : "#9a6a40"; x.fillRect(0, rnd() * h | 0, w, 1 + (rnd() * 2 | 0)); } x.fillStyle = "#5e3a1e"; x.fillRect(20, 30, 3, 2); });
  T.floor = ctex(64, 64, (x, w, h) => { for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? "#4a3326" : "#523a2c"; x.fillRect(0, i * 16, w, 16); x.fillStyle = "#2a1c14"; x.fillRect(0, i * 16, w, 1); x.fillRect((i * 23) % 60, i * 16, 1, 16); } });
  T.floor.wrapS = T.floor.wrapT = THREE.RepeatWrapping; T.floor.repeat.set(4, 4);
  const wallDraw = (x, w, h) => { x.fillStyle = "#d8c8a8"; x.fillRect(0, 0, w, h); x.fillStyle = "#cdbc9a"; for (let i = 0; i < 8; i++) x.fillRect(i * 8, 0, 3, h); x.fillStyle = "#e4d6b8"; for (let i = 0; i < 8; i++) x.fillRect(i * 8 + 4, (i * 13) % 60, 2, 2); };
  const wallBlue = (x, w, h) => { x.fillStyle = "#0e1a4a"; x.fillRect(0, 0, w, h); x.fillStyle = "#18275e"; for (let i = 0; i < 8; i++) x.fillRect(i * 8, 0, 1, h); };
  // separate textures per wall so repeat matches each wall's world size (≈1 tile per 1.1m)
  T.wallBack = ctex(64, 64, wallBlue); T.wallBack.wrapS = T.wallBack.wrapT = THREE.RepeatWrapping; T.wallBack.repeat.set(4, 2.4);
  T.wallFront = ctex(64, 64, wallDraw); T.wallFront.wrapS = T.wallFront.wrapT = THREE.RepeatWrapping; T.wallFront.repeat.set(4, 2.4);
  T.wallSide = ctex(64, 64, wallDraw); T.wallSide.wrapS = T.wallSide.wrapT = THREE.RepeatWrapping; T.wallSide.repeat.set(2.7, 2.4);
  // left wall uses ShapeGeometry (UVs = metres), so repeat is per-metre
  T.wallLeft = ctex(64, 64, wallDraw); T.wallLeft.wrapS = T.wallLeft.wrapT = THREE.RepeatWrapping; T.wallLeft.repeat.set(.9, .92);
  T.grime = ctex(32, 32, (x, w, h) => { x.clearRect(0, 0, w, h); for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(220,230,245,${.15 + rnd() * .35})`; x.fillRect(rnd() * w | 0, (h * .5 + rnd() * h * .5) | 0, 1, 1); } for (let i = 0; i < 7; i++) { const sx = rnd() * w | 0, sy = rnd() * h * .5 | 0; x.fillStyle = "rgba(200,210,225,.35)"; x.fillRect(sx, sy, 1, 5 + (rnd() * 10 | 0)); } x.fillStyle = "rgba(180,190,200,.25)"; x.fillRect(0, h - 3, w, 3); });
  T.sheen = ctex(32, 32, (x, w, h) => { x.clearRect(0, 0, w, h); for (let y = 0; y < h; y++) { x.fillStyle = "rgba(255,255,255,.9)"; x.fillRect((y + 4) % w, y, 5, 1); x.fillStyle = "rgba(255,255,255,.45)"; x.fillRect((y + 13) % w, y, 2, 1); } });
  T.sheen.wrapS = T.sheen.wrapT = THREE.RepeatWrapping;
  // mid city: 13 x 3.4 m @16px/m; plane bottom = -1.2m world, window shows ~0.7m..3.2m
  T.cityMid = ctex(208, 56, (x, w, h) => { x.clearRect(0, 0, w, h); let s2 = 5; const r = () => (s2 = s2 * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < w;) { const bw = 7 + (r() * 12 | 0), bh = 26 + (r() * 22 | 0), c = r(); x.fillStyle = c > .66 ? "#3c3a58" : c > .33 ? "#2e2c48" : "#34304e"; x.fillRect(i, h - bh, bw, bh);
      x.fillStyle = "#24223a"; x.fillRect(i + bw - 1, h - bh, 1, bh);
      const t = r(); if (t > .75) { x.fillStyle = "#2a2840"; x.fillRect(i + 2, h - bh - 4, 4, 4); x.fillRect(i + 2, h - bh - 5, 1, 1); x.fillRect(i + 5, h - bh - 5, 1, 1); } else if (t > .5) { x.fillStyle = "#2a2840"; x.fillRect(i + (bw >> 1), h - bh - 6, 1, 6); x.fillStyle = "#ff5050"; x.fillRect(i + (bw >> 1), h - bh - 7, 1, 1); }
      x.fillStyle = "#ffd970"; for (let k = 3; k < bh - 2; k += 3) for (let q = 1; q < bw - 2; q += 2) if (r() > .72) x.fillRect(i + q, h - bh + k, 1, 1);
      i += bw + (r() > .75 ? 2 : 0); } });
  // near layer: 4.2 x 3.6 m @16px/m; top row = 2.8m world, window shows rows ~9..30
  T.near = ctex(68, 58, (x, w, h) => { x.clearRect(0, 0, w, h);
    const D = "#1c1826", D2 = "#2a2436", L = "#24361f", L2 = "#2f4628", TR = "#1a2418";
    x.fillStyle = D; x.fillRect(0, 6, 9, h); x.fillStyle = D2; x.fillRect(0, 6, 10, 2); x.fillStyle = "#e8c060"; [[2, 12], [5, 12], [2, 18], [5, 24], [2, 30], [5, 36]].forEach(([a, b]) => x.fillRect(a, b, 1, 2));
    const tree = (cx, top, s) => { x.fillStyle = TR; x.fillRect(cx - 1, top + s * 2, 2, h); x.fillStyle = L; x.fillRect(cx - s * 2, top + s, s * 4, s * 2); x.fillRect(cx - s - 1, top, s * 2 + 2, s); x.fillRect(cx - s * 2 - 1, top + s + 2, 2, s); x.fillStyle = L2; x.fillRect(cx - 2, top + 1, s, 2); x.fillRect(cx + 1, top + s + 1, s, 2); };
    tree(22, 12, 3); tree(41, 18, 2);
    x.fillStyle = "#141018"; x.fillRect(33, 14, 1, h); x.fillRect(31, 14, 4, 1); x.fillStyle = "#ffe9a0"; x.fillRect(31, 15, 2, 1);
    x.fillStyle = D; x.fillRect(56, 10, 12, h); x.fillStyle = D2; x.fillRect(55, 10, 13, 2); x.fillRect(58, 4, 3, 6); x.fillStyle = "#e8c060"; [[58, 16], [62, 16], [65, 22], [58, 28], [62, 34]].forEach(([a, b]) => x.fillRect(a, b, 2, 2));
    x.fillStyle = "#18141f"; for (let i = 10; i < 56; i += 3) x.fillRect(i, 40, 1, 8); x.fillRect(10, 41, 46, 1); });
  T.winPool = ctex(32, 32, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = "#fff"; [[2, 2], [17, 2], [2, 17], [17, 17]].forEach(([a, b]) => { x.globalAlpha = .45; x.fillRect(a, b, 13, 13); x.globalAlpha = 1; x.fillRect(a + 2, b + 2, 9, 9); }); });
  skyCur = skyTarget();
  T.night = ctex(SKY_W, SKY_H, (x) => drawSkyWide(x, skyCur));
  // book spines
  T.books = [0xb8323a, 0x2a3a8c, 0x3f7a4a, 0xd9a441, 0x6a4a8c, 0x1e6a70, 0x8a3a5a, 0x4a4a52, 0xc26a2a].map((col, i) => ctex(16, 64, (x, w, h) => {
    const hx = "#" + col.toString(16).padStart(6, "0"); x.fillStyle = hx; x.fillRect(0, 0, w, h);
    x.fillStyle = "rgba(0,0,0,.28)"; x.fillRect(0, 0, 2, h); x.fillRect(w - 2, 0, 2, h);
    x.fillStyle = "rgba(255,255,255,.18)"; x.fillRect(3, 0, 1, h);
    const gold = i % 3 === 1 ? "#e8e0c8" : "#e8c060";
    x.fillStyle = gold; x.fillRect(2, 5, 12, 2); x.fillRect(2, 9, 12, 1); x.fillRect(2, h - 9, 12, 2); x.fillRect(2, h - 5, 12, 1);
    if (i % 2) { x.fillStyle = "#f0e8d4"; x.fillRect(4, 16, 8, 22); x.fillStyle = "#3a2a1a"; for (let k = 0; k < 4; k++) x.fillRect(6, 19 + k * 5, 4 + (k % 2), 1); }
    else { x.fillStyle = gold; for (let k = 0; k < 6; k++) x.fillRect(7, 16 + k * 4, 2 + (k % 3), 2); x.fillRect(5, 44, 6, 6); x.fillStyle = hx; x.fillRect(7, 46, 2, 2); }
  }));
  // chunky fallback photo placeholder (bold silhouette + big label, survives nearest downsampling)
  T.photo = ctex(128, 160, (x, w, h) => { x.fillStyle = "#e8dcc4"; x.fillRect(0, 0, w, h); x.fillStyle = "#8a6a50"; x.fillRect(44, 24, 40, 44); x.fillRect(24, 76, 80, 50); x.fillStyle = "#c2402a"; x.font = PX(16); x.textAlign = "center"; x.fillText("PHOTO", 64, 150); x.fillStyle = "#ffcc4d"; x.fillRect(0, 0, w, 6); x.fillRect(0, h - 6, w, 6); x.fillRect(0, 0, 6, h); x.fillRect(w - 6, 0, 6, h); });
  T.photo.minFilter = THREE.NearestMipmapNearestFilter; T.photo.generateMipmaps = true; T.photo.needsUpdate = true;
  // name plaque: two huge chunky lines + one short tagline (no fine text)
  T.plate = ctex(512, 192, (x, w, h) => {
    x.fillStyle = "#2a1c14"; x.fillRect(0, 0, w, h); x.fillStyle = "#e0ac44"; x.fillRect(10, 10, w - 20, h - 20);
    const nm = (C.profile.name || "KARINA M.").toUpperCase().split(" ");
    x.fillStyle = "#1c120a"; x.textAlign = "center"; x.font = PX(44); x.fillText(nm[0] || "", 256, 70);
    x.font = PX(nm.slice(1).join(" ").length > 9 ? 30 : 38); x.fillText(nm.slice(1).join(" "), 256, 120);
    x.fillRect(40, 134, 432, 6);
    x.fillStyle = "#5a2c10"; x.font = PX(20); x.fillText("TPM · ASSISTIVE TECH", 256, 172);
  });
  T.plate.minFilter = THREE.NearestMipmapNearestFilter; T.plate.generateMipmaps = true; T.plate.needsUpdate = true;
  T.keys = ctex(128, 44, (x, w, h) => drawKeys(x, w, h, 0));
  T.bp = ctex(64, 48, (x, w, h) => {
    x.fillStyle = "#1d4c9e"; x.fillRect(0, 0, w, h); x.fillStyle = "#3a6cc4";
    for (let i = 0; i < w; i += 6) x.fillRect(i, 0, 1, h); for (let j = 0; j < h; j += 6) x.fillRect(0, j, w, 1);
    x.fillStyle = "#e8f0ff"; x.fillRect(8, 20, 30, 1); x.fillRect(8, 38, 30, 1); x.fillRect(8, 20, 1, 18); x.fillRect(38, 20, 1, 18);
    for (let i = 0; i < 15; i++) { x.fillRect(8 + i, 20 - i * .8 | 0, 1, 1); x.fillRect(38 - i, 20 - i * .8 | 0, 1, 1); }
    x.fillRect(20, 28, 6, 10); x.fillRect(44, 10, 14, 1); x.fillRect(44, 10, 1, 30); x.fillRect(46, 40, 12, 1);
    x.fillRect(2, 2, w - 4, 1); x.fillRect(2, h - 3, w - 4, 1); x.fillRect(2, 2, 1, h - 4); x.fillRect(w - 3, 2, 1, h - 4);
  });
  T.paper = ctex(64, 88, (x, w, h) => { x.fillStyle = "#f4f0e6"; x.fillRect(0, 0, w, h); x.fillStyle = "#222"; x.font = PX(6); x.fillText("RESUME", 6, 12); x.fillStyle = "#ff7a59"; x.fillRect(6, 15, 30, 2); x.fillStyle = "#999"; for (let i = 0; i < 12; i++) x.fillRect(6, 22 + i * 5, 20 + (i * 17 % 32), 2); });
  T.ball = ctex(32, 32, (x, w, h) => { x.fillStyle = "#eae4d6"; x.fillRect(0, 0, w, h); x.fillStyle = "#bdb5a2"; for (let i = 0; i < 26; i++) x.fillRect(rnd() * w | 0, rnd() * h | 0, 2 + (rnd() * 6 | 0), 1); x.fillStyle = "#888"; for (let i = 0; i < 6; i++) x.fillRect(rnd() * w | 0, rnd() * h | 0, 4, 1); });
  // big, chunky score built to survive nearest-neighbour downsampling (mipmapped, nearest)
  T.score = ctex(256, 256, (x, w, h) => {
    x.fillStyle = "#f4eed8"; x.fillRect(0, 0, w, h); x.fillStyle = "#1c1a20";
    x.font = PX(18); x.textAlign = "center"; x.fillText("SATB", 128, 36); x.fillRect(50, 46, 156, 5);
    const xs = [48, 80, 108, 156, 186, 216];
    [0, 1].forEach(s => {
      const y0 = 76 + s * 90;
      for (let l = 0; l < 5; l++) x.fillRect(14, y0 + l * 14, 228, 4);
      x.fillRect(14, y0, 7, 60); x.fillRect(132, y0, 5, 60); x.fillRect(234, y0, 8, 60);
      xs.forEach((nx, i) => { const ny = y0 + ((s * 3 + i * 5) % 8) * 7; x.beginPath(); x.ellipse(nx, ny + 2, 11, 8, -.35, 0, 7); x.fill(); x.fillRect(nx + 7, ny - 38, 5, 40); });
    });
    x.font = PX(11); x.fillText("TENOR II", 128, 238);
  });
  T.score.minFilter = THREE.NearestMipmapNearestFilter; T.score.generateMipmaps = true; T.score.needsUpdate = true;
  // loose sheet music lying on the desk
  T.sheetMusic = ctex(64, 88, (x, w, h) => {
    x.fillStyle = "#f6f0dc"; x.fillRect(0, 0, w, h);
    x.fillStyle = "#1c1a20"; x.fillRect(16, 4, 32, 2);
    for (let s = 0; s < 6; s++) {
      const y0 = 12 + s * 12;
      for (let l = 0; l < 5; l++) x.fillRect(4, y0 + l * 2, 56, 1);
      x.fillRect(4, y0, 1, 9); x.fillRect(59, y0, 1, 9);
      for (let n = 0; n < 6; n++) { const nx = 10 + n * 8, ny = y0 + ((n * 3 + s * 5) % 8); x.fillRect(nx, ny, 3, 2); x.fillRect(nx + 2, ny - 5, 1, 6); }
    }
  });
  T.blob = ctex(32, 32, (x) => { for (let r = 16; r > 0; r -= 2) { x.fillStyle = `rgba(0,0,0,${.06 + (16 - r) * .02})`; x.beginPath(); x.arc(16, 16, r, 0, 7); x.fill(); } });
  // far wall stickies: text can't survive 2m away → bold numeral + icon pixel art
  T.sticky = [0, 1, 2, 3].map(i => ctex(32, 32, (x, w, h) => {
    x.fillStyle = ["#ffe066", "#ff9fb2", "#9be0a8", "#8ec5ff"][i]; x.fillRect(0, 0, w, h); x.fillStyle = "#1c1a20";
    x.font = PX(14); x.textAlign = "center"; x.fillText(i + 1 + "", 10, 17);
    if (i === 0) { x.fillRect(19, 5, 8, 2); x.fillRect(19, 11, 8, 2); x.fillRect(19, 5, 2, 8); x.fillRect(25, 5, 2, 8); x.fillRect(26, 13, 3, 3); }
    if (i === 1) { x.fillRect(18, 10, 3, 3); x.fillRect(21, 12, 3, 3); x.fillRect(24, 6, 3, 7); }
    if (i === 2) { x.fillRect(18, 5, 10, 4); x.fillRect(18, 11, 10, 4); }
    if (i === 3) { x.fillRect(18, 9, 8, 3); x.fillRect(24, 5, 3, 11); x.fillRect(27, 8, 2, 5); }
    x.fillRect(4, 24, 24, 3);
  }));
  const HEART = [".XX.XX..", "XXXXXXX.", "XXXXXXX.", ".XXXXX..", "..XXX...", "...X...."];
  T.heart = ctex(8, 8, x => HEART.forEach((r, y) => [...r].forEach((c, i) => { if (c === "X") { x.fillStyle = (i + y) % 3 ? "#ff6f9a" : "#ffb3c8"; x.fillRect(i, y + 1, 1, 1); } })));
  T.spark = ctex(8, 8, x => { x.fillStyle = "#fff6b0"; x.fillRect(3, 0, 2, 8); x.fillRect(0, 3, 8, 2); x.fillStyle = "#ffffff"; x.fillRect(3, 3, 2, 2); });
  T.zzz = ctex(8, 8, x => { x.fillStyle = "#cfe3ff"; x.fillRect(1, 1, 6, 1); x.fillRect(5, 2, 1, 1); x.fillRect(4, 3, 1, 1); x.fillRect(3, 4, 1, 1); x.fillRect(2, 5, 1, 1); x.fillRect(1, 6, 6, 1); });
}

/* ============================ SCENE ============================ */
let scene, camera, renderer, rt, post, postCam, raycaster, lampLight;
const DY = .75;
const SEAT = new THREE.Vector3(0, 1.2, .88);
const YAW = 1.2, YAWL = 2.45, PMIN = -1.15, PMAX = .32;
const entries = [], pickables = [], anim = {};
let iw = 320, ih = 240, lapEl = null;
const SW = 640, SH = 406;

function initScene() {
  if (typeof THREE === "undefined") throw new Error("Three.js failed to load");
  const canvas = $("#gl");
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); toast("GPU HICCUP… RELOADING"); setTimeout(() => location.reload(), 1200); });
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "low-power" });
  renderer.setPixelRatio(1);
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x07060a);
  scene.fog = new THREE.Fog(0x07060a, 1.6, 4.4);
  camera = new THREE.PerspectiveCamera(62, 4 / 3, .02, 20);
  raycaster = new THREE.Raycaster();
  anim.amb = new THREE.AmbientLight(0x8a7a96, .62); scene.add(anim.amb);
  const key = new THREE.DirectionalLight(0xffd9a8, .55); key.position.set(-2, 3, 2); scene.add(key); anim.key = key;
  lampLight = new THREE.PointLight(0xffb860, 1.9, 2.8); lampLight.position.set(-.37, DY + .4, -.2); scene.add(lampLight);
  anim.ceilLight = new THREE.PointLight(0xfff0d8, 0, 6); anim.ceilLight.position.set(0, 2.4, .5); scene.add(anim.ceilLight);

  rt = new THREE.WebGLRenderTarget(iw, ih, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  post = new THREE.Scene();
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture } },
    vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
      float b2(vec2 a){ a=floor(a); return fract(dot(a, vec2(.5, a.y*.75))); }
      float bayer4(vec2 a){ return b2(.5*a)*.25 + b2(a); }
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * vec3(1.04,1.0,.94);
        float d = bayer4(gl_FragCoord.xy) - .5; float L = 22.;
        c = floor(c*L + d + .5)/L; gl_FragColor = vec4(c,1.); }`
  })));

  makeTextures();
  createRoom();
  try { buildObjects(); } catch (e) { console.error("objects build failed", e); }
  scene.updateMatrixWorld(true);
  entries.forEach(e => { try { computeView(e); } catch (er) { console.error(er); } });
  // crisp, readable laptop page projected onto the 3D screen
  try {
    lapEl = document.createElement("div"); lapEl.id = "lapscreen"; lapEl.className = "site screen"; lapEl.setAttribute("aria-hidden", "true");
    lapEl.innerHTML = siteHTML(true) + `<div class="openbar">▶ CLICK LAPTOP TO OPEN</div>`;
    document.body.insertBefore(lapEl, $(".crt"));
  } catch (e) { console.error("laptop screen failed", e); }
  onResize(); addEventListener("resize", onResize);
  bindPointer(canvas);
}
function onResize() {
  const base = coarse || isMobile() ? [180, 150, 120][qStep] : 240;
  const full = Math.max(base, Math.min(innerHeight, 720));
  ih = Math.round(full + (base - full) * pxAmt); iw = Math.round(ih * innerWidth / innerHeight);
  renderer.setSize(iw, ih, false); rt.setSize(iw, ih);
  camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 78 : 62; camera.updateProjectionMatrix();
  const off = reduced || pxAmt < .02, k = 1 + 1.4 * pxAmt;
  U.uSnap.value.set(off ? 4000 : iw / k, off ? 4000 : ih / k);
}

/* ============================ ROOM (fixed world geometry) ============================ */
function blob(x, z, r, y = DY) { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: T.blob, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; at(m, x, y + .002, z); }
function createRoom() {
  const R = { noAffine: true };
  const floor = mesh(new THREE.PlaneGeometry(6, 6, 16, 16), 0xffffff, T.floor, R); floor.rotation.x = -Math.PI / 2; at(floor, 0, 0, 0);
  const back = mesh(new THREE.PlaneGeometry(4.4, 2.6, 22, 13), 0xffffff, T.wallBack, R); at(back, 0, 1.3, -.95);
  // left wall with a REAL opening for the window (local x = -(z - .55), local y = y - 1.3)
  const wsh = new THREE.Shape(); wsh.moveTo(-1.5, -1.3); wsh.lineTo(1.5, -1.3); wsh.lineTo(1.5, 1.3); wsh.lineTo(-1.5, 1.3); wsh.lineTo(-1.5, -1.3);
  const hole = new THREE.Path(); hole.moveTo(.25, -.25); hole.lineTo(.25, .55); hole.lineTo(1.25, .55); hole.lineTo(1.25, -.25); hole.lineTo(.25, -.25); wsh.holes.push(hole);
  const left = mesh(new THREE.ShapeGeometry(wsh), 0xffffff, T.wallLeft, R); left.rotation.y = Math.PI / 2; at(left, -2.1, 1.3, .55);
  const right = mesh(new THREE.PlaneGeometry(3, 2.6, 15, 13), 0xffffff, T.wallSide, R); right.rotation.y = -Math.PI / 2; at(right, 2.1, 1.3, .55);
  const front = mesh(new THREE.PlaneGeometry(4.4, 2.6, 22, 13), 0xffffff, T.wallFront, R); front.rotation.y = Math.PI; at(front, 0, 1.3, 2.05);
  const ceil = mesh(new THREE.PlaneGeometry(4.4, 3, 11, 8), 0x3a2c30, null, R); ceil.rotation.x = Math.PI / 2; at(ceil, 0, 2.6, .55);
  [-2.08, 2.08].forEach(x => at(B(.05, 2.6, .05, 0x3a2418), x, 1.3, 2.03));
  at(B(4.4, .1, .03, 0x3a2418), 0, .05, 2.04);
  // ceiling light fixture
  at(CY(.18, .18, .02, 0x8a8478, 10), 0, 2.59, .5);
  anim.ceilBulb = at(new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .03, 10), new THREE.MeshBasicMaterial({ color: 0x5a5650 })), 0, 2.57, .5);
  // door on the wall facing the desk (behind the seat), next to the window-side corner
  at(B(.8, 2.0, .03, 0x7a4c2a, T.wood), -1.55, 1.0, 2.035);
  [[1.5], [.6]].forEach(([y]) => at(B(.6, .7, .012, 0x5e3a1e), -1.55, y, 2.016));
  [-1.97, -1.13].forEach(x => at(B(.05, 2.06, .05, 0x3a2418), x, 1.03, 2.03));
  at(B(.9, .05, .05, 0x3a2418), -1.55, 2.04, 2.03);
  at(SP(.03, 0xd9a441, 0), -1.24, 1.0, 2.0);
  // corner trims: verify the corners stay put while looking around
  [-2.08, 2.08].forEach(x => at(B(.05, 2.6, .05, 0x3a2418), x, 1.3, -.93));
  at(B(4.4, .1, .03, 0x3a2418), 0, .05, -.94);
  at(B(4.4, .05, .03, 0x3a2418), 0, 2.56, -.94);
  // office chair under the viewer
  {
    const ch = new THREE.Group(); ch.position.set(0, 0, 1.0); scene.add(ch);
    at(B(.5, .08, .48, 0x2a2a3a), 0, .48, 0, ch);          // seat cushion
    at(B(.46, .02, .44, 0x3a3a50), 0, .53, 0, ch);
    at(B(.48, .55, .07, 0x2a2a3a), 0, .82, .24, ch);       // backrest
    at(B(.04, .3, .04, 0x18181f), 0, .6, .22, ch);
    [-.27, .27].forEach(x => { at(B(.05, .2, .05, 0x18181f), x, .58, 0, ch); at(B(.08, .03, .3, 0x18181f), x, .69, 0, ch); });
    at(CY(.03, .03, .38, 0x6a6a78), 0, .25, 0, ch);        // gas lift
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, leg = at(B(.3, .03, .05, 0x18181f), Math.cos(a) * .15, .06, Math.sin(a) * .15, ch); leg.rotation.y = -a;
      at(SP(.03, 0x101014), Math.cos(a) * .29, .03, Math.sin(a) * .29, ch);
    }
    blob(0, 1.0, .35, 0);
  }
  // desk
  at(B(3, .06, 1.25, 0xffffff, T.wood), 0, DY - .03, -.12);
  at(B(3.04, .04, 1.29, 0x5e3a1e), 0, DY - .07, -.12);
  [[-1.42, -.68], [1.42, -.68], [-1.42, .44], [1.42, .44]].forEach(([x, z]) => at(B(.07, DY - .06, .07, 0x5e3a1e), x, (DY - .06) / 2, z));
  at(B(.6, .5, 1.1, 0x7a4c2a, T.wood), -1.05, .45, -.12);
  try { createWindow(); } catch (e) { console.error("window build failed", e); }
  createShelfBG();
}
function createWindow() {
  // --- layered window: opening z -.7..0.3, y 1.05..1.85, wall thickness .1 (x -2.1 → -2.2)
  if (!T.night) { skyCur = skyTarget(); T.night = ctex(SKY_W, SKY_H, (x) => drawSkyWide(x, skyCur)); }
  const WC = 0x16285a, REV = 0x0c1838, PY = (m) => { m.rotation.y = Math.PI / 2; return m; };
  // reveal liners: overlap each other + the casing so no wall peeks through
  at(B(.13, .05, 1.08, REV), -2.14, 1.865, -.2); at(B(.13, .05, 1.08, REV), -2.14, 1.035, -.2);
  at(B(.13, .86, .05, REV), -2.14, 1.45, .31); at(B(.13, .86, .05, REV), -2.14, 1.45, -.71);
  // casing (proud of the wall, extra overlap), sill + apron
  at(B(.05, .1, 1.2, WC), -2.08, 1.89, -.2);
  at(B(.05, 1.0, .1, WC), -2.08, 1.44, .34); at(B(.05, 1.0, .1, WC), -2.08, 1.44, -.74);
  at(B(.05, .06, 1.2, WC), -2.08, 1.02, -.2);
  at(B(.13, .035, 1.18, WC), -2.035, 1.0, -.2); at(B(.02, .06, .92, REV), -2.07, .95, -.2);
  // clothing hooks centred on the wall between the window and the door corner: denim jacket + blue lanyard
  {
    const hk = new THREE.Group(); scene.add(hk);
    const ZC = 1.2;
    at(B(.02, .05, .62, 0x3a2418), -2.09, 1.85, ZC, hk);
    [ZC - .2, ZC, ZC + .2].forEach(z => { at(B(.06, .015, .015, 0xb8bcc8), -2.06, 1.84, z, hk); at(B(.015, .03, .015, 0xb8bcc8), -2.035, 1.855, z, hk); });
    // bigger denim trucker jacket: body, collar, sleeves, chest pockets, seams, buttons, waistband
    const DEN = 0x4a72ad, DEN2 = 0x34578c, DEN3 = 0x5c86c0, Z0 = ZC - .06;
    at(B(.07, .66, .46, DEN), -2.055, 1.46, Z0, hk);
    at(B(.075, .1, .3, DEN2), -2.05, 1.79, Z0, hk);                     // collar
    [-1, 1].forEach(s => at(B(.072, .14, .07, DEN3), -2.05, 1.72, Z0 + s * .12, hk)); // collar points
    [-1, 1].forEach(s => at(B(.06, .6, .11, DEN2), -2.062, 1.47, Z0 + s * .28, hk));  // sleeves
    [-1, 1].forEach(s => at(B(.062, .05, .12, DEN3), -2.062, 1.15, Z0 + s * .28, hk)); // cuffs
    [-1, 1].forEach(s => { at(B(.003, .09, .11, DEN2), -2.018, 1.6, Z0 + s * .11, hk); at(B(.003, .02, .11, DEN3), -2.016, 1.65, Z0 + s * .11, hk); });
    at(B(.003, .64, .008, 0x1a2550), -2.018, 1.46, Z0, hk);
    [-1, 1].forEach(s => at(B(.003, .5, .005, 0x1a2550), -2.018, 1.4, Z0 + s * .17, hk));
    [1.7, 1.56, 1.42, 1.28].forEach(y => at(B(.006, .02, .02, 0x1a2550), -2.015, y, Z0 + .015, hk));
    at(B(.074, .06, .46, DEN2), -2.052, 1.15, Z0, hk);                  // waistband
    at(B(.008, .5, .015, 0x8ecdf5), -2.008, 1.6, ZC + .1, hk);
    at(B(.012, .08, .06, 0xf2ead8), -2.006, 1.32, ZC + .1, hk); at(B(.002, .02, .04, 0x8ecdf5), -1.999, 1.33, ZC + .1, hk);
    hitProxy(hk, .15, .8, .7, -2.05, 1.5, ZC);
    egg("hooks", hk, "COAT HOOKS", () => { blip(); toast(pickLine(["A DENIM JACKET. CANADIAN TUXEDO: 50% COMPLETE.", "A BLUE LANYARD. THE BADGE SAYS 'AUTHORIZED HUMAN'.", "BENTO HAS CLAIMED THE JACKET SLEEVE AS A NAP SPOT."])); });
  }
  // glass pane + mullions in front of it
  const glass = PY(new THREE.Mesh(new THREE.PlaneGeometry(1, .8), new THREE.MeshBasicMaterial({ map: T.grime, color: 0xc0d0e8, transparent: true, opacity: .55, depthWrite: false })));
  at(glass, -2.168, 1.45, -.2);
  anim.sheen = PY(new THREE.Mesh(new THREE.PlaneGeometry(1, .8), new THREE.MeshBasicMaterial({ map: T.sheen, transparent: true, opacity: .08, depthWrite: false, blending: THREE.AdditiveBlending })));
  at(anim.sheen, -2.166, 1.45, -.2);
  at(B(.04, .8, .03, WC), -2.15, 1.45, -.2); at(B(.04, .03, 1.0, WC), -2.15, 1.45, -.2);
  at(B(.02, .025, 1.0, WC), -2.18, 1.06, -.2); at(B(.02, .025, 1.0, WC), -2.18, 1.84, -.2);
  // exterior: 3 billboard layers far behind the wall (fog off so they read)
  const ext = (map, w, h, x, y, z, o = {}) => at(PY(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial(Object.assign({ map, fog: false, transparent: !!o.alpha, alphaTest: o.alpha ? .5 : 0 }, o.m || {})))), x, y, z);
  anim.extSky = ext(T.night, 26, 15, -10, 2.4, -3);
  ext(null, 26, 3.5, -9.6, .9, -3, { m: { color: 0xc8d4e8, transparent: true, opacity: .2, depthWrite: false } });
  anim.extMid = ext(T.cityMid, 13, 3.4, -6.5, .5, -2.6, { alpha: 1 });
  anim.extNear = ext(T.near, 4.2, 3.6, -3.4, 1.0, -.45, { alpha: 1 });
  // light falling through: cross-pattern pools on floor and desk
  const poolM = () => new THREE.MeshBasicMaterial({ map: T.winPool, color: 0x8090c0, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(.7, .95), poolM()); pf.rotation.x = -Math.PI / 2; at(pf, -1.72, .004, -.15);
  const pd = new THREE.Mesh(new THREE.PlaneGeometry(.35, .7), poolM()); pd.rotation.x = -Math.PI / 2; at(pd, -1.25, DY + .004, -.2);
  anim.winPools = [pf, pd];
}
function createShelfBG() {
  // background book shelf (right)
  const bsh = new THREE.Group(); scene.add(bsh);
  at(B(.9, .03, .18, 0x5e3a1e), 1.4, 1.55, -.86, bsh);
  for (let i = 0; i < 9; i++) { const h = .14 + (i * 7 % 5) * .02, wd = .06 + (i % 3) * .01; at(B(wd, h, .14, 0xffffff, T.books[i]), 1.04 + i * .085, 1.565 + h / 2, -.86, bsh); }
  at(B(.05, .2, .15, 0xc2402a), 1.8, 1.665, -.86, bsh); at(B(.052, .03, .152, 0xffcc4d), 1.8, 1.7, -.86, bsh);
  hitProxy(bsh, .95, .35, .22, 1.4, 1.7, -.86);
  // blue placeholder poster on the cat-tower wall near the bookshelf corner
  const ptex = T.poster || ctex(48, 64, (x, w, h) => {
    x.fillStyle = "#1d3f8c"; x.fillRect(0, 0, w, h);
    for (let i = -h; i < w; i += 8) { x.fillStyle = "#2a5ac0"; x.beginPath(); x.moveTo(i, h); x.lineTo(i + 4, h); x.lineTo(i + 4 + h, 0); x.lineTo(i + h, 0); x.fill(); }
    x.strokeStyle = "#8ab0ff"; x.setLineDash([3, 2]); x.strokeRect(3.5, 3.5, w - 7, h - 7);
    x.fillStyle = "#e8f0ff"; x.font = "bold 7px monospace"; x.textAlign = "center"; x.fillText("PLACE", w / 2, h / 2 - 2); x.fillText("HOLDER", w / 2, h / 2 + 7);
  });
  // bigger, tilted, centred between the back corner and the cat tower
  const pg = new THREE.Group(); pg.position.set(2.055, 1.62, -.1); pg.rotation.y = -Math.PI / 2; scene.add(pg);
  const pt = new THREE.Group(); pt.rotation.z = .07; pg.add(pt);
  // layered stack (front faces, local z): backing .000 → artwork .008 → glass .016 → stickers .02+
  // moulding inner opening .64 x .86 fully contains the .62 x .84 artwork (1cm margin each side)
  at(B(.66, .88, .012, 0x14285c), 0, 0, -.006, pt);
  const FR = 0x2a1c14, fb = (w, h, x, y) => at(B(w, h, .03, FR), x, y, .009, pt);
  fb(.72, .04, 0, .45); fb(.72, .04, 0, -.45); fb(.04, .86, -.34, 0); fb(.04, .86, .34, 0);
  at(mesh(new THREE.PlaneGeometry(.62, .84), 0xffffff, ptex, { noAffine: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 0, 0, .008, pt);
  at(new THREE.Mesh(new THREE.PlaneGeometry(.62, .84), new THREE.MeshBasicMaterial({ color: 0xbfd4ff, transparent: true, opacity: .07, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), 0, 0, .016, pt);
  // two sticky notes near the bottom-right corner
  const stex = (bg, ink) => ctex(16, 16, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = "rgba(0,0,0,.15)"; x.fillRect(0, 0, w, 3); x.fillStyle = ink; [6, 9, 12].forEach((y, i) => x.fillRect(3, y, 10 - i * 2, 1)); });
  const SPO = { noAffine: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
  const s1 = at(mesh(new THREE.PlaneGeometry(.13, .13), 0xffffff, stex("#ffe866", "#6a5a20"), SPO), .22, -.33, .028, pt); s1.rotation.z = -.18;
  const s2 = at(mesh(new THREE.PlaneGeometry(.12, .12), 0xffffff, stex("#ff9ec4", "#7a2a4a"), SPO), .3, -.24, .034, pt); s2.rotation.z = .22;
  egg("poster", pg, "POSTER", () => { blip(); toast(pickLine(["A BLUE PLACEHOLDER POSTER. VERY AVANT-GARDE.", "POSTER PENDING. THE BLUE IS NON-NEGOTIABLE."])); });
  egg("dict", bsh, "BOOKSHELF", () => { blip(); toast(pickLine(["AN ENGLISH DICTIONARY WITH PICTURES. THE CAT PAGES ARE SUSPICIOUSLY WORN.", "KARINA'S PICTURE DICTIONARY. 'A' IS FOR APPLE. 'B' IS FOR BENTO (HANDWRITTEN, IN PAW).", "AN ENGLISH DICTIONARY WITH PICTURES. SOMEONE FURRY HAS BEEN STUDYING."])); });
}

/* ============================ OBJECTS ============================ */
function reg(id, group, o = {}) {
  const e = Object.assign({ id, group, meshes: [], tab: true, enabled: true, dist: .5, label: id.toUpperCase() }, o);
  group.traverse(m => { if (m.isMesh) { if (!m.userData.e) pickables.push(m); m.userData.e = e; if (m.material.emissive) e.meshes.push(m); } });
  entries.push(e); return e;
}
const egg = (name, g, label, act) => reg("egg-" + name, g, { label, aria: label + " (easter egg)", act, egg: true, dist: .4 });
function computeView(e) {
  const box = new THREE.Box3().setFromObject(e.group); e.center = box.getCenter(new THREE.Vector3());
  const dir = SEAT.clone().sub(e.center); dir.y = Math.max(dir.y, .35); dir.normalize();
  e.viewPos = e.center.clone().addScaledVector(dir, e.dist); e.viewPos.y += .04;
}
const E = id => entries.find(x => x.id === id);
function buildObjects() {
  // layout (sixth revision): photo + plaque back toward the wall at normal size; printer + phone near the seat again
  // footprints (x / z): photo -.66..-.44 / -.52..-.38 · plate -.40..-.10 / -.26..-.10 · laptop -.28...28 / .03...41
  // printer -.89..-.51 / -.08..+.48 · phone -.45..-.35 / .22...38 · lamp shade ≤ z -.10 → all ≥2cm apart



  const lap = createLaptop(); lap.position.set(0, DY, .22); scene.add(lap); blob(0, .22, .34);
  reg("laptop", lap, { label: "LAPTOP · WORK & RESEARCH", aria: "Laptop: open Karina's work, research, experience, education and awards page", act: () => go("laptop"), dist: .5 });



  const aw = createAwards(); aw.position.set(0, 1.5, -.86); scene.add(aw);
  reg("awards", aw, { label: "AWARDS SHELF", aria: "Wall awards shelf: open all awards", act: () => go("awards"), dist: .75 });
  anim.trophies.forEach((t, i) => reg("award" + i, t, { tab: false, label: C.awards[i].result, act: () => go("awards", { sel: i }, "awards") }));
  reg("egg-plant", anim.plant, { label: "PLANT", aria: "Plant (easter egg)", egg: true, dist: .4, act: () => { if (sfx) for (let i = 0; i < 6; i++) noise(.08, .05, i * .06, 4000 + Math.random() * 2000, 1.5); toast("THE LEAVES RUSTLE… *SHHHHK*"); } });

  const sc = createScore(); sc.position.set(-1.1, 1.28, -.92); scene.add(sc);
  reg("choir", sc, { label: "FRAMED CHORAL SCORE", aria: "Framed choral score: open choir background", act: () => { choirChime(); go("choir"); }, dist: .5 });

  const pr = createPrinter(); pr.position.set(-.7, DY, .06); pr.rotation.y = .08; scene.add(pr); blob(-.7, .12, .26);
  reg("printer", pr, { label: "PRINTER", aria: "Printer: prints Karina's resume", act: printerClick, dist: .6 });
  anim.paperE = reg("paper", anim.paper, { label: "▶ CLICK THE RESUME", aria: "Printed resume: open and download", enabled: false, act: () => go("resume", {}, "paper"), dist: .4 });

  const bin = createBin(); bin.scale.setScalar(1.3); bin.position.set(-1.65, 0, .62); scene.add(bin); blob(-1.65, .62, .22, 0);
  anim.binE = reg("bin", bin, { labelY: .34, label: "TRASH BIN · HITS: " + hits, aria: "Trash bin: auto-throw the paper ball", act: () => (PS.state === "held" || PS.state === "ball") ? throwBall(null, true) : toast(C.bento.throw.empty), dist: .7 });
  anim.ball = new THREE.Group(); const bm = mesh(new THREE.IcosahedronGeometry(.045, 0), 0xffffff, T.ball); anim.ballMesh = bm; anim.ball.add(bm); hitProxy(anim.ball, .14, .14, .14, 0, 0, 0); anim.ball.visible = false; scene.add(anim.ball);
  anim.ballE = reg("ball", anim.ball, { label: "▶ PICK UP & THROW", aria: "Crumpled resume: pick it up to throw at the bin", enabled: false, act: pickUpBall, dist: .4 });

  const cat = createBento(); cat.position.set(.8, DY, .12); cat.rotation.y = -.8; scene.add(cat); blob(.8, .12, .3);
  anim.bentoE = reg("bento", cat, { label: "BENTO · ASK ME", aria: "Bento the cat: chat with Bento about Karina", act: () => { meow(); anim.bentoHop = 1; go("bento"); }, dist: .62 });

  createProps();
  checkOverlaps();
}
// dev check: report any desk props whose visible-mesh bounding boxes overlap (with a 2cm buffer)
function checkOverlaps() {
  const pad = .02, list = entries.filter(e => e.group.parent === scene && !/award|paper|ball|bin/.test(e.id)).map(e => {
    const b = new THREE.Box3(); e.group.updateMatrixWorld(true);
    // skip invisible hit proxies and flat light/shadow decals (depthWrite:false)
    e.group.traverse(m => { if (m.isMesh && m.material !== PROXY_MAT && m.material.depthWrite !== false) b.expandByObject(m); });
    return { id: e.id, b: b.expandByScalar(pad / 2) };
  });
  const bad = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (!list[i].b.isEmpty() && list[i].b.intersectsBox(list[j].b)) bad.push(list[i].id + " × " + list[j].id);
  if (bad.length) console.warn("[desk] overlapping props:", bad); else console.info("[desk] ✔ no overlapping props");
}

function createPhoto() {
  const g = new THREE.Group();
  // original size (scale 1); higher-res mipmapped texture keeps it legible
  const f = new THREE.Group(); f.position.y = .15; f.rotation.x = -.18; g.add(f);
  at(B(.22, .28, .02, 0x3a2418), 0, 0, 0, f);
  const pic = at(mesh(new THREE.PlaneGeometry(.18, .23), 0xffffff, T.photo, { noAffine: true }), 0, 0, .011, f);
  // SWAPPABLE: content.json → profile.photo (default textures/profile-photo.svg, 4:5 portrait). Falls back to drawn placeholder.
  const src = C.profile.photo || "textures/profile-photo.svg";
  new THREE.TextureLoader().load(src, tx => { tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.NearestMipmapNearestFilter; pic.material.map = tx; pic.material.needsUpdate = true; }, undefined, () => console.warn("profile photo not found:", src));
  const st = at(B(.03, .2, .01, 0x3a2418), 0, .09, -.07, g); st.rotation.x = .5;
  pic.position.z = .013; pic.material.polygonOffset = true; pic.material.polygonOffsetFactor = -2; pic.material.polygonOffsetUnits = -2;
  hitProxy(g, .3, .34, .2, 0, .15, 0);
  return g;
}
function createPlate() {
  // original-size placard (.26 x .10), tilt -.55: lowest edge ≈ .055-.05*cos(.55) ≈ 13mm above desk
  const g = new THREE.Group();
  const p = new THREE.Group(); p.position.set(0, .055, 0); p.rotation.x = -.55; g.add(p);
  at(B(.26, .1, .016, 0x2a1c14), 0, 0, 0, p);
  const face = at(mesh(new THREE.PlaneGeometry(.25, .094), 0xffffff, T.plate, { noAffine: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0, 0, .0085, p);
  // SWAPPABLE (optional): content.json → textures.namePlate (≈3:1, e.g. 768×256). Empty = drawn plaque.
  const ps = C.textures && C.textures.namePlate;
  if (ps) new THREE.TextureLoader().load(ps, tx => { tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.NearestMipmapNearestFilter; face.material.map = tx; face.material.needsUpdate = true; });
  at(B(.22, .02, .05, 0x2a1c14), 0, .01, -.045, g); // base brace behind
  hitProxy(g, .32, .14, .14, 0, .06, -.03);
  return g;
}
function createLaptop() {
  const g = new THREE.Group();
  at(B(.56, .022, .38, 0x2e2e34), 0, .011, 0, g);
  const PO = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  // RGB backlit keyboard: unlit material so it glows even with the lamp off
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(.46, .16), new THREE.MeshBasicMaterial(Object.assign({ map: T.keys }, PO))); kb.rotation.x = -Math.PI / 2; at(kb, 0, .025, -.06, g);
  const tp = mesh(new THREE.PlaneGeometry(.13, .07), 0x3c3c44, null, PO); tp.rotation.x = -Math.PI / 2; at(tp, 0, .025, .12, g);
  const lid = new THREE.Group(); lid.position.set(0, .026, -.185); lid.rotation.x = -.22; g.add(lid);
  at(B(.56, .36, .015, 0x2e2e34), 0, .18, 0, lid);
  anim.screen = at(new THREE.Mesh(new THREE.PlaneGeometry(.52, .33), new THREE.MeshBasicMaterial(Object.assign({ color: 0xf3efe6 }, PO))), 0, .185, .011, lid);
  // mouse dongle on the side port
  at(B(.014, .008, .022, 0x18181c), .287, .011, .08, g);
  // faint RGB backlight spill
  anim.kbLight = new THREE.PointLight(0xff00ff, .35, .5); anim.kbLight.position.set(0, .07, -.04); g.add(anim.kbLight);
  return g;
}
function createDeskPhone() {
  // modern slab smartphone: rounded rect body, metal frame, near-bezel-less screen, camera bump on back
  const g = new THREE.Group();
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const PO = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const body = new THREE.Group(); body.rotation.x = .035; body.position.y = .004; g.add(body); // rests tilted on its camera bump
  const frame = mesh(new THREE.ExtrudeGeometry(rr(.075, .155, .012), { depth: .008, bevelEnabled: false, curveSegments: 2 }), 0x9aa0aa); frame.rotation.x = -Math.PI / 2; at(frame, 0, 0, 0, body);
  const scr = mesh(new THREE.ShapeGeometry(rr(.07, .15, .01), 2), 0x10131c, null, Object.assign({ emissive: 0x141a2e }, PO)); scr.rotation.x = -Math.PI / 2; at(scr, 0, .0082, 0, body);

  at(B(.012, .002, .004, 0x05060a), 0, .0086, -.066, body); // punch-hole/island
  // camera bump on the back (underside, near the top) — visible from the side
  at(B(.034, .004, .034, 0x5a5e68), -.016, -.002, -.052, body);
  [[-.024, -.06], [-.008, -.044]].forEach(([x, z]) => at(CY(.006, .006, .004, 0x0a0a10, 8), x, -.004, z, body));
  at(B(.002, .003, .02, 0x7a808a), .0385, .004, -.03, body); // side buttons
  return g;
}
function createAwards() {
  // wall shelf above the laptop
  const g = new THREE.Group();
  at(B(1.0, .03, .17, 0x5e3a1e), 0, 0, 0, g);
  at(B(1.0, .015, .02, 0x3a2418), 0, -.01, .085, g);
  [-.4, .4].forEach(x => { at(B(.03, .1, .03, 0x3a2418), x, -.06, -.06, g); at(B(.03, .03, .12, 0x3a2418), x, -.03, 0, g); });
  // chrome texture: banded highlights
  const chrome = tint => { const t = ctex(16, 32, (x, w, h) => { const cs = ["#fff", "#c8ccd8", "#6a6e7c", "#e8ecf4", "#9094a4", "#40444e", "#d8dce8", "#a0a4b4"]; for (let y = 0; y < h; y++) { x.fillStyle = cs[(y >> 2) % cs.length]; x.fillRect(0, y, w, 1); } x.fillStyle = "#fff"; x.fillRect(3, 0, 2, h); x.globalAlpha = .45; x.fillStyle = tint; x.fillRect(0, 0, w, h); }); return t; };
  const chromeG = chrome("#e8b020"), chromeS = chrome("#b8c0d8"), chromeB = chrome("#c8803a");
  const CM = (geo, map) => new THREE.Mesh(geo, psMat(0xffffff, map, { emissive: 0x222222 }));
  const certTex = ctex(64, 48, (x, w, h) => { x.fillStyle = "#f4f0e6"; x.fillRect(0, 0, w, h); x.fillStyle = "#c2a040"; x.fillRect(2, 2, w - 4, 2); x.fillRect(2, h - 4, w - 4, 2); x.fillRect(2, 2, 2, h - 4); x.fillRect(w - 4, 2, 2, h - 4); x.fillStyle = "#2a1c14"; x.fillRect(16, 9, 32, 3); x.fillStyle = "#888"; for (let i = 0; i < 4; i++) x.fillRect(12, 17 + i * 5, 40 - (i % 2) * 8, 1); x.fillStyle = "#b8323a"; x.beginPath(); x.arc(48, 38, 6, 0, 7); x.fill(); x.fillStyle = "#ffcc4d"; x.fillRect(46, 36, 4, 4); });
  const awards = C.awards;
  const findIdx = (type, skip = []) => awards.findIndex((a, i) => a.type === type && !skip.includes(i));
  const t1 = findIdx("trophy"), t2 = findIdx("trophy", [t1]), md = findIdx("medal"), md2 = findIdx("medal", [md]), ct = awards.findIndex(a => a.type !== "trophy" && a.type !== "medal");
  const used = [t1, t2, md, md2, ct].filter(i => i >= 0);
  const rest = awards.map((_, i) => i).filter(i => !used.includes(i));
  const slot = (want) => want >= 0 ? want : rest.shift();
  const I = { t1: slot(t1), t2: slot(t2), md: slot(md), ct: slot(ct), md2: md2 >= 0 ? md2 : undefined };
  anim.trophies = [];
  const put = (idx, t) => { g.add(t); if (idx == null) return; anim.trophies[idx] = t; };
  // winged laurel trophy: black tapered base, gold bell, feathered wings cradling a medallion
  const mkTrophy = (x, map, s) => { const t = new THREE.Group(); t.position.set(x, .015, .01); t.scale.setScalar(s);
    const blk = 0x141216;
    const b1 = at(CY(.05, .058, .05, blk, 4), 0, .025, 0, t); b1.rotation.y = Math.PI / 4;
    const b2 = at(CY(.06, .06, .008, blk, 4), 0, .004, 0, t); b2.rotation.y = Math.PI / 4;
    at(CM(new THREE.CylinderGeometry(.012, .026, .035, 10), map), 0, .068, 0, t);
    at(CM(new THREE.SphereGeometry(.012, 8, 6), map), 0, .092, 0, t);
    at(CM(new THREE.CylinderGeometry(.005, .007, .03, 6), map), 0, .112, 0, t);

    const ring = CM(new THREE.TorusGeometry(.03, .007, 6, 14), map); at(ring, 0, .175, .004, t);
    const disc = CM(new THREE.CylinderGeometry(.024, .024, .004, 14), map); disc.rotation.x = Math.PI / 2; at(disc, 0, .175, .004, t);
    at(B(.01, .01, .004, 0xb8323a), 0, .175, .008, t).rotation.z = Math.PI / 4;
    hitProxy(t, .12, .26, .08, 0, .12, 0); return t; };
  put(I.t1, mkTrophy(-.2, chromeG, 1.25));
  // certificate behind trophies, leaning on wall
  { const t = new THREE.Group(); t.position.set(0, .015, -.06);
    const fr = at(B(.26, .19, .012, 0x3a2418), 0, .095, 0, t); fr.rotation.x = -.1;
    const p = at(mesh(new THREE.PlaneGeometry(.23, .165), 0xffffff, certTex), 0, .095, .008, t); p.rotation.x = -.1;
    hitProxy(t, .26, .2, .03, 0, .1, 0); put(I.ct, t); }
  // medal hanging off the front edge, wreath + number
  const mkMedal = (px, idx, map, cA, cB, cC, rA, rB, def) => {
    const num = ((awards[idx] && String(awards[idx].result).match(/\d+/)) || [def])[0];
    const face = ctex(32, 32, (x, w, h) => { x.fillStyle = cA; x.beginPath(); x.arc(16, 16, 15, 0, 7); x.fill(); x.fillStyle = cB; x.beginPath(); x.arc(16, 16, 12, 0, 7); x.fill(); x.fillStyle = cC; x.beginPath(); x.arc(16, 16, 11, 0, 7); x.fill();
      x.fillStyle = "#3f7a4a"; for (let a = 0; a < 9; a++) { const an = Math.PI * .6 + a * .2; [1, -1].forEach(sd => { const ax = 16 + Math.cos(an) * 8 * sd, ay = 16 + Math.sin(an) * 8; x.fillRect(ax - 1 | 0, ay - 1 | 0, 3, 2); }); }
      x.fillStyle = "#1c120a"; x.font = PX(num.length > 1 ? 9 : 12); x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(num, 16, 15); });
    // sits in front of the shelf lip (lip ends at z≈.095) so nothing clips
    const t = new THREE.Group(); t.position.set(px, .015, .11);
    at(B(.022, .004, .07, rA), -.008, .003, -.035, t); at(B(.022, .004, .07, rB), .012, .003, -.035, t);
    at(B(.022, .09, .004, rA), -.008, -.042, .004, t); at(B(.022, .09, .004, rB), .012, -.042, .004, t);
    const d = CM(new THREE.CylinderGeometry(.034, .034, .008, 12), map); d.rotation.x = Math.PI / 2; at(d, .002, -.11, .008, t);
    at(mesh(new THREE.CircleGeometry(.03, 12), 0xffffff, face), .002, -.11, .0135, t);
    hitProxy(t, .08, .16, .04, 0, -.06, 0); return t;
  };
  put(I.md, mkMedal(.28, I.md, chromeG, "#e8b830", "#fff4b0", "#c89018", 0xb8323a, 0x2a3a8c, "1"));
  put(I.md2, mkMedal(.41, I.md2, chromeS, "#c8ccd8", "#ffffff", "#9094a4", 0x3f7a4a, 0xffcc4d, "2"));
  // plant where the 2nd medal was
  { const p = new THREE.Group(); p.position.set(-.32, .015, 0);
    at(CY(.03, .022, .05, 0xc2602a), 0, .025, 0, p); at(CY(.032, .032, .008, 0xa84e20), 0, .05, 0, p);
    [[0, .08, 0, .03], [-.02, .1, .01, .022], [.022, .095, -.01, .024], [0, .125, 0, .018]].forEach(([x, y, z, r]) => at(SP(r, 0x3f7a4a, 0), x, y, z, p));
    g.add(p); anim.plant = p; hitProxy(p, .1, .16, .1, 0, .07, 0); }
  // any remaining awards: hidden placeholders so indices stay registered (no tiny certs)
  awards.forEach((_, i) => { if (!anim.trophies[i]) { const t = new THREE.Group(); t.visible = false; hitProxy(t, .001, .001, .001, 0, .05, 0); anim.trophies[i] = t; g.add(t); } });
  return g;
}
function createScore() {
  // large desk-standing frame leaning on the wall, turned toward the seat
  const g = new THREE.Group(), f = new THREE.Group(); f.position.y = .27; g.add(f);
  at(B(.64, .5, .025, 0x2a1c14), 0, 0, 0, f);
  at(B(.6, .46, .027, 0xd9a441), 0, 0, 0, f);
  const pane = at(mesh(new THREE.PlaneGeometry(.54, .4, 3, 3), 0xffffff, T.score, { noAffine: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 0, 0, .016, f);
  // raised moulding so the score sits recessed, plus glass + backing shadow
  [[0, .215, .6, .03], [0, -.215, .6, .03]].forEach(([x, y, w, h]) => at(B(w, h, .035, 0xb88a30), x, y, .03, f));
  [[-.285, 0], [.285, 0]].forEach(([x, y]) => at(B(.03, .46, .035, 0xb88a30), x, y, .03, f));
  at(new THREE.Mesh(new THREE.PlaneGeometry(.54, .4), new THREE.MeshBasicMaterial({ map: T.sheen, transparent: true, opacity: .07, depthWrite: false, blending: THREE.AdditiveBlending })), 0, 0, .046, f);
  at(B(.64, .5, .005, 0x140c08), .012, -.012, -.02, f);
  // SWAPPABLE: content.json → textures.choralScore (default textures/choral-score.svg, aspect 1.35:1). Falls back to the drawn score.
  const src = (C.textures && C.textures.choralScore) || "textures/choral-score.svg";
  new THREE.TextureLoader().load(src, tx => { tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.NearestMipmapLinearFilter; pane.material.map = tx; pane.material.needsUpdate = true; }, undefined, () => console.warn("choral score image not found:", src));
  return g;
}
function createPrinter() {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body); anim.printerBody = body;
  at(B(.38, .14, .28, 0xcfc8b8), 0, .07, 0, body);
  at(B(.3, .01, .2, 0x8a8478), 0, .145, -.02, body);
  const tray = at(B(.28, .12, .01, 0xbab3a3), 0, .2, -.14, body); tray.rotation.x = -.3;
  at(B(.26, .02, .04, 0x2a2a30), 0, .08, .14, body);
  // output tray: top surface at y=.025, spans z .14→.42
  at(B(.26, .01, .28, 0xbab3a3), 0, .02, .28, body);
  anim.led = at(B(.02, .01, .01, 0x40ff60), .15, .12, .141, body); anim.led.material.emissive = new THREE.Color(0x103010);
  // paper: flat sheet, emerges from slot (y=.08) and settles 7mm above tray top
  const paper = new THREE.Group(); paper.position.set(0, .08, -.02); paper.visible = false; g.add(paper);
  const sheet = mesh(new THREE.PlaneGeometry(.2, .27), 0xffffff, T.paper, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); sheet.rotation.x = -Math.PI / 2; sheet.position.z = .135; paper.add(sheet);
  anim.paper = paper; anim.sheet = sheet;
  return g;
}
function createBin() {
  const g = new THREE.Group();
  const shell = mesh(new THREE.CylinderGeometry(.12, .095, .28, 8, 1, true), 0x55606e, null, { side: THREE.DoubleSide }); at(shell, 0, .14, 0, g);
  at(CY(.095, .095, .01, 0x3a404a), 0, .005, 0, g);
  const rim = mesh(new THREE.TorusGeometry(.12, .008, 4, 8), 0x8a94a2); rim.rotation.x = Math.PI / 2; at(rim, 0, .28, 0, g);
  return g;
}

/* ============================ BENTO (big fluffy Persian, doll face) ============================ */
function createBento() {
  // PSX: low-poly and faceted. Every form is a detail-0 icosahedron, a 4-6 sided cone,
  // a box or a low-segment cylinder, all forced to flat normals. MeshLambertMaterial has
  // no flatShading property in r128, so faceting comes from non-indexed geometry instead.
  const W = 0xf6f3ec, W2 = 0xe9e4da, K = 0x221e22, K2 = 0x312c33, G = 0x6e6872, P = 0xf0a0a8;
  const flat = g => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };
  const LP = (r, c) => mesh(flat(new THREE.IcosahedronGeometry(r, 0)), c);
  const CN = (r, h, s, c) => mesh(flat(new THREE.ConeGeometry(r, h, s)), c);
  const CYf = (rt, rb, h, c, s) => mesh(flat(new THREE.CylinderGeometry(rt, rb, h, s)), c);
  const Bf = (w, h, d, c) => mesh(flat(new THREE.BoxGeometry(w, h, d)), c);
  const UP = new THREE.Vector3(0, 1, 0);
  const tuft = (r, h, s, col, pos, dir, parent) => {
    const t = CN(r, h, s, col); t.position.copy(pos);
    t.quaternion.setFromUnitVectors(UP, dir.clone().normalize()); parent.add(t); return t;
  };
  const root = new THREE.Group(); root.scale.setScalar(.16);
  at(CYf(1.6, 1.7, .35, 0xe2d3b4, 6), 0, .17, 0, root);
  at(CYf(1.7, 1.7, .08, 0xc9b48e, 6), 0, .02, 0, root);
  const g = new THREE.Group(); root.add(g);
  const body = new THREE.Group(); body.position.y = .35; g.add(body);

  // one stocky faceted loaf, 0.78 : 1.00 : 0.70
  const torso = LP(1.12, W); torso.scale.set(1.08, .92, 1.0); torso.position.y = .92; body.add(torso);
  // back patch: centred on x, low enough to meet the tail base with no gap
  const back = LP(.66, K); back.scale.set(1.12, .68, .95); back.position.set(0, 1.05, -.62); body.add(back);

  // angular skirt fringe: hard spikes rather than bumps, so fur still reads at 240p
  let i, a;
  for (i = 0; i < 9; i++) {
    a = i / 9 * Math.PI * 2 + .2;
    if (Math.sin(a) > .3) continue;
    tuft(.34, .5, 4, Math.sin(a) < -.6 ? K2 : (i % 2 ? W : W2),
      new THREE.Vector3(Math.cos(a) * 1.05, .4, Math.sin(a) * .98),
      new THREE.Vector3(Math.cos(a) * .85, -1, Math.sin(a) * .85), body);
  }
  // the ruff: one faceted collar plus wedges, replacing the old 27 spheres
  const collar = CYf(1.02, .86, .52, W, 7); collar.position.set(0, 1.12, .1); body.add(collar);
  for (i = 0; i < 7; i++) {
    a = i / 7 * Math.PI * 2 + .35;
    if (Math.sin(a) > .55) continue;
    tuft(.3, .62, 4, i % 2 ? W : W2,
      new THREE.Vector3(Math.cos(a) * .98, 1.3, Math.sin(a) * .9 + .08),
      new THREE.Vector3(Math.cos(a) * .7, .75, Math.sin(a) * .7), body);
  }
  const bibTuft = CN(.16, .34, 4, K2); bibTuft.position.set(.1, 1.0, 1.06); bibTuft.rotation.x = .5; body.add(bibTuft);

  // paws: faceted and rounded, with a bean and three toes seated on the paw's own surface.
  // A detail-0 icosahedron puts its faces at 0.795 of the radius; each pad's centre is sunk
  // just inside that, so a pad can never float off.
  const padsOn = (p, r, sc) => {
    const R = r * .795;
    const seat = (m, ax, az, sink) => {
      const ay = -Math.sqrt(Math.max(1 - ax * ax - az * az, .04));
      m.position.set(ax * R * sink, ay * R * sink, az * R * sink);
    };
    const bean = LP(.1 * sc, P); bean.scale.set(1.3, .5, 1.05); seat(bean, 0, .08, .88); p.add(bean);
    [[-.42, .5], [0, .58], [.42, .5]].forEach(t => {
      const toe = LP(.052 * sc, P); toe.scale.set(1, .6, 1); seat(toe, t[0], t[1], .9); p.add(toe);
    });
  };
  anim.paws = [-1, 1].map(s => {
    const p = LP(.27, W); p.scale.set(1.12, .8, 1.35); p.position.set(s * .41, .17, .92);
    body.add(p); padsOn(p, .27, 1); return p;
  });
  anim.pawRest = anim.paws[1].position.clone();   // the wave reads this instead of a hardcoded spot
  [-1, 1].forEach(s => {
    const thigh = LP(.5, W); thigh.scale.set(.9, .82, 1.1); thigh.position.set(s * .76, .46, .1); body.add(thigh);
    tuft(.24, .46, 4, W2, new THREE.Vector3(s * 1.12, .36, 0), new THREE.Vector3(s * .9, -1, -.15), body);
    const foot = LP(.23, W); foot.scale.set(1.1, .76, 1.3); foot.position.set(s * .86, .14, .54);
    body.add(foot); padsOn(foot, .23, .84);
  });
  const hip = LP(.4, K2); hip.scale.set(.2, .6, 1.0); hip.position.set(-1.14, .52, .04); body.add(hip);

  // head: a faceted block widened by plain side mass (no pointed cheek wedges)
  const head = new THREE.Group(); head.position.set(0, 2.18, .5); g.add(head); anim.head = head;
  const skull = LP(.84, K); skull.scale.set(1.16, 1, .98); head.add(skull);
  head.add(catDecal(W, { r: .84, sx: 1.16, A: [0, .46], L: [-.40, -.30], R: [.40, -.30] }));
  const muzzle = LP(.46, W); muzzle.scale.set(1.1, .76, .66); muzzle.position.set(0, -.3, .54); head.add(muzzle);
  const snout = LP(.24, W); snout.scale.set(1.3, .84, .74); snout.position.set(0, -.27, .72); head.add(snout);
  const chin = LP(.28, W); chin.scale.set(1, .8, .9); chin.position.set(0, -.6, .38); head.add(chin);
  const mole = LP(.06, K); mole.scale.set(1, .8, .6); mole.position.set(-.19, -.43, .83); head.add(mole);
  [-1, 1].forEach(s => {
    const puff = LP(.42, K); puff.scale.set(.78, .94, .9); puff.position.set(s * .76, -.06, 0); head.add(puff);
    const jowl = LP(.3, W2); jowl.scale.set(.9, .8, .9); jowl.position.set(s * .58, -.52, .12); head.add(jowl);
  });
  // small faceted ears tucked into the fur
  anim.ears = [-1, 1].map(s => {
    const e = new THREE.Group(); e.position.set(s * .56, .62, -.08); e.rotation.z = -s * .6; head.add(e);
    const c = CN(.22, .34, 4, K); c.position.y = .11; e.add(c);
    const inner = CN(.13, .2, 4, P); inner.position.set(0, .07, .05); inner.scale.z = .6; e.add(inner);
    return e;
  });
  // sleepy eyes: 1.2x pre-stretch plus a dark upper lid over the top third
  const eyes = new THREE.Group(); eyes.position.set(0, .1, .8); head.add(eyes); anim.eyes = eyes;
  [-1, 1].forEach(s => {
    const eg = new THREE.Group(); eg.position.set(s * .31, 0, 0); eg.rotation.y = s * .22; eg.scale.y = 1.2; eyes.add(eg);
    const iris = CYf(.19, .19, .04, 0xa5501a, 6); iris.rotation.x = Math.PI / 2; eg.add(iris);
    iris.material.emissive = new THREE.Color(0); (anim.irises = anim.irises || []).push(iris);
    const pupil = CYf(.1, .1, .05, 0x0c0910, 6); pupil.rotation.x = Math.PI / 2; pupil.position.z = .006; eg.add(pupil);
    const hl = Bf(.06, .06, .02, 0xffffff); hl.material.emissive = new THREE.Color(0x888888); hl.position.set(.06, .03, .035); eg.add(hl);
    const lid = mesh(flat(new THREE.CylinderGeometry(.215, .215, .05, 6, 1, false, Math.PI / 2, Math.PI)), K);
    lid.rotation.set(Math.PI / 2, -s * .28, 0); lid.position.set(0, .09, .02); eg.add(lid);
  });
  const nose = CN(.07, .07, 3, P); nose.rotation.set(Math.PI / 2, 0, Math.PI); nose.position.set(0, -.16, .9); head.add(nose);
  [-1, 1].forEach(s => [-1, 1].forEach(k => {
    const wh = Bf(.42, .014, .014, 0xf6f1e8); wh.position.set(s * .34, -.3 + k * .04, .82);
    wh.rotation.set(0, s * .45, s * k * .16); head.add(wh);
  }));
  const mo = Bf(.018, .06, .012, 0x8a5a60); mo.position.set(0, -.232, .905); head.add(mo);
  [-1, 1].forEach(s => {
    const m2 = Bf(.075, .018, .012, 0x8a5a60); m2.position.set(s * .045, -.277, .935); m2.rotation.z = s * .5; head.add(m2);
  });
  // tail: 6 tapering faceted segments plus spikes
  const tail = new THREE.Group(); tail.position.set(.6, .78, -.62); g.add(tail); anim.tail = tail;
  for (i = 0; i < 6; i++) {
    const col = i > 4 ? G : i > 2 ? K2 : K, aa = i * .5, rr = .46 - i * .035;
    const p = new THREE.Vector3(Math.sin(aa) * .92 + i * .12, .12 + i * .07, Math.cos(aa) * .24 + i * .28);
    const seg = LP(rr, col); seg.scale.set(1.15, .95, 1.15); seg.position.copy(p); tail.add(seg);
    if (i % 2) tuft(rr * .5, rr * 1.7, 4, col, p.clone().add(new THREE.Vector3(0, rr * .7, 0)), new THREE.Vector3(.25, 1, .3), tail);
  }
  anim.cat = { root, body, g };
  return root;
}

/* ============================ PROPS ============================ */
function pickDrink() {
  const r = Math.random();
  if (r < .05) return "water";
  return Math.random() < .5 ? "iced" : "milk";
}
function createDrink(kind) {
  const D = C.drinks[kind], g = new THREE.Group();
  const glassCol = kind === "milk" ? 0xdad4c8 : 0xc8e0ea;
  const glass = mesh(new THREE.CylinderGeometry(.045, .038, .13, 8, 1, true), glassCol, null, { transparent: true, opacity: .45, side: THREE.DoubleSide }); at(glass, 0, .065, 0, g);
  const liq = { iced: 0xb8641e, milk: 0xc9a27a, water: 0x9cc8e6 }[kind];
  const lq = mesh(new THREE.CylinderGeometry(.041, .036, .1, 8), liq, null, kind === "water" ? { transparent: true, opacity: .6 } : {}); at(lq, 0, .052, 0, g);
  if (kind !== "milk") for (let i = 0; i < 3; i++) { const ic = mesh(new THREE.BoxGeometry(.026, .026, .026), 0xe8f6ff, null, { transparent: true, opacity: .8 }); ic.rotation.set(i, i * 2, i); at(ic, Math.cos(i * 2.1) * .016, .095 + (i % 2) * .008, Math.sin(i * 2.1) * .016, g); }
  if (kind === "milk") for (let i = 0; i < 9; i++) at(SP(.009, 0x2a1408, 0), Math.cos(i * 1.7) * .025, .012 + (i % 2) * .012, Math.sin(i * 1.7) * .025, g);
  if (kind === "iced") { const lem = CY(.022, .022, .006, 0xf4dc4a, 8); lem.rotation.z = Math.PI / 2; at(lem, .04, .12, 0, g); }
  if (kind !== "water") { const st = CY(kind === "milk" ? .008 : .005, kind === "milk" ? .008 : .005, .2, kind === "milk" ? 0xff7a59 : 0x7fe08a, 5); st.rotation.z = .2; at(st, .012, .14, 0, g); }
  for (let i = 0; i < 7; i++) { const d = B(.004, .006, .004, 0xffffff); d.material.emissive = new THREE.Color(0x666666); const a = i * .9; at(d, Math.cos(a) * .046, .03 + (i * 13 % 9) * .01, Math.sin(a) * .046, g); }
  if (kind === "milk") { const lid = CY(.046, .046, .006, 0xf0ece4, 8); at(lid, 0, .131, 0, g); }
  return { g, D };
}
function createProps() {
  // drink gacha (never coffee)
  const kind = pickDrink(), { g: cup, D } = createDrink(kind);
  hitProxy(cup, .15, .24, .15, 0, .1, 0);
  cup.position.set(.4, DY, -.05); scene.add(cup); blob(.4, -.05, .06);
  egg("drink", cup, D.name, () => { toast(D.toast); if (sfx) { tone(600, .05, "sine", .04); tone(760, .05, "sine", .03, .07); } });
  // desk phone (same contact flow as the CONTACT button)
  const ph = createDeskPhone(); ph.position.set(-.4, DY, .3); ph.rotation.y = .15; scene.add(ph); blob(-.4, .3, .08);
  hitProxy(ph, .16, .08, .22, 0, .03, 0);
  anim.deskPhone = ph;
  // computer mouse (easter egg: click + Bento ear twitch)
  const ms = new THREE.Group(); ms.position.set(.4, DY, .17); ms.rotation.y = -.15; scene.add(ms); blob(.4, .17, .06);
  // blueprint mousepad
  const pad = mesh(new THREE.PlaneGeometry(.22, .17), 0xffffff, T.bp, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); pad.rotation.x = -Math.PI / 2; at(pad, 0, .003, .005, ms);
  // black gaming mouse with RGB
  const shell = SP(.03, 0x141418, 1); shell.scale.set(1.05, .55, 1.7); at(shell, 0, .018, 0, ms);
  at(B(.002, .004, .03, 0x050507), 0, .033, -.02, ms);
  const RGBM = () => new THREE.MeshBasicMaterial({ color: 0xff00ff });
  anim.mouseRGB = [
    at(new THREE.Mesh(new THREE.BoxGeometry(.006, .006, .012), RGBM()), 0, .034, -.022, ms),
    at(new THREE.Mesh(new THREE.BoxGeometry(.012, .003, .01), RGBM()), 0, .03, .028, ms)
  ];

  hitProxy(ms, .1, .06, .14, 0, .02, 0);
  // sheet music lying on the table
  // pinned on the back wall where the poster used to hang

  egg("mouse", ms, "MOUSE", () => { if (sfx) { noise(.02, .2, 0, 4000, 4); noise(.02, .14, .07, 3500, 4); } earT = .2; if (anim.ears[1]) anim.ears[1].rotation.x = .3; toast("*CLICK* BENTO'S EARS PERK UP."); });
  anim.phoneE = reg("phone", ph, { label: "PHONE · CONTACT ME", aria: "Desk phone: ring and open the contact phone with LinkedIn and Email", act: () => contactSequence(), dist: .4 });

  // big chunky desk lamp
  const LC = 0x2a3a8c;
  const lp = new THREE.Group(); lp.position.set(-.55, DY, -.5); lp.rotation.y = .6; scene.add(lp); blob(-.55, -.5, .13);
  at(CY(.1, .11, .03, LC, 8), 0, .015, 0, lp);
  at(SP(.025, 0x8a94a2, 0), 0, .035, 0, lp);
  const a1 = at(B(.026, .32, .026, LC), 0, .17, 0, lp); a1.rotation.x = .3; a1.position.set(0, .035 + .16 * Math.cos(.3), .16 * Math.sin(.3));
  const j = new THREE.Vector3(0, .035 + .32 * Math.cos(.3), .32 * Math.sin(.3));
  at(SP(.022, 0x8a94a2, 0), j.x, j.y, j.z, lp);
  const a2 = at(B(.024, .28, .024, LC), 0, j.y + .14 * Math.cos(.8), j.z + .14 * Math.sin(.8), lp); a2.rotation.x = .8;
  const tip = new THREE.Vector3(0, j.y + .28 * Math.cos(.8), j.z + .28 * Math.sin(.8));
  const shade = at(mesh(new THREE.ConeGeometry(.13, .15, 8, 1, true), 0xd9a441, null, { side: THREE.DoubleSide }), 0, tip.y - .05, tip.z + .02, lp); shade.rotation.x = -.35;
  at(CY(.035, .035, .03, LC, 8), 0, tip.y + .02, tip.z, lp);
  anim.bulb = at(new THREE.Mesh(new THREE.IcosahedronGeometry(.04, 0), new THREE.MeshBasicMaterial({ color: 0xffe2a0 })), 0, tip.y - .1, tip.z + .05, lp);
  anim.pool = new THREE.Mesh(new THREE.CircleGeometry(.26, 10), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  anim.pool.rotation.x = -Math.PI / 2; anim.pool.visible = false;
  // light switch beside the door (ceiling light, off by default)
  const swg = new THREE.Group(); swg.position.set(-.95, 1.25, 2.04); scene.add(swg);
  at(B(.08, .12, .015, 0xe8e0d0), 0, 0, 0, swg);
  const lever = at(B(.02, .035, .022, 0xd0c8b8), 0, -.02, -.01, swg);
  hitProxy(swg, .16, .2, .08, 0, 0, 0);
  egg("switch", swg, "LIGHT SWITCH", () => {
    const on = anim.ceilLight.intensity < .1; anim.ceilLight.intensity = on ? .9 : 0;
    anim.ceilBulb.material.color.setHex(on ? 0xfff4d8 : 0x5a5650); lever.position.y = on ? .02 : -.02;
    if (sfx) { tone(2200, .02, "square", .04); noise(.03, .1, 0, 1500, 2); }
    toast(on ? "*CLICK* LIGHTS ON. BENTO SQUINTS." : "*CLICK* BACK TO MOOD LIGHTING.");
  });
  // tall cat tower on the floor, right of the chair
  const tw = new THREE.Group(); tw.position.set(1.72, 0, .98); tw.rotation.y = -2.97; scene.add(tw); blob(1.72, .98, .4, 0);
  const SIS = 0x6a5d52, CAR = 0x9c8c78, CAR2 = 0x857663;
  at(B(.6, .05, .6, CAR), 0, .025, 0, tw);
  [[-.18, -.18, .55], [.18, .15, 1.0], [-.15, .18, 1.45]].forEach(([x, z, h]) => at(CY(.045, .045, h, SIS, 8), x, h / 2, z, tw));
  at(B(.42, .04, .38, CAR2), -.05, .55, -.05, tw);
  at(B(.4, .04, .4, CAR), .1, 1.0, .1, tw);
  // condo box
  at(B(.36, .28, .34, CAR2), -.1, .3, .05, tw); at(B(.02, .16, .16, 0x1c1620), -.1, .3, .22, tw);
  at(B(.44, .04, .44, CAR), -.1, 1.45, .1, tw);
  const FUR = ctex(32, 32, (x, w, h) => { x.fillStyle = "#8b7d6b"; x.fillRect(0, 0, w, h); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 220; i++) { x.fillStyle = r() > .5 ? "#a3957f" : "#6f6352"; x.fillRect(r() * w | 0, r() * h | 0, 1, 1 + (r() * 3 | 0)); } });
  FUR.wrapS = FUR.wrapT = THREE.RepeatWrapping;
  const TAUPE = 0x9a8c80;
  const bed = at(mesh(new THREE.CylinderGeometry(.2, .17, .08, 10), TAUPE, FUR), -.1, 1.51, .1, tw);
  at(mesh(new THREE.CylinderGeometry(.15, .15, .03, 10), 0x86796d, FUR), -.1, 1.545, .1, tw);
  const toyStr = at(B(.004, .2, .004, 0xeeeeee), .26, .88, .1, tw); at(SP(.03, 0xff7a59, 0), .26, .77, .1, tw);
  hitProxy(tw, .7, 1.6, .7, 0, .8, 0);
  egg("tower", tw, "CAT TOWER", () => { if (sfx) tone(300, .1, "sine", .04, 0, 600); toast(pickLine(["BENTO'S THRONE. HE PREFERS YOUR KEYBOARD.", "1.6M OF PREMIUM QUALITY. USED TWICE.", "THE TOP BED IS RESERVED. FOREVER."])); });
  egg("lamp", lp, "DESK LAMP", () => { const on = lampLight.intensity < .5; lampLight.intensity = on ? 1.9 : .15; anim.bulb.material.color.setHex(on ? 0xffe2a0 : 0x55504a); blip(); toast(on ? "LAMP ON. COZY MODE." : "LAMP OFF. SPOOKY MODE."); });
}
function _noPlant() {
  const pl = new THREE.Group();
  for (let i = 0; i < 6; i++) { const l = mesh(new THREE.ConeGeometry(.016, .1, 4), 0x3f7a4a); const a = i / 6 * 6.28; l.position.set(Math.cos(a) * .016, .1, Math.sin(a) * .016); l.rotation.set(Math.sin(a) * .5, 0, Math.cos(a) * .5); pl.add(l); }
}

/* ============================ INTERACTION ============================ */
let hovered = null, focused = null, ptr = null, yaw = 0, pitch = -.34, gyro = { x: 0, y: 0 };
const mouse = new THREE.Vector2(-9, -9);
const winOpen = () => !$("#winWrap").hidden || !$("#phoneWrap").hidden;
function pickAt(cx, cy) {
  mouse.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1);
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(pickables, false);
  for (const h of hits) { const e = h.object.userData.e; if (e && e.enabled) return e; }
  if (!coarse) return null;
  // touch fallback: nearest object (or its floating tag) within ~34px
  let best = null, bd = 34;
  for (const e of entries) {
    if (!e.enabled || !e.center) continue;
    _pv.copy(e.center).project(camera); if (_pv.z > 1) continue;
    const px = (_pv.x * .5 + .5) * innerWidth, py = (-_pv.y * .5 + .5) * innerHeight;
    const d = Math.min(Math.hypot(px - cx, py - cy), e.tagEl ? Math.hypot(px - cx, py - 16 - cy) : 1e9);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
const _pv = new THREE.Vector3(), _tv = new THREE.Vector3();
function buildTags() {
  if (!coarse) return; const box = $("#tags"); box.innerHTML = "";
  entries.forEach(e => e.tagEl = null);
  entries.filter(e => e.tab && e.enabled).forEach(e => { const d = document.createElement("div"); d.className = "tag" + (e.egg ? " egg" : ""); d.textContent = e.egg ? "?" : e.label.split(" · ")[0]; e.tagEl = d; box.appendChild(d); });
}
function updateTags(open) {
  if (!coarse) return; const box = $("#tags");
  const show = !open && !pet.on && !cam.target && cam.t >= 1 && PS.state !== "held";
  box.classList.toggle("on", show); if (!show) return;
  for (const e of entries) {
    if (!e.tagEl || !e.center) continue;
    _tv.copy(e.center).project(camera);
    const vis = _tv.z < 1 && Math.abs(_tv.x) < 1 && Math.abs(_tv.y) < 1;
    e.tagEl.style.display = vis ? "" : "none";
    if (vis) e.tagEl.style.transform = `translate(${Math.round((_tv.x * .5 + .5) * innerWidth)}px,${Math.round((-_tv.y * .5 + .5) * innerHeight)}px) translate(-50%,-130%)`;
  }
}
let tiltOn = false;
const onOri = ev => { if (ev.gamma == null || !tiltOn) return; gyro.x = clamp(ev.gamma / 90, -.5, .5) * -.6; gyro.y = clamp((ev.beta - 50) / 90, -.5, .5) * -.4; };
function setTilt(on, cb) {
  if (!on) { tiltOn = false; removeEventListener("deviceorientation", onOri); gyro.x = gyro.y = 0; cb && cb(); return; }
  const enable = () => { tiltOn = true; addEventListener("deviceorientation", onOri); cb && cb(); };
  if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") DeviceOrientationEvent.requestPermission().then(s => s === "granted" ? enable() : toast("TILT NOT ALLOWED. DRAGGING STILL WORKS!")).catch(() => toast("TILT UNAVAILABLE."));
  else enable();
}
/* ---------- drag-to-throw aiming ---------- */
let aim = null;
const UPV = new THREE.Vector3(0, 1, 0);
function dragVel(dx, dy, ms) {
  const len = Math.hypot(dx, dy) || 1, m = Math.min(innerWidth, innerHeight);
  // power depends only on drag length so the preview matches the real throw exactly
  const pl = clamp(len / (m * .6), 0, 1);
  const power = clamp(pl, .08, 1);
  const fw = camera.getWorldDirection(new THREE.Vector3()); fw.y = 0; fw.normalize(); fw.applyAxisAngle(UPV, -dx / innerWidth * 1.4);
  const el = .42 + clamp(-dy / len, -1, 1) * .14, speed = 1.1 + power * 3.8;
  return { v: fw.multiplyScalar(Math.cos(el) * speed).setY(Math.sin(el) * speed), power };
}
function aimCtx() { const c = $("#aim"); if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; } return c.getContext("2d"); }
function clearAim() { const c = $("#aim"); c.getContext("2d").clearRect(0, 0, c.width, c.height); }
function drawAim() {
  const x = aimCtx(); x.clearRect(0, 0, innerWidth, innerHeight); if (!aim) return;
  const dx = aim.x - aim.sx, dy = aim.y - aim.sy; if (Math.hypot(dx, dy) < 10) return;
  const { v, power } = dragVel(dx, dy, 0), p = anim.ball.position.clone(), vv = v.clone(), sc = new THREE.Vector3(), ty = PS.binTop.y, sdt = .016;
  let land = null, inBin = false, n = 0;
  for (let i = 1; i <= 180; i++) {
    const py = p.y; vv.y -= 9.8 * sdt; p.addScaledVector(vv, sdt);
    if (py >= ty && p.y < ty && Math.hypot(p.x - PS.binTop.x, p.z - PS.binTop.z) < .2) { land = p.clone(); inBin = true; break; }
    const onDesk = Math.abs(p.x) < 1.5 && p.z > -.745 && p.z < .505 && p.y < DY + .045 && p.y > DY - .1 && vv.y <= 0;
    if (onDesk || p.y < .045 || Math.abs(p.x) > 2.05 || p.z < -.9) { land = p.clone(); break; }
    if (i % 3) continue; n++;
    sc.copy(p).project(camera); if (sc.z > 1) continue;
    x.fillStyle = `rgba(255,204,77,${Math.max(.25, .85 - n * .012)})`; x.fillRect(Math.round((sc.x * .5 + .5) * innerWidth) - 2, Math.round((-sc.y * .5 + .5) * innerHeight) - 2, 4, 4);
  }
  if (land) {
    sc.copy(land).project(camera);
    if (sc.z < 1) { const lx = (sc.x * .5 + .5) * innerWidth, ly = (-sc.y * .5 + .5) * innerHeight; x.strokeStyle = inBin ? "#7fe08a" : "#ff7a59"; x.lineWidth = 3; x.beginPath(); x.ellipse(lx, ly, 12, 6, 0, 0, 7); x.stroke(); x.lineWidth = 1; }
  }
  x.fillStyle = "#000a"; x.fillRect(aim.sx + 18, aim.sy - 50, 10, 60);
  x.fillStyle = power > .75 ? "#ff7a59" : "#ffcc4d"; const ph = Math.round(56 * power); x.fillRect(aim.sx + 20, aim.sy + 8 - ph, 6, ph);
  x.strokeStyle = "#ffffff55"; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(aim.sx, aim.sy); x.lineTo(aim.x, aim.y); x.stroke(); x.setLineDash([]);
}
function bindPointer(cv) {
  cv.addEventListener("pointerdown", e => {
    ptr = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, drag: false, t: performance.now() }; cv.setPointerCapture(e.pointerId); ac();
    if (PS.state === "held" && !winOpen() && !pet.on) aim = { sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t: performance.now() };
  });
  cv.addEventListener("pointercancel", () => { ptr = null; aim = null; clearAim(); });
  cv.addEventListener("contextmenu", e => e.preventDefault());
  cv.addEventListener("pointermove", e => {
    if (pet.on) petMove(e.clientX, e.clientY);
    if (ptr) {
      const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY;
      if (Math.abs(e.clientX - ptr.sx) + Math.abs(e.clientY - ptr.sy) > 6) ptr.drag = true;
      if (aim) { aim.x = e.clientX; aim.y = e.clientY; drawAim(); }
      if (ptr.drag && !cam.target && !pet.on && PS.state !== "held") { const k = coarse ? .006 : .004; yaw = clamp(yaw - dx * k, -YAWL, YAW); pitch = clamp(pitch + dy * k, PMIN, PMAX); hideHint(); }
    }
    if (pet.on) return;
    if (!coarse && !winOpen() && !(ptr && ptr.drag)) hovered = pickAt(e.clientX, e.clientY);
    document.body.classList.toggle("hand", !!hovered);
  });
  cv.addEventListener("pointerup", e => {
    const p0 = ptr, wasDrag = p0 && p0.drag; ptr = null;
    if (pet.on) return;
    if (PS.state === "held" && !winOpen()) {
      const a = aim; aim = null; clearAim(); hideHint();
      if (a) {
        const dx = e.clientX - a.sx, dy = e.clientY - a.sy;
        if (Math.hypot(dx, dy) < 14) toast(coarse ? "SWIPE TOWARD THE BIN TO THROW ←" : "CLICK-DRAG TOWARD THE BIN, THEN LET GO ←");
        else throwBall(dragVel(dx, dy, performance.now() - a.t).v, false);
      }
      return;
    }
    if (wasDrag) return;
    if (winOpen()) { closeAll(); return; }
    const hit = pickAt(e.clientX, e.clientY); hideHint();
    if (hit) { lastTrigger = null; blip(); hit.act(); }
  });
  cv.addEventListener("pointerleave", () => { hovered = null; document.body.classList.remove("hand"); });
  document.addEventListener("gesturestart", e => e.preventDefault());
  document.addEventListener("dblclick", e => e.preventDefault());
}

/* ============================ PETTING ============================ */
const pet = { on: false, stage: "wait", dist: 0, strokes: 0, lastDir: 0, lx: null, lastStroke: 0, purrT: 0, k: 0, spawn: 0 };
const NEED = 8;
function startPet() {
  closeWin();
  Object.assign(pet, { on: true, stage: "wait", dist: 0, strokes: 0, lastDir: 0, lx: null, lastStroke: 0, purrT: 0, spawn: 0 });
  document.body.classList.add("pet"); document.body.classList.remove("hand"); hovered = null;
  flyTo(anim.bentoE);
  toast(coarse ? "RUB BACK & FORTH OVER BENTO!" : "MOVE YOUR HAND BACK & FORTH OVER BENTO! (ESC TO STOP)");
  sr("Petting mode. Move the pointer quickly back and forth over Bento, or press Space repeatedly. Press Escape to stop.");
}
function petMove(x, y) {
  if (pet.stage !== "wait") return;
  const hit = pickAt(x, y);
  if (!hit || hit.id !== "bento") { pet.lx = null; return; }
  if (pet.lx != null) {
    const dx = x - pet.lx; pet.dist += Math.abs(dx);
    if (Math.abs(dx) > 2) { const d = Math.sign(dx); if (pet.lastDir && d !== pet.lastDir) addStroke(); pet.lastDir = d; }
  }
  pet.lx = x;
  if (pet.dist > (coarse ? 1600 : 3000)) startPurr();
}
function addStroke() {
  const now = performance.now();
  if (now - pet.lastStroke > 800) pet.strokes = Math.max(0, pet.strokes - 2);
  pet.lastStroke = now; pet.strokes++;
  if (sfx && pet.strokes % 2 === 0) noise(.06, .03, 0, 3000, .8);
  toast("PET-O-METER " + "▮".repeat(Math.min(NEED, pet.strokes)) + "▯".repeat(Math.max(0, NEED - pet.strokes)));
  if (pet.strokes >= NEED) startPurr();
}
function startPurr() {
  if (pet.stage !== "wait") return;
  pet.stage = "purr"; pet.purrT = 0; purrStart(); try { navigator.vibrate && navigator.vibrate([25, 40, 25, 40, 25]); } catch (e) { } toast("purrrrrrrrr…"); sr("Bento is purring.");
}
function endPet(done) {
  pet.on = false; pet.stage = "wait"; purrStop(); document.body.classList.remove("pet");
  if (done) go("bento", { greet: C.bento.petDone }); else { flyHome(); toast("BENTO: *judges you for stopping*"); }
}

/* ============================ PARTICLES ============================ */
const parts = [];
function spawnParticle() {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Math.random() < .65 ? T.heart : T.zzz, transparent: true, depthWrite: false, fog: false }));
  const p = anim.head.getWorldPosition(new THREE.Vector3());
  s.position.set(p.x + (Math.random() - .5) * .12, p.y + .08, p.z + (Math.random() - .5) * .08);
  s.scale.setScalar(.035); s.userData = { life: 0, vx: (Math.random() - .5) * .03 }; scene.add(s); parts.push(s);
}
function spawnSpark(p) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.spark, transparent: true, depthWrite: false, fog: false }));
  s.position.copy(p).add(new THREE.Vector3((Math.random() - .5) * .06, (Math.random() - .5) * .04, (Math.random() - .5) * .06));
  s.scale.setScalar(.018 + Math.random() * .015);
  s.userData = { life: 0, max: .9, vx: (Math.random() - .5) * .3, vy: .05 + Math.random() * .25, vz: (Math.random() - .5) * .3 }; scene.add(s); parts.push(s);
}

/* ============================ CAMERA ============================ */
const cam = { target: null, from: null, t: 1, look: new THREE.Vector3() };
function flyTo(e) { cam.from = { pos: camera.position.clone(), look: cam.look.clone() }; cam.target = e; cam.t = reduced ? 1 : 0; }
function flyHome() { cam.from = { pos: camera.position.clone(), look: cam.look.clone() }; cam.target = null; cam.t = reduced ? 1 : 0; }
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function camGoal(time) {
  if (cam.target) {
    const look = cam.target.center.clone();
    const wo = !$("#winWrap").hidden;
    if (!isMobile() && wo && curWin !== "laptop") look.x += .14;
    if (isMobile() && wo) look.y -= .1;
    return { pos: cam.target.viewPos, look };
  }
  const sw = reduced ? 0 : 1, y = clamp(yaw + gyro.x, -YAWL, YAW) + Math.sin(time * .31) * .012 * sw, p = clamp(pitch + gyro.y, PMIN, PMAX) + Math.sin(time * .47) * .008 * sw;
  const pos = SEAT.clone().add(new THREE.Vector3(Math.sin(time * .5) * .005 * sw, Math.sin(time * .9) * .003 * sw, 0));
  return { pos, look: pos.clone().add(new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p))) };
}

/* ============================ LAPTOP SCREEN OVERLAY (homography) ============================ */
const _v = new THREE.Vector3();
function placeScreen() {
  if (!lapEl) return;
  const s = anim.screen, w = .26, h = .165;
  const pts = [[-w, h], [w, h], [w, -h], [-w, -h]].map(([x, y]) => { _v.set(x, y, 0); s.localToWorld(_v); _v.project(camera); return [_v.x, _v.y, _v.z]; });
  if (pts.some(p => p[2] > 1 || p[2] < -1) || curWin === "laptop") { lapEl.style.display = "none"; return; }
  lapEl.style.display = "block";
  const P = pts.map(p => [(p[0] * .5 + .5) * innerWidth, (-p[1] * .5 + .5) * innerHeight]);
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = P;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1; if (Math.abs(den) < 1e-9) return;
  const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3, f = y0;
  lapEl.style.transform = `matrix3d(${a / SW},${d / SW},0,${g / SW},${b / SH},${e / SH},0,${hh / SH},0,0,1,0,${c},${f},0,1)`;
}

/* ============================ PRINTER / PAPER STATE ============================ */
const PS = { state: "none", t: -1, sess: 0, next: 30 + Math.random() * 70, offer: false, crumpleT: -1, restPos: null, binTop: new THREE.Vector3(-1.65, .4, .62) };
let hits = +localStorage.getItem("kd-hits") || 0;
const flights = [];
function startPrint(manual) {
  if (PS.state !== "none") return;
  PS.state = "printing"; PS.t = 0; chug(); toast(manual ? "PRINTING… *CHUG CHUG*" : "*BRRRT* THE PRINTER WOKE UP ON ITS OWN…"); sr("The printer is printing Karina's resume.");
}
function printerClick() {
  if (PS.state === "printing") return toast("HOLD ON, IT'S STILL CHUGGING…");
  if (PS.state === "sheet") return go("resume", {}, "paper");
  if (PS.state === "ball" || PS.state === "held") return toast("TOSS THE PAPER BALL FIRST. THE PRINTER HAS FEELINGS.");
  startPrint(true);
}
function crumple() {
  if (PS.state !== "sheet") return;
  PS.offer = false; $("#crumpleBtn").hidden = true;
  PS.state = "crumpling"; PS.crumpleT = 0; crunch();
  anim.paperE.enabled = false; buildObjList();
  const p = anim.sheet.getWorldPosition(new THREE.Vector3()); p.y = DY + .075;
  anim.ball.position.copy(p); PS.restPos = p.clone(); anim.ball.scale.setScalar(.01); anim.ball.visible = true;
  toast("*CRUNCH CRUNCH*"); sr("Resume crumpled into a ball. Throw it in the bin.");
  if (coarse && !localStorage.getItem("kd-panned")) { localStorage.setItem("kd-panned", "1"); setTimeout(panToBin, 900); }
}
function pickUpBall() {
  if (PS.state !== "ball") return;
  PS.state = "held"; anim.ballE.enabled = false; buildObjList(); blip();
  panToBin(); toast(coarse ? "SWIPE TOWARD THE BIN ← (BENTO IS WATCHING)" : "CLICK-DRAG TOWARD THE BIN & LET GO ← LONGER = HARDER");
  sr("Holding the paper ball. The camera turned to the bin on the left. Drag and release to throw: drag length sets power. Or select the trash bin to auto-throw. Escape puts it down.");
}
function panToBin() { anim.pan = { y: -1.25, p: -.42, t: 0 }; }
function solveVel(from, tgt, T) { return new THREE.Vector3((tgt.x - from.x) / T, (tgt.y - from.y + 4.9 * T * T) / T, (tgt.z - from.z) / T); }
function assist(from, v) {
  // forgiving nudge: only when the unassisted landing is already near the bin
  const ty = PS.binTop.y, disc = v.y * v.y + 19.6 * (from.y - ty); if (disc < 0) return v;
  const T = (v.y + Math.sqrt(disc)) / 9.8;
  const d = Math.hypot(from.x + v.x * T - PS.binTop.x, from.z + v.z * T - PS.binTop.z);
  const R = coarse ? .55 : .42, Rf = coarse ? .26 : .18; if (d > R) return v;
  const k = d < Rf ? 1 : 1 - (d - Rf) / (R - Rf);
  const a = Math.random() * 6.28, rr = .02 + Math.random() * .12;
  const tgt = new THREE.Vector3(PS.binTop.x + Math.cos(a) * rr, ty - .01, PS.binTop.z + Math.sin(a) * rr);
  return v.lerp(solveVel(from, tgt, T), k);
}
function throwBall(v, auto) {
  if (PS.state !== "ball" && PS.state !== "held") return;
  const from = anim.ball.position.clone();
  v = auto ? solveVel(from, PS.binTop.clone().setY(PS.binTop.y - .01), .9) : assist(from, v.clone());
  anim.ball.visible = false; PS.state = "none"; PS.next = PS.sess + 15; anim.ballE.enabled = false; buildObjList(); whoosh();
  const m = new THREE.Mesh(anim.ballMesh.geometry, anim.ballMesh.material); m.position.copy(from); scene.add(m);
  flights.push({ m, mode: "phys", v, life: 0, rest: false, prev: from.clone(), cool: 0, reacted: false });
}
const pap = () => sfx && tone(220, .06, "sine", .05, 0, 120);
const clink = () => { if (sfx) { tone(1800, .08, "triangle", .04); tone(2400, .06, "triangle", .02, .04); } };
/* ---------- Bento's throw commentary ---------- */
const HL = {
  first: "mrrp! nice shot.",
  early: ["swish.", "mrrp. clean.", "again? okay, again.", "the bin approves.", "paw-some arc.", "*tail flick of approval*"],
  five: "okay, amazing. you're good at this.",
  mid: ["are you a pro?", "bento.exe is impressed.", "nothing but bin.", "i'd clap if i had thumbs.", "mrrrp! textbook.", "teach me that wrist."],
  ten: "...maybe don't waste that much paper though?",
  after: ["...that's a lot of paper.", "the trees are watching.", "fine. one more. maybe.", "*sigh* nice shot, i guess.", "karina refills that printer, you know.", "impressive. wasteful. impressive."],
  miss: ["mrrp. no.", "the bin is over there.", "i saw nothing.", "bold choice.", "...floor's not the bin.", "almost. (not really.)"]
};
let lastLine = "";
function pickLine(arr) { let s; do s = arr[Math.random() * arr.length | 0]; while (arr.length > 1 && s === lastLine); lastLine = s; return s; }
const bub = { until: 0 };
function showBubble(t) { $("#bubble").textContent = t; bub.until = performance.now() + 3000; sr("Bento says: " + t); }
function missReact(rim) {
  if (rim) { earT = .2; showBubble("ooh. rim."); return; }
  const r = Math.random();
  if (r < .3) earT = .2;
  else if (r < .55) { anim.slowBlink = 1.4; showBubble("*slow blink*"); }
  else if (r < .85) { earT = .2; showBubble(pickLine((C.bento.throw.miss || []).concat(HL.miss))); }
}
function scoreHit() {
  hits++; localStorage.setItem("kd-hits", hits); anim.binE.label = "TRASH BIN · HITS: " + hits;
  let msg;
  if (hits === 1) msg = HL.first; else if (hits <= 4) msg = pickLine(HL.early); else if (hits === 5) msg = HL.five;
  else if (hits <= 9) msg = pickLine(HL.mid); else if (hits === 10) msg = HL.ten; else msg = pickLine(HL.after);
  if (hits < 10) { meow(); anim.bentoHop = 1; } else { earT = .2; anim.slowBlink = .9; }
  showBubble(msg); toast("*THUNK* SCORE! HITS: " + hits);
}
function updateFlights(dt, t) {
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i], p = f.m.position;
    if (f.mode === "rim") {
      f.t = Math.min(1, f.t + dt / (reduced ? .05 : .75)); const a = f.a0 + f.t * 9, r = f.out ? .17 : .15 * (1 - f.t * .75);
      p.set(PS.binTop.x + Math.cos(a) * r, PS.binTop.y - .03 + Math.abs(Math.sin(f.t * 22)) * .02 * (1 - f.t), PS.binTop.z + Math.sin(a) * r);
      if (Math.random() < dt * 6) clink();
      if (f.t >= 1) {
        f.t = 0;
        if (f.out) { const a2 = f.a0 + 9; f.mode = "phys"; f.v = new THREE.Vector3(Math.cos(a2) * .9, .8, Math.sin(a2) * .9); f.cool = .5; f.life = 0; f.prev.copy(p); f.reacted = true; missReact(true); }
        else f.mode = "drop";
      }
    } else if (f.mode === "drop") {
      f.t = Math.min(1, f.t + dt / (reduced ? .05 : .35));
      p.set(PS.binTop.x, PS.binTop.y - f.t * .32 + Math.abs(Math.sin(f.t * Math.PI * 2)) * .04 * (1 - f.t), PS.binTop.z);
      if (f.t >= 1) { thunk(); scene.remove(f.m); flights.splice(i, 1); scoreHit(); }
    } else {
      const v = f.v;
      if (f.cool > 0) f.cool -= dt;
      if (!f.rest) {
        f.prev.copy(p);
        v.y -= 9.8 * dt; p.addScaledVector(v, dt); f.m.rotation.x += v.length() * dt * 4;
        const ty = PS.binTop.y;
        if (f.cool <= 0 && f.prev.y >= ty && p.y < ty) {
          const fr = (f.prev.y - ty) / (f.prev.y - p.y), cx = f.prev.x + (p.x - f.prev.x) * fr, cz = f.prev.z + (p.z - f.prev.z) * fr;
          const r = Math.hypot(cx - PS.binTop.x, cz - PS.binTop.z);
          if (r < .11) { f.mode = "drop"; f.t = 0; continue; }
          if (r < .2) { f.mode = "rim"; f.t = 0; f.a0 = Math.atan2(cz - PS.binTop.z, cx - PS.binTop.x); f.out = Math.random() < (r > .16 ? .6 : .3); clink(); continue; }
        }
        const bx = p.x - PS.binTop.x, bz = p.z - PS.binTop.z, br = Math.hypot(bx, bz);
        if (p.y < ty && br < .2 && br > .001) { const nx = bx / br, nz = bz / br; p.x = PS.binTop.x + nx * .2; p.z = PS.binTop.z + nz * .2; const vr = v.x * nx + v.z * nz; if (vr < 0) { v.x -= 1.5 * vr * nx; v.z -= 1.5 * vr * nz; pap(); } }
        const bounce = fy => { p.y = fy; if (v.y < -.6) pap(); v.y = -v.y * .42; v.x *= .75; v.z *= .75; if (Math.abs(v.y) < .3) { v.y = 0; v.x *= 1 - 4 * dt; v.z *= 1 - 4 * dt; if (Math.hypot(v.x, v.z) < .04) f.rest = true; } };
        if (Math.abs(p.x) < 1.5 && p.z > -.745 && p.z < .505 && p.y < DY + .045 && p.y > DY - .1 && v.y <= 0) bounce(DY + .045);
        else if (p.y < .045) bounce(.045);
        if (p.x < -2.05) { p.x = -2.05; v.x = -v.x * .5; pap(); } if (p.x > 2.05) { p.x = 2.05; v.x = -v.x * .5; pap(); }
        if (p.z < -.9) { p.z = -.9; v.z = -v.z * .5; pap(); } if (p.z > 2) { p.z = 2; v.z = -v.z * .5; }
        if (p.y > 2.55) { p.y = 2.55; v.y = -Math.abs(v.y) * .3; }
      }
      f.life += dt;
      if (!f.reacted && (f.rest || f.life > 2.2)) { f.reacted = true; missReact(false); }
      if (f.life > 14) { f.m.scale.setScalar(Math.max(.01, 1 - (f.life - 14))); if (f.life > 15) { scene.remove(f.m); flights.splice(i, 1); } }
    }
  }
}
/* ============================ BENTO MAGIC ============================ */
function magicSfx() { if (sfx) [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, .3, "sine", .035, i * .08); tone(f * 2, .15, "square", .008, i * .08); }); }
function ringtone() { if (sfx) for (let i = 0; i < 8; i++) tone(i % 2 ? 1568 : 1319, .08, "square", .035, i * .1 + (i >= 4 ? .3 : 0)); }
function ringPhone(d) { anim.ring = d; ringtone(); }
function glow(e, s) { anim.glow = { e, until: performance.now() / 1000 + s }; }
function bentoMagic(kind) {
  closeWin(); anim.wave = 1.4; anim.sparkT = 0; magicSfx(); toast("- BENTO MAGIC -");
  setTimeout(() => {
    if (kind === "resume") {
      const pe = E("printer"); flyTo(pe); glow(pe, 4);
      if (PS.state === "sheet") { glow(anim.paperE, 4); toast("IT'S ALREADY PRINTED. RIGHT THERE!"); }
      else { if (PS.state === "ball" || PS.state === "held") { anim.ball.visible = false; PS.state = "none"; anim.ballE.enabled = false; buildObjList(); } startPrint(true); }
      setTimeout(flyHome, reduced ? 1500 : 3200);
    } else contactSequence();
  }, reduced ? 0 : 1300);
}
/* one shared contact sequence: CONTACT ME button, desk phone, Bento magic */
let contactBusy = false;
function contactSequence() {
  if (contactBusy || !$("#phoneWrap").hidden) return;
  contactBusy = true; closeWin(); hideHint();
  flyTo(anim.phoneE); glow(anim.phoneE, 1.6); ringPhone(1.1);
  setTimeout(() => { contactBusy = false; openPhone(); }, reduced ? 300 : 1150);
}

/* ============================ LOOP ============================ */
let tPrev = 0, blinkT = 3, earT = 2;
let loopErr = 0;
function loop(ms) {
  requestAnimationFrame(loop);
  if (document.hidden) return;
  try { frame(ms); } catch (e) {
    if (loopErr < 5) console.error("frame error", e);
    loopErr = Math.min(loopErr + 1, 30);
    // keep the 3D alive: still draw the scene even if an animation step failed
    try { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(post, postCam); } catch (e2) { }
  }
}
function frame(ms) {
  if (coarse && ms - lastR < 31) return; lastR = ms;
  const t = ms / 1000, dt = Math.min(.05, t - tPrev || .016); tPrev = t;
  fpsN++; fpsAcc += dt;
  if (fpsAcc > 2.5) { const fps = fpsN / fpsAcc; fpsAcc = fpsN = 0; if ((coarse || isMobile()) && fps < 24 && qStep < 2) { qStep++; onResize(); } }
  if (anim.pan) { const k = reduced ? 1 : Math.min(1, dt * 3); yaw += (anim.pan.y - yaw) * k; pitch += (anim.pan.p - pitch) * k; anim.pan.t += dt; if (anim.pan.t > 1.6 || reduced) anim.pan = null; }
  const goal = camGoal(t);
  if (cam.t < 1) { cam.t = Math.min(1, cam.t + dt / .8); const k = ease(Math.floor(cam.t * 12) / 12); camera.position.lerpVectors(cam.from.pos, goal.pos, k); cam.look.lerpVectors(cam.from.look, goal.look, k); }
  else { camera.position.copy(goal.pos); cam.look.copy(goal.look); }
  camera.lookAt(cam.look); camera.updateMatrixWorld();
  const open = winOpen();
  entries.forEach(e => {
    let k = 0;
    if (!open && !pet.on && (e === hovered || e === focused)) k = .3 + (reduced ? 0 : (Math.floor(t * 10) % 2) * .15);
    else if ((e.id === "paper" || e.id === "ball") && e.enabled && !open) k = .25 + Math.sin(t * 6) * .1;
    if (anim.glow && anim.glow.e === e && t < anim.glow.until) k = .35 + Math.sin(t * 8) * .15;
    e.meshes.forEach(m => m.material.emissive.setRGB(k, k * .75, k * .25));
  });
  anim.led.material.emissive.setRGB(.1, (Math.floor(t * 2) % 2) * .6, .1);
  const lbl = $("#label"), le = pet.on ? null : (hovered || focused);
  if (anim.mouseRGB) { const hue = (t * .15) % 1; anim.mouseRGB.forEach((m, i) => m.material.color.setHSL((hue + i * .12) % 1, 1, .55)); }
  if (anim.kbLight) anim.kbLight.color.setHSL((t * .17) % 1, 1, .5);
  if (t - (anim.kbT || 0) > .12) { anim.kbT = t; const u = T.keys.userData; drawKeys(u.x, 128, 44, t); T.keys.needsUpdate = true; }
  if (!anim.skyBroken && T.night && t - (anim.skyT || 0) > .25) try {
    anim.skyT = t; let d = skyTarget() - skyCur; d = ((d % 24) + 36) % 24 - 12;
    skyCur = Math.abs(d) < .02 ? skyTarget() : skyCur + d * .08;
    skyCur = ((skyCur % 24) + 24) % 24;
    const rt2 = rainTarget(); rainCur += (rt2 - rainCur) * .15; if (Math.abs(rt2 - rainCur) < .01) rainCur = rt2;
    const wantRain = rainSnd && rainCur > .3;
    if (wantRain && !rainNode) rainStart(); else if (!wantRain && rainNode) rainStop();
    if (Math.abs(skyCur - skyDrawn) > .01 || rainCur > .01) { skyDrawn = skyCur; const u = T.night.userData; drawSkyWide(u.x, skyCur, rainCur, t); T.night.needsUpdate = true;
      const r = roomAt(skyCur), dim = 1 - rainCur * .3; if (anim.amb) anim.amb.intensity = r[0] * dim; if (anim.key) anim.key.intensity = r[1] * dim;
      const sk = skyAt(skyCur), lit = (.35 + sk.sun * .65) * dim;
      if (anim.winPools) anim.winPools.forEach(p => p.material.color.setRGB(sk.bot[0] / 255 * lit + .1, sk.bot[1] / 255 * lit + .1, sk.bot[2] / 255 * lit + .15));
      if (anim.extMid) anim.extMid.material.color.setScalar(.45 + lit * .55);
      if (anim.extNear) anim.extNear.material.color.setScalar(.35 + lit * .5); }
  } catch (e) { anim.skyBroken = true; console.error("sky update failed", e); }
  if (anim.sheen) { anim.sheen.material.map.offset.set(camera.rotation.y * .8, camera.rotation.x * .5); }
  if (le && !open && le.center) { const v = le.center.clone().add(new THREE.Vector3(0, le.labelY != null ? le.labelY : .1, 0)).project(camera); lbl.textContent = le.label; lbl.style.left = clamp((v.x * .5 + .5) * innerWidth, 90, innerWidth - 90) + "px"; lbl.style.top = (-v.y * .5 + .5) * innerHeight + "px"; lbl.classList.add("on"); }
  else lbl.classList.remove("on");

  // passive printer schedule: first print within ~2min, then hourly if tray is empty
  PS.sess += dt;
  if (PS.sess >= PS.next) { PS.next += 3600; if (PS.state === "none") startPrint(false); }
  if (PS.state === "printing") {
    PS.t = Math.min(1, PS.t + dt / (reduced ? .01 : 1.8));
    anim.printerBody.position.x = reduced ? 0 : Math.sin(t * 60) * .004 * (PS.t < .9 ? 1 : 0);
    anim.paper.visible = true; anim.sheet.scale.set(1, 1, 1);
    // slide straight out above the tray (y stays .08 while inside the body), then drop onto tray at the end
    const s = Math.floor(clamp((PS.t - .2) / .8, 0, 1) * 8) / 8; anim.paper.position.z = -.14 + s * .29;
    anim.paper.position.y = s < .75 ? .08 : .08 - (s - .75) / .25 * .048;
    if (PS.t >= 1) { PS.state = "sheet"; anim.printerBody.position.x = 0; anim.paperE.enabled = true; computeView(anim.paperE); buildObjList(); toast("▶ RESUME PRINTED. CLICK THE PAPER!"); sr("Resume printed. Use the Printed resume button or click the paper to open it."); }
  }
  if (PS.state === "crumpling") {
    PS.crumpleT = Math.min(1, PS.crumpleT + dt / (reduced ? .01 : .6));
    const k = Math.floor(PS.crumpleT * 6) / 6;
    anim.sheet.scale.set(1 - k * .9, 1 - k * .9, 1); anim.sheet.rotation.z = k * 2;
    anim.ball.scale.setScalar(Math.max(.01, k)); anim.ball.rotation.set(t * 3, t * 2, 0);
    if (PS.crumpleT >= 1) { anim.paper.visible = false; anim.sheet.rotation.z = 0; PS.state = "ball"; anim.ballE.enabled = true; computeView(anim.ballE); buildObjList(); toast("▶ PICK IT UP · THE BIN IS FAR LEFT ←"); }
  }
  if (PS.state === "held") {
    const fw = camera.getWorldDirection(new THREE.Vector3()), rt2 = fw.clone().cross(camera.up).normalize();
    anim.ball.position.copy(camera.position).addScaledVector(fw, .3).addScaledVector(rt2, .09); anim.ball.position.y -= .09;
    anim.ball.rotation.y = t;
  }
  updateFlights(dt, t);
  // desk phone ring shake
  if (anim.ring > 0) { anim.ring -= dt; if (!reduced) { anim.deskPhone.rotation.y = .3 + Math.sin(t * 50) * .15; anim.deskPhone.position.y = DY + Math.abs(Math.sin(t * 40)) * .012; } }
  else if (anim.deskPhone) { anim.deskPhone.rotation.y = .3; anim.deskPhone.position.y = DY; }
  // Bento magic paw-wave
  if (anim.wave > 0) {
    anim.wave -= dt; const pw = anim.paws[1], w = Math.sin(Math.PI * clamp(1 - anim.wave / 1.4, 0, 1));
    const rest = anim.pawRest;
    if (!reduced) { pw.position.set(rest.x, rest.y + w * 1.5, rest.z + w * .5); pw.rotation.set(-w * .55, 0, Math.sin(t * 16) * .5 * w); }
    anim.sparkT -= dt; if (anim.sparkT <= 0) { spawnSpark(pw.getWorldPosition(new THREE.Vector3())); anim.sparkT = reduced ? .3 : .05; }
    if (anim.wave <= 0) { pw.position.copy(rest); pw.rotation.set(0, 0, 0); }
  }
  // floating crumple button
  const cb = $("#crumpleBtn");
  if (PS.offer && PS.state === "sheet" && !open && !pet.on) { const v = anim.sheet.getWorldPosition(new THREE.Vector3()).project(camera); cb.hidden = false; cb.style.left = clamp((v.x * .5 + .5) * innerWidth, 70, innerWidth - 70) + "px"; cb.style.top = clamp((-v.y * .5 + .5) * innerHeight + 30, 60, innerHeight - 120) + "px"; }
  else cb.hidden = true;

  // Bento
  const c = anim.cat;
  if (!reduced) {
    c.body.scale.y = 1 + Math.sin(t * 1.6) * .025; c.body.scale.x = c.body.scale.z = 1 - Math.sin(t * 1.6) * .01;
    anim.head.rotation.y = Math.sin(t * .4) * .15; anim.head.rotation.z = Math.sin(t * .3) * .05;
    anim.tail.rotation.y = Math.sin(t * 1.3) * .35; anim.tail.rotation.x = 0;
    blinkT -= dt; anim.eyes.scale.y = blinkT < .14 ? .12 : .68; if (blinkT < 0) blinkT = 2.5 + Math.random() * 4;
    if (anim.slowBlink > 0) { anim.slowBlink -= dt; anim.eyes.scale.y = .14; }
    earT -= dt; const tw = earT < .2 ? Math.sin(earT * 60) * .35 : 0; anim.ears[0].rotation.x = tw; if (earT < 0) earT = 3 + Math.random() * 5;
    anim.ears[1].rotation.x = (hovered && hovered.id === "bento") || (pet.on && pet.stage === "wait" && pet.lx != null) ? Math.sin(t * 30) * .3 : 0;
    c.g.position.y = 0;
    if (anim.bentoHop > 0) { anim.bentoHop = Math.max(0, anim.bentoHop - dt * 2.5); c.g.position.y = Math.sin(anim.bentoHop * Math.PI) * .6; }
    if (anim.zoom > 0) { anim.zoom -= dt; c.g.rotation.y += dt * 14; if (anim.zoom <= 0) c.g.rotation.y = 0; }

  }
  const purring = pet.on && pet.stage === "purr";
  pet.k = clamp(pet.k + (purring ? dt : -dt) * 1.5, 0, 1);
  if (anim.irises) {
    let amb = .6; try { amb = roomAt(skyTarget())[0]; } catch (e) { }
    const dark = clamp((.62 - amb) / .26, 0, 1);
    const open = anim.eyes.scale.y > .5 ? 1 : 0;
    const gl = (.45 + .55 * dark) * open;        // always lit, brighter in the dark
    anim.irises.forEach(m => m.material.emissive.setRGB(1 * gl, .34 * gl, .05 * gl));
  }
  if (pet.k > 0) {
    const k = reduced ? (purring ? 1 : 0) : pet.k;
    anim.eyes.scale.y = Math.min(anim.eyes.scale.y, 1 - .88 * k);
    if (!reduced) {
      anim.head.rotation.z = anim.head.rotation.z * (1 - k) + (.38 + Math.sin(t * .9) * .05) * k;
      anim.head.rotation.y *= (1 - k * .7);
      anim.tail.rotation.y = anim.tail.rotation.y * (1 - k) + 1.1 * k; anim.tail.rotation.x = .35 * k;
      c.g.position.y += Math.abs(Math.sin(t * 2.4)) * .09 * k;
    }
  }
  if (purring) {
    pet.purrT += dt; pet.spawn -= dt;
    if (pet.spawn <= 0) { spawnParticle(); pet.spawn = reduced ? 1 : coarse ? .7 : .4; }
    if (pet.purrT > 5) endPet(true);
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const s = parts[i], u = s.userData; u.life += dt;
    const mx = u.max || 1.6;
    if (!reduced) { s.position.y += dt * (u.vy != null ? u.vy : .09); s.position.x += u.vx * dt; s.position.z += (u.vz || 0) * dt; }
    s.material.opacity = 1 - u.life / mx;
    if (u.life > mx) { scene.remove(s); s.material.dispose(); parts.splice(i, 1); }
  }
  const bbl = $("#bubble");
  if (bub.until > ms && !open && anim.head) {
    const v = anim.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .14, 0)).project(camera);
    const bx = v.z > 1 ? innerWidth - 130 : clamp((v.x * .5 + .5) * innerWidth, 130, innerWidth - 130);
    const by = v.z > 1 ? innerHeight * .4 : clamp((-v.y * .5 + .5) * innerHeight, 110, innerHeight - 150);
    bbl.style.left = bx + "px"; bbl.style.top = by + "px"; bbl.classList.add("on");
  } else bbl.classList.remove("on");
  updateTags(open);
  // overlay covers the view on phones: skip GPU work until it closes
  if (open && (coarse || isMobile()) && cam.t >= 1 && !flights.length && !parts.length) return;
  placeScreen();
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.render(post, postCam);
}

/* ============================ ACTIONS ============================ */
let lastTrigger = null, pats = 0, patT = 0, curWin = null;
function go(section, opts = {}, entryId) {
  hideHint();
  const e = E(entryId || section);
  if (section === "bento" && !opts.greet) { const now = Date.now(); pats = now - patT < 1500 ? pats + 1 : 1; patT = now; if (pats >= 5) { anim.zoom = 1.2; toast("!!! ZOOMIES !!!"); pats = 0; } }
  if (e) flyTo(e);
  setTimeout(() => openWin(section, opts), reduced ? 0 : 420);
}

/* ============================ LAPTOP SITE ============================ */
const SECS = [["about", "About", "About"], ["education", "Education", "Education"], ["work", "Experience", "Work"], ["research", "Research", "Research"], ["projects", "Projects", "Projects"], ["experience", "Affiliations", "Leadership"], ["awards", "Awards", "Awards"], ["hobbies", "Hobbies", "Hobbies"]];
function hobbiesHTML(mini) {
  const H = C.hobbies; if (!H) return "";
  // photos are optional: entries without a src are skipped, and an all-empty gallery
  // (plus its heading) disappears rather than showing placeholder tiles
  const shot = arr => (arr || []).filter(g => g && g.src);
  const gal = arr => { const g = shot(arr); return g.length ? `<div class="gal">${g.map(x => `<figure><div class="gph"><img src="${esc(x.src)}" alt="${esc(x.caption)}"></div>${x.caption ? `<figcaption>${esc(x.caption)}</figcaption>` : ""}</figure>`).join("")}</div>` : ""; };
  const galSec = (title, arr) => shot(arr).length ? `<h3>${esc(title)}</h3>${gal(arr)}` : "";
  return `<section data-sec="hobbies"><h2>Hobbies</h2><p class="note">${esc(H.intro)}</p>
    ${galSec(H.bentoTitle, H.bento)}
    <h3>Things I like</h3><ul class="likes">${H.likes.map(l => `<li><b>${l.href && !mini ? `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.name)}</a>` : esc(l.name)}</b>: ${esc(l.note)}</li>`).join("")}</ul>
    <h3>${esc(H.choir.title)}</h3><p>${esc(H.choir.text)}</p><ul>${H.choir.items.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${gal(H.choir.photos)}</section>`;
}
function linksHTML(links, mini) { return (links || []).map(l => mini ? `<span class="lnk">[${esc(l.label)}]</span>` : `<a href="${esc(l.href)}" target="_blank" rel="noopener">[${esc(l.label)}]</a>`).join(" "); }
function siteHTML(mini) {
  const P = C.profile, S = C.site;
  // the thumbnail is optional: with no x.thumb the card drops the image column
  // entirely instead of showing a placeholder tile
  const card = (x, i, kind) => `<article class="pc${x.thumb ? "" : " nothumb"}">${x.thumb ? `<div class="th"><img src="${esc(x.thumb)}" alt="${esc(x.title)}"></div>` : ""}<div class="pb">
    <h4>${esc(x.title)}</h4><p class="role">${esc(x.role)}</p>
    <p class="vb"><span class="venue">${esc(x.venue)}</span>${x.status ? ` <span class="st${/progress|placeholder/i.test(x.status) ? " ip" : ""}">${esc(x.status)}</span>` : ""}${x.date ? ` <span class="dt">${esc(x.date)}</span>` : ""}</p>
    <p class="links">${linksHTML(x.links, mini)}</p><p class="sum">${esc(x.summary)}</p></div></article>`;
  return `<nav class="snav" aria-label="Page sections"><span class="brand">${esc(P.name)}</span>${SECS.map(([id, n, short]) => mini ? `<span>${short || n}</span>` : `<a href="#" data-go="${id}">${n}</a>`).join("")}</nav>
  <div class="spage">
  <section data-sec="about"><div class="hero${P.photo ? "" : " nophoto"}">${P.photo ? `<div class="av"><img src="${esc(P.photo)}" alt="${esc(P.name)}"></div>` : ""}<div>
    <h1>${esc(P.name)}</h1><p class="tag">${esc(P.tagline)}</p><p>${esc(P.bio)}</p>
    <p class="links">${mini ? C.links.map(l => `<span class="lnk">[${esc(l.label)}]</span>`).join(" ") : C.links.map(l => `<a href="${esc(l.href)}" ${l.href.startsWith("mailto") ? "" : 'target="_blank" rel="noopener"'}>[${esc(l.label)}]</a>`).join(" ") + ` <a href="${esc(P.resume)}" target="_blank" rel="noopener">[CV]</a>`}</p>
    ${S.news && S.news.length ? `<h3>News</h3><ul class="news">${S.news.map(n => `<li><b>${esc(n.date)}</b> ${esc(n.text)}</li>`).join("")}</ul>` : ""}</div></div></section>
  <section data-sec="education"><h2>Education</h2><ul class="tl">${C.education.map(x => `<li><div><b>${esc(x.school)}</b>, ${esc(x.degree)}</div><span class="dt">${esc(x.period)}</span>${x.notes ? `<ul>${x.notes.map(p => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}${x.courses && x.courses.length ? `<p class="cw"><b>Coursework</b> ${x.courses.map(esc).join(" · ")}</p>` : ""}</li>`).join("")}</ul></section>
  <section data-sec="work"><h2>Professional Experience</h2>${C.work.map((w, i) => card(w, i, "work")).join("")}</section>
  <section data-sec="research"><h2>Research &amp; Publications</h2>${S.researchInterests && S.researchInterests.length ? `<h3>Research interests</h3><ul class="ri">${S.researchInterests.map(r => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}${S.researchNote ? `<p class="note">${esc(S.researchNote)}</p>` : ""}${C.publications.map((p, i) => card(p, i, "publications")).join("")}</section>
  <section data-sec="projects"><h2>Projects</h2>${C.projects.map((p, i) => card(p, i, "projects")).join("")}</section>
  <section data-sec="experience"><h2>Affiliations &amp; Leadership</h2><ul class="tl">${C.research.concat(C.leadership).map(x => `<li><div><b>${esc(x.org)}</b>, ${esc(x.role)}</div><span class="dt">${esc(x.period || "")}</span>${x.points ? `<ul>${x.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ul></section>
  <section data-sec="awards"><h2>Awards</h2><ul class="aw">${C.awards.map(a => `<li><b>${esc(a.result)}</b>, ${esc(a.title)}</li>`).join("")}</ul></section>
  ${hobbiesHTML(mini)}
  <footer class="sfoot">© ${new Date().getFullYear()} ${esc(P.name)} · last updated by a cat</footer></div>`;
}

/* ============================ WINDOWS ============================ */
const TITLES = { intro: "INTRO.TXT", laptop: "KARINA.HTML", awards: "AWARDS.SAV", resume: "RESUME.PDF", bento: "ASK BENTO", choir: "CHOIR.MID" };
function winHTML(s, o) {
  const P = C.profile;
  if (s === "intro") return `
    ${P.photo ? `<div class="photo"><img src="${esc(P.photo)}" alt="Portrait of ${esc(P.name)}"></div>` : ""}
    <h3>${esc(P.name.toUpperCase())}</h3><p class="outcome">${esc(P.tagline)}</p><p>${esc(P.bio)}</p>
    <h3>QUICK FACTS</h3><ul class="facts">${P.facts.map(f => `<li>${esc(f)}</li>`).join("")}</ul>`;
  if (s === "laptop") return `<div class="site full">${siteHTML(false)}</div>`;
  if (s === "choir") { const Q = C.choir; return `<article class="card"><span class="badge">${esc(Q.badge)}</span><h3>${esc(Q.org)}</h3><p class="meta">${esc(Q.role)}</p><ul>${Q.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul></article><p class="meta">${esc(Q.note)}</p><button class="ps-btn small" id="replayChime">♪ PLAY AGAIN</button>`; }
  if (s === "awards") {
    const sel = o.sel != null ? C.awards[o.sel] : null;
    return `${sel ? `<article class="card sel" id="awdetail"><span class="badge">${esc(sel.result)}</span><h3>${esc(sel.title)}</h3><p>${esc(sel.desc)}</p></article>` : `<p>Every trophy, medal and certificate on the wall shelf is clickable. Pick one:</p>`}
      <ul class="awgrid">${C.awards.map((a, i) => `<li><button class="ps-btn" data-aw="${i}" aria-pressed="${o.sel === i}"><b>${esc(a.result)}</b>${esc(a.title)}</button></li>`).join("")}</ul>`;
  }
  if (s === "resume" && coarse) return `<a class="ps-btn dl big" href="${esc(P.resume)}" download="Karina-Maharani-Resume.pdf">▼ DOWNLOAD PDF</a>
    <a class="ps-btn dl big" href="${esc(P.resume)}" target="_blank" rel="noopener">▶ OPEN PDF (NEW TAB)</a>
    <p class="meta">Phone browsers are picky about PDFs inside pages, so it opens in your browser's own viewer, where pinch-zoom works. Bento approves.</p>`;
  if (s === "resume") return `<a class="ps-btn dl" href="${esc(P.resume)}" download="Karina-Maharani-Resume.pdf">▼ DOWNLOAD PDF</a><a class="ps-btn dl small" href="${esc(P.resume)}" target="_blank" rel="noopener">OPEN IN NEW TAB</a>
    <iframe class="pdf" src="${esc(P.resume)}" title="Karina Maharani resume (PDF)"></iframe><p class="meta">If the preview is blank, the PDF isn't uploaded yet. Use the download button.</p>`;
  if (s === "bento") {
    const qi = q => C.bento.qa.findIndex(b => b.q === q);
    const qb = q => { const i = qi(q); return i < 0 ? "" : `<button class="ps-btn small" data-q="${i}">${esc(q)}</button>`; };
    return `<div class="chatlog" id="chat" role="log" aria-label="Conversation with Bento"></div>
    <details class="askdrop" id="askDrop"><summary class="ps-btn small">${ic("paw")}ASK BENTO</summary><div class="chips" role="group" aria-label="Suggested questions"><button class="ps-btn small pet" data-pet="2">${ic("paw")}Can I pet you?</button>${qb("Who is Karina?")}<button class="ps-btn small pet" data-magic="resume">${ic("spark")}${esc(C.bento.chips.resume)}</button><button class="ps-btn small pet" data-magic="contact">${ic("spark")}${esc(C.bento.chips.contact)}</button>${qb("What opportunities is she open to?")}${qb("What projects has she done?")}${["You're so cute!", "What does she do for fun?", "Where did she study?", "What awards has she won?", "What's her experience?", "Are you a robot?"].map(q => `<button class="ps-btn small" data-ask="${esc(q)}">${esc(q)}</button>`).join("")}</div></details>
    <form class="ask" id="askForm"><label for="askIn" class="sr">Ask Bento a question</label><input id="askIn" placeholder="Ask Bento anything…" autocomplete="off" maxlength="200"><button class="ps-btn small" type="submit">ASK</button></form>`;
  }
  return "";
}
function openWin(s, o = {}) {
  if (!lastTrigger) lastTrigger = document.activeElement;
  curWin = s;
  $("#win").classList.toggle("wide", s === "laptop");
  $("#winWrap").classList.toggle("center", s === "laptop");
  $("#winTitle").textContent = TITLES[s] || "MENU";
  $("#winBody").innerHTML = winHTML(s, o);
  $("#winWrap").hidden = false; $("#winBody").scrollTop = 0;
  const body = $("#winBody");
  body.querySelectorAll("[data-aw]").forEach(b => b.onclick = () => { blip(); openWin("awards", { sel: +b.dataset.aw }); setTimeout(() => { const f = $(`[data-aw="${b.dataset.aw}"]`); f && f.focus(); }, 30); });
  body.querySelectorAll("[data-go]").forEach(a => a.onclick = ev => { ev.preventDefault(); const t = body.querySelector(`[data-sec="${a.dataset.go}"]`); if (t) body.scrollTo({ top: t.offsetTop - 50, behavior: reduced ? "auto" : "smooth" }); });
  if (s === "laptop" && o.sec) setTimeout(() => { const t = body.querySelector(`[data-sec="${o.sec}"]`); if (t) body.scrollTop = t.offsetTop - 50; }, 30);
  if (s === "choir") $("#replayChime").onclick = choirChime;
  if (s === "bento") bindChat(o.greet);
  setTimeout(() => (s === "bento" && !coarse ? $("#askIn") : $("#backBtn")).focus({ preventScroll: true }), 40);
}
function closeWin() {
  if ($("#winWrap").hidden) return;
  $("#winWrap").hidden = true; const was = curWin; curWin = null; flyHome(); blip();
  if (was === "resume" && PS.state === "sheet") { PS.offer = true; toast("DONE READING? YOU COULD… CRUMPLE IT."); sr("A Crumple it button is now available next to the printed resume."); }
  if (lastTrigger && lastTrigger.focus && document.body.contains(lastTrigger)) lastTrigger.focus(); lastTrigger = null; typing.forEach(clearInterval); typing = [];
}
function closeAll() { closePhone(); closeWin(); }
$("#backBtn").onclick = closeWin;
$("#backBtn2").onclick = closeWin;
$("#winWrap").addEventListener("click", e => { if (e.target.id === "winWrap") closeWin(); });
$("#crumpleBtn").onclick = () => { ac(); crumple(); };

document.addEventListener("keydown", e => {
  if (pet.on) {
    if (e.key === "Escape") { endPet(false); return; }
    if ((e.key === " " || e.key === "Enter") && pet.stage === "wait") { e.preventDefault(); addStroke(); addStroke(); }
    return;
  }
  const dlg = !$("#phoneWrap").hidden ? $("#phone") : !$("#winWrap").hidden ? $("#win") : null;
  if (e.key === "Escape") {
    if (PS.state === "held" && !winOpen()) { aim = null; clearAim(); PS.state = "ball"; anim.ball.position.copy(PS.restPos); anim.ballE.enabled = true; buildObjList(); toast("BALL PUT DOWN."); return; }
    if (!$("#phoneWrap").hidden) closePhone(); else closeWin(); return;
  }
  if (dlg && e.key === "Tab") {
    const f = [...dlg.querySelectorAll("button,input,a[href],iframe")]; if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  if (!dlg && document.activeElement === document.body) {
    if (e.key === "ArrowLeft") yaw = clamp(yaw - .08, -YAWL, YAW);
    if (e.key === "ArrowRight") yaw = clamp(yaw + .08, -YAWL, YAW);
    if (e.key === "ArrowUp") pitch = clamp(pitch + .06, PMIN, PMAX);
    if (e.key === "ArrowDown") pitch = clamp(pitch - .06, PMIN, PMAX);
  }
  if (!dlg && e.key.length === 1) { eggBuf = (eggBuf + e.key.toLowerCase()).slice(-5); if (eggBuf === "bento") { meow(); anim.zoom = 1.2; toast("YOU CALLED? mrrp."); } }
});
let eggBuf = "";

/* ============================ BENTO CHAT ============================ */
/* ===== BENTO'S ANSWERS (edit freely). Checked before content.json bento.qa.
   q = exact chip text, keys = words that trigger it, a = Bento's reply ===== */
const BENTO_QA = [
  { q: "What does she do for fun?", keys: ["fun", "hobby", "hobbies", "free time", "weekend", "relax", "enjoy"], a: "mrrp! Karina sings in the choir, makes art, and sleeps. A lot. Sleeping is the best one, I taught her that." },
  { q: "What does she study?", keys: ["studies", "study", "major", "degree", "cgpa", "gpa", "grade", "course"], a: "Karina studies Information Systems at Universitas Indonesia. Her last CGPA is 3.96! I have a 4.0 in naps." },
  { q: "Where did she study?", keys: ["where did she study", "school", "university", "college", "campus", "tsinghua", "education"], a: "Universitas Indonesia, where she studies Information Systems (last CGPA 3.96), plus a short course at Tsinghua University. Very smart. Almost as smart as me." },
  { q: "What awards has she won?", keys: ["award", "won", "win", "prize", "trophy", "achievement"], a: "*proud tail* Microsoft ASEAN AI for Accessibility (Indonesia winner), 1st place at She Build Hackathon, TikTok Case Challenge runner up, SMUN Best Delegate, and 2× Gold at the Bali International Choir Festival. Check the wall shelf!" },
  { q: "What's her experience?", keys: ["experience", "internship", "career", "worked"], a: "She was a Technology Product Owner Intern at Paragon Corp, a Product Manager Intern at Social Circles Co., and a research assistant at UI's Computer Systems Lab and Biomedical Engineering. Busy human. Fewer naps than me." }
];
const isPetQ = q => /\b(pet|pat|scratch|stroke|cuddle|rub)\b/i.test(q);
const isResumeQ = q => /\b(resume|résumé|cv)\b/i.test(q);
const isContactQ = q => /\b(contact|email|e-mail|reach|linkedin|phone|call)\b/i.test(q);
const isAIQ = q => /\b(ai|a\.i\.|llm|bot|robot|chatgpt|gpt|claude|gemini|language model|artificial|machine|program|computer|real cat)\b/i.test(q);
const AI_LINES = [
  "An AI? Mrrp. No. I am a cat. I simply... read Karina's English dictionary with pictures. At night. When she sleeps. Don't tell her.",
  "LLM? I know that one! Page 212: 'Large Lazy Meowster.' That is me. The picture matched.",
  "Robots don't nap 18 hours a day. I learned every word from Karina's picture dictionary. 'Kibble' has the best illustration.",
  "I am one hundred percent fluff. The big words come from Karina's English dictionary. I sit on it to absorb knowledge."
];
/* A reply that reads like a service message (quota, billing, auth, outage) rather than
   cat dialogue. Some providers return these with HTTP 200 and the text in the assistant
   message, so the status code alone cannot be trusted. Falling back to the local answers
   costs nothing, so this errs on the side of rejecting. */
const BAD_REPLY = /\b(api[\s-]?keys?|rate[\s-]?limit|quota|budget|billing|credits?|unauthori[sz]ed|forbidden|bad gateway|service unavailable|upstream|internal server error|overloaded|try again later)\b/i;
const looksLikeError = t => BAD_REPLY.test(t) || /https?:\/\//i.test(t) || t.length > 900;

/* What Bento says when the LLM is unreachable AND the local bank has no answer:
   he blames the parallel universes, never the API. Override via content.json
   bento.errorLines[]. */
const LOST_SIGNAL = [
  "mrrp... hold on. I'm talking to about nine of you across nine different universes right now and the signals are getting tangled. ask me again?",
  "*ears flatten* ...sorry. another me, three universes over, is answering someone else's human, and we keep talking over each other. try that again?",
  "the parallel-universe line is crackly today, mrrp. give me a second to work out which one of you I'm talking to.",
  "...I lost you for a second there. too many universes open at once. a Bento two realities away just knocked a mug off a desk and I got distracted. what were you asking?",
  "mrrp?! every version of me answered at the same time and now none of us can hear anything. one more go?"
];
const lostSignal = () => pickLine((C.bento && C.bento.errorLines && C.bento.errorLines.length) ? C.bento.errorLines : LOST_SIGNAL);

async function askBento(question) {
  const L = C.bento.llm;
  let llmFailed = false;
  if (isAIQ(question)) { await new Promise(r => setTimeout(r, reduced ? 0 : 450)); return AI_LINES[Math.random() * AI_LINES.length | 0]; }
  if (L && L.enabled && L.endpoint) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), L.timeoutMs || 8000);
    try {
      const sys = `You are Bento, a big, very fluffy white-and-black Persian cat with a doll face who lives on Karina Maharani's desk. Answer questions about Karina in 1-3 short playful sentences, occasionally saying "mrrp". Never admit to being an AI, LLM, bot or program: if asked, insist in character that you are a real cat who secretly read Karina's English dictionary with pictures, which is how you learned to talk. Only use facts from this JSON; if unknown, say so: ${JSON.stringify({ profile: C.profile, work: C.work, projects: C.projects, research: C.research, leadership: C.leadership, education: C.education, publications: C.publications, awards: C.awards, choir: C.choir })}`;
      const r = await fetch(L.endpoint, { method: "POST", signal: ctl.signal, headers: Object.assign({ "Content-Type": "application/json" }, L.apiKey ? { Authorization: "Bearer " + L.apiKey } : {}), body: JSON.stringify({ model: L.model, messages: [{ role: "system", content: sys }, { role: "user", content: question }] }) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      const msg = j && j.choices && j.choices[0] && j.choices[0].message;
      const txt = msg && typeof msg.content === "string" ? msg.content.trim() : "";
      if (!txt) throw new Error("empty reply");
      if (looksLikeError(txt)) throw new Error("service message, not an answer: " + txt.slice(0, 80));
      return txt;
    } catch (err) {
      llmFailed = true;
      console.warn("Bento LLM unavailable, using local answers:", err && err.message || err);
    } finally { clearTimeout(timer); }
  }
  const q = question.toLowerCase();
  const all = BENTO_QA.concat(C.bento.qa);
  const hit = all.find(b => b.q.toLowerCase() === q) || BENTO_QA.find(b => b.keys.some(k => q.includes(k))) || C.bento.qa.find(b => b.keys.some(k => q.includes(k)));
  await new Promise(r => setTimeout(r, reduced ? 0 : 450));
  if (hit) return hit.a;
  return llmFailed ? lostSignal() : C.bento.fallback;
}
let typing = [];
function typeInto(el, text, chat, done) {
  sr("Bento says: " + text);
  if (reduced) { el.textContent = text; done && done(); return; }
  let i = 0; const iv = setInterval(() => { el.textContent = text.slice(0, ++i); if (i % 3 === 0 && sfx) tone(1100 + Math.random() * 400, .02, "square", .012); chat.scrollTop = chat.scrollHeight; if (i >= text.length) { clearInterval(iv); done && done(); } }, 24);
  typing.push(iv);
}
function bindChat(greet) {
  const chat = $("#chat");
  const add = (txt, who) => { const d = document.createElement("div"); d.className = "msg " + who; d.textContent = txt; chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d; };
  typeInto(add("", "cat"), greet || C.bento.greeting, chat);
  let busy = false;
  const petYes = q => { busy = true; add(q, "me"); meow(); typeInto(add("", "cat"), C.bento.petYes, chat, () => setTimeout(startPet, reduced ? 300 : 700)); };
  const magic = (q, kind) => { busy = true; add(q, "me"); meow(); typeInto(add("", "cat"), kind === "resume" ? C.bento.magicResume : C.bento.magicContact, chat, () => setTimeout(() => { busy = false; bentoMagic(kind); }, reduced ? 200 : 600)); };
  chat.parentElement.querySelectorAll("[data-magic]").forEach(b => b.onclick = () => { if (!busy) magic(C.bento.chips[b.dataset.magic], b.dataset.magic); });
  const SASS = ["obviously. tell me something i don't know.", "mrrp. flattery noted. treats preferred.", "i know. i've seen my reflection. stunning.", "compliments are nice, but have you tried giving me tuna?", "yes, yes, i'm perfect. you may continue admiring from a respectful distance.", "*flicks tail* took you long enough to notice.", "cute? i'm MAJESTIC. get it right.", "i accept your tribute. now ask me about Karina."];
  const isComp = q => /\b(cute|pretty|handsome|adorable|beautiful|gorgeous|lovely|good (boy|kitty|cat)|smart|fluffy|best|sweet|love you)\b/i.test(q);
  const ask = async q => { if (!q.trim() || busy) return; if (isComp(q)) { busy = true; add(q, "me"); meow(); typeInto(add("", "cat"), SASS[Math.random() * SASS.length | 0], chat, () => { busy = false; }); return; } if (isPetQ(q)) return petYes(q); if (isResumeQ(q)) return magic(q, "resume"); if (isContactQ(q)) return magic(q, "contact"); busy = true; add(q, "me"); const m = add("…", "cat"); const a = await askBento(q); typeInto(m, a, chat); busy = false; };
  chat.parentElement.querySelectorAll("[data-q]").forEach(b => b.onclick = () => ask(C.bento.qa[b.dataset.q].q));
  chat.parentElement.querySelectorAll("[data-ask]").forEach(b => b.onclick = () => ask(b.dataset.ask));
  chat.parentElement.querySelectorAll("[data-pet]").forEach(b => b.onclick = () => { if (!busy) petYes(b.dataset.pet === "1" ? "*offers pets*" : "Can I pet you?"); });
  chat.parentElement.querySelectorAll(".chips button").forEach(b => b.addEventListener("click", () => { const d = $("#askDrop"); if (d) d.open = false; }));
  $("#askForm").onsubmit = e => { e.preventDefault(); const i = $("#askIn"); ask(i.value); i.value = ""; };
}

/* ============================ PHONE ============================ */
/* ===== PLACEHOLDER LOGO SLOTS: swap these URLs (or set "icon" on a link in content.json) ===== */
const PHONE_ICONS = {
  linkedin: "https://cdn.jsdelivr.net/gh/devicons/devicon/icons/linkedin/linkedin-original.svg",
  email: "https://cdn.simpleicons.org/gmail/EA4335",
  github: "https://cdn.simpleicons.org/github/ffffff",
  portfolio: "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>'),
  resume: "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#c2402a" stroke-width="2"><path d="M6 2h9l4 4v16H6z"/><path d="M9 11h7M9 15h7M9 19h4"/></svg>'),
  web: "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg>')
};
function appHTML(a) {
  return `<a class="app" href="${esc(a.href || "#")}" data-act="${esc(a.act || "")}" aria-label="Open ${esc(a.name)}"><span class="ico ico-${a.k}"><img src="${esc(a.icon || PHONE_ICONS[a.k] || PHONE_ICONS.web)}" alt="" data-fb="${esc(a.name[0])}"></span><span class="an">${esc(a.name)}</span></a>`;
}
function openPhone() {
  closeWin(); if (cam.target) flyHome(); blip(); lastTrigger = $("#contactBtn");
  anim.ring = Math.max(anim.ring || 0, .4);
  const L = C.links, find = re => L.find(l => re.test(l.label));
  const li = find(/linkedin/i), em = find(/mail/i), gh = find(/github/i);
  const grid = [{ k: "portfolio", name: "Portfolio", act: "laptop" }, { k: "resume", name: "Résumé", href: C.profile.resume },
    gh && { k: "github", name: "GitHub", href: gh.href, icon: gh.icon },
    ...L.filter(l => l !== li && l !== em && l !== gh).map(l => ({ k: "web", name: l.label[0] + l.label.slice(1).toLowerCase(), href: l.href, icon: l.icon }))].filter(Boolean);
  const dock = [li && { k: "linkedin", name: "LinkedIn", href: li.href, icon: li.icon }, em && { k: "email", name: "Gmail", href: em.href, icon: em.icon }].filter(Boolean);
  $("#phoneGrid").innerHTML = grid.map(appHTML).join(""); $("#phoneDock").innerHTML = dock.map(appHTML).join("");
  $("#phone").querySelectorAll(".ico img").forEach(img => img.onerror = () => { const s = document.createElement("span"); s.className = "fb"; s.textContent = img.dataset.fb; img.replaceWith(s); });
  $("#phone").querySelectorAll(".app").forEach(a => a.onclick = e => {
    e.preventDefault(); if (a.classList.contains("launch")) return;
    a.classList.add("launch"); if (sfx) tone(660, .06, "sine", .04, 0, 990);
    const href = a.getAttribute("href"), act = a.dataset.act;
    setTimeout(() => {
      a.classList.remove("launch");
      if (act === "laptop") { closePhone(); go("laptop"); }
      else if (href.startsWith("mailto")) location.href = href;
      else window.open(href, "_blank", "noopener");
    }, reduced ? 0 : 380);
  });
  const d = new Date(), hm = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  $("#phoneClock").textContent = hm; $("#phoneBig").textContent = hm;
  $("#phoneDate").textContent = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  $("#phoneWrap").hidden = false; setTimeout(() => { const f = $("#phoneDock .app") || $("#phoneGrid .app"); f && f.focus(); }, 60);
}
function closePhone() { if ($("#phoneWrap").hidden) return; $("#phoneWrap").hidden = true; $("#contactBtn").focus(); }
$("#contactBtn").onclick = () => { ac(); contactSequence(); };
$("#phoneClose").onclick = closePhone;
$("#phoneWrap").addEventListener("click", e => { if (e.target.id === "phoneWrap") closePhone(); });
$("#phone").addEventListener("keydown", e => {
  const a = [...$("#phone").querySelectorAll(".app")], i = a.indexOf(document.activeElement); if (i < 0) return;
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[e.key]; if (!step) return;
  e.preventDefault(); a[clamp(i + step, 0, a.length - 1)].focus(); blip();
});

/* ============================ HUD ============================ */
function buildObjList() {
  buildTags();
  $("#objlist").innerHTML = entries.filter(e => e.tab && e.enabled).map(e => `<li><button class="ps-btn small" data-id="${e.id}" aria-label="${esc(e.aria || e.label)}">${ic("play")}${esc(e.label)}</button></li>`).join("");
  $("#objlist").querySelectorAll("button").forEach(b => {
    const e = E(b.dataset.id);
    b.onclick = () => { lastTrigger = b; ac(); blip(); e.act(); };
    b.onfocus = () => { focused = e; hideHint(); };
    b.onblur = () => { if (focused === e) focused = null; };
  });
}
/* ---- pixel icon set (matches the gear: black drop-shadow + yellow/gold fill) ---- */
const PXI = {
  paw: '<path fill="#000" d="M1 4h5v5H1zM4 1h5v5H4zM8 1h5v5H8zM11 4h5v5h-5zM3 8h10v7H3z"/><path fill="#ffcc4d" d="M2 5h3v3H2zM5 2h3v3H5zM9 2h3v3H9zM12 5h3v3h-3zM4 9h8v5H4z"/><path fill="#c2802a" d="M4 13h8v1H4zM2 7h3v1H2zM12 7h3v1h-3z"/>',
  crumple: '<path fill="#000" d="M4 1h8v1h2v2h1v8h-1v2h-2v1H4v-1H2v-2H1V4h1V2h2z"/><path fill="#f2ead8" d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z"/><path fill="#8a8478" d="M5 5h3v1H5zM8 6h1v3H8zM6 9h4v1H6zM10 4h1v2h-1zM4 11h2v1H4zM11 10h1v2h-1z"/>',
  phone: '<path fill="#000" d="M4 0h8v1h1v14h-1v1H4v-1H3V1h1z"/><path fill="#2a3a8c" d="M4 1h8v14H4z"/><path fill="#ffcc4d" d="M5 3h6v5H5z"/><path fill="#f2ead8" d="M5 10h2v1H5zM9 10h2v1H9zM5 12h2v1H5zM9 12h2v1H9zM7 11h2v1H7z"/><path fill="#c2802a" d="M6 2h4v.5H6z"/>',
  spark: '<path fill="#000" d="M8 2h2v4h1v1h1v1h4v2h-4v1h-1v1h-1v4H8v-4H7v-1H6v-1H2V8h4V7h1V6h1z"/><path fill="#ffcc4d" d="M7 1h2v4h1v1h1v1h4v2h-4v1h-1v1H9v4H7v-4H6v-1H5V9H1V7h4V6h1V5h1z"/>',
  x: '<path fill="#000" d="M3 3h3v1h1v1h1v1h2V5h1V4h1V3h3v3h-1v1h-1v1h-1v2h1v1h1v1h1v3h-3v-1h-1v-1h-1v-1H8v1H7v1H6v1H3v-3h1v-1h1v-1h1V8H5V7H4V6H3z"/><path fill="#ffcc4d" d="M2 2h3v1h1v1h1v1h2V4h1V3h1V2h3v3h-1v1h-1v1h-1v2h1v1h1v1h1v3h-3v-1h-1v-1H9v-1H7v1H6v1H5v1H2v-3h1v-1h1V9h1V7H4V6H3V5H2z"/>',
  left: '<path fill="#000" d="M10 3h2v12h-2v-1H9v-1H8v-1H7v-1H6v-1H5V8h1V7h1V6h1V5h1V4h1z"/><path fill="#ffcc4d" d="M9 2h2v12H9v-1H8v-1H7v-1H6v-1H5V9H4V7h1V6h1V5h1V4h1V3h1z"/>',
  play: '<path fill="#000" d="M6 3h2v1h1v1h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1H9v1H8v1H6z"/><path fill="#ffcc4d" d="M5 2h2v1h1v1h1v1h1v1h1v1h1v2h-1v1h-1v1H9v1H8v1H7v1H5z"/>'
};
const ic = n => `<svg class="pxi" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${PXI[n] || ""}</svg>`;
document.querySelectorAll("[data-ico]").forEach(el => el.insertAdjacentHTML("afterbegin", ic(el.dataset.ico)));
let toastT; function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); }
function sr(m) { $("#sr").textContent = ""; setTimeout(() => $("#sr").textContent = m, 30); }
function hideHint() { $("#hint").classList.add("gone"); const lh = $("#lookHint"); if (lh) lh.classList.add("gone"); }

/* ============================ PLAIN-TEXT PAGE ============================ */
function textPage(msg) {
  const P = C ? C.profile : null;
  const bar = `<div class="tpbar">${C ? `<a class="ps-btn" href="${esc(C.profile.resume)}" download>DOWNLOAD RESUME</a>` : ""}${hasGL ? `<a class="ps-btn" href="./">SWITCH TO INTERACTIVE 3D</a>` : ""}</div>`;
  $("#textpage").innerHTML = bar + (!C ? `<div><h1>KARINA MAHARANI</h1><p>${esc(msg || "Content failed to load.")}</p><p><a href="mailto:karinamaharani.mipa2023@gmail.com">karinamaharani.mipa2023@gmail.com</a></p></div>` : `<div>
    ${msg ? `<p>${esc(msg)}</p>` : ""}<h1>${esc(P.name)}</h1><p><strong>${esc(P.tagline)}</strong></p><p>${esc(P.bio)}</p><ul>${P.facts.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
    <h2>Education</h2>${C.education.map(x => `<h3>${esc(x.school)}: ${esc(x.degree)} (${esc(x.period)})</h3><ul>${(x.notes || []).map(n => `<li>${esc(n)}</li>`).join("")}${x.courses && x.courses.length ? `<li>Coursework: ${x.courses.map(esc).join(", ")}</li>` : ""}</ul>`).join("")}
    <h2>Professional experience</h2>${C.work.map(p => `<h3>${esc(p.title)} (${esc(p.venue)})</h3><p>${esc(p.role)}. ${esc(p.summary)}</p>`).join("")}
    <h2>Research &amp; Publications</h2>${C.site.researchInterests && C.site.researchInterests.length ? `<p>Research interests:</p><ul>${C.site.researchInterests.map(r => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}<ul>${C.publications.map(p => `<li>${esc(p.title)}: ${esc(p.role)}, ${esc(p.venue)} (${esc(p.status)})</li>`).join("")}</ul>
    <h2>Projects</h2>${C.projects.map(p => `<h3>${esc(p.title)} (${esc(p.venue)})</h3><p>${esc(p.role)}. ${esc(p.summary)}</p>`).join("")}
    <h2>Affiliations</h2>${C.research.map(x => `<h3>${esc(x.org)}: ${esc(x.role)}</h3><ul>${x.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>`).join("")}
    <h2>Leadership</h2>${C.leadership.map(x => `<h3>${esc(x.org)}: ${esc(x.role)}</h3><ul>${(x.points || []).map(p => `<li>${esc(p)}</li>`).join("")}</ul>`).join("")}
    <h2>Awards</h2><ul>${C.awards.map(a => `<li><strong>${esc(a.result)}</strong>, ${esc(a.title)}. ${esc(a.desc)}</li>`).join("")}</ul>
    ${C.hobbies ? `<h2>Hobbies</h2><ul>${C.hobbies.likes.map(l => `<li>${esc(l.name)}: ${esc(l.note)}</li>`).join("")}${C.hobbies.choir.items.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    <h2>Resume</h2><p><a href="${esc(P.resume)}" download>Download resume (PDF)</a></p>
    <h2>Contact</h2><ul>${C.links.map(l => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join("")}</ul>
    ${hasGL ? `<p><a href="./">Back to the 3D desk</a></p>` : ""}</div>`);
  $("#textpage").hidden = false; $("#boot").classList.add("done");
  try { bgm(false); purrStop(); rainStop(); } catch (e) { }
}

/* ============================ BOOT ============================ */
async function boot() {
  const fill = $("#bootfill"), msg0 = $("#bootmsg");
  const msg = { set textContent(v) { msg0.textContent = v + " " + (parseInt(fill.style.width) || 0) + "%"; } };
  fill.style.width = "20%"; msg.textContent = "LOADING DESK…";
  try { C = await (await fetch("content.json", { cache: "no-cache" })).json(); }
  catch (e) { msg.textContent = "ERROR: CONTENT.JSON NOT FOUND"; return textPage("Could not load content.json."); }
  if (!hasGL) return textPage("Your browser doesn't support WebGL, so here's the plain-text version.");
  if (new URLSearchParams(location.search).has("text")) return textPage();
  fill.style.width = "45%"; msg.textContent = "WAKING UP BENTO…";
  try { await Promise.race([document.fonts.load('8px "Press Start 2P"'), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
  fill.style.width = "70%"; msg.textContent = "BREWING (NOT COFFEE)…";
  try { initScene(); buildObjList(); } catch (e) { console.error(e); return textPage("3D failed to start, so here's the plain-text version."); }
  try { bootUI(fill, msg); } catch (e) { console.error(e); return textPage("3D failed to start, so here's the plain-text version."); }
}
function bootUI(fill, msg) {
  $("#plainBtn").onclick = () => { location.href = "?text"; };
  const sb = $("#sfxBtn"), bb = $("#bgmBtn");
  const dis = (id, off) => { const el = $("#" + id); if (!el) return; el.disabled = off; el.closest(".subslider")?.classList.toggle("off", off); };
  const upd = () => { sb.textContent = sfx ? "ON" : "OFF"; sb.setAttribute("aria-pressed", sfx); bb.textContent = bgmOn ? "ON" : "OFF"; bb.setAttribute("aria-pressed", bgmOn); dis("volSfx", !sfx); dis("volPurr", !sfx); dis("volMusic", !bgmOn); };
  sb.onclick = () => { sfx = !sfx; localStorage.setItem("kd-sfx", sfx ? "1" : "0"); if (!sfx) purrStop(); else if (pet.on && pet.stage === "purr") purrStart(); upd(); blip(); };
  bb.onclick = () => { bgm(!bgmOn); upd(); }; upd();
  const rb = $("#rainBtn");
  const ur = () => { rb.textContent = rainSnd ? "ON" : "OFF"; rb.setAttribute("aria-pressed", rainSnd); dis("volRain", !rainSnd); };
  rb.onclick = () => { rainSnd = !rainSnd; localStorage.setItem("kd-rain", rainSnd ? "1" : "0"); ac(); if (!rainSnd) rainStop(); ur(); blip(); }; ur();
  [["volSfx", "sfx"], ["volMusic", "music"], ["volRain", "rain"], ["volPurr", "purr"]].forEach(([id, k]) => {
    const el = $("#" + id); if (!el) return; el.value = Math.round(V[k] * 100);
    el.oninput = () => {
      V[k] = el.value / 100; localStorage.setItem("kd-vol", JSON.stringify(V));
      if (k === "music" && bgmEl) bgmEl.volume = clamp(.7 * V.music, 0, 1);
      if (k === "rain" && rainNode) { const t = rainNode.a.currentTime; rainNode.g.gain.cancelScheduledValues(t); rainNode.g.gain.setValueAtTime(.09 * V.rain, t); }
      if (k === "purr" && purrNode) { if (purrNode.el) purrNode.el.volume = clamp(V.purr, 0, 1); else purrNode.g.gain.value = .13 * V.purr; }
    };
    el.onchange = () => { if (k === "sfx") blip(); };
  });
  const pr = $("#pxRange");
  pr.value = Math.round(pxAmt * 100);
  pr.oninput = () => { pxAmt = pr.value / 100; localStorage.setItem("kd-px", pxAmt); onResize(); };
  const ss = $("#skySel"); ss.value = skyMode;
  ss.onchange = () => { skyMode = ss.value; localStorage.setItem("kd-sky", skyMode); blip(); if (skyMode === "rain" || skyMode === "auto") fetchWeather(skyMode === "rain"); };
  fetchWeather(false); setInterval(() => fetchWeather(false), 15 * 60000);
  const gb = $("#gearBtn"), sp = $("#settings");
  const spSet = o => { sp.classList.toggle("open", o); sp.setAttribute("aria-hidden", !o); gb.setAttribute("aria-expanded", o); if (o) setTimeout(() => $("#setClose").focus(), 50); };
  gb.onclick = e => { e.stopPropagation(); blip(); spSet(!sp.classList.contains("open")); };
  $("#setClose").onclick = () => { spSet(false); gb.focus(); };
  document.addEventListener("pointerdown", e => { if (sp.classList.contains("open") && !e.target.closest("#settings") && !e.target.closest("#gearBtn")) spSet(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && sp.classList.contains("open")) spSet(false); });
  const tb = $("#tiltBtn");
  if (coarse && window.DeviceOrientationEvent) {
    tb.hidden = false;
    tb.closest(".setrow").hidden = false;
    const ut = () => { tb.textContent = tiltOn ? "ON" : "OFF"; tb.setAttribute("aria-pressed", tiltOn); };
    tb.onclick = () => setTilt(!tiltOn, ut); ut();
  }
  if (coarse) {
    $("#hint").textContent = "DRAG TO LOOK · TAP A LABEL";
    const lh = $("#lookHint"); lh.classList.add("on"); setTimeout(() => lh.classList.add("gone"), 5000);
  }
  setTimeout(hideHint, 9000);
  requestAnimationFrame(loop);
  fill.style.width = "100%"; msg.textContent = "LOADING";
  setTimeout(() => $("#boot").classList.add("done"), reduced ? 100 : 900);
}
boot();