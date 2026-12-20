// Doğrama ailesi: C60 ve Aldox doğrama, C60 / alüminyum kapı, alüminyum pencere ve eğimli (trapez, üçgen) sabit cam.
// C60, Aldox ve alüminyum kapı-pencere için üretici kesiti yok: ölçüler temsilidir, doğrulanmış kesit gelince SERI güncellenir.
// Eğimli sabit cam, sabit camla aynı gerçek Albert Genau kasasını (SURME.kasaInce) değiştirmeden kullanır.
// Yerel eksen: x 0..Lb, y 0..H, z = 0 düzlem, +z içeri. Her dolgu `parca` (cam / kanat çokgenleri) ve `alu` (kg) verir.
import * as THREE from 'three';
import { profilCubuk } from './profil.js';
import { SURME } from './sistem-surme.js';

const SERI = {
  c60: { d: 0.06, kasa: 0.05, kanat: 0.07, kanatD: 0.068, kg: 1.45 },
  aldox: { d: 0.06, kasa: 0.05, kanat: 0.07, kanatD: 0.068, kg: 1.45 },
  alu: { d: 0.05, kasa: 0.045, kanat: 0.065, kanatD: 0.055, kg: 1.15 },
};
export const DOGRAMA = {
  c60sabit: { seri: 'c60', tip: 'sabit' }, c60kapi: { seri: 'c60', tip: 'kapi' }, c60dograma: { seri: 'c60', tip: 'dograma' },
  aldox: { seri: 'aldox', tip: 'dograma' }, alukapi: { seri: 'alu', tip: 'kapi', tabla: true }, alupencere: { seri: 'alu', tip: 'pencere' },
};

const kutu = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const yuz = (w, h, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.renderOrder = 2; return m; };

// ---------- çokgen ısıcam: iki levha, yeşil cam kenarı, siyah ara çıta ----------
const GIZLI = new THREE.MeshBasicMaterial({ visible: false });
function cokgenCam(g, M, p) {
  const sh = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const z of [-0.008, 0.008]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.glass); m.position.z = z; m.renderOrder = 2; g.add(m); }
  if (M.camKenar) { const e = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }); e.translate(0, 0, -0.01); const m = new THREE.Mesh(e, [GIZLI, M.camKenar]); m.renderOrder = 2; g.add(m); }
  p.forEach((a, i) => { const b = p[(i + 1) % p.length]; cubuk(g, a, b, 0.006, 0.012, M.fitil || M.frame); });
}
function cubuk(g, a, b, w, d, mat) { // x-y düzleminde iki nokta arası ince çubuk
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.004) return;
  const m = kutu(L, w, d, mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); g.add(m);
}
export const alan = (p) => Math.abs(p.reduce((t, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return t + x * b - a * y; }, 0)) / 2;

/** Üst kenarı `ust(x)` eğrisini (kırık çizgi) izleyen sabit cam. kir: kırılma noktaları (mahya). Bir ucu sıfıra inerse üçgen olur. */
export function dolguEgik(Lb, ust, M, { kir = [], taban = 0 } = {}) {
  const g = new THREE.Group(), P = SURME.kasaInce, kh = P.h / 1000, kw = P.w / 1000, parca = [];
  const bas = [0, ...kir.filter((x) => x > 0.05 && x < Lb - 0.05), Lb];
  const y = (x) => Math.max(taban, ust(x));
  // alt kasa, eğimli üst kasa
  g.add(profilCubuk(P, [0, taban + kh / 2, 0], [Lb, taban + kh / 2, 0], M.frame));
  for (let i = 1; i < bas.length; i++) { const a = bas[i - 1], b = bas[i], c = Math.hypot(b - a, y(b) - y(a)) / (b - a); g.add(profilCubuk(P, [a, y(a) - (kh / 2) * c, 0], [b, y(b) - (kh / 2) * c, 0], M.frame)); }
  const dik = (x, w) => { const h = y(x) - taban - 0.004; if (h > kh) g.add(kutu(w, h, kw * 0.92, M.frame, x, taban + h / 2, 0)); };
  dik(kh / 2, kh); dik(Lb - kh / 2, kh);
  // dikey kayıtlar: kırılma noktasında mutlaka bir kayıt
  const xs = [];
  for (let i = 1; i < bas.length; i++) { const n = Math.max(1, Math.round((bas[i] - bas[i - 1]) / 0.85)); for (let k = 0; k < n; k++) xs.push(bas[i - 1] + ((bas[i] - bas[i - 1]) * k) / n); }
  xs.push(Lb);
  const mw = 0.034;
  xs.slice(1, -1).forEach((x) => dik(x, mw));
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1] + (i === 1 ? kh : mw / 2), b = xs[i] - (i === xs.length - 1 ? kh : mw / 2), y0 = taban + kh;
    if (b - a < 0.03) continue;
    const eg = (y(xs[i]) - y(xs[i - 1])) / (xs[i] - xs[i - 1]), c = kh * Math.hypot(1, eg), T = (x) => y(x) - c;
    let p = [[a, y0], [b, y0], [b, T(b)], [a, T(a)]];
    if (T(a) <= y0 + 0.01 || T(b) <= y0 + 0.01) { // üçgen: üst kenar alt kasayı keser
      if (Math.max(T(a), T(b)) <= y0 + 0.04) continue;
      const x0 = a + ((y0 - T(a)) * (b - a)) / (T(b) - T(a));
      p = T(a) < T(b) ? [[x0, y0], [b, y0], [b, T(b)]] : [[a, y0], [x0, y0], [a, T(a)]];
    }
    cokgenCam(g, M, p);
    const Y = p.map((q) => q[1]), X = p.map((q) => q[0]), ua = T(a), ub = T(b);
    parca.push({ p, tip: 'sabit', w: Math.max(...X) - Math.min(...X), h: Math.max(...Y) - y0, h2: Math.max(0, Math.min(ua, ub) - y0) });
    if (M.cita) { // çıta: dikeyler eğime kadar, yataylar kısa kenar yüksekliğinde
      const { y: cy = 0, d: cd = 0, en } = M.cita, kisa = Math.max(0, Math.min(ua, ub) - y0);
      for (let k = 1; k <= cd; k++) { const x = a + ((b - a) * k) / (cd + 1), h = T(x) - y0; if (h > 0.05) g.add(kutu(en, h, 0.026, M.frame, x, y0 + h / 2, 0)); }
      if (kisa > 0.2) for (let k = 1; k <= cy; k++) g.add(kutu(b - a, en, 0.026, M.frame, (a + b) / 2, y0 + (kisa * k) / (cy + 1), 0));
    }
  }
  const cevre = Lb + bas.slice(1).reduce((t, b, i) => t + Math.hypot(b - bas[i], y(b) - y(bas[i])), 0) + xs.reduce((t, x) => t + y(x) - taban, 0);
  return { g, k: parca.length, derinlik: kw, orta: true, parca, alu: 1.3 * cevre };
}

/** Doğrama, kapı ve pencere: kasa + kayıtlar + sabit camlar ve içeri açılan kanatlar. */
export function dolguDograma(tur, Lb, H, M) {
  const { seri, tip, tabla } = DOGRAMA[tur], S = SERI[seri], g = new THREE.Group(), fit = M.fitil || M.frame, parca = [], kanatlar = [];
  const f = S.kasa, m = S.kasa * 0.9;
  // dikey bölümler: [genişlik, tür]
  let sutun;
  if (tip === 'kapi') {
    if (Lb <= 1.3) sutun = [[Lb, 'kapi']];
    else if (Lb <= 2.4) sutun = [[Lb / 2, 'kapi'], [Lb / 2, 'kapi']];
    else { const yan = (Lb - 1.9) / 2, n = Math.max(1, Math.round(yan / 1.1)); sutun = [...Array(n).fill([yan / n, 'sabit']), [0.95, 'kapi'], [0.95, 'kapi'], ...Array(n).fill([yan / n, 'sabit'])]; }
  } else {
    const n = Math.max(1, Math.round(Lb / (tip === 'sabit' ? 1.1 : 0.9)));
    sutun = Array.from({ length: n }, (_, i) => [Lb / n, tip !== 'sabit' && i % 2 === 0 ? 'kanat' : 'sabit']);
  }
  // yatay kayıt: kapıda 2,2 m üstü sabit; yüksek pencerede altı 90 cm sabit; çok yüksek doğramada üstü sabit
  const kayit = tip === 'kapi' ? (H > 2.55 ? [2.2] : []) : tip === 'pencere' ? (H > 1.75 ? [0.9, ...(H > 2.6 ? [2.2] : [])] : []) : H > 2.6 ? [tip === 'sabit' ? H / 2 : 2.2] : [];
  const hareketli = tip === 'pencere' && H > 1.75 ? 1 : 0;
  let mt = 0;
  const cubukKasa = (w, h, x, y) => { g.add(kutu(w, h, S.d, M.frame, x, y, 0)); mt += Math.max(w, h); };
  cubukKasa(Lb, f, Lb / 2, H - f / 2); cubukKasa(f, H, f / 2, H / 2); cubukKasa(f, H, Lb - f / 2, H / 2);
  const esik = tip === 'kapi' ? 0.02 : f; // kapıda alçak eşik
  cubukKasa(Lb, esik, Lb / 2, esik / 2);
  for (const y of kayit) cubukKasa(Lb - 2 * f, m, Lb / 2, y);
  const cam = (gr, x0, x1, y0, y1) => {
    const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; if (w < 0.03 || h < 0.03) return;
    gr.add(yuz(w, h, M.glass, cx, cy, -0.008), yuz(w, h, M.glass, cx, cy, 0.008));
    const b = 0.007; gr.add(kutu(w, b, 0.03, fit, cx, y0 + b / 2, 0), kutu(w, b, 0.03, fit, cx, y1 - b / 2, 0), kutu(b, h, 0.03, fit, x0 + b / 2, cy, 0), kutu(b, h, 0.03, fit, x1 - b / 2, cy, 0));
    if (M.cita) { const { y = 0, d = 0, en } = M.cita; for (let i = 1; i <= y; i++) gr.add(kutu(w, en, 0.026, M.frame, cx, y0 + (h * i) / (y + 1), 0)); for (let i = 1; i <= d; i++) gr.add(kutu(en, h, 0.026, M.frame, x0 + (w * i) / (d + 1), cy, 0)); }
  };
  let x = 0, kapiNo = 0;
  sutun.forEach(([w, tur_], s) => {
    const cift = tur_ === 'kapi' && (sutun[s + 1]?.[1] === 'kapi' || sutun[s - 1]?.[1] === 'kapi'), ikinci = sutun[s - 1]?.[1] === 'kapi';
    const x0 = x + (s ? (cift && ikinci ? 0.002 : m / 2) : f), x1 = x + w - (s < sutun.length - 1 ? (cift && !ikinci ? 0.002 : m / 2) : f);
    if (s && !(cift && ikinci)) cubukKasa(m, H - f - esik, x, (H + esik - f) / 2);
    else if (cift && ikinci && kayit.length) cubukKasa(m, H - kayit[0] - f, x, (H + kayit[0] - f) / 2);
    const ys = [esik, ...kayit, H];
    for (let r = 1; r < ys.length; r++) {
      const y0 = ys[r - 1] + (r > 1 ? m / 2 : 0), y1 = ys[r] - (r < ys.length - 1 ? m / 2 : f), kan = tur_ !== 'sabit' && r - 1 === hareketli;
      const ust = r > 1 && tur_ === 'kapi' && cift; // kapı üstü sabit: çift kanatta ortada kayıt var
      const a0 = ust && ikinci ? x + m / 2 : x0, a1 = ust && !ikinci ? x + w - m / 2 : x1, pk = [[a0, y0], [a1, y0], [a1, y1], [a0, y1]];
      if (!kan) { cam(g, a0, a1, y0, y1); parca.push({ p: pk, tip: 'sabit', w: a1 - a0, h: y1 - y0 }); continue; }
      const sol = cift ? !ikinci : tur_ === 'kapi' ? true : kapiNo++ % 2 === 0, kw = x1 - x0 - 0.006, kh = y1 - y0 - 0.006, kf = S.kanat, kg = new THREE.Group(), ic = new THREE.Group();
      const et = (w_, h_, x_, y_) => { ic.add(kutu(w_, h_, S.kanatD, M.frame, x_, y_, 0)); mt += Math.max(w_, h_); };
      et(kw, kf, kw / 2, kh - kf / 2); et(kw, tur_ === 'kapi' ? kf * 1.5 : kf, kw / 2, (tur_ === 'kapi' ? kf * 1.5 : kf) / 2); et(kf, kh, kf / 2, kh / 2); et(kf, kh, kw - kf / 2, kh / 2);
      let cy0 = tur_ === 'kapi' ? kf * 1.5 : kf;
      if (tabla && kh > 1.6) { et(kw - 2 * kf, kf, kw / 2, 0.95); ic.add(kutu(kw - 2 * kf, 0.95 - kf / 2 - cy0, 0.026, M.frame, kw / 2, (0.95 - kf / 2 + cy0) / 2, 0)); cy0 = 0.95 + kf / 2; }
      cam(ic, kf, kw - kf, cy0, kh - kf);
      const ky = tur_ === 'kapi' ? Math.min(1.0, kh * 0.5) : kh * 0.5, kx = sol ? kw - kf / 2 : kf / 2, kol = M.fitil || M.frame; // kol
      for (const z of [-1, 1]) { ic.add(kutu(0.028, tur_ === 'kapi' ? 0.2 : 0.07, 0.012, kol, kx, ky, z * (S.kanatD / 2 + 0.006))); ic.add(kutu(0.12, 0.02, 0.02, kol, kx + (sol ? -0.05 : 0.05), ky + 0.02, z * (S.kanatD / 2 + 0.04))); if (tip === 'dograma' || tip === 'pencere') break; }
      if (!sol) ic.position.x = -kw;
      kg.add(ic); kg.position.set(sol ? x0 + 0.003 : x1 - 0.003, y0 + 0.003, (S.kanatD - S.d) / 2); g.add(kg); kanatlar.push([kg, sol ? -1 : 1]);
      parca.push({ p: pk, tip: tur_, sol, w: kw - 2 * kf, h: kh - kf - cy0 });
    }
    x += w;
  });
  const upd = kanatlar.length ? (t) => kanatlar.forEach(([kg, y]) => { kg.rotation.y = y * t * 1.45; }) : null;
  upd?.(0);
  return { g, k: parca.length, upd, derinlik: S.d, orta: true, parca, alu: mt * S.kg };
}
