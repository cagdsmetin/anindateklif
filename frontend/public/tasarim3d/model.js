// AnındaTeklif 3B Tasarım — parametrik yapı modelleri.
// Koordinatlar metre: x = en (ön cephe boyunca), z = derinlik (0 = ön, D = arka/duvar), y = yukarı.
// Yapı bir ya da daha çok dikdörtgen modülden oluşur (yan yana, L, U). Modül 0 ana modüldür; ek modüller
// bir modülün kenarına bağlanır. Bitişik kenarlarda cephe ve dikme üretilmez, köşe dikmeleri ortaklaşır.
import * as THREE from 'three';
import { bioflexYapi, bioflexDikme } from './sistem-bioflex.js';
import { dolguGiyotin } from './sistem-giyotin.js';
import { dolguSurme, dolguSabit } from './sistem-surme.js';
import { RAL_POPULER, CAMLAR, DOKULAR, ZIP_RENK } from './renkler.js';

export const DOLGULAR = {
  bos: 'Boş (açık)',
  sabit: 'Sabit cam',
  surme: 'Sürme cam',
  giyotin: 'Giyotin cam',
  katlanir: 'Katlanır cam',
  zip: 'Zip perde',
  'giyotin+zip': 'Giyotin + zip perde',
  'surme+zip': 'Sürme + zip perde',
  'katlanir+zip': 'Katlanır + zip perde',
  'sabit+zip': 'Sabit cam + zip perde',
  duvar: 'Mevcut duvar',
};

export const ORTULER = {
  camSabit: 'Sabit cam tavan',
  camSurme: 'Açılır (sürme) cam tavan',
  panel: 'Sabit tavan (sandviç panel)',
  kompozit: 'Sabit tavan (kompozit panel)',
  lamel: 'Bioklimatik lamel',
  kumas: 'Pergola tente kumaşı',
};
export const doluTavan = (o) => o === 'panel' || o === 'kompozit';

const TABAN = {
  sistem: 'camTavan', ad: '', musteri: '', en: 6, derinlik: 4, h1: 2.5, h2: 3.0,
  cati: 'tek', montaj: 'duvar', ortu: 'camSabit',
  cephe: { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos' },
  renk: RAL_POPULER[0].hex, renkAd: RAL_POPULER[0].ad, doku: 'ince',
  camTip: 'seffaf', tavanCam: 'seffaf', zipRenk: 'antrasit',
  cam: '4+12+4 temperli ısıcam', maxAks: 3.5, ekler: [],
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
  return normalize({ ...s, ...ust, cephe: { ...s.cephe, ...(ust.cephe || {}) }, ekler: structuredClone(ust.ekler || []) });
}

const sayi = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
function modulNorm(m, ortu) {
  m.en = sayi(m.en, 1, 40, 4); m.derinlik = sayi(m.derinlik, 1, 20, 3);
  m.h1 = sayi(m.h1, 1.8, 8, 2.5); m.h2 = sayi(m.h2, 1.8, 10, m.h1);
  if (!['tek', 'besik', 'duz'].includes(m.cati)) m.cati = 'tek';
  if ((ortu === 'lamel' || ortu === 'kumas') && m.cati === 'besik') m.cati = 'duz';
  if (ortu === 'lamel') m.cati = 'duz';
  if (m.cati === 'duz') m.h2 = m.h1;
  if (m.h2 < m.h1) m.h2 = m.h1;
  m.cephe = { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos', ...(m.cephe || {}) };
  for (const k of ['on', 'arka', 'sol', 'sag']) if (!DOLGULAR[m.cephe[k]]) m.cephe[k] = 'bos';
  return m;
}
export function normalize(s) {
  s.maxAks = sayi(s.maxAks, 1.5, 6, 3.5);
  if (!ORTULER[s.ortu]) s.ortu = 'camSabit';
  modulNorm(s, s.ortu);
  // ana modülde arka duvar = duvara bağlı montaj
  if (s.cephe.arka === 'duvar') s.montaj = 'duvar'; else if (s.montaj === 'duvar') s.cephe.arka = 'duvar';
  if (s.montaj !== 'duvar') s.montaj = 'serbest';
  if (!CAMLAR[s.camTip]) s.camTip = 'seffaf';
  if (!CAMLAR[s.tavanCam]) s.tavanCam = 'seffaf';
  if (!DOKULAR[s.doku]) s.doku = 'ince';
  if (!ZIP_RENK[s.zipRenk]) s.zipRenk = 'antrasit';
  const L = [];
  s.ekler = (Array.isArray(s.ekler) ? s.ekler : []).slice(0, 11).map((e, j) => {
    e = modulNorm({ ...e }, s.ortu);
    if (!['sol', 'sag', 'arka', 'on'].includes(e.bag)) e.bag = 'sol';
    e.ana = Math.min(j, Math.max(0, Math.round(+e.ana || 0)));
    if (e.hiza !== 'son') e.hiza = 'bas';
    // kay: hizalanan uçtan içeri doğru kayma (m). Modül ana kenara en az 30 cm temas etsin.
    const p = e.ana === 0 ? s : L[e.ana - 1], yan = e.bag === 'sol' || e.bag === 'sag';
    const pl = yan ? p.derinlik : p.en, el = yan ? e.derinlik : e.en;
    e.kay = Math.round(sayi(e.kay, -(el - TEMAS), pl - TEMAS, 0) * 1000) / 1000;
    L.push(e);
    return e;
  });
  return s;
}
const TEMAS = 0.3;
/** Kayma sınırları (kay cinsinden) — arayüz bunları gösterir. */
export function kayAraligi(s, j) {
  const e = s.ekler[j], p = e.ana === 0 ? s : s.ekler[e.ana - 1], yan = e.bag === 'sol' || e.bag === 'sag';
  return [-((yan ? e.derinlik : e.en) - TEMAS), (yan ? p.derinlik : p.en) - TEMAS];
}

/** Modüllerin dünyadaki yerleri. bag: ana modülün hangi kenarına; hiza: bas = küçük koordinat ucu, son = büyük;
 *  kay: o uçtan içeri doğru kayma (m). */
export function moduller(s) {
  const L = [{ i: 0, x: 0, z: 0, en: s.en, derinlik: s.derinlik, h1: s.h1, h2: s.h2, cati: s.cati, cephe: s.cephe }];
  for (const e of s.ekler || []) {
    const p = L[Math.min(e.ana, L.length - 1)];
    let x, z; const k = e.kay || 0;
    if (e.bag === 'sol' || e.bag === 'sag') {
      x = e.bag === 'sol' ? p.x + p.en : p.x - e.en;
      z = e.hiza === 'son' ? p.z + p.derinlik - e.derinlik - k : p.z + k;
    } else {
      z = e.bag === 'arka' ? p.z + p.derinlik : p.z - e.derinlik;
      x = e.hiza === 'son' ? p.x + p.en - e.en - k : p.x + k;
    }
    L.push({ i: L.length, x, z, en: e.en, derinlik: e.derinlik, h1: e.h1, h2: e.h2, cati: e.cati, cephe: e.cephe });
  }
  return L;
}
/** Tüm yapının taban kutusu. */
export function kapsam(s) {
  const L = moduller(s);
  const x0 = Math.min(...L.map((m) => m.x)), x1 = Math.max(...L.map((m) => m.x + m.en));
  const z0 = Math.min(...L.map((m) => m.z)), z1 = Math.max(...L.map((m) => m.z + m.derinlik));
  return { x0, z0, x1, z1, W: x1 - x0, D: z1 - z0, H: Math.max(...L.map((m) => Math.max(m.h1, m.h2))), n: L.length };
}

// kenarın dünya doğrusu ve kenar boyu koordinatı u (yuzler() ile aynı yönler)
function kenar(m, yuz) {
  const W = m.en, D = m.derinlik;
  return {
    on: { v: m.z, a: m.x, b: m.x + W, u: (w) => w - m.x },
    arka: { v: m.z + D, a: m.x, b: m.x + W, u: (w) => m.x + W - w },
    sol: { v: m.x + W, a: m.z, b: m.z + D, u: (w) => w - m.z },
    sag: { v: m.x, a: m.z, b: m.z + D, u: (w) => m.z + D - w },
  }[yuz];
}
const KARSI = { on: 'arka', arka: 'on', sol: 'sag', sag: 'sol' };
/** Kenarın başka modülle bitişik aralıkları, u cinsinden. */
export function ortaklar(mods, m, yuz) {
  const k = kenar(m, yuz), L = [];
  for (const o of mods) {
    if (o === m) continue;
    const q = kenar(o, KARSI[yuz]);
    if (Math.abs(q.v - k.v) > 1e-4) continue;
    const a = Math.max(k.a, q.a), b = Math.min(k.b, q.b);
    if (b - a > 1e-3) { const u0 = k.u(a), u1 = k.u(b); L.push([Math.min(u0, u1), Math.max(u0, u1)]); }
  }
  return L.sort((p, q) => p[0] - q[0]);
}
export function serbestler(L, ort) {
  const r = []; let c = 0;
  for (const [a, b] of ort) { if (a - c > 0.05) r.push([c, a]); c = Math.max(c, b); }
  if (L - c > 0.05) r.push([c, L]);
  return r;
}
export function yuzNokta(m, yuz, u) {
  if (yuz === 'on') return [m.x + u, m.z];
  if (yuz === 'arka') return [m.x + m.en - u, m.z + m.derinlik];
  if (yuz === 'sol') return [m.x + m.en, m.z + u];
  return [m.x, m.z + m.derinlik - u];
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
  return [
    { ad: 'on', L: W, rot: 0, org: [0, 0, 0], top: () => catiH(s, 0) },
    { ad: 'sol', L: D, rot: -Math.PI / 2, org: [W, 0, 0], top: (u) => catiH(s, u) },
    { ad: 'arka', L: W, rot: Math.PI, org: [W, 0, D], top: () => catiH(s, D) },
    { ad: 'sag', L: D, rot: Math.PI / 2, org: [0, 0, D], top: (u) => catiH(s, D - u) },
  ];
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


// ölçü çizgileri: modül ön kenarında en, serbest yanında derinlik; yükseklikler yalnız ana modülde
function olculer(s, m, mods) {
  const g = new THREE.Group();
  const W = s.en, D = s.derinlik;
  const sc = Math.max(0.8, Math.min(1.6, Math.max(W, D) * 0.115));
  const mat = new THREE.LineBasicMaterial({ color: 0x24323a, depthTest: false });
  const cizgi = (pts) => {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p))), mat);
    l.renderOrder = 9; g.add(l);
  };
  const o = 0.5 + sc * 0.4;
  const bos = (y) => !ortaklar(mods, m, y).length;
  const zc = bos('on') || !bos('arka') ? -o : D + o;
  cizgi([[0, 0.03, zc], [W, 0.03, zc]]); cizgi([[0, 0.03, zc + 0.2], [0, 0.03, zc - 0.2]]); cizgi([[W, 0.03, zc + 0.2], [W, 0.03, zc - 0.2]]);
  let e = etiket(m_(W), sc); e.position.set(W / 2, 0.3, zc); g.add(e);
  const xc = bos('sol') || !bos('sag') ? W + o : -o;
  cizgi([[xc, 0.03, 0], [xc, 0.03, D]]); cizgi([[xc - 0.2, 0.03, 0], [xc + 0.2, 0.03, 0]]); cizgi([[xc - 0.2, 0.03, D], [xc + 0.2, 0.03, D]]);
  e = etiket(m_(D), sc); e.position.set(xc, 0.3, D / 2); g.add(e);
  if (m.i === 0) {
    const xh = bos('sag') ? -o : W + o + 1.2;
    cizgi([[xh, 0, 0], [xh, s.h1, 0]]);
    e = etiket(m_(s.h1), sc); e.position.set(xh, s.h1 / 2, 0); g.add(e);
    if (s.cati !== 'duz') {
      const zh = s.cati === 'besik' ? D / 2 : D;
      cizgi([[xh, 0, zh], [xh, s.h2, zh]]);
      e = etiket(m_(s.h2), sc); e.position.set(xh, s.h2 / 2 + 0.3, zh); g.add(e);
    }
  }
  return g;
}
const m_ = (v) => m(v);

// ---------- ana kurucu ----------
export function olustur(s, M) {
  s = normalize(s);
  const root = new THREE.Group();
  const anim = { surme: [], giyotin: [], katlanir: [], zip: [], tavan: [] };
  const olcu = new THREE.Group();
  const mods = moduller(s);
  const perg = pergolaMi(s);
  const tek = mods.length === 1;
  const yapi = new THREE.Group();
  root.add(yapi, olcu);

  // duvar kenarları (dünya): üzerlerine dikme konmaz
  const duvarlar = [];
  for (const md of mods) for (const y of ['on', 'arka', 'sol', 'sag']) {
    if (md.cephe[y] !== 'duvar') continue;
    const L = y === 'on' || y === 'arka' ? md.en : md.derinlik;
    for (const [a, b] of serbestler(L, ortaklar(mods, md, y))) duvarlar.push([yuzNokta(md, y, a), yuzNokta(md, y, b)]);
  }
  const duvarUstu = (x, z) => duvarlar.some(([[ax, az], [bx, bz]]) => Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) < 1e-6 && x >= Math.min(ax, bx) - 1e-4 && x <= Math.max(ax, bx) + 1e-4 && z >= Math.min(az, bz) - 1e-4 && z <= Math.max(az, bz) + 1e-4);

  // dikmeler dünya koordinatında tutulur; iki modülün köşe dikmesi yakınsa ortadaki tek dikmeye iner
  const dikmeler = [];
  const bilgiler = [];
  let P0 = 0.12, BH0 = 0.16;

  for (const md of mods) {
    const ms = { ...s, en: md.en, derinlik: md.derinlik, h1: md.h1, h2: md.h2, cati: md.cati, cephe: md.cephe };
    ms.montaj = md.cephe.arka === 'duvar' && !ortaklar(mods, md, 'arka').length ? 'duvar' : 'serbest';
    const W = ms.en, D = ms.derinlik;
    const bio = s.ortu === 'lamel' ? bioflexYapi({ W, D, H: ms.h1, montaj: ms.montaj }, M) : null;
    const P = bio ? bio.bilgi.P : perg ? 0.15 : 0.12;
    const BH = bio ? bio.bilgi.BH : perg ? 0.24 : 0.16;
    if (md.i === 0) { P0 = P; BH0 = BH; }
    const g = new THREE.Group();
    g.position.set(md.x, 0, md.z);
    yapi.add(g);

    // zemin döşemesi
    const pad = kutu(W + 0.8, 0.04, D + 0.8, M.pad, W / 2, 0.02 + md.i * 0.0007, D / 2, false);
    pad.receiveShadow = true; pad.name = 'cevre'; g.add(pad);

    const YZ = yuzler(ms);
    const aks = {}, cepheBilgi = {}, ortak = {};
    const maxH = Math.max(ms.h1, ms.h2);

    for (const y of YZ) {
      const tip = ms.cephe[y.ad];
      const ort = ortaklar(mods, md, y.ad);
      ortak[y.ad] = ort;
      const aralik = serbestler(y.L, ort);
      const fg = new THREE.Group();
      fg.position.set(...y.org); fg.rotation.y = y.rot;
      g.add(fg);
      if (tip === 'duvar') {
        for (const [a, b] of aralik) {
          const uz = tek ? b - a + 2.4 : b - a, hW = maxH + 0.9;
          const w = kutu(uz, hW, 0.3, M.wall, (a + b) / 2, hW / 2, -0.15);
          w.name = 'cevre'; fg.add(w);
        }
        continue;
      }
      const [ana, ek] = tip.split('+');
      let n = 0, kanat = 0, Hmin = Infinity, Ls = 0, ucgen = false;
      for (const [a, b] of aralik) {
        const len = b - a, na = aksSayisi(ms, y.ad, len);
        n += na; Ls += len;
        // dikmeler
        const araDikme = y.ad === 'on' || y.ad === 'arka' || tip !== 'bos' || (!perg && D > 6.5);
        for (let i = 0; i <= na; i++) {
          if (!araDikme && i > 0 && i < na) continue;
          const u = a + (i * len) / na;
          const lx = y.org[0] + Math.cos(y.rot) * u, lz = y.org[2] - Math.sin(y.rot) * u;
          if (duvarUstu(md.x + lx, md.z + lz)) continue;
          const cx = Math.min(W - P / 2, Math.max(P / 2, lx)), cz = Math.min(D - P / 2, Math.max(P / 2, lz));
          const wx = md.x + cx, wz = md.z + cz;
          const h = catiH(ms, cz) - 0.02;
          const var_ = dikmeler.find((d) => Math.hypot(d.x - wx, d.z - wz) < Math.max(0.3, P * 2.2));
          if (var_) {
            if (var_.md !== md) { // komşu modülün dikmesi: ikisinin ortasına al
              var_.x = (var_.x + wx) / 2; var_.z = (var_.z + wz) / 2;
              var_.mesh.position.x = var_.x - var_.md.x; var_.mesh.position.z = var_.z - var_.md.z;
            }
            continue;
          }
          let mesh;
          if (bio) {
            mesh = bioflexDikme(ms.h1, M, { kose: [cx < W / 2 ? -1 : 1, cz < D / 2 ? -1 : 1] });
            mesh.position.set(cx, 0.04, cz); mesh.scale.y = (ms.h1 - BH - 0.04) / (ms.h1 - BH);
          } else { mesh = kutu(P, h, P, M.frame, cx, h / 2, cz); }
          g.add(mesh);
          dikmeler.push({ x: wx, z: wz, md, mesh, P });
        }
        if (tip === 'bos') continue;
        // cephe dolgusu
        const H = Math.min(y.top(a), y.top(b)) - BH - 0.04; // 4 cm zemin döşemesi
        Hmin = Math.min(Hmin, H);
        for (let i = 0; i < na; i++) {
          const u0 = a + (i * len) / na, u1 = a + ((i + 1) * len) / na;
          const Lb = u1 - u0 - P - 0.01;
          const d = DOLGU_FN[ana](Lb, H, M);
          d.g.position.set(u0 + P / 2 + 0.005, 0.04, d.derinlik ? Math.max(0, (P - d.derinlik) / 2) : P / 2);
          fg.add(d.g);
          kanat += d.k;
          if (d.upd) anim[ana].push(d.upd);
          if (ek === 'zip') { // zip perde dış yüzde, camın önünde
            const z = dolguZip(Lb + P * 0.6, H, M);
            z.g.position.set(u0 + P * 0.2 + 0.005, 0.04, -0.075);
            fg.add(z.g); anim.zip.push(z.upd);
          }
        }
        // üstte üçgen / yamuk sabit cam
        const tepe = (u) => y.top(u) - BH;
        const Hu = H + 0.04;
        const ustMax = Math.max(tepe(a), tepe(b), tepe((a + b) / 2));
        if (ana !== 'zip' && ustMax - Hu > 0.08) {
          fg.add(kutu(len, 0.08, 0.08, M.frame, (a + b) / 2, Hu + 0.04, P / 2));
          const sh = new THREE.Shape();
          sh.moveTo(a, Hu + 0.08); sh.lineTo(b, Hu + 0.08); sh.lineTo(b, tepe(b));
          if (ms.cati === 'besik' && (y.ad === 'sag' || y.ad === 'sol') && a < y.L / 2 && b > y.L / 2) sh.lineTo(y.L / 2, tepe(y.L / 2));
          sh.lineTo(a, tepe(a)); sh.closePath();
          const tri = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.glass);
          tri.position.z = P / 2; tri.renderOrder = 2; fg.add(tri);
          for (let i = 1; i < na; i++) {
            const u = a + (i * len) / na;
            const hh = tepe(u) - (Hu + 0.08);
            if (hh > 0.05) fg.add(kutu(0.05, hh, 0.06, M.frame, u, Hu + 0.08 + hh / 2, P / 2));
          }
          ucgen = true;
        }
      }
      aks[y.ad] = n;
      if (tip !== 'bos' && n) cepheBilgi[y.ad] = { aks: n, kanat, H: Hmin, L: Ls, ucgen };
    }

    // kirişler (çevre + mahya)
    if (!bio) {
      const yb = (z) => catiH(ms, z) - BH / 2;
      g.add(kutu(W, BH, P, M.frame, W / 2, yb(0), P / 2));
      if (ms.montaj === 'serbest') g.add(kutu(W, BH, P, M.frame, W / 2, yb(D), D - P / 2));
      else g.add(kutu(W, BH, 0.08, M.frame, W / 2, yb(D), D - 0.04));
      for (const x of [P / 2, W - P / 2]) {
        for (const [z0, z1] of profil(ms)) g.add(cubuk([x, yb(z0), z0], [x, yb(z1), z1], P, BH, M.frame));
      }
      if (ms.cati === 'besik') g.add(kutu(W, BH, P, M.frame, W / 2, ms.h2 - BH / 2, D / 2));
    }

    // ---------- çatı örtüsü ----------
    const roofG = new THREE.Group();
    g.add(roofG);
    const camM = M.tavanCam || M.glass;
    if (s.ortu === 'camSabit' || s.ortu === 'camSurme' || doluTavan(s.ortu)) {
      const nr = Math.max(2, Math.ceil(W / 0.75));
      const xs = Array.from({ length: nr + 1 }, (_, i) => (i * W) / nr);
      for (const [z0, z1] of profil(ms)) {
        const y0 = catiH(ms, z0), y1 = catiH(ms, z1);
        if (!doluTavan(s.ortu)) {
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
        if (s.ortu === 'kompozit') { // düz yüzeyli alüminyum kompozit levha, 125 cm'de bir derz
          const kp = M.kompozit || M.panel;
          const pn = kutu(W + 0.08, 0.05, len + 0.04, kp, W / 2, (y0 + y1) / 2 + 0.03, (z0 + z1) / 2);
          pn.rotation.x = ang; roofG.add(pn);
          const nd = Math.max(1, Math.round(W / 1.25));
          for (let i = 1; i < nd; i++) roofG.add(cubuk([(i * W) / nd, y0 + 0.057, z0], [(i * W) / nd, y1 + 0.057, z1], 0.012, 0.006, M.fitil || M.frame));
          continue;
        }
        for (let i = 0; i < nr; i++) {
          const xa = xs[i] + 0.03, xb = xs[i + 1] - 0.03, bw = xb - xa;
          const parca = s.ortu === 'camSurme' ? 3 : 1;
          const pl = len / parca;
          for (let k = 0; k < parca; k++) {
            const geo = new THREE.PlaneGeometry(bw, pl * 1.02);
            geo.rotateX(-Math.PI / 2);
            const mesh = new THREE.Mesh(geo, camM); mesh.renderOrder = 2;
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
        for (const [z0, z1] of profil(ms)) g.add(cubuk([j * bw, catiH(ms, z0) - BH / 2, z0], [j * bw, catiH(ms, z1) - BH / 2, z1], 0.09, BH, M.frame));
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
      const slope = Math.atan2(catiH(ms, D) - catiH(ms, 0), D);
      const upd = (t) => {
        const Lp = D * (1 - 0.86 * t);
        const pp = Lp / nm;
        const a = Math.acos(Math.min(1, pp / sl));
        for (const [p, j, i] of parcalar) {
          const z = D - Lp + (i + 0.5) * pp;
          p.position.set(j * bw + bw / 2, catiH(ms, z) + 0.03 + (sl / 2) * Math.sin(a) * 0.5, z);
          p.rotation.x = -slope + (i % 2 ? a : -a);
        }
        for (const b of bars) { const z = D - Lp; b.position.z = z + 0.04; b.position.y = catiH(ms, z) + 0.02; }
      };
      upd(0);
      anim.tavan.push(upd);
    }

    const og = olculer(ms, md, mods);
    og.position.set(md.x, 0, md.z);
    olcu.add(og);
    bilgiler.push({ i: md.i, x: md.x, z: md.z, en: W, derinlik: D, aks, cepheBilgi, ortak, P, BH, lamel: bio?.bilgi, montaj: ms.montaj });
  }

  const b0 = bilgiler[0];
  return {
    root, anim, olcu, spec: s,
    bilgi: { aks: b0.aks, cepheBilgi: b0.cepheBilgi, P: P0, BH: BH0, lamel: b0.lamel, dikmeler: dikmeler.map((d) => [d.x, d.z]), moduller: bilgiler },
  };
}

// ---------- teknik özet ----------
const f2 = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
const KANAT = { sabit: 'cam sabit', surme: 'kanat sürme', giyotin: 'panel giyotin (aşağı toplanır)', katlanir: 'kanat katlanır', zip: 'zip perde' };
function catiHesap(s, ms, mb) {
  const W = ms.en, D = ms.derinlik;
  let egim = 0, dilim = 1, slopeLen = D;
  if (ms.cati === 'tek') { slopeLen = Math.hypot(D, ms.h2 - ms.h1); egim = Math.atan2(ms.h2 - ms.h1, D); }
  if (ms.cati === 'besik') { slopeLen = Math.hypot(D / 2, ms.h2 - ms.h1); egim = Math.atan2(ms.h2 - ms.h1, D / 2); dilim = 2; }
  const catiAlan = W * slopeLen * dilim;
  const egimTxt = egim ? ` · eğim ≈ ${f2((egim * 180) / Math.PI)}°` : '';
  let yazi = '', cam = 0;
  if (s.ortu === 'camSabit' || s.ortu === 'camSurme') {
    const nr = Math.max(2, Math.ceil(W / 0.75));
    const parca = s.ortu === 'camSurme' ? 3 : 1;
    const adet = nr * dilim * parca;
    yazi = `${ORTULER[s.ortu]} · ${dilim * parca > 1 ? [dilim, parca].filter((v) => v > 1).join(' × ') + ` × ${nr} = ` : ''}${adet} cam, her biri ≈ ${f2(W / nr)} × ${f2(slopeLen / parca)} m${egimTxt} · ≈ ${f2(catiAlan)} m²`;
    cam = catiAlan;
  } else if (doluTavan(s.ortu)) {
    yazi = `${s.ortu === 'panel' ? 'Sandviç panel' : 'Alüminyum kompozit panel'} · ≈ ${f2(catiAlan)} m²${egimTxt}`;
  } else if (s.ortu === 'lamel') {
    const { nb = 1, nl = 1 } = mb?.lamel || {};
    yazi = `Motorlu döner lamel · ${nb} modül × ${nl} = ${nb * nl} lamel, boy ≈ ${f2(W / nb - 0.3)} m`;
  } else if (s.ortu === 'kumas') {
    const nb = Math.max(1, Math.ceil(W / 4.5 - 1e-6));
    yazi = `Motorlu katlanır tente · ${nb} modül · su itici kumaş ≈ ${f2(catiAlan)} m²`;
  }
  return { yazi, cam, catiAlan, egim };
}
const AD = { on: 'Ön cephe', arka: 'Arka cephe', sol: 'Sol yan', sag: 'Sağ yan' };
function cepheHesap(ms, mb, sat, on, tumu) {
  let cam = 0;
  for (const k of ['on', 'arka', 'sol', 'sag']) {
    const tip = ms.cephe[k];
    const ortakTam = mb?.ortak?.[k]?.length && !mb.cepheBilgi[k] && tip !== 'duvar';
    if (ortakTam) { if (tumu) sat.push([on + AD[k], 'Bitişik modül']); continue; }
    if (tip === 'duvar') { sat.push([on + AD[k], 'Mevcut duvar']); continue; }
    const cb = mb?.cepheBilgi?.[k];
    if (tip === 'bos' || !cb) { if (tumu) sat.push([on + AD[k], 'Açık']); continue; }
    const [ana, ek] = tip.split('+');
    const per = Math.round(cb.kanat / cb.aks);
    sat.push([on + AD[k], `${cb.aks} aks × ${per} ${KANAT[ana]} = ${cb.kanat}${ek ? ' + önünde zip perde' : ''} · aks ${f2(cb.L / cb.aks)} m · yükseklik ≈ ${f2(cb.H)} m${cb.ucgen ? ' · üstte sabit cam' : ''}`]);
    if (ana !== 'zip') cam += cb.L * cb.H + (cb.ucgen ? (cb.L * (ms.h2 - ms.h1)) / 2 : 0);
  }
  return cam;
}
export function hesapla(s, bilgi) {
  s = normalize(s);
  const mods = moduller(s), cok = mods.length > 1;
  const satir = [];
  const alan = mods.reduce((t, md) => t + md.en * md.derinlik, 0);
  const yuk = (md) => (md.cati === 'duz' ? `${m(md.h1)}` : md.cati === 'besik' ? `saçak ${m(md.h1)} · mahya ${m(md.h2)}` : `ön ${m(md.h1)} · arka ${m(md.h2)}`);
  if (!cok) {
    satir.push(['Ölçü', `${m(s.en)} × ${m(s.derinlik)} · ${f2(alan)} m²`]);
    satir.push(['Yükseklik', yuk(s)]);
    satir.push(['Montaj', s.montaj === 'duvar' ? 'Duvara bağlı' : 'Bağımsız (4 tarafı dikmeli)']);
  } else {
    const k = kapsam(s);
    satir.push(['Yerleşim', `${mods.length} modül · dış ölçü ${m(k.W)} × ${m(k.D)} · toplam ${f2(alan)} m²`]);
    mods.forEach((md) => satir.push([`Modül ${md.i + 1}`, `${m(md.en)} × ${m(md.derinlik)} · ${yuk(md)}`]));
  }
  const rk = (c) => (c?.ad || '').toLowerCase();
  satir.push(['Taşıyıcı', `${s.ortu === 'lamel' ? 'Alüminyum · dikme 16 × 16 cm, kiriş 5,9 × 22,7 cm' : 'Alüminyum / çelik takviyeli'} · ${s.renkAd} · ${rk(DOKULAR[s.doku])} boya`]);
  let camM2 = 0, catiAlan = 0, egim = 0;
  mods.forEach((md, j) => {
    const ms = { ...s, en: md.en, derinlik: md.derinlik, h1: md.h1, h2: md.h2, cati: md.cati, cephe: md.cephe };
    const mb = bilgi?.moduller?.[j] || (j === 0 ? bilgi : null);
    const c = catiHesap(s, ms, mb);
    satir.push([cok ? `M${j + 1} çatı` : 'Çatı', c.yazi]);
    camM2 += c.cam; catiAlan += c.catiAlan; egim = Math.max(egim, c.egim);
    camM2 += cepheHesap(ms, mb, satir, cok ? `M${j + 1} ` : '', !cok);
  });
  if (s.ortu === 'camSabit' || s.ortu === 'camSurme') satir.push(['Tavan camı', CAMLAR[s.tavanCam].ad]);
  const zipli = mods.some((md) => Object.values(md.cephe).some((t) => t.includes('zip')));
  if (zipli) satir.push(['Zip kumaş', ZIP_RENK[s.zipRenk].ad]);
  if (camM2 > 0) satir.push(['Cam', `${s.cam} · ${CAMLAR[s.camTip].ad.toLowerCase()} · toplam ≈ ${f2(camM2)} m²`]);
  const olc = cok ? `${mods.length} modül, ${f2(alan)} m²` : `${f2(s.en)} × ${f2(s.derinlik)} m`;
  const aciklama = `${olc} · ${ORTULER[s.ortu]} · ${s.renkAd}`;
  return { satir, aciklama, alan, catiAlan, camM2, egim };
}
