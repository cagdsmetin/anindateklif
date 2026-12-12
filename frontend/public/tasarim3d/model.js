// AnındaTeklif 3B Tasarım — parametrik yapı modelleri.
// Koordinatlar metre: x = en (ön cephe boyunca), z = derinlik (0 = ön, D = arka/duvar), y = yukarı.
import * as THREE from 'three';
import { bioflexYapi, bioflexDikme } from './sistem-bioflex.js';
import { dolguGiyotin } from './sistem-giyotin.js';
import { dolguSurme, dolguSabit } from './sistem-surme.js';

export const RENKLER = [
  { ad: 'RAL 7016 Antrasit', hex: '#383e42' },
  { ad: 'RAL 9016 Beyaz', hex: '#f1f0ea' },
  { ad: 'RAL 9005 Siyah', hex: '#121314' },
  { ad: 'RAL 8019 Kahve', hex: '#4a3b34' },
  { ad: 'RAL 9006 Gümüş', hex: '#a5a8a6' },
];

export const DOLGULAR = {
  bos: 'Boş (açık)',
  sabit: 'Sabit cam',
  surme: 'Sürme cam',
  giyotin: 'Giyotin cam',
  katlanir: 'Katlanır cam',
  zip: 'Zip perde',
};

export const ORTULER = {
  camSabit: 'Sabit cam tavan',
  camSurme: 'Açılır (sürme) cam tavan',
  panel: 'Sabit tavan (sandviç panel)',
  lamel: 'Bioklimatik lamel',
  kumas: 'Pergola tente kumaşı',
};

const TABAN = {
  sistem: 'camTavan', ad: '', musteri: '', en: 6, derinlik: 4, h1: 2.5, h2: 3.0,
  cati: 'tek', montaj: 'duvar', ortu: 'camSabit',
  cephe: { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos' },
  renk: RENKLER[0].hex, renkAd: RENKLER[0].ad, cam: '4+12+4 temperli ısıcam', maxAks: 3.5,
};

export const SISTEMLER = {
  camTavan: { ad: 'Cam tavan', p: { ortu: 'camSurme' } },
  sabitCamTavan: { ad: 'Sabit cam tavan', p: { ortu: 'camSabit' } },
  sabitTavan: { ad: 'Sabit tavan', p: { ortu: 'panel', h1: 2.6, h2: 2.9 } },
  pergola: { ad: 'Pergola', p: { ortu: 'kumas', cati: 'duz', h1: 2.7, h2: 2.7, en: 6, derinlik: 5 } },
  bioklimatik: { ad: 'Bioklimatik pergola', p: { ortu: 'lamel', cati: 'duz', montaj: 'serbest', h1: 2.8, h2: 2.8, en: 5, derinlik: 4 } },
  giyotin: { ad: 'Giyotin cam', p: { ortu: 'camSabit', cephe: { on: 'giyotin', arka: 'bos', sol: 'sabit', sag: 'sabit' } } },
  zip: { ad: 'Zip perde', p: { ortu: 'lamel', cati: 'duz', montaj: 'serbest', h1: 2.8, h2: 2.8, en: 5, derinlik: 4, cephe: { on: 'zip', arka: 'zip', sol: 'zip', sag: 'zip' } } },
  surme: { ad: 'Sürme sistemler', p: { ortu: 'camSabit', cephe: { on: 'surme', arka: 'bos', sol: 'surme', sag: 'surme' } } },
  katlanir: { ad: 'Katlanır sistemler', p: { ortu: 'camSabit', cephe: { on: 'katlanir', arka: 'bos', sol: 'sabit', sag: 'sabit' } } },
  pavyon: { ad: 'Cam pavyon / kış bahçesi', p: { ortu: 'camSabit', cati: 'besik', montaj: 'serbest', en: 20, derinlik: 10, h1: 3, h2: 5, cephe: { on: 'surme', arka: 'sabit', sol: 'giyotin', sag: 'giyotin' } } },
};

export function hazirSpec(sistem, ust = {}) {
  const tanim = SISTEMLER[sistem] || SISTEMLER.camTavan;
  const s = { ...TABAN, ...tanim.p, sistem, cephe: { ...TABAN.cephe, ...(tanim.p.cephe || {}) } };
  return normalize({ ...s, ...ust, cephe: { ...s.cephe, ...(ust.cephe || {}) } });
}

export function normalize(s) {
  const n = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
  s.en = n(s.en, 1, 40, 6); s.derinlik = n(s.derinlik, 1, 20, 4);
  s.h1 = n(s.h1, 1.8, 8, 2.5); s.h2 = n(s.h2, 1.8, 10, 3);
  s.maxAks = n(s.maxAks, 1.5, 6, 3.5);
  if (s.ortu === 'lamel' || s.ortu === 'kumas') { if (s.cati === 'besik') s.cati = 'duz'; }
  if (s.ortu === 'lamel') s.cati = 'duz';
  if (s.cati === 'duz') s.h2 = s.h1;
  if (s.h2 < s.h1) s.h2 = s.h1;
  if (!ORTULER[s.ortu]) s.ortu = 'camSabit';
  for (const k of ['on', 'arka', 'sol', 'sag']) if (!DOLGULAR[s.cephe[k]]) s.cephe[k] = 'bos';
  if (s.montaj === 'duvar') s.cephe.arka = 'bos';
  return s;
}

export function catiH(s, z) {
  const { h1, h2, derinlik: D, cati } = s;
  if (cati === 'tek') return h1 + (h2 - h1) * (z / D);
  if (cati === 'besik') return h1 + (h2 - h1) * (1 - Math.abs((2 * z) / D - 1));
  return h1;
}

// Çatı kesiti: [z0, z1] parçaları, alçaktan yükseğe
function profil(s) {
  const D = s.derinlik;
  if (s.cati === 'besik') return [[0, D / 2], [D, D / 2]];
  return [[0, D]];
}

const pergolaMi = (s) => s.ortu === 'lamel' || s.ortu === 'kumas';

export function aksSayisi(s, yuz, L) {
  const d = s.cephe[yuz];
  const lim = d === 'bos' && pergolaMi(s) ? 4.5 : d === 'bos' ? Math.max(s.maxAks, 4.5) : s.maxAks;
  return Math.max(1, Math.ceil(L / lim - 1e-6));
}

export function yuzler(s) {
  const W = s.en, D = s.derinlik;
  // Yan adları ön cepheye DIŞARIDAN bakana göredir: x = W solda kalır.
  const list = [
    { ad: 'on', L: W, rot: 0, org: [0, 0, 0], top: () => catiH(s, 0), z: (u) => 0 },
    { ad: 'sol', L: D, rot: -Math.PI / 2, org: [W, 0, 0], top: (u) => catiH(s, u), z: (u) => u },
    { ad: 'arka', L: W, rot: Math.PI, org: [W, 0, D], top: () => catiH(s, D), z: () => D },
    { ad: 'sag', L: D, rot: Math.PI / 2, org: [0, 0, D], top: (u) => catiH(s, D - u), z: (u) => D - u },
  ];
  return list;
}

// ---------- yardımcılar ----------
function kutu(w, h, d, mat, x, y, z, golge = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = golge; m.receiveShadow = true;
  return m;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function cubuk(a, b, w, h, mat) {
  _a.set(...a); _b.set(...b);
  const len = _a.distanceTo(_b);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), mat);
  m.position.copy(_a).add(_b).multiplyScalar(0.5);
  m.lookAt(_b);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cerceve(w, h, k, d, mat) {
  const g = new THREE.Group();
  g.add(kutu(w, k, d, mat, w / 2, k / 2, 0));
  g.add(kutu(w, k, d, mat, w / 2, h - k / 2, 0));
  g.add(kutu(k, h, d, mat, k / 2, h / 2, 0));
  g.add(kutu(k, h, d, mat, w - k / 2, h / 2, 0));
  return g;
}
function cam(w, h, mat, x, y, z = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x + w / 2, y + h / 2, z);
  m.renderOrder = 2;
  return m;
}

// ---------- cephe dolguları (yerel: x 0..Lb, y 0..H, z = 0 düzlem, +z içeri) ----------
function dolguKatlanir(Lb, H, M) {
  const g = new THREE.Group();
  const k = Math.max(2, 2 * Math.round(Lb / 1.6));
  const w = Lb / k;
  const kanat = [];
  for (let i = 0; i < k; i++) {
    const kg = new THREE.Group();
    const ic = new THREE.Group();
    ic.add(cerceve(w, H - 0.08, 0.05, 0.05, M.frame));
    ic.add(cam(w, H - 0.08, M.glass, 0, 0));
    ic.position.y = 0.04;
    kg.add(ic);
    kanat.push(kg);
    g.add(kg);
  }
  g.add(kutu(Lb, 0.05, 0.1, M.frame, Lb / 2, H - 0.02, 0));
  const upd = (t) => {
    const th = t * 1.45;
    let x = 0, z = 0;
    kanat.forEach((kg, i) => {
      const s = i % 2 === 0 ? 1 : -1;
      kg.position.set(x, 0, z);
      kg.rotation.y = -s * th;
      x += w * Math.cos(th); z += s * w * Math.sin(th);
    });
  };
  upd(0);
  return { g, k, upd };
}
function dolguZip(Lb, H, M) {
  const g = new THREE.Group();
  g.add(kutu(Lb, 0.13, 0.13, M.frame, Lb / 2, H - 0.065, 0));
  const kumas = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.zip);
  kumas.renderOrder = 1;
  const bar = kutu(Lb, 0.05, 0.05, M.frame, Lb / 2, 0, 0);
  g.add(kumas, bar);
  const ust = H - 0.13;
  const upd = (t) => {
    const hz = Math.max(0.01, ust * (1 - t));
    kumas.scale.set(Lb, hz, 1);
    kumas.position.set(Lb / 2, ust - hz / 2, 0);
    kumas.visible = hz > 0.02;
    bar.position.y = ust - hz;
  };
  upd(1);
  return { g, k: 1, upd };
}
const DOLGU_FN = { sabit: dolguSabit, surme: dolguSurme, giyotin: dolguGiyotin, katlanir: dolguKatlanir, zip: dolguZip };

// ---------- ölçü etiketleri ----------
function etiket(text, olcek) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(255,255,255,0.94)';
  x.beginPath(); x.roundRect(8, 12, 240, 72, 18); x.fill();
  x.fillStyle = '#1f2a30'; x.font = '600 44px -apple-system, Segoe UI, Roboto, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sp.scale.set(olcek, olcek * 0.375, 1);
  sp.renderOrder = 10;
  return sp;
}
export const m = (v) => v.toLocaleString('tr-TR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' m';

function olculer(s) {
  const g = new THREE.Group();
  const W = s.en, D = s.derinlik;
  const sc = Math.max(0.8, Math.max(W, D) * 0.115);
  const mat = new THREE.LineBasicMaterial({ color: 0x24323a, depthTest: false });
  const cizgi = (pts) => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p))), mat);
    l.renderOrder = 9; g.add(l);
  };
  const o = 0.5 + sc * 0.4;
  cizgi([[0, 0.03, -o], [W, 0.03, -o]]); cizgi([[0, 0.03, -o + 0.2], [0, 0.03, -o - 0.2]]); cizgi([[W, 0.03, -o + 0.2], [W, 0.03, -o - 0.2]]);
  let e = etiket(m(W), sc); e.position.set(W / 2, 0.3, -o); g.add(e);
  cizgi([[W + o, 0.03, 0], [W + o, 0.03, D]]); cizgi([[W + o - 0.2, 0.03, 0], [W + o + 0.2, 0.03, 0]]); cizgi([[W + o - 0.2, 0.03, D], [W + o + 0.2, 0.03, D]]);
  e = etiket(m(D), sc); e.position.set(W + o, 0.3, D / 2); g.add(e);
  cizgi([[-o, 0, 0], [-o, s.h1, 0]]);
  e = etiket(m(s.h1), sc); e.position.set(-o, s.h1 / 2, 0); g.add(e);
  if (s.cati !== 'duz') {
    const zh = s.cati === 'besik' ? D / 2 : D;
    cizgi([[-o, 0, zh], [-o, s.h2, zh]]);
    e = etiket(m(s.h2), sc); e.position.set(-o, s.h2 / 2 + 0.3, zh); g.add(e);
  }
  return g;
}

// ---------- ana kurucu ----------
export function olustur(s, M) {
  s = normalize(s);
  const root = new THREE.Group();
  const anim = { surme: [], giyotin: [], katlanir: [], zip: [], tavan: [] };
  const W = s.en, D = s.derinlik;
  const perg = pergolaMi(s);
  const bio = s.ortu === 'lamel' ? bioflexYapi({ W, D, H: s.h1, montaj: s.montaj }, M) : null;
  const P = bio ? bio.bilgi.P : perg ? 0.15 : 0.12;
  const BH = bio ? bio.bilgi.BH : perg ? 0.24 : 0.16;
  const yapi = new THREE.Group();
  root.add(yapi);

  // zemin döşemesi
  const pad = kutu(W + 0.8, 0.04, D + 0.8, M.pad, W / 2, 0.02, D / 2, false);
  pad.receiveShadow = true; pad.name = 'cevre'; yapi.add(pad);

  // duvar
  const maxH = Math.max(s.h1, s.h2);
  if (s.montaj === 'duvar') {
    const wall = kutu(W + 2.4, maxH + 0.9, 0.3, M.wall, W / 2, (maxH + 0.9) / 2, D + 0.15);
    wall.name = 'cevre'; yapi.add(wall);
  }

  // dikmeler
  const dikmeler = new Map();
  const YZ = yuzler(s);
  const aks = {};
  for (const y of YZ) {
    const duvarYuz = s.montaj === 'duvar' && y.ad === 'arka';
    const n = aksSayisi(s, y.ad, y.L);
    aks[y.ad] = n;
    const araDikme = y.ad === 'on' || y.ad === 'arka' || s.cephe[y.ad] !== 'bos' || (!perg && D > 6.5);
    for (let i = 0; i <= n; i++) {
      if (!araDikme && i > 0 && i < n) continue;
      const u = (i * y.L) / n;
      const wx = y.org[0] + Math.cos(y.rot) * u, wz = y.org[2] - Math.sin(y.rot) * u;
      if (s.montaj === 'duvar' && Math.abs(wz - D) < 1e-6) continue;
      if (duvarYuz) continue;
      const key = wx.toFixed(3) + ',' + wz.toFixed(3);
      if (dikmeler.has(key)) continue;
      const h = catiH(s, wz) - 0.02;
      const cx = Math.min(W - P / 2, Math.max(P / 2, wx)), cz = Math.min(D - P / 2, Math.max(P / 2, wz));
      dikmeler.set(key, [cx, cz]);
      if (bio) {
        const d = bioflexDikme(s.h1, M, { kose: [cx < W / 2 ? -1 : 1, cz < D / 2 ? -1 : 1] });
        d.position.set(cx, 0.04, cz); d.scale.y = (s.h1 - BH - 0.04) / (s.h1 - BH);
        yapi.add(d);
      } else yapi.add(kutu(P, h, P, M.frame, cx, h / 2, cz));
    }
  }

  // kirişler (çevre + mahya)
  if (!bio) {
    const yb = (z) => catiH(s, z) - BH / 2;
    yapi.add(kutu(W, BH, P, M.frame, W / 2, yb(0), P / 2));
    if (s.montaj === 'serbest') yapi.add(kutu(W, BH, P, M.frame, W / 2, yb(D), D - P / 2));
    else yapi.add(kutu(W, BH, 0.08, M.frame, W / 2, yb(D), D - 0.04));
    for (const x of [P / 2, W - P / 2]) {
      for (const [z0, z1] of profil(s)) yapi.add(cubuk([x, yb(z0), z0], [x, yb(z1), z1], P, BH, M.frame));
    }
    if (s.cati === 'besik') yapi.add(kutu(W, BH, P, M.frame, W / 2, s.h2 - BH / 2, D / 2));
  }

  // ---------- çatı örtüsü ----------
  const roofG = new THREE.Group();
  yapi.add(roofG);
  if (s.ortu === 'camSabit' || s.ortu === 'camSurme' || s.ortu === 'panel') {
    const nr = Math.max(2, Math.ceil(W / 0.75));
    const xs = Array.from({ length: nr + 1 }, (_, i) => (i * W) / nr);
    for (const [z0, z1] of profil(s)) {
      const y0 = catiH(s, z0), y1 = catiH(s, z1);
      if (s.ortu !== 'panel') {
        for (const x of xs) {
          const cx = Math.min(W - 0.03, Math.max(0.03, x));
          roofG.add(cubuk([cx, y0 + 0.05, z0], [cx, y1 + 0.05, z1], 0.06, 0.1, M.frame));
        }
      }
      const dz = z1 - z0, dy = y1 - y0, len = Math.hypot(dz, dy);
      const ang = -Math.atan2(dy, dz);
      const u = new THREE.Vector3(0, dy / len, dz / len);
      if (s.ortu === 'panel') {
        const pn = kutu(W + 0.1, 0.06, len + 0.05, M.panel, W / 2, (y0 + y1) / 2 + 0.03, (z0 + z1) / 2);
        pn.rotation.x = ang; roofG.add(pn);
        const nrib = Math.ceil(W / 0.333);
        for (let i = 0; i <= nrib; i++) {
          const rx = Math.min(W, (i * W) / nrib);
          roofG.add(cubuk([rx, y0 + 0.08, z0], [rx, y1 + 0.08, z1], 0.04, 0.03, M.panel));
        }
        continue;
      }
      for (let i = 0; i < nr; i++) {
        const xa = xs[i] + 0.03, xb = xs[i + 1] - 0.03, bw = xb - xa;
        const parca = s.ortu === 'camSurme' ? 3 : 1;
        const pl = len / parca;
        for (let k = 0; k < parca; k++) {
          const geo = new THREE.PlaneGeometry(bw, pl * 1.02);
          geo.rotateX(-Math.PI / 2);
          const mesh = new THREE.Mesh(geo, M.glass); mesh.renderOrder = 2;
          const zc = z0 + (dz * (k + 0.5)) / parca, yc = y0 + (dy * (k + 0.5)) / parca + 0.11;
          const off = s.ortu === 'camSurme' && k < parca - 1 ? -0.03 * (parca - 1 - k) : 0;
          const base = new THREE.Vector3(xa + bw / 2, yc + off, zc);
          mesh.position.copy(base);
          mesh.rotation.x = ang;
          roofG.add(mesh);
          if (s.ortu === 'camSurme' && k < parca - 1) {
            const dist = (parca - 1 - k) * pl * 0.94;
            anim.tavan.push((t) => mesh.position.copy(base).addScaledVector(u, t * dist));
          }
        }
      }
    }
  } else if (bio) {
    roofG.add(bio.g);
    anim.tavan.push(bio.upd);
  } else if (s.ortu === 'kumas') {
    const nb = Math.max(1, Math.ceil(W / 4.5 - 1e-6));
    const bw = W / nb;
    for (let j = 1; j < nb; j++) {
      for (const [z0, z1] of profil(s)) yapi.add(cubuk([j * bw, catiH(s, z0) - BH / 2, z0], [j * bw, catiH(s, z1) - BH / 2, z1], 0.09, BH, M.frame));
    }
    const nm = Math.max(4, Math.ceil(D / 0.45));
    const sl = (D / nm) * 1.01;
    const parcalar = [];
    for (let j = 0; j < nb; j++) {
      for (let i = 0; i < nm; i++) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.12, 0.008, sl), M.fabric);
        p.castShadow = true; p.receiveShadow = true;
        roofG.add(p); parcalar.push([p, j, i]);
      }
    }
    const bars = [];
    for (let j = 0; j < nb; j++) { const b = kutu(bw - 0.1, 0.06, 0.08, M.frame, j * bw + bw / 2, 0, 0); roofG.add(b); bars.push(b); }
    const slope = Math.atan2(catiH(s, D) - catiH(s, 0), D);
    const upd = (t) => {
      const Lp = D * (1 - 0.86 * t);
      const pp = Lp / nm;
      const a = Math.acos(Math.min(1, pp / sl));
      for (const [p, j, i] of parcalar) {
        const z = D - Lp + (i + 0.5) * pp;
        p.position.set(j * bw + bw / 2, catiH(s, z) + 0.03 + (sl / 2) * Math.sin(a) * 0.5, z);
        p.rotation.x = -slope + (i % 2 ? a : -a);
      }
      for (const b of bars) { const z = D - Lp; b.position.z = z + 0.04; b.position.y = catiH(s, z) + 0.02; }
    };
    upd(0);
    anim.tavan.push(upd);
  }

  // ---------- cepheler ----------
  const cepheBilgi = {};
  for (const y of YZ) {
    const tip = s.cephe[y.ad];
    if (tip === 'bos') continue;
    if (s.montaj === 'duvar' && y.ad === 'arka') continue;
    const fg = new THREE.Group();
    fg.position.set(...y.org); fg.rotation.y = y.rot;
    yapi.add(fg);
    const n = aks[y.ad];
    const H = Math.min(y.top(0), y.top(y.L)) - BH - 0.04; // 4 cm zemin döşemesi
    let kanat = 0;
    for (let i = 0; i < n; i++) {
      const u0 = (i * y.L) / n, u1 = ((i + 1) * y.L) / n;
      const Lb = u1 - u0 - P - 0.01;
      const d = DOLGU_FN[tip](Lb, H, M);
      d.g.position.set(u0 + P / 2 + 0.005, 0.04, d.derinlik ? Math.max(0, (P - d.derinlik) / 2) : P / 2);
      fg.add(d.g);
      kanat += d.k;
      if (d.upd) anim[tip].push(d.upd);
    }
    cepheBilgi[y.ad] = { aks: n, kanat, H, L: y.L };
    // yan cephede üst üçgen / yamuk sabit cam
    const tepe = (u) => y.top(u) - BH;
    const Hu = H + 0.04;
    const ustMax = Math.max(tepe(0), tepe(y.L), tepe(y.L / 2));
    if (tip !== 'zip' && ustMax - Hu > 0.08) {
      fg.add(kutu(y.L, 0.08, 0.08, M.frame, y.L / 2, Hu + 0.04, P / 2));
      const sh = new THREE.Shape();
      sh.moveTo(0, Hu + 0.08); sh.lineTo(y.L, Hu + 0.08); sh.lineTo(y.L, tepe(y.L));
      if (s.cati === 'besik' && (y.ad === 'sag' || y.ad === 'sol')) sh.lineTo(y.L / 2, tepe(y.L / 2));
      sh.lineTo(0, tepe(0)); sh.closePath();
      const tri = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.glass);
      tri.position.z = P / 2; tri.renderOrder = 2; fg.add(tri);
      for (let i = 1; i < n; i++) {
        const u = (i * y.L) / n;
        const h = tepe(u) - (Hu + 0.08);
        if (h > 0.05) fg.add(kutu(0.05, h, 0.06, M.frame, u, Hu + 0.08 + h / 2, P / 2));
      }
      cepheBilgi[y.ad].ucgen = true;
    }
  }

  const olcu = olculer(s);
  root.add(olcu);
  return { root, anim, olcu, bilgi: { aks, cepheBilgi, P, BH, lamel: bio?.bilgi, dikmeler: [...dikmeler.values()] }, spec: s };
}

// ---------- teknik özet ----------
export function hesapla(s, bilgi) {
  s = normalize(s);
  const W = s.en, D = s.derinlik;
  const satir = [];
  const f2 = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  satir.push(['Ölçü', `${m(W)} × ${m(D)} · ${f2(W * D)} m²`]);
  const yuk = s.cati === 'duz' ? `${m(s.h1)}` : s.cati === 'besik' ? `saçak ${m(s.h1)} · mahya ${m(s.h2)}` : `ön ${m(s.h1)} · arka ${m(s.h2)}`;
  satir.push(['Yükseklik', yuk]);
  satir.push(['Montaj', s.montaj === 'duvar' ? 'Duvara bağlı' : 'Bağımsız (4 tarafı dikmeli)']);
  satir.push(['Taşıyıcı', s.ortu === 'lamel' ? `Alüminyum · dikme 16 × 16 cm, kiriş 5,9 × 22,7 cm · ${s.renkAd}` : `Alüminyum / çelik takviyeli · ${s.renkAd}`]);
  let catiAlan = W * D, egim = 0, dilim = 1, slopeLen = D;
  if (s.cati === 'tek') { slopeLen = Math.hypot(D, s.h2 - s.h1); egim = Math.atan2(s.h2 - s.h1, D); }
  if (s.cati === 'besik') { slopeLen = Math.hypot(D / 2, s.h2 - s.h1); egim = Math.atan2(s.h2 - s.h1, D / 2); dilim = 2; }
  catiAlan = W * slopeLen * dilim;
  const egimTxt = egim ? ` · eğim ≈ ${f2((egim * 180) / Math.PI)}°` : '';
  let camM2 = 0;
  if (s.ortu === 'camSabit' || s.ortu === 'camSurme') {
    const nr = Math.max(2, Math.ceil(W / 0.75));
    const parca = s.ortu === 'camSurme' ? 3 : 1;
    const adet = nr * dilim * parca;
    satir.push(['Çatı', `${ORTULER[s.ortu]} · ${dilim * parca > 1 ? [dilim, parca].filter((v) => v > 1).join(' × ') + ` × ${nr} = ` : ''}${adet} cam, her biri ≈ ${f2(W / nr)} × ${f2(slopeLen / parca)} m${egimTxt} · ≈ ${f2(catiAlan)} m²`]);
    camM2 += catiAlan;
  } else if (s.ortu === 'panel') {
    satir.push(['Çatı', `Sandviç panel · ≈ ${f2(catiAlan)} m²${egimTxt}`]);
  } else if (s.ortu === 'lamel') {
    const { nb = 1, nl = 1 } = bilgi?.lamel || {};
    satir.push(['Çatı', `Motorlu döner lamel · ${nb} modül × ${nl} = ${nb * nl} lamel, boy ≈ ${f2(W / nb - 0.3)} m`]);
  } else if (s.ortu === 'kumas') {
    const nb = Math.max(1, Math.ceil(W / 4.5 - 1e-6));
    satir.push(['Çatı', `Motorlu katlanır tente · ${nb} modül · su itici kumaş ≈ ${f2(catiAlan)} m²`]);
  }
  const AD = { on: 'Ön cephe', arka: 'Arka cephe', sol: 'Sol yan', sag: 'Sağ yan' };
  const KANAT = { sabit: 'cam sabit', surme: 'kanat sürme', giyotin: 'panel giyotin (aşağı toplanır)', katlanir: 'kanat katlanır', zip: 'zip perde' };
  for (const k of ['on', 'arka', 'sol', 'sag']) {
    if (s.montaj === 'duvar' && k === 'arka') { satir.push([AD[k], 'Mevcut duvar']); continue; }
    const tip = s.cephe[k];
    const cb = bilgi?.cepheBilgi?.[k];
    if (tip === 'bos' || !cb) { satir.push([AD[k], 'Açık']); continue; }
    const per = Math.round(cb.kanat / cb.aks);
    const ax = f2(cb.L / cb.aks);
    satir.push([AD[k], `${cb.aks} aks × ${per} ${KANAT[tip]} = ${cb.kanat} · aks ${ax} m · yükseklik ≈ ${f2(cb.H)} m${cb.ucgen ? ' · üstte sabit cam' : ''}`]);
    if (tip !== 'zip') camM2 += cb.L * cb.H + (cb.ucgen ? (cb.L * (s.h2 - s.h1)) / 2 : 0);
  }
  if (camM2 > 0) satir.push(['Cam', `${s.cam} · toplam ≈ ${f2(camM2)} m²`]);
  const aciklama = `${f2(W)} × ${f2(D)} m · ${ORTULER[s.ortu]} · ${s.renkAd}`;
  return { satir, aciklama, alan: W * D, catiAlan, camM2, egim };
}
