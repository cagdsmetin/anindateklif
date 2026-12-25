// Doğrama ailesi: C60 ve Aldox (Aldoks) doğrama, C60 / alüminyum kapı, alüminyum pencere; eğimli, kemerli ve kavisli (bombeli) sabit cam.
// C60 ölçüleri: Saray C 60 (12.2024) ve Alfore C60 katalogları. Aldoks ölçüleri: Ender ve Akpa Aldoks katalogları. Kesitler bu ölçülerden yeniden kurulmuştur.
// Alüminyum kapı 45'lik Aldoks serisinin kapı, pencere aynı serinin dar kasa (2028) ve dar kanat (2029) ölçüsündedir.
// Eğimli ve kemerli sabit cam, sabit camla aynı gerçek Albert Genau kasasını (SURME.kasaInce) değiştirmeden kullanır.
// Yerel eksen: x 0..Lb, y 0..H, z = 0 düzlem, +z içeri. Her dolgu `parca` (cam / kanat çokgenleri) ve `alu` (kg) verir.
import * as THREE from 'three';
import { profilCubuk } from './profil.js';
import { SURME } from './sistem-surme.js';

// mm: d derinlik, kasa kutu eni, dudak dış bini (kasadan kanada), dz bini kalınlığı, cita cam çıtası; kanat: ara = kasa kutusundan kanat kutusuna (dışta),
// kanat kutu eni, ic kanadın içteki bini payı, baza kapı alt profili, orta = çift kanatta iki kutu arası; kg = kg/m (kasa, kanat, baza, çıta)
const SERI = {
  c60: { d: 60, kasa: 49.2, dudak: 23.4, dz: 10, cita: 16.8, ara: 27.4, kanat: 44.2, ic: 22, kacik: 0, baza: 133, orta: 25.6, cz: 0, kg: [1.125, 1.152, 2.043, 0.53] },
  aldox: { d: 45.4, kasa: 42.5, dudak: 17, dz: 2, cita: 17, ara: 9.1, kanat: 42.5, ic: 17, kacik: 6.5, baza: 103, orta: 49.5, cz: -8, kg: [0.92, 0.92, 1.147, 0.232] },
  dar: { d: 45.4, kasa: 24.4, dudak: 17, dz: 2, cita: 17, ara: 9.1, kanat: 24.4, ic: 17, kacik: 6.5, baza: 103, orta: 31.4, cz: -8, kg: [0.598, 0.597, 1.147, 0.212] },
};
export const DOGRAMA = {
  c60sabit: { seri: 'c60', tip: 'sabit' }, c60kapi: { seri: 'c60', tip: 'kapi' }, c60dograma: { seri: 'c60', tip: 'dograma' },
  aldox: { seri: 'aldox', tip: 'dograma' }, alukapi: { seri: 'aldox', tip: 'kapi', tabla: true }, alupencere: { seri: 'dar', tip: 'pencere' },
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

/** Kemerli sabit cam: alt düz, üst daire yayı. tepe = yayın en üst kotu, sehim = yay yüksekliği, taban = alt kot. */
export function dolguKemer(Lb, tepe, sehim, M, taban = 0) {
  const g = new THREE.Group(), P = SURME.kasaInce, kh = P.h / 1000, kw = P.w / 1000, parca = [], c = Lb / 2, R = (c * c + sehim * sehim) / (2 * sehim), cy = tepe - R;
  const yay = (x, r) => cy + Math.sqrt(Math.max(0, r * r - (x - c) ** 2)), y0 = taban + kh, sh = new THREE.Shape(), N = 40, omuz = tepe - sehim;
  g.add(profilCubuk(P, [0, taban + kh / 2, 0], [Lb, taban + kh / 2, 0], M.frame));
  const t = Math.asin(Math.min(1, c / R));
  for (let i = 0; i <= N; i++) { const a = -t + (2 * t * i) / N; sh[i ? 'lineTo' : 'moveTo'](c + R * Math.sin(a), cy + R * Math.cos(a)); }
  for (let i = N; i >= 0; i--) { const a = -t + (2 * t * i) / N; sh.lineTo(c + (R - kh) * Math.sin(a), Math.max(taban, cy + (R - kh) * Math.cos(a))); }
  const ek = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: kw * 0.92, bevelEnabled: false }), M.frame); ek.position.z = -kw * 0.46; ek.castShadow = ek.receiveShadow = true; g.add(ek);
  const n = Math.max(1, Math.round(Lb / 0.95)), mw = 0.034, dik = (x, w, h) => { if (h > kh) g.add(kutu(w, h, kw * 0.92, M.frame, x, taban + h / 2, 0)); };
  if (omuz - taban > kh) { dik(kh / 2, kh, omuz - taban); dik(Lb - kh / 2, kh, omuz - taban); }
  for (let i = 1; i < n; i++) dik((Lb * i) / n, mw, yay((Lb * i) / n, R) - taban - 0.01);
  let cevre = 2 * Lb + 2 * t * R;
  for (let i = 0; i < n; i++) {
    let a = i ? (Lb * i) / n + mw / 2 : kh, b = i < n - 1 ? (Lb * (i + 1)) / n - mw / 2 : Lb - kh;
    const yr = R - kh, sinir = yr > Math.abs(y0 - cy) ? Math.sqrt(yr * yr - (y0 - cy) ** 2) : 0; if (y0 > cy) { a = Math.max(a, c - sinir); b = Math.min(b, c + sinir); }
    if (b - a < 0.05) continue;
    const p = [[a, y0], [b, y0]], K = 14; for (let k = K; k >= 0; k--) { const x = a + ((b - a) * k) / K, y = yay(x, yr); if (y > y0 + 0.003) p.push([x, y]); }
    cokgenCam(g, M, p); cevre += tepe - taban;
    parca.push({ p, tip: 'sabit', w: b - a, h: Math.max(...p.map((q) => q[1])) - y0, a: alan(p), R });
    if (M.cita) {
      const { y: cyy = 0, d: cd = 0, en } = M.cita, kisa = Math.min(yay(a, yr), yay(b, yr)) - y0;
      for (let k = 1; k <= cd; k++) { const x = a + ((b - a) * k) / (cd + 1), h = yay(x, yr) - y0; if (h > 0.05) g.add(kutu(en, h, 0.026, M.frame, x, y0 + h / 2, 0)); }
      if (kisa > 0.2) for (let k = 1; k <= cyy; k++) g.add(kutu(b - a, en, 0.026, M.frame, (a + b) / 2, y0 + (kisa * k) / (cyy + 1), 0));
    }
  }
  return { g, k: parca.length, derinlik: kw, orta: true, parca, alu: 1.3 * cevre };
}

/** Kavisli (bombeli) sabit cam: planda daire yayı. oran = bombe / açıklık (0,05–0,5), ic = içe doğru. Ölçüler C60 kasa ve çıtası. */
export function dolguKavis(Lb, H, M) {
  const { oran = 0.2, ic = false } = M.kavis || {}, S = SERI.c60, g = new THREE.Group(), parca = [], f = S.kasa / 1000, d = S.d / 1000, ct = S.cita / 1000, yon = ic ? -1 : 1;
  const s = oran * Lb, R = (Lb * Lb / 4 + s * s) / (2 * s), T = Math.asin(Math.min(1, Lb / (2 * R))), zc = R - s;
  const nk = (t, r) => [Lb / 2 + r * Math.sin(t), yon * (zc - r * Math.cos(t))];
  const ray = (r0, r1, t0, t1, y0, y1, mat) => { // yay boyunca bükülmüş çubuk
    const N = Math.max(4, Math.ceil(((t1 - t0) * R) / 0.08)), sh = new THREE.Shape(), nok = (t, r, i) => { const [x, z] = nk(t, r); sh[i ? 'lineTo' : 'moveTo'](x, -z); };
    for (let i = 0; i <= N; i++) nok(t0 + ((t1 - t0) * i) / N, r1, i);
    for (let i = N; i >= 0; i--) nok(t0 + ((t1 - t0) * i) / N, r0, 1);
    const e = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false }); e.rotateX(-Math.PI / 2); e.translate(0, y0, 0);
    const m = new THREE.Mesh(e, mat); m.castShadow = m.receiveShadow = true; g.add(m);
  };
  const dik = (t, w, dd, y0, y1, mat) => { const [x, z] = nk(t, R), m = kutu(w, y1 - y0, dd, mat, x, (y0 + y1) / 2, z); m.rotation.y = -t * yon; g.add(m); };
  const kapak = (y0, y1) => { // bombenin altını ve üstünü kapatan levha
    const sh = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const [x, z] = nk(-T + (2 * T * i) / 40, R + d / 2); sh[i ? 'lineTo' : 'moveTo'](x, -z); } sh.closePath();
    const e = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false }); e.rotateX(-Math.PI / 2); e.translate(0, y0, 0); const m = new THREE.Mesh(e, M.frame); m.castShadow = m.receiveShadow = true; g.add(m);
  };
  kapak(-0.04, 0.003); kapak(H - 0.003, H + 0.04);
  ray(R - d / 2, R + d / 2, -T, T, 0, f, M.frame); ray(R - d / 2, R + d / 2, -T, T, H - f, H, M.frame);
  const yayBoy = 2 * T * R, n = Math.max(2, Math.round(yayBoy / 1.15)), w = f / R, fit = M.fitil || M.frame;
  const ort = (i) => (i === 0 ? -T + w / 2 : i === n ? T - w / 2 : -T + (2 * T * i) / n);
  for (let i = 0; i <= n; i++) dik(ort(i), f, d, f, H - f, M.frame);
  for (let i = 0; i < n; i++) {
    const a = ort(i) + w / 2, b = ort(i + 1) - w / 2, c = ct / R, y0 = f + ct, y1 = H - f - ct, dd = d - 0.005;
    ray(R - dd / 2, R + dd / 2, a, b, f, y0, M.frame); ray(R - dd / 2, R + dd / 2, a, b, y1, H - f, M.frame);
    dik(a + c / 2, ct, dd, y0, y1, M.frame); dik(b - c / 2, ct, dd, y0, y1, M.frame);
    for (const r of [R - 0.008, R + 0.008]) { // düzgün normalli bükülmüş cam yüzeyi
      const N = Math.max(6, Math.ceil(((b - a) * R) / 0.06)), e = new THREE.PlaneGeometry(1, 1, N, 1), p = e.attributes.position, q = e.attributes.normal;
      for (let k = 0; k < p.count; k++) { const t = a + c + (b - a - 2 * c) * (p.getX(k) + 0.5), [x, z] = nk(t, r); p.setXYZ(k, x, p.getY(k) > 0 ? y1 : y0, z); q.setXYZ(k, Math.sin(t), 0, -yon * Math.cos(t)); }
      const m = new THREE.Mesh(e, M.glass); m.renderOrder = 2; g.add(m);
    }
    for (const [u, v] of [[y0, y0 + 0.006], [y1 - 0.006, y1]]) ray(R - 0.014, R + 0.014, a + c, b - c, u, v, fit);
    dik(a + c + 0.003 / R, 0.006, 0.028, y0, y1, fit); dik(b - c - 0.003 / R, 0.006, 0.028, y0, y1, fit);
    if (M.cita) { const { y = 0, d: cd = 0, en } = M.cita; for (let k = 1; k <= y; k++) { const yy = y0 + ((y1 - y0) * k) / (y + 1); ray(R - 0.013, R + 0.013, a + c, b - c, yy - en / 2, yy + en / 2, M.frame); } for (let k = 1; k <= cd; k++) dik(a + c + ((b - a - 2 * c) * k) / (cd + 1), en, 0.026, y0, y1, M.frame); }
    const gw = (b - a) * R - 0.01, gh = H - 2 * f - 0.01, xa = nk(a, R)[0], xb = nk(b, R)[0];
    parca.push({ p: [[xa, f], [xb, f], [xb, H - f], [xa, H - f]], tip: 'sabit', w: gw, h: gh, a: gw * gh, R, bombe: true });
  }
  const mt = 2 * yayBoy + (n + 1) * H, cm = 2 * n * (2 * H + (2 * yayBoy) / n);
  return { g, k: n, derinlik: d, orta: true, parca, alu: mt * S.kg[0] + (cm * S.kg[3]) / 2 };
}

/** Doğrama, kapı ve pencere: kasa + kayıtlar + sabit camlar ve içeri açılan kanatlar. */
export function dolguDograma(tur, Lb, H, M) {
  const { seri, tip, tabla } = DOGRAMA[tur], K = SERI[seri], mmM = (v) => v / 1000, g = new THREE.Group(), fit = M.fitil || M.frame, parca = [], kanatlar = [];
  const D = mmM(K.d), f = mmM(K.kasa), ct = mmM(K.cita), dud = mmM(K.dudak), dz = mmM(K.dz), kf = mmM(K.kanat), kic = mmM(K.ic), ara = mmM(K.ara), kc = mmM(K.kacik), baza = mmM(K.baza), cz = mmM(K.cz), orta = mmM(K.orta), dis = -D / 2;
  let alu = 0;
  const bar = (gr, x0, x1, y0, y1, z0, z1, mat = M.frame) => { if (x1 - x0 > 0.0005 && y1 - y0 > 0.0005) gr.add(kutu(x1 - x0, y1 - y0, z1 - z0, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); };
  // dikdörtgen çevresinde halka: dıştan a, içe b kalınlığında [sol, sağ, alt, üst]
  const halka = (gr, [x0, x1, y0, y1], [l, r, a, u], z0, z1, mat) => { bar(gr, x0, x0 + l, y0, y1, z0, z1, mat); bar(gr, x1 - r, x1, y0, y1, z0, z1, mat); bar(gr, x0 + l, x1 - r, y0, y0 + a, z0, z1, mat); bar(gr, x0 + l, x1 - r, y1 - u, y1, z0, z1, mat); };
  const daralt = ([x0, x1, y0, y1], l, r = l, a = l, u = l) => [x0 + l, x1 - r, y0 + a, y1 - u];
  // cam yuvası: C60'ta iki yandan çıta, 45'lik seride dışta kasanın bini, içte çıta
  const cam = (gr, R) => {
    const [x0, x1, y0, y1] = R, w = x1 - x0, h = y1 - y0; if (w < 0.06 || h < 0.06) return null;
    const t = [ct, ct, ct, ct], S = daralt(R, ct), [a, b, c, e] = S, ww = b - a, hh = e - c, mx = (a + b) / 2, my = (c + e) / 2;
    if (K.cz) { halka(gr, R, t, dis, dis + 0.004); halka(gr, R, t, cz + 0.013, D / 2 - 0.0015); } else { halka(gr, R, t, dis + 0.0015, -0.0125); halka(gr, R, t, 0.0125, D / 2 - 0.0015); }
    halka(gr, S, [0.005, 0.005, 0.005, 0.005], cz - 0.014, cz + 0.014, fit);
    gr.add(yuz(ww, hh, M.glass, mx, my, cz - 0.008), yuz(ww, hh, M.glass, mx, my, cz + 0.008));
    if (M.cita) { const { y = 0, d = 0, en } = M.cita; for (let i = 1; i <= y; i++) gr.add(kutu(ww, en, 0.026, M.frame, mx, c + (hh * i) / (y + 1), cz)); for (let i = 1; i <= d; i++) gr.add(kutu(en, hh, 0.026, M.frame, a + (ww * i) / (d + 1), my, cz)); }
    alu += 2 * (w + h) * K.kg[3];
    return { w: w - 0.01, h: h - 0.01 }; // cam yuvada her yandan 5 mm boşlukla durur
  };
  const kasa = (x0, x1, y0, y1) => { bar(g, x0, x1, y0, y1, dis, D / 2); alu += Math.max(x1 - x0, y1 - y0) * K.kg[0]; };
  // dikey bölümler: [genişlik, tür]
  let sutun;
  // kapı seçenekleri: kanat oto|tek|cift, yon = menteşe tarafı (sol|sag), acilis ic|dis, h = kapı yüksekliği (üstü sabit doğrama)
  const KP = tip === 'kapi' ? { kanat: 'oto', yon: 'sol', acilis: 'ic', h: 2.2, ...(M.kapi || {}) } : null;
  if (tip === 'kapi' && KP.kanat === 'tek') {
    if (Lb <= 1.3) sutun = [[Lb, 'kapi']];
    else { const kw = 1.0, yan = Lb - kw, n = Math.max(1, Math.round(yan / 2 / 1.1)); sutun = [...Array(n).fill([yan / 2 / n, 'sabit']), [kw, 'kapi'], ...Array(n).fill([yan / 2 / n, 'sabit'])]; }
  } else if (tip === 'kapi' && KP.kanat === 'cift') {
    if (Lb <= 2.4) sutun = [[Lb / 2, 'kapi'], [Lb / 2, 'kapi']];
    else { const yan = (Lb - 1.9) / 2, n = Math.max(1, Math.round(yan / 1.1)); sutun = [...Array(n).fill([yan / n, 'sabit']), [0.95, 'kapi'], [0.95, 'kapi'], ...Array(n).fill([yan / n, 'sabit'])]; }
  } else if (tip === 'kapi') {
    if (Lb <= 1.3) sutun = [[Lb, 'kapi']];
    else if (Lb <= 2.4) sutun = [[Lb / 2, 'kapi'], [Lb / 2, 'kapi']];
    else { const yan = (Lb - 1.9) / 2, n = Math.max(1, Math.round(yan / 1.1)); sutun = [...Array(n).fill([yan / n, 'sabit']), [0.95, 'kapi'], [0.95, 'kapi'], ...Array(n).fill([yan / n, 'sabit'])]; }
  } else {
    const n = Math.max(1, Math.round(Lb / (tip === 'sabit' ? 1.1 : 0.9)));
    sutun = Array.from({ length: n }, (_, i) => [Lb / n, tip !== 'sabit' && i % 2 === 0 ? 'kanat' : 'sabit']);
  }
  // yatay kayıt: kapıda 2,2 m üstü sabit; yüksek pencerede altı 90 cm sabit; çok yüksek doğramada üstü sabit
  const kayit = tip === 'kapi' ? (H > KP.h + 0.12 ? [Math.max(1.8, KP.h)] : []) /* kapı boyu cepheden kısaysa üstü sabit doğrama */ : tip === 'pencere' ? (H > 1.75 ? [0.9, ...(H > 2.6 ? [2.2] : [])] : []) : H > 2.6 ? [tip === 'sabit' ? H / 2 : 2.2] : [];
  const hareketli = tip === 'pencere' && H > 1.75 ? 1 : 0, ys = [0, ...kayit, H];
  const altK = (x0, x1) => kasa(x0, x1, 0, f);
  kasa(0, Lb, H - f, H); kasa(0, f, 0, H - f); kasa(Lb - f, Lb, 0, H - f);
  for (const y of kayit) kasa(f, Lb - f, y - f / 2, y + f / 2);
  let x = 0, sira = 0;
  sutun.forEach(([w, tur_], s) => {
    const ikinci = tur_ === 'kapi' && sutun[s - 1]?.[1] === 'kapi', cift = tur_ === 'kapi' && (ikinci || sutun[s + 1]?.[1] === 'kapi'), son = s === sutun.length - 1;
    if (s) { const y0 = ikinci ? (kayit.length ? kayit[0] + f / 2 : H) : 0; if (H - f - y0 > 0.05) kasa(x - f / 2, x + f / 2, y0, H - f); }
    for (let r = 1; r < ys.length; r++) {
      const kan = tur_ !== 'sabit' && r - 1 === hareketli, kapi = kan && tur_ === 'kapi', sonR = r === ys.length - 1;
      const R = [x + (s ? f / 2 : f), x + w - (son ? f : f / 2), r > 1 ? ys[r - 1] + f / 2 : kapi ? 0 : f, sonR ? H - f : ys[r] - f / 2];
      if (kapi && cift) R[ikinci ? 0 : 1] = x + (ikinci ? 0 : w);
      if (r === 1 && !kapi) altK(R[0], R[1]);
      const [x0, x1, y0, y1] = R, pk = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      if (!kan) { const o = cam(g, R); if (o) parca.push({ p: pk, tip: 'sabit', ...o }); continue; }
      const sol = cift ? !ikinci : kapi ? KP.yon !== 'sag' : sira++ % 2 === 0, oL = cift && ikinci, oR = cift && !ikinci;
      // kasanın dıştaki bini (kanat buna dayanır); çift kanatta orta bini ikinci kanattadır
      halka(g, R, [oL ? 0 : dud, oR ? 0 : dud, kapi ? 0 : dud, dud], dis, dis + dz); alu += (K.d === 60 ? 0.48 : 0) * 2 * (x1 - x0 + y1 - y0);
      const kg = new THREE.Group(), icG = new THREE.Group(), Kk = [x0 + (oL ? orta / 2 : ara), x1 - (oR ? orta / 2 : ara), y0 + (kapi ? 0.01 : ara), y1 - ara]; // kanat kutusunun dış çizgisi
      const mx = sol ? Kk[0] - (oL ? 0 : kic) : Kk[1] + (oR ? 0 : kic), kay = (v) => v - mx, Y = (v) => v - y0;
      const KR = [kay(Kk[0]), kay(Kk[1]), Y(Kk[2]), Y(Kk[3])], alt = kapi ? baza : kf;
      halka(icG, KR, [kf, kf, alt, kf], dis, D / 2);
      const bi = 0.0016 + (K.kacik ? 0 : 0.0084); // içteki bini
      halka(icG, daralt(KR, oL ? 0 : -kic, -kic, kapi ? 0 : -kic, -kic), [oL ? 0 : kic, oR && orta < 0.03 ? orta : kic, kapi ? 0 : kic, kic], D / 2 - bi, D / 2);
      if (oL) { bar(icG, KR[0] - dud, KR[0], KR[2], KR[3], dis, dis + dz); if (orta > 0.03) bar(icG, KR[0] - orta / 2 - kf / 2, KR[0], KR[2], KR[3], dis - 0.0015, D / 2 - 0.012); }
      alu += (2 * (KR[3] - KR[2]) + KR[1] - KR[0]) * K.kg[1] + (KR[1] - KR[0]) * K.kg[kapi ? 2 : 1];
      let C = daralt(KR, kf, kf, alt, kf);
      const kh = KR[3] - KR[2];
      if (tabla && kh > 1.6) { // orta kayıt altı dolu tabla
        bar(icG, C[0], C[1], 0.95 - kf / 2, 0.95 + kf / 2, dis, D / 2); halka(icG, [C[0], C[1], C[2], 0.95 - kf / 2], [ct, ct, ct, ct], cz + 0.013, D / 2 - 0.0015);
        bar(icG, C[0], C[1], C[2], 0.95 - kf / 2, cz - 0.01, cz + 0.01); alu += (C[1] - C[0]) * K.kg[1]; C = [C[0], C[1], 0.95 + kf / 2, C[3]];
      }
      const o = cam(icG, C) || { w: 0.1, h: 0.1 };
      const ky = kapi ? Math.min(1.02, kh * 0.5) : kh * 0.5, kx = sol ? KR[1] - kf / 2 : KR[0] + kf / 2, kol = M.fitil || M.frame; // kol
      for (const z of [1, -1]) { const zz = z * (D / 2); icG.add(kutu(0.028, kapi ? 0.2 : 0.07, 0.012, kol, kx, ky, zz + z * 0.006), kutu(0.12, 0.02, 0.02, kol, kx + (sol ? -0.05 : 0.05), ky + 0.02, zz + z * 0.04)); if (!kapi) break; }
      for (const q of kapi ? [0.12, 0.5, 0.9] : [0.15, 0.85]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.075, 12), M.frame); m.position.set(sol ? 0.002 : -0.002, kh * q, D / 2 + 0.007); icG.add(m); } // menteşe
      const disa = kapi && KP.acilis === 'dis'; icG.position.z = disa ? D / 2 : -D / 2; kg.add(icG); kg.position.set(mx, y0, disa ? -D / 2 - kc : D / 2 + kc); g.add(kg); kanatlar.push([kg, (sol ? -1 : 1) * (disa ? -1 : 1)]); // menteşe ekseni iç (dışa açılanda dış) yüzde
      parca.push({ p: pk, tip: tur_, sol, ...o });
    }
    x += w;
  });
  const upd = kanatlar.length ? (t) => kanatlar.forEach(([kg, y]) => { kg.rotation.y = y * t * 1.45; }) : null;
  upd?.(0);
  return { g, k: parca.length, upd, derinlik: D, orta: true, parca, alu };
}
