/*
 * Parçacık asistan: parçacıklardan oluşan yüzsüz bir figür; yapay zekânın o an
 * ne yaptığını (dinliyor, düşünüyor, hesaplıyor, yazıyor...) gösterir.
 *
 * Hazır "particle-agent" bileşeninden AnındaTeklif'e uyarlandı:
 *   - Tailwind/shadcn yok (proje Expo + react-native-web); stil satır içi.
 *   - Zemin saydam, tanecikler marka mavisi, durum ışığı marka turuncusu.
 *   - Kullanmadığımız kollar, sarılma çerçevesi ve halka çıkarıldı; figür
 *     yerine oturunca yay hesabı durur (telefonda pil için).
 * Düz WebGL, React'sız motor. Web'de ParticleAgent.web.tsx doğrudan kullanır;
 * telefon uygulaması aynı motoru public/asistan-figur sayfasından WebView ile
 * açar. Bu dosya değişince: node scripts/figur-uret.js
 */

import type { ParticleAgentState } from './types';

/* ───────────────────────────── Shapes ───────────────────────────── */

/*
 * The figure's form, as a point cloud.
 *
 * A shape is `count` points and, for each, the direction its surface faces
 * (the normal). The engine never knows what a shape *is* — it only pulls
 * particle i toward point i.
 *
 * THERE IS ONE SHAPE, ON PURPOSE. The character is always the bust. Its
 * states (listening, thinking, hearing a voice…) are light and movement
 * *within* this form, and they live in the engine's shader, not here.
 *
 * FEATURES are the exception to "the surface is all there is": small sets of
 * extra particles that sit on the bust and stay invisible until a state asks
 * for them. The eyes, at the bottom of this file, are the first.
 *
 * UNITS. One unit is one head height. +y is up, +z is toward the viewer, and
 * the figure is centred on the origin.
 *
 * NORMALS ARE THE LOOK. The renderer draws a dot bright where its normal
 * turns away from the camera (the rim) or toward the light, and nearly black
 * where it faces the viewer head-on. That is what makes the bust read as a
 * dark, glossy solid outlined in light rather than a white blob.
 */

interface Shape {
  pos: Float32Array;
  nor: Float32Array;
}

type Vec3 = [number, number, number];

/** Seeded, so every visit draws the same figure. */
function mulberry(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Smoothstep; works with the edges in either order. */
function smooth(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** A max() that rounds the crease where two profiles meet. */
function smoothMax(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

function normalize(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function collect(count: number, each: (i: number) => [Vec3, Vec3]): Shape {
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [p, n] = each(i);
    pos.set(p, i * 3);
    nor.set(n, i * 3);
  }
  return { pos, nor };
}

/* ───────────────────────────── Bust ─────────────────────────────
 *
 * The default form: a faceless head, neck and shoulders.
 *
 * It is modelled as a stack of cross-sections. For every height y there is one
 * rounded outline, `rx` wide and `rz` deep; the head is an egg, the body is a
 * neck that flares into shoulders, and the two are merged with a smooth max
 * so the jaw runs into the neck without a crease. Shoulder sections are
 * squarer than head sections (a superellipse exponent above 2), which is the
 * difference between a torso and a lens.
 *
 * To change the character's proportions, change `section()`. Everything else
 * — sampling density and normals — follows from it. (The fade at the base
 * is the renderer's, not part of the form.)
 */

/*
 * PROPORTIONS, in head heights (the head runs from y = 0 at the chin to
 * y = 1 at the crown), set against the reference silhouette:
 *
 *   head width      0.77   widest about 40% of the way down from the crown
 *   neck width      0.32   and short: about 0.2 shows below the jaw
 *   shoulder width  2.0    reached about 0.55 below the chin
 *
 * The shoulders are a straight slope, not an S-curve: a fillet where it
 * leaves the neck, a rounded corner where it turns down into the arm. An
 * S-curve flattens at both ends and reads as a coat hanger.
 */
const BUST_TOP = 1;
const BUST_BOTTOM = -1.1;
/**
 * Lifts the figure so its middle, not its chin, sits on the origin. Exported
 * because the engine's shader needs to know where the chin ended up.
 */
const BUST_LIFT = 0.05;

const NECK = 0.16;
const SHOULDER = 1.0;
/** Height at which the shoulders start to leave the neck. */
const COLLAR = -0.1;

function section(y: number) {
  // Head: an egg, widest above its middle and narrowing to the chin.
  const t = (y - 0.5) / 0.5;
  let hx = 0;
  let hz = 0;
  if (Math.abs(t) < 1) {
    const c = Math.sqrt(1 - t * t);
    hx = 0.37 * c * (1 + 0.3 * t);
    hz = 0.42 * c * (1 + 0.2 * t);
  }

  // Body: the neck, then a straight slope out to the shoulder.
  let bx = 0;
  let bz = 0;
  if (y < 0.3) {
    // The multiplier is how fast the shoulder widens as it drops: higher
    // means a flatter, higher shoulder; lower means a steeper, drooping one.
    const slope = NECK + (COLLAR - y) * 1.9;
    bx = -smoothMax(-smoothMax(NECK, slope, 0.16), -SHOULDER, 0.3);
    bz = NECK + 0.14 * smooth(COLLAR, COLLAR - 0.5, y);
  }

  return {
    // A tight blend, so the jaw stays a distinct shape in front of the neck.
    rx: smoothMax(hx, bx, 0.03),
    rz: smoothMax(hz, bz, 0.03),
    // The head sits a little forward of the spine.
    cz: -0.03 + 0.07 * smooth(-0.1, 0.25, y),
    // 2 is an ellipse; higher squares the corners off.
    n: 2 + 0.6 * smooth(COLLAR - 0.05, COLLAR - 0.55, y),
  };
}

function bustPoint(y: number, theta: number): Vec3 {
  const { rx, rz, cz, n } = section(y);
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const e = 2 / n;
  return [
    rx * Math.sign(c) * Math.abs(c) ** e,
    y,
    cz + rz * Math.sign(s) * Math.abs(s) ** e,
  ];
}

function buildBust(count: number): Shape {
  const rand = mulberry(7);

  // Spread points by surface area, not by height: the tops of the shoulders
  // are nearly horizontal, and sampling y evenly would leave them bare.
  const STEPS = 600;
  const dy = (BUST_TOP - BUST_BOTTOM) / STEPS;
  const cdf = new Float32Array(STEPS);
  let total = 0;
  for (let i = 0; i < STEPS; i++) {
    const a = section(BUST_TOP - i * dy);
    const b = section(BUST_TOP - (i + 1) * dy);
    const girth = a.rx + a.rz + b.rx + b.rz;
    const slope = Math.hypot(dy, (b.rx + b.rz - a.rx - a.rz) / 2);
    total += girth * slope;
    cdf[i] = total;
  }

  const EPS = 0.004;

  return collect(count, () => {
    // Pick a strip by area.
    const pick = rand() * total;
    let lo = 0;
    let hi = STEPS - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < pick) lo = mid + 1;
      else hi = mid;
    }
    const y = BUST_TOP - (lo + rand()) * dy;

    // Pick an angle evenly along the outline. Even steps of theta bunch up at
    // the ends of a wide, shallow section — the shoulder tips — so reject in
    // proportion to how fast the outline is moving there.
    const { rx, rz } = section(y);
    const big = Math.max(rx, rz) || 1;
    let theta = 0;
    for (let tries = 0; tries < 12; tries++) {
      theta = rand() * Math.PI * 2;
      const speed = Math.hypot(rx * Math.sin(theta), rz * Math.cos(theta));
      if (rand() * big <= speed) break;
    }

    const p = bustPoint(y, theta);

    // Normal from two tangents, by finite difference.
    const a = bustPoint(y, theta + EPS);
    const b = bustPoint(y, theta - EPS);
    const c = bustPoint(y + EPS, theta);
    const d = bustPoint(y - EPS, theta);
    const tu: Vec3 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const tv: Vec3 = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    let n = normalize([
      tu[1] * tv[2] - tu[2] * tv[1],
      tu[2] * tv[0] - tu[0] * tv[2],
      tu[0] * tv[1] - tu[1] * tv[0],
    ]);
    // Point it outward (and, on the crown and shoulder tops, upward).
    const out = p[0] * n[0] + (Math.max(0, y - 0.5) + 0.05) * n[1] + (p[2] - section(y).cz) * n[2];
    if (out < 0) n = [-n[0], -n[1], -n[2]];

    p[1] += BUST_LIFT;
    return [p, n];
  });
}

/* ───────────────────────────── Eyes ─────────────────────────────
 *
 * A feature: two almond slits on the front of the head, each its own small
 * crowd of particles. The surface alone cannot draw them — an eye covers so
 * little of the bust that only a few dozen of its particles fall inside one
 * — so they get particles of their own, which the engine keeps dark until a
 * state opens the eyes.
 *
 * Positions are in the same space as the bust and lie just proud of its
 * surface, so the eyes turn and tilt with the head for free.
 */

/** Centre of the right eye (the left is its mirror) and the slit's half-size. */
const EYE = {
  x: 0.15,
  y: BUST_LIFT + 0.47,
  halfWidth: 0.066,
  halfHeight: 0.02,
};

function buildEyes(count: number): Shape {
  const rand = mulberry(83);
  return collect(count, (i) => {
    const side = i % 2 === 0 ? 1 : -1;

    // A point in an almond: full height in the middle, closing to a point at
    // each corner.
    let u = 0;
    let v = 0;
    do {
      u = rand() * 2 - 1;
      v = rand() * 2 - 1;
    } while (Math.abs(v) > (1 - u * u) ** 0.7);

    // `u` runs outward on both eyes, so the outer corners both lift.
    const x = side * (EYE.x + u * EYE.halfWidth);
    const y = EYE.y + v * EYE.halfHeight + 0.012 * u;

    // Onto the front of the head at that height.
    const { rx, rz, cz, n } = section(y - BUST_LIFT);
    const fx = Math.min(0.999, Math.abs(x) / rx);
    const depth = (1 - fx ** n) ** (1 / n);
    const z = cz + rz * depth + 0.006;

    return [[x, y, z], normalize([x / (rx * rx), 0, (rz * depth) / (rz * rz)])];
  });
}

/* ─────────────────────────── Veri akışı ───────────────────────────
 *
 * Beyinden kalbe inen turuncu veri: kafanın içinde kıvrımlı bir beyin, göğüste
 * atan bir kalp ve ikisi arasında boyundan geçen ışık paketleri. Hepsi ek
 * taneciktir; uFlow açılana kadar görünmez. Yolu ve atışı gölgelendirici çizer.
 */

/** Kalbin yeri (göğsün önü, bakana göre biraz sağda). */
const HEART: Vec3 = [0.17, BUST_LIFT - 0.5, 0.3];
const LANES = 16;

function brainPoint(rand: () => number): Vec3 {
  for (;;) {
    const a = rand() * Math.PI * 2;
    const c = rand() * 2 - 1;
    const r = Math.sqrt(1 - c * c);
    const p: Vec3 = [r * Math.cos(a), c, r * Math.sin(a)];
    // İki yarım küre arasındaki yarık ve yüzeydeki kıvrımlar boş kalır.
    if (Math.abs(p[0]) < 0.07 || p[1] < -0.75) continue;
    if (Math.sin(p[1] * 13 + Math.sin(p[0] * 9) * 1.7 + Math.sin(p[2] * 7)) < -0.1) continue;
    return [p[0] * 0.25, BUST_LIFT + 0.64 + p[1] * 0.17, 0.03 + p[2] * 0.25];
  }
}

function buildBrain(count: number): Shape {
  const rand = mulberry(41);
  return collect(count, () => [brainPoint(rand), [0, 0, 1]]);
}

/** Konum: şeridin beyindeki başı. "Normal": kalpteki varış kayması ve şeridin sırası. */
function buildStream(count: number): Shape {
  const rand = mulberry(59);
  const lanes = Array.from({ length: LANES }, (_, i) => ({
    from: brainPoint(rand),
    to: [rand() * 2 - 1, rand() * 2 - 1, (i * 0.618) % 1] as Vec3,
  }));
  return collect(count, (i) => [lanes[i % LANES].from, lanes[i % LANES].to]);
}

/** Kalbin merkezine göre konumlar; gölgelendirici yerine koyup attırır. */
function buildHeart(count: number): Shape {
  const rand = mulberry(97);
  return collect(count, (i) => {
    let t = 0;
    do t = rand() * Math.PI * 2; while (rand() > Math.abs(Math.sin(t)) ** 1.5 + 0.06);
    // Çoğu dolgu, bir kısmı kenar çizgisi; uçta yığılmasın diye kenar kalınca.
    const k = i % 3 ? Math.sqrt(rand()) : 0.94 + rand() * 0.08;
    return [[
      (16 * Math.sin(t) ** 3 * k) / 17,
      ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * k) / 17,
      (rand() - 0.5) * 0.4,
    ], [0, 0, 1]];
  });
}

/**
 * Damarlar: kalpten omuzlara, kollara ve gövdeye dallanan atardamarlar ile
 * boyundan beyne dönen toplardamarlar. Tanecikler yerinde durur; akan şey
 * ışıktır. "Normal": kalpten uzaklık, incelik (0 kalın..1 ince), dönüş damarı mı.
 */
function buildVessels(count: number): Shape {
  const rand = mulberry(131);
  type Line = { pts: [number, number][]; from: number; level: number; back: number };
  const lines: Line[] = [];

  const at = (pts: [number, number][], t: number): [number, number] => {
    // Catmull-Rom: verilen noktalardan geçen yumuşak eğri.
    const f = Math.min(t, 0.9999) * (pts.length - 1);
    const i = Math.floor(f);
    const u = f - i;
    const g = (k: number) => pts[Math.min(pts.length - 1, Math.max(0, k))];
    const axis = (k: 0 | 1) => {
      const [a, b, c, d] = [g(i - 1)[k], g(i)[k], g(i + 1)[k], g(i + 2)[k]];
      return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    };
    return [axis(0), axis(1)];
  };
  const length = (pts: [number, number][]) => {
    let sum = 0;
    for (let i = 1; i <= 24; i++) {
      const a = at(pts, (i - 1) / 24);
      const b = at(pts, i / 24);
      sum += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    return sum;
  };
  const grow = (line: Line, branches: number) => {
    lines.push(line);
    const long = length(line.pts);
    for (let b = 0; b < branches; b++) {
      const t = 0.15 + (0.8 * (b + rand() * 0.8)) / branches;
      const p = at(line.pts, t);
      const q = at(line.pts, Math.min(1, t + 0.04));
      const turn = (b % 2 ? 1 : -1) * (0.5 + rand() * 0.6);
      let angle = Math.atan2(q[1] - p[1], q[0] - p[0]) + turn;
      const reach = (line.level ? 0.1 : 0.2) * (0.7 + rand() * 0.8);
      const pts: [number, number][] = [p];
      for (let k = 1; k <= 3; k++) {
        const last = pts[k - 1];
        angle += (rand() - 0.5) * 0.7 - turn * 0.12;
        pts.push([last[0] + (Math.cos(angle) * reach) / 2, last[1] + (Math.sin(angle) * reach) / 2]);
      }
      grow({ pts, from: line.from + long * t, level: line.level + 1, back: line.back }, line.level < 1 ? 3 : 0);
    }
  };

  const h: [number, number] = [HEART[0], HEART[1] - BUST_LIFT];
  grow({ pts: [h, [0.08, -0.36], [-0.14, -0.37], [-0.42, -0.45], [-0.68, -0.56], [-0.84, -0.74], [-0.88, -1.05]], from: 0, level: 0, back: 0 }, 9);
  grow({ pts: [h, [0.34, -0.42], [0.58, -0.5], [0.78, -0.62], [0.87, -0.8], [0.88, -1.05]], from: 0, level: 0, back: 0 }, 8);
  grow({ pts: [h, [0.1, -0.68], [0, -0.82], [-0.06, -1.05]], from: 0, level: 0, back: 0 }, 6);
  grow({ pts: [h, [0.28, -0.68], [0.42, -0.84], [0.46, -1.05]], from: 0, level: 0, back: 0 }, 5);
  grow({ pts: [[-0.5, -1], [-0.34, -0.72], [-0.2, -0.42], [-0.11, -0.14], [-0.12, 0.08], [-0.22, 0.3], [-0.24, 0.55]], from: 1.1, level: 0, back: 1 }, 8);
  grow({ pts: [[0.6, -1], [0.48, -0.74], [0.27, -0.36], [0.12, -0.12], [0.13, 0.08], [0.23, 0.3], [0.24, 0.55]], from: 1.1, level: 0, back: 1 }, 8);

  // Tanecikler damar boyuna göre paylaştırılır; ana damar daha dolgun.
  const share = lines.map((l) => length(l.pts) * [1.7, 0.8, 0.5][l.level]);
  const total = share.reduce((a, b) => a + b, 0);
  return collect(count, () => {
    let pick = rand() * total;
    let i = 0;
    while (i < lines.length - 1 && pick > share[i]) pick -= share[i++];
    const line = lines[i];
    const t = rand();
    const [lx, ly] = at(line.pts, t);
    const wide = [0.013, 0.006, 0.003][line.level];
    const y = Math.min(0.95, Math.max(-1.08, ly + (rand() - 0.5) * 2 * wide));
    const { rx, rz, cz, n } = section(y);
    const x = Math.max(-rx * 0.97, Math.min(rx * 0.97, lx + (rand() - 0.5) * 2 * wide));
    const z = cz + rz * 0.96 * (1 - (Math.abs(x) / rx) ** n) ** (1 / n);
    return [[x, y + BUST_LIFT, z], [line.from + length(line.pts) * t, line.level / 2, line.back]];
  });
}

/* ───────────────────────────── Engine ───────────────────────────── */

/*
 * The particle engine behind the figure.
 *
 * THE FIGURE NEVER STOPS BEING THE BUST. What changes between states is
 * what happens *on* it: where the light runs, how the head is held, how
 * restless the surface is. A state is a pattern of light over a fixed form.
 *
 * TWO HALVES:
 *
 *   - THE CPU HOLDS THE FORM. Every particle is a point on a spring, pulled
 *     to its place on the bust. That is what assembles the figure on arrival
 *     and lets it take a knock (`pulse`) and recover.
 *
 *   - THE GPU DOES EVERYTHING YOU SEE. Head and body pose, the pointer's
 *     push, every state's light pattern and all of the shading are computed
 *     per particle in the vertex shader, in one `gl.POINTS` draw call.
 *
 * ADDING A STATE: give it a name in `FigureState`, a weight uniform, a
 * pattern in the shader that adds to `glow` (and optionally `lift`, which
 * raises particles off the surface), and — if the head should be held
 * differently — an entry in `POSE`. Then list it in `states.ts`, which is
 * what puts it in the lab. States cross-fade through their weights, so any
 * state can interrupt any other.
 *
 * FEATURES are extra particles that sit on the bust and are dark until a
 * state lights them (`aKind` above 0). The eyes are the first; see the end
 * of shapes.ts.
 *
 */


type FigureState = ParticleAgentState;

const VERT = `
attribute vec3 aPos;
attribute vec3 aNor;
attribute vec3 aSeed;
attribute float aKind;  // 0: the surface. 1: an eye. 2: brain. 3: stream. 4: heart. 5: vessel.

uniform vec2 uCenter;
uniform vec2 uScale;
uniform float uSize;
uniform float uTime;

uniform vec2 uBody;     // yaw, pitch of the whole figure
uniform vec2 uHead;     // extra yaw, pitch of the head, bending at the neck
uniform float uRoll;    // sideways tilt of the head, bending at the neck
uniform vec3 uPointer;  // xy: where it is, in shape units; z: presence 0..1
uniform vec2 uRipple;   // seconds since it started, strength

uniform float uListen;
uniform float uThink;
uniform float uGrid;
uniform float uRows;
uniform float uBars;
uniform float uVoice;
uniform float uEyes;
uniform float uSpeak;
uniform float uGlitch;
uniform float uSleep;
uniform float uShed;
uniform float uFlow;    // beyinden kalbe veri akışı
uniform float uAkis;    // akışın kendi saati; hızı hareketle değişir
uniform float uInk;     // 1: açık zemin, tanecikler koyu mürekkep
uniform float uLevel;   // how loud the microphone is right now, 0..1
uniform vec2 uMouth;    // x: how open, 0..1, or below 0 when nothing drives it; y: width, 1 = neutral

uniform float uDensity; // light per grain; less when the figure is drawn small

varying float vAlpha;
varying vec3 vColor;

const float CAMERA = 5.0;
const float CHIN = ${BUST_LIFT.toFixed(3)};
const vec3 HEART = vec3(${HEART.map((v) => v.toFixed(3)).join(", ")});
const vec2 EYE = vec2(${EYE.x.toFixed(3)}, ${EYE.y.toFixed(3)});
const vec2 EYE_HALF = vec2(${EYE.halfWidth.toFixed(3)}, ${EYE.halfHeight.toFixed(3)});

float hash(float n) {
  return fract(sin(n * 12.9898) * 43758.5453);
}

// Yaw about y, then pitch about x.
vec3 turn(vec3 v, vec2 by) {
  float cy = cos(by.x);
  float sy = sin(by.x);
  float cp = cos(by.y);
  float sp = sin(by.y);
  vec3 a = vec3(cy * v.x + sy * v.z, v.y, -sy * v.x + cy * v.z);
  return vec3(a.x, cp * a.y - sp * a.z, sp * a.y + cp * a.z);
}

void main() {
  float inner = step(1.5, aKind);              // akış tanecikleri
  vec3 n0 = inner > 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(aNor + 0.0001);

  // What this particle is.
  float surface = 1.0 - step(0.5, aKind);
  float isEye = step(0.5, aKind) * (1.0 - step(1.5, aKind));
  // Where on the figure this particle is.
  float hy = aPos.y - CHIN;                    // height above the chin
  float head = smoothstep(0.08, 0.26, hy);     // 1 on the head, 0 on the body
  float front = smoothstep(0.0, 0.6, n0.z);    // 1 on the side that faces out
  float around = atan(aPos.x, aPos.z);         // angle about the spine

  // Each state adds light here, and may raise particles off the surface.
  float glow = 0.0;
  float lift = 0.0;

  // LISTENING — the face warms a little.
  glow += uListen * head * front * 0.16;

  // RIPPLE — a ring spreading from the middle of the face. One per
  // keystroke, and a stronger one when work finishes.
  float reach = distance(aPos, vec3(0.0, CHIN + 0.5, 0.35));
  float ring = exp(-pow((reach - uRipple.x * 1.7) * 8.0, 2.0)) * exp(-uRipple.x * 2.2) * uRipple.y;
  glow += ring * 0.8;
  lift += ring * 0.05;

  // THINKING — the head is cut into bands that each carry streaks of light
  // around it, at their own speeds and in both directions; below the chin,
  // waves climb the body toward the head.
  float band = floor(hy * 10.0);
  float speed = (hash(band) - 0.5) * 5.0;
  float streak = pow(0.5 + 0.5 * sin(around * 2.0 + uTime * speed + hash(band + 7.0) * 6.283), 5.0);
  float climb = pow(0.5 + 0.5 * sin(aPos.y * 7.0 - uTime * 4.5), 10.0);
  // Veri akarken bant ışığı geri çekilir ki beyin ve akış seçilsin.
  glow += uThink * mix(climb * 0.55, streak * 1.1, head) * (1.0 - 0.75 * uFlow);
  lift += uThink * head * streak * 0.035 * (0.5 + aSeed.z);

  // RESEARCH — latitude and longitude, turning slowly.
  float lat = smoothstep(0.9, 1.0, abs(sin(hy * 22.0)));
  float lon = smoothstep(0.9, 1.0, abs(sin(around * 4.0 + uTime * 0.5)));
  glow += uGrid * max(lat, lon) * mix(0.35, 1.0, head) * 0.9;

  // REVIEW — a beam travels down the front; behind it, lines of text.
  // 14 lines per head height, each inked for the top 30% of its row: thin
  // lines with clear space between them. Raise 14 for more lines, raise
  // 0.3 for thicker ones.
  float row = floor(aPos.y * 14.0);
  float inked = step(fract(aPos.y * 14.0), 0.3) * step(0.12, hash(row + 3.0));
  // The page is as wide as the figure is at this height, so the lines run
  // edge to edge on the shoulders as well as on the head. pageHalf follows
  // the bust's outline in shapes.ts (head 0.4, neck, then the shoulder slope
  // out to 1.0); if the proportions there change, change it here too.
  float belowChin = CHIN - aPos.y;
  float pageHalf = max(
    0.4 * smoothstep(0.1, -0.05, belowChin),
    clamp(0.16 + (belowChin - 0.1) * 1.9, 0.2, 1.0)
  );
  // 0 at the left margin, 1 at the right; each line stops at its own length.
  // On the body the page is flat. On the head it WRAPS: measured by angle
  // round the skull, a little past each ear, so when the head turns the
  // side that comes into view is already written on.
  float across = mix(aPos.x / (pageHalf * 1.8), around / 3.7, head) + 0.5;
  float text = inked * step(0.0, across) * step(across, 0.7 + 0.3 * hash(row));
  // Likewise the head's lines are not limited to the surface facing out.
  float page = mix(front, smoothstep(-0.45, 0.0, n0.z), head);
  // One pass takes about 3.5s: the beam runs from the crown to below the
  // base in the first 60%, then the whole written page holds for the rest
  // before it clears and the beam starts again.
  float pass = min(fract(uTime * 0.28) / 0.6, 1.0);
  float beamY = 1.15 - pass * 2.4;
  float beam = exp(-pow((aPos.y - beamY) * 14.0, 2.0));
  // The body faces the viewer flatter than the head and sits in the dim
  // hem, so its lines are written brighter to read as strongly as the head's.
  // Kept low on purpose: the lines are a texture on the figure, not a sign.
  float ink = mix(0.62, 0.34, head);
  glow += uRows * page * (text * smoothstep(beamY, beamY + 0.05, aPos.y) * ink + beam * 0.5);

  // ANALYSE — columns rising and falling, each with a bright cap.
  float cell = aPos.x * 8.0 + 0.5;
  float level = -1.0 + (0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * 1.6 + hash(floor(cell)) * 6.283))) * 2.0;
  float inColumn = step(0.18, fract(cell));
  float cap = exp(-pow((aPos.y - level) * 18.0, 2.0));
  glow += uBars * front * inColumn * (step(aPos.y, level) * 0.4 + cap * 0.9);

  // VOICE — sound enters at both sides of the head: a bright point where
  // each ear would be, and rings that spread from them, meet across the
  // face, and run down into the shoulders. They are always faintly there;
  // loudness brightens them and raises them off the surface.
  float heard = distance(vec3(abs(aPos.x), aPos.yz), vec3(0.34, CHIN + 0.5, 0.0));
  float spread = pow(0.5 + 0.5 * sin(heard * 26.0 - uTime * 6.0), 4.0) * exp(-heard * 0.9);
  float entry = exp(-heard * heard * 40.0);
  glow += uVoice * (spread * (1.1 + uLevel * 1.5) + entry * (0.4 + uLevel * 0.9));
  lift += uVoice * spread * uLevel * 0.08;

  // READING — the eyes. They open from a closed line, blink now and then,
  // and jump along a line of text the way reading eyes do: a few quick stops
  // left to right, then back.
  //
  // THEY ARE MADE OF THE HEAD, NOT LAID ON IT. Three things do that: the
  // surface's own grains near each eye are drawn in to it, leaving the socket
  // around it thinner and set back; the eye's own grains are the same size
  // and no brighter than a lit patch of surface; and the light spills onto
  // the face around it.
  float blinkAt = fract(uTime * 0.23);
  float shut = smoothstep(0.0, 0.03, blinkAt) * (1.0 - smoothstep(0.03, 0.09, blinkAt));
  float open = uEyes * (1.0 - 0.93 * shut);
  float stop = floor(fract(uTime * 0.42) * 5.0) / 4.0;
  float gaze = (stop - 0.5) * 0.05 * uEyes;
  vec3 home = aPos;
  if (isEye > 0.5) {
    home.y = EYE.y + (home.y - EYE.y) * open;
    home.x += gaze;
  }
  float eyeSide = sign(aPos.x - gaze + 0.0001);
  vec2 fromEye = vec2(abs(aPos.x - gaze) - EYE.x, aPos.y - EYE.y);
  // Both falloffs are measured in eye sizes, so they follow EYE when the
  // eyes are resized in shapes.ts.
  vec2 eyeSq = EYE_HALF * EYE_HALF;
  float halo = exp(-(fromEye.x * fromEye.x / (3.2 * eyeSq.x) + fromEye.y * fromEye.y / (10.0 * eyeSq.y)));
  float drawn = open * exp(-(fromEye.x * fromEye.x / (2.0 * eyeSq.x) + fromEye.y * fromEye.y / (4.4 * eyeSq.y))) * front * head * surface;
  // Toward the nearest point of the eye's centre line.
  float lineX = clamp(fromEye.x, -EYE_HALF.x * 0.8, EYE_HALF.x * 0.8);
  // THE BRIDGE STAYS WHOLE. Grains are drawn in from above, below and the
  // outer side of each eye, never from the space between the two: taking
  // them from there left a bare strip down the middle of the face. That
  // space is lit a little instead, so the eyes read as set in one brow.
  float outer = smoothstep(EYE.x - 1.7 * EYE_HALF.x, EYE.x - 0.9 * EYE_HALF.x, abs(aPos.x - gaze));
  float bridge = exp(-(aPos.x * aPos.x / (0.5 * EYE.x * EYE.x) + fromEye.y * fromEye.y / (14.0 * eyeSq.y)));
  home.x += eyeSide * (lineX - fromEye.x) * drawn * 0.55 * outer;
  home.y -= fromEye.y * drawn * 0.55 * outer;
  glow += drawn * 0.7 + open * (halo * 0.45 + bridge * 0.22) * front * head * surface;
  lift -= open * halo * outer * front * head * 0.03;
  // An eye is brightest along its middle and thins out to its lids and
  // corners.
  vec2 inEye = vec2(abs(aPos.x) - EYE.x, aPos.y - EYE.y) / EYE_HALF;
  float core = exp(-(inEye.x * inEye.x * 1.1 + inEye.y * inEye.y * 2.6));

  // SPEAKING — a voice line where a mouth would be: thin at rest, opening
  // into a waveform with each syllable of a made-up voice.
  //
  // TWO WAYS TO DRIVE IT. Left alone (uMouth.x below 0, as in the lab) it
  // babbles to itself as a waveform. When the page is saying real words
  // (conversation mode) it passes each letter's mouth shape in uMouth and the
  // line becomes a MOUTH.
  //
  // THE MOUTH IS SMALL AND QUIET ON PURPOSE: a short, faint slit with pointed
  // corners that parts a little for vowels and shuts for m/b/p. No lips, no
  // outline. Anything bigger reads as a cartoon. The three numbers to tune:
  // 0.085 its half-width, 0.024 how far it opens, 0.6 how bright it is.
  float spoken = step(0.0, uMouth.x);
  float babble = abs(sin(uTime * 7.0) * sin(uTime * 2.3 + 1.0)) * (0.6 + 0.4 * sin(uTime * 13.0));
  float mouthHalf = mix(0.21, 0.085 * mix(1.0, uMouth.y, 0.35), spoken);
  float mouthX = aPos.x / mouthHalf;
  float lips = max(0.0, 1.0 - abs(mouthX));
  float waveform = (0.01 + 0.075 * babble * abs(sin(aPos.x * 46.0 + uTime * 9.0))) * lips;
  float slit = (0.005 + 0.024 * max(uMouth.x, 0.0)) * max(0.0, 1.0 - mouthX * mouthX);
  float wave = mix(waveform, slit, spoken);
  float mouthY = abs(aPos.y - (CHIN + 0.3));
  glow += uSpeak * step(mouthY, wave) * front * surface * mix(1.3, 0.6, spoken);

  // ERROR — the figure is cut into slices, and a few at a time slip
  // sideways and flare, several times a second.
  float slice = floor(aPos.y * 16.0);
  float beat = floor(uTime * 7.0);
  float slip = (hash(slice + beat * 1.7) - 0.5) * step(0.72, hash(slice * 3.1 + beat));
  home.x += uGlitch * slip * 0.22 * surface;
  glow += uGlitch * abs(slip) * 0.9;

  // ASLEEP — a slow swell, in and out. (The dimming is in the lighting.)
  home *= 1.0 + uSleep * 0.012 * sin(uTime * 1.2);

  // STREAMING — about a third of the grains on the sides of the head keep
  // leaving it: out sideways, lifting and fading as they go, then starting
  // again from the surface.
  float leaving = uShed * step(aSeed.x, 0.32) * head * surface * smoothstep(0.1, 0.3, abs(aPos.x));
  float trip = fract(uTime * 0.25 + aSeed.y);
  home += leaving * 0.9 * vec3(
    sign(aPos.x) * trip * (0.5 + aSeed.z),
    trip * trip * 0.35 + (aSeed.z - 0.5) * trip * 0.3,
    (aSeed.x - 0.16) * trip
  );
  glow += leaving * (1.0 - trip) * 0.6;
  float fade = 1.0 - leaving * trip;

  // VERİ AKIŞI — beyin kıvılcımlanır, ışık paketleri boyundan geçip kalbe
  // iner; kalp atar ve her atış göğse bir halka yayar.
  float pulseT = fract(uAkis * 0.85);
  float pump = exp(-pow((pulseT - 0.12) / 0.07, 2.0)) + 0.6 * exp(-pow((pulseT - 0.34) / 0.08, 2.0));
  float chest = distance(aPos, HEART);
  glow += uFlow * surface * front * exp(-pow((chest - pulseT * 0.95) * 9.0, 2.0)) * exp(-pulseT * 2.6) * 0.5;
  float flowLight = 0.0;
  if (aKind > 4.5) {
    // Kan dolaşımı: her kalp atışı damarlarda ilerleyen bir dalga yollar.
    float wave = fract(uAkis * 0.85 - 0.12 - aNor.x * 1.5);
    flowLight = mix(0.95, 0.5, aNor.y) * (0.16 + exp(-wave * 4.0) * (0.55 + 0.45 * aSeed.x));
  } else if (aKind > 3.5) {
    home = HEART + aPos * 0.115 * (1.0 + 0.16 * pump);
    flowLight = 0.45 + 0.55 * pump;
  } else if (aKind > 2.5) {
    // Her şeritte peş peşe iki paket; baş parlak, kuyruk sönük.
    float tail = aSeed.x * aSeed.x;
    float s = fract(uAkis * 0.26 + aNor.z + floor(aSeed.y * 2.0) * 0.5 - tail * 0.2);
    vec3 p1 = vec3(aPos.x * 0.2, CHIN + 0.26, 0.12);
    vec3 p2 = vec3(aNor.x * 0.1, CHIN - 0.22, 0.22);
    vec3 p3 = HEART + vec3(aNor.xy * 0.05, 0.0);
    float q = 1.0 - s;
    home = q * q * q * aPos + 3.0 * q * q * s * p1 + 3.0 * q * s * s * p2 + s * s * s * p3;
    home += (aSeed.zxy - 0.5) * 0.05 * (0.25 + tail);
    home.x += sin(s * 11.0 + aNor.z * 40.0) * 0.018 * sin(s * 3.1416);
    flowLight = smoothstep(0.0, 0.06, s) * smoothstep(1.0, 0.94, s) * mix(1.1, 0.12, tail);
  } else if (aKind > 1.5) {
    float spark = pow(0.5 + 0.5 * sin(uAkis * (1.2 + 2.6 * aSeed.x) + aSeed.y * 6.283), 5.0);
    flowLight = 0.2 + 0.8 * spark;
  }

  // Idle drift: each particle wanders a hair around its place, so the figure
  // is never perfectly still.
  vec3 drift = vec3(
    sin(uTime * (0.5 + aSeed.x) + aSeed.y * 6.283),
    cos(uTime * (0.4 + aSeed.y) + aSeed.z * 6.283),
    sin(uTime * (0.45 + aSeed.z) + aSeed.x * 6.283)
  );
  vec3 p = home + (drift * 0.007 + n0 * lift) * surface;

  // POSE. The head turns about the base of the neck, and the turn fades out
  // down the neck so it bends instead of shearing. Then the whole figure
  // turns, a little, with it.
  float bend = smoothstep(-0.05, 0.3, mix(hy, home.y - CHIN, inner));
  vec3 pivot = vec3(0.0, CHIN + 0.02, 0.0);
  p = turn(p - pivot, uHead * bend);
  vec3 n = turn(n0, uHead * bend);
  // The tilt is the gesture that reads on a head with no face: a turn of a
  // featureless egg is nearly invisible, a tilt is not.
  float cr = cos(uRoll * bend);
  float sr = sin(uRoll * bend);
  p = vec3(cr * p.x - sr * p.y, sr * p.x + cr * p.y, p.z) + pivot;
  n = vec3(cr * n.x - sr * n.y, sr * n.x + cr * n.y, n.z);
  p = turn(p, uBody);
  n = turn(n, uBody);

  float persp = CAMERA / (CAMERA - p.z);
  vec2 screen = p.xy * persp;

  // POINTER. Particles part around the cursor and light up near it.
  vec2 away = screen - uPointer.xy;
  float near = exp(-dot(away, away) * 14.0) * uPointer.z;
  screen += normalize(away + 0.0001) * near * 0.09;

  gl_Position = vec4(uCenter + screen * uScale, 0.0, 1.0);

  // LIGHTING. A black, glossy solid: nearly dark where the surface faces the
  // viewer, bright along the rim where it turns away, with one soft key light
  // from above-left. Surfaces facing away from the camera are almost culled,
  // which is what makes a cloud of points read as a solid.
  vec3 toCamera = normalize(vec3(-p.xy, CAMERA - p.z));
  float facing = dot(n, toCamera);
  float rim = pow(1.0 - clamp(abs(facing), 0.0, 1.0), 2.4);
  float key = max(dot(n, normalize(vec3(-0.5, 0.8, 0.55))), 0.0);
  // A faint bounce from below and in front. It lights only surfaces that
  // face downward — the underside of the jaw — which is what separates the
  // chin from the neck behind it.
  float bounce = max(dot(n, normalize(vec3(0.0, -0.85, 0.5))), 0.0);
  float light = 0.07 + 0.45 * key * key + 1.1 * rim + 0.7 * pow(bounce, 3.0);
  // While a pattern is showing, the rest of the surface steps back for it.
  light *= 1.0 - 0.3 * max(max(uGrid, uRows), max(uBars, max(uThink, max(uVoice, max(uEyes, uFlow)))));
  light += glow + near * 0.45;
  // A feature gives its own light and takes none from the scene: dark until
  // its state is on, then full.
  light = mix(light, 0.8 * open * core, isEye);
  light = mix(light, flowLight * uFlow, inner);
  // Asleep: most of the light goes out, and what is left breathes.
  light *= mix(1.0, 0.3 + 0.14 * sin(uTime * 1.2), uSleep);
  light *= fade;
  light *= mix(0.1, 1.0, smoothstep(-0.2, 0.15, facing));
  // THE HEM. The body does not end at an edge: from the chest down it fades
  // steadily into the dark, and is gone before the surface stops.
  // An arm fades into the hem like the body does while it hangs, and stops
  // fading as it reaches out.
  float hem = inner > 0.5 ? smoothstep(-1.05, -0.65, home.y) : smoothstep(-1.0, -0.3, aPos.y);
  // REVIEW writes on the whole body, so there the hem starts much lower.
  hem = mix(hem, smoothstep(-0.92, -0.62, aPos.y), uRows);
  light *= hem;
  light *= 0.85 + 0.15 * sin(uTime * 1.3 + aSeed.x * 40.0);
  // Grains pile up when the figure is drawn small; each gives less light.
  light *= uDensity;

  // MARKA RENGİ. Duran yüzey mavi, kenar ışığı buz mavisi; bir durumun ışığı
  // turuncuya döner. Hata kırmızıdır.
  vec3 cool = mix(vec3(0.30, 0.56, 1.0), vec3(0.80, 0.90, 1.0), clamp(rim + key * 0.5, 0.0, 1.0));
  float warm = max(smoothstep(0.08, 0.55, glow), max(isEye, inner));
  vColor = mix(cool, mix(mix(vec3(1.0, 0.60, 0.42), mix(vec3(1.0, 0.50, 0.24), vec3(1.0, 0.36, 0.20), step(4.5, aKind) * aNor.z), inner), vec3(1.0, 0.32, 0.32), uGlitch), warm);

  vColor = mix(vColor, mix(vec3(0.12, 0.28, 0.72), vec3(0.90, 0.33, 0.05), warm), uInk);

  // Grains barely change size with brightness; light is carried by how
  // opaque each one is and by how many overlap.
  gl_PointSize = max(1.0, uSize * (0.8 + 0.7 * light) * persp * (0.75 + 0.5 * aSeed.y) * (1.0 + 0.2 * inner));
  vAlpha = clamp(light, 0.0, 1.0);
}
`;

const FRAG = `
precision mediump float;
varying float vAlpha;
varying vec3 vColor;

void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.25, d) * vAlpha;
  // Premultiplied.
  gl_FragColor = vec4(vColor * a, a);
}
`;

/** States that have a light pattern, and the uniform that carries its weight. */
const PATTERNS = {
  listening: "uListen",
  thinking: "uThink",
  research: "uGrid",
  review: "uRows",
  analyse: "uBars",
  voice: "uVoice",
  reading: "uEyes",
  speaking: "uSpeak",
  error: "uGlitch",
  asleep: "uSleep",
  streaming: "uShed",
} as const;

type PatternState = keyof typeof PATTERNS;

/** Beyinden kalbe akan verinin her durumdaki gücü; yazmayanlarda akış yok. */
const FLOW: Partial<Record<FigureState, number>> = {
  flow: 1, thinking: 1, analyse: 0.8, research: 0.8, streaming: 0.8, review: 0.55, speaking: 0.55, listening: 0.35,
};

/**
 * How the head is held in a state: extra yaw, pitch and roll in radians
 * (positive pitch looks down, positive roll tips the crown to the viewer's
 * left), and how much of the pointer-following survives.
 */
const POSE: Partial<Record<FigureState, { yaw: number; pitch: number; roll: number; follow: number }>> = {
  // Looks down at what is being typed.
  listening: { yaw: 0, pitch: 0.16, roll: 0, follow: 0.5 },
  // Looks up and away, the way people do.
  thinking: { yaw: 0.34, pitch: -0.16, roll: 0, follow: 0.15 },
  // Faces you squarely so both ears show, head cocked a little: attentive.
  voice: { yaw: 0, pitch: 0.05, roll: 0.12, follow: 0.2 },
  // Head down a little, over the page.
  reading: { yaw: 0, pitch: 0.1, roll: 0, follow: 0.45 },
  // Knocked a little off true.
  error: { yaw: 0, pitch: 0.04, roll: -0.1, follow: 0.3 },
  // Head dropped forward and to one side.
  asleep: { yaw: 0, pitch: 0.34, roll: 0.1, follow: 0 },
  // Öne bakar; akış baştan göğse düz okunsun.
  flow: { yaw: 0, pitch: 0.04, roll: 0, follow: 0.4 },
  // Turned part-way, so one stream comes toward you.
  streaming: { yaw: 0.25, pitch: -0.04, roll: 0, follow: 0.3 },
};
const REST = { yaw: 0, pitch: 0, roll: 0, follow: 1 };

export interface FigureEngine {
  /** Cross-fade to a state. */
  setState(state: FigureState): void;
  /** Send a ring of light out from the face. `strength` 1 is a keystroke. */
  ripple(strength: number): void;
  /** Knock every particle off the surface; the springs pull them back. */
  pulse(): void;
  /** Draw now. Only needed with reduced motion, where there is no loop. */
  refresh(): void;
  /** Zemin kipinde veri akışını bir süre hızlandırır; `guc` 0..1. */
  hareket(guc: number): void;
  /**
   * Where to draw, in CSS pixels of the canvas: its size, the point the
   * figure is centred on, and how many pixels one shape unit spans.
   */
  setFrame(width: number, height: number, cx: number, cy: number, unit: number): void;
  destroy(): void;
}

/** The pointer in viewport pixels, and whether it is over the stage at all. */
export interface PointerState {
  x: number;
  y: number;
  on: boolean;
}

interface Options {
  /** `prefers-reduced-motion`: draw settled frames only, no loop. */
  reduced: boolean;
  pointer: { readonly current: PointerState };
  /** Microphone loudness, 0..1. Only read in the "voice" state. */
  level: { readonly current: number };
  /** Sayfa zemini: akış dokunulmadıkça yavaştır, `hareket` ile hızlanır. */
  zemin?: boolean;
  /** Açık renkli zeminde koyu tanecik. */
  acik?: boolean;
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Returns null where WebGL is unavailable; the page stands without it. */
export function createFigure(canvas: HTMLCanvasElement, { reduced, pointer, level, zemin = false, acik = false }: Options): FigureEngine | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;

  const vert = compile(gl, gl.VERTEX_SHADER, VERT);
  const frag = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  const program = gl.createProgram();
  if (!vert || !frag || !program) return null;
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // FINE GRAIN. The figure is meant to read as dust, not as dots, so there
  // are a great many particles and each is about a pixel. Fewer on small
  // screens: the figure is drawn smaller there, so the same count would only
  // pile grains on top of each other.
  const surface = window.innerWidth < 640 ? 24000 : 46000;
  const eyes = 1600;
  const brain = 2600;
  const stream = 4000;
  const heart = 1100;
  const vessels = surface > 30000 ? 12000 : 8000;
  /** Yayla yerine gelenler: yüzey ve gözler. */
  const sprung = surface + eyes;
  const count = sprung + brain + stream + heart + vessels;

  // One set of arrays for everything: the surface first, then each feature.
  const target = { pos: new Float32Array(count * 3), nor: new Float32Array(count * 3) };
  const kind = new Float32Array(count);
  let filled = 0;
  [buildBust(surface), buildEyes(eyes), buildBrain(brain), buildStream(stream), buildHeart(heart), buildVessels(vessels)].forEach((shape, k) => {
    target.pos.set(shape.pos, filled * 3);
    target.nor.set(shape.nor, filled * 3);
    kind.fill(k, filled, filled + shape.pos.length / 3);
    filled += shape.pos.length / 3;
  });

  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  /** Per-particle spring stiffness. The spread is what staggers arrivals. */
  const stiff = new Float32Array(count);
  const seed = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    stiff[i] = 14 + Math.random() * 26;
    for (let k = 0; k < 3; k++) seed[i * 3 + k] = Math.random();
  }

  nor.set(target.nor);
  if (reduced) {
    pos.set(target.pos);
  } else {
    // ARRIVAL. Start as loose dust filling the space and let the springs
    // assemble the figure — the page's one unprompted moment.
    for (let i = 0; i < count * 3; i++) pos[i] = (Math.random() - 0.5) * 6;
    // Akış taneciklerinin konumu yolun verisidir; yayla savrulmaz.
    pos.set(target.pos.subarray(sprung * 3), sprung * 3);
  }

  const attribute = (name: string, data: Float32Array, usage: number, size = 3) => {
    const buffer = gl.createBuffer();
    const location = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    return buffer;
  };
  const posBuffer = attribute("aPos", pos, gl.DYNAMIC_DRAW);
  attribute("aNor", nor, gl.STATIC_DRAW);
  attribute("aSeed", seed, gl.STATIC_DRAW);
  attribute("aKind", kind, gl.STATIC_DRAW, 1);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uCenter = uniform("uCenter");
  const uScale = uniform("uScale");
  const uSize = uniform("uSize");
  const uTime = uniform("uTime");
  const uBody = uniform("uBody");
  const uHead = uniform("uHead");
  const uRoll = uniform("uRoll");
  const uPointer = uniform("uPointer");
  const uRipple = uniform("uRipple");
  const uLevel = uniform("uLevel");
  const uMouth = uniform("uMouth");
  const uDensity = uniform("uDensity");
  const uFlow = uniform("uFlow");
  const uAkis = uniform("uAkis");
  const uInk = uniform("uInk");
  const patternNames = Object.keys(PATTERNS) as PatternState[];
  const patternUniforms = patternNames.map((name) => uniform(PATTERNS[name]));
  /** Current weight of each pattern, eased toward 1 for the active state. */
  const weights = patternNames.map(() => 0);

  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  let state: FigureState = "idle";
  let frame = { width: 0, height: 0, cx: 0, cy: 0, unit: 100 };
  let dpr = 1;
  let time = 0;

  // Eased values the shader reads.
  let headYaw = 0;
  let headPitch = 0;
  let headRoll = 0;
  let follow = 1;
  let lookX = 0;
  let lookY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let presence = 0;
  let rippleAge = 100;
  let rippleStrength = 0;
  let loud = 0;
  let flow = 0;
  let akis = 0;
  /** İstenen ve yumuşatılmış hareket, 0..1. */
  let istek = 0;
  let canli = 0;

  /** Yaylar hâlâ çalışıyor mu; figür yerine oturunca hesap ve yükleme durur. */
  let moving = !reduced;

  const spring = (dt: number) => {
    const damp = Math.exp(-dt * 7);
    const tp = target.pos;
    let most = 0;
    for (let i = 0; i < sprung; i++) {
      const k = stiff[i] * dt;
      for (let j = i * 3, end = j + 3; j < end; j++) {
        const gap = tp[j] - pos[j];
        const v = (vel[j] + gap * k) * damp;
        vel[j] = v;
        pos[j] += v * dt;
        const left = Math.abs(gap) + Math.abs(v);
        if (left > most) most = left;
      }
    }
    if (most < 0.002) {
      pos.set(tp);
      vel.fill(0);
      moving = false;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
  };

  const step = (dt: number) => {
    if (moving) spring(dt);

    // State weights and pose.
    // States blend over about half a second: a change of state is never a cut.
    const ease = Math.min(1, dt * 2.6);
    patternNames.forEach((name, i) => {
      weights[i] += ((state === name ? 1 : 0) - weights[i]) * ease;
    });
    flow += ((FLOW[state] ?? 0) - flow) * ease;
    istek *= Math.exp(-dt * 0.9);
    canli += (istek - canli) * Math.min(1, dt * (istek > canli ? 6 : 2));
    akis += dt * (zemin ? 0.3 + 1.9 * canli : 1);
    const pose = POSE[state] ?? REST;
    headYaw += (pose.yaw - headYaw) * ease;
    headPitch += (pose.pitch - headPitch) * ease;
    headRoll += (pose.roll - headRoll) * ease;
    follow += (pose.follow - follow) * ease;

    // Loudness: quick to rise, slower to fall, so speech reads as pulses
    // instead of flicker.
    const heard = state === "voice" ? clamp(level.current, 0, 1) : 0;
    loud += (heard - loud) * Math.min(1, dt * (heard > loud ? 20 : 6));

    // The pointer, converted from viewport pixels to shape units around the
    // figure's centre. Read the rect every frame: the page can scroll.
    const { x, y, on } = pointer.current;
    const rect = canvas.getBoundingClientRect();
    const ux = (x - rect.left - frame.cx) / frame.unit;
    const uy = -(y - rect.top - frame.cy) / frame.unit;
    presence += ((on ? 1 : 0) - presence) * Math.min(1, dt * 5);
    if (on) {
      const quick = Math.min(1, dt * 12);
      pointerX += (ux - pointerX) * quick;
      pointerY += (uy - pointerY) * quick;
    }
    // Where the head looks: toward the pointer, lazily, and back to centre
    // once it has left.
    const lazy = Math.min(1, dt * 3);
    lookX += ((on ? clamp(ux / 3.5, -1, 1) : 0) - lookX) * lazy;
    lookY += ((on ? clamp(-uy / 3, -1, 1) : 0) - lookY) * lazy;

    rippleAge += dt;
  };

  const place = () => {
    const { width, height, cx, cy, unit } = frame;
    gl.uniform2f(uCenter, (cx / width) * 2 - 1, 1 - (cy / height) * 2);
    gl.uniform2f(uScale, (unit * 2) / width, (unit * 2) / height);
    gl.uniform1f(uSize, Math.max(1, unit * 0.0052) * dpr);
    // Drawn small, the same grains land on far fewer pixels and pile up into
    // a white blot. Below about 150px a head, each gives proportionally less.
    gl.uniform1f(uDensity, clamp((unit / 150) ** 0.9, 0.3, 1));
  };

  const draw = () => {
    if (!frame.width) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
    place();
    gl.uniform1f(uTime, time);
    // The head does most of the looking; the shoulders follow a little.
    gl.uniform2f(
      uHead,
      headYaw + lookX * 0.5 * follow,
      headPitch + lookY * 0.24 * follow,
    );
    gl.uniform2f(
      uBody,
      lookX * 0.12 * follow + Math.sin(time * 0.4) * 0.05,
      lookY * 0.05 * follow + Math.sin(time * 0.31) * 0.02,
    );
    gl.uniform1f(uRoll, headRoll);
    gl.uniform1f(uLevel, loud);
    gl.uniform1f(uFlow, flow * (zemin ? 0.75 + 0.45 * canli : 1));
    gl.uniform1f(uAkis, akis);
    gl.uniform1f(uInk, acik ? 1 : 0);
    gl.uniform2f(uMouth, -1, 1);
    gl.uniform3f(uPointer, pointerX, pointerY, presence);
    gl.uniform2f(uRipple, rippleAge, rippleStrength);
    patternUniforms.forEach((location, i) => gl.uniform1f(location, weights[i]));
    gl.drawArrays(gl.POINTS, 0, count);
  };

  // The loop runs only while the canvas is on screen.
  let raf = 0;
  let last = 0;
  const tick = (now: number) => {
    // Zeminde kimse dokunmuyorken ~20 kare yeter; pil ve işlemci boşuna harcanmaz.
    if (zemin && !moving && canli < 0.03 && now - last < 45) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(zemin ? 0.07 : 0.033, (now - last) / 1000);
    last = now;
    time += dt;
    step(dt);
    draw();
    raf = requestAnimationFrame(tick);
  };
  const start = () => {
    if (raf || reduced) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const watcher = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()));
  watcher.observe(canvas);

  return {
    setState(next) {
      state = next;
      if (!reduced) return;
      // No loop to ease through: jump to the state's still frame.
      patternNames.forEach((name, i) => (weights[i] = next === name ? 1 : 0));
      flow = FLOW[next] ?? 0;
      const pose = POSE[next] ?? REST;
      headYaw = pose.yaw;
      headPitch = pose.pitch;
      headRoll = pose.roll;
      draw();
    },

    ripple(strength) {
      if (reduced) return;
      rippleAge = 0;
      rippleStrength = strength;
    },

    refresh() {
      draw();
    },

    hareket(guc) {
      istek = Math.min(1, istek + guc);
    },

    pulse() {
      if (reduced) return;
      moving = true;
      const tn = target.nor;
      for (let i = 0; i < sprung; i++) {
        const kick = 0.5 + Math.random() * 1.1;
        for (let j = i * 3, end = j + 3; j < end; j++) vel[j] += tn[j] * kick;
      }
    },

    setFrame(width, height, cx, cy, unit) {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(width * dpr));
      const h = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      frame = { width, height, cx, cy, unit };
      // Resizing clears the canvas; without a loop, redraw by hand.
      if (reduced) draw();
    },

    destroy() {
      stop();
      watcher.disconnect();
    },
  };
}

/** Figürün kutusuna sığan birim yükseklik; büst ~2,1 birimdir. */
const UNITS_PER_BOX = 2.5;

/** Figürü tuvalin boyuna göre ortalar. clientWidth/Height üst öğenin giriş ölçeğinden etkilenmez. */
export function fitFigure(figure: FigureEngine, el: HTMLCanvasElement) {
  const w = el.clientWidth;
  const h = el.clientHeight;
  if (w && h) figure.setFrame(w, h, w / 2, h * 0.53, h / UNITS_PER_BOX);
}
