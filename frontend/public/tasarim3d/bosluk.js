// Duvar boşluğu (kapı, pencere, geniş açıklık): serbest duvarda, modülün "Mevcut duvar" cephesinde ve bina cephesinde.
// Boşluk: { u, en, alt, h, h2?, kemer?, dolgu, cita? } — kemer = üst yayın yüksekliği (h tepe kotudur); u duvarın yerel başlangıcından, h baş ucun, h2 (varsa) öbür ucun yüksekliği.
import * as THREE from 'three';

export const BOSLUK_DOLGU = ['bos', 'sabit', 'surme', 'giyotin', 'katlanir', 'kavis', 'zip', 'c60sabit', 'c60kapi', 'c60dograma', 'aldox', 'alukapi', 'alupencere'];
const YUZLER = ['on', 'arka', 'sol', 'sag'];
const sayi = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(Math.max(a, b), Math.max(a, v)) : d; };

/** Kapı seçenekleri: kanat oto|tek|cift, yon sol|sag (menteşe), acilis ic|dis, h kapı yüksekliği (m). */
export function kapiNorm(k) {
  if (!k || typeof k !== 'object') return null;
  const v = { kanat: ['tek', 'cift'].includes(k.kanat) ? k.kanat : 'oto', yon: k.yon === 'sag' ? 'sag' : 'sol', acilis: k.acilis === 'dis' ? 'dis' : 'ic', h: sayi(k.h, 1.8, 3.2, 2.2) };
  return v.kanat === 'oto' && v.yon === 'sol' && v.acilis === 'ic' && v.h === 2.2 ? null : v;
}
export function boslukNorm(L, boy, H) {
  return (Array.isArray(L) ? L : []).slice(0, 12).filter((b) => b && typeof b === 'object').map((b) => {
    const y = { en: sayi(b.en, 0.4, boy, 1.5) };
    y.u = sayi(b.u, 0, Math.max(0, boy - y.en), 0);
    y.alt = sayi(b.alt, 0, Math.max(0, H - 0.4), 0);
    y.dolgu = BOSLUK_DOLGU.includes(b.dolgu) ? b.dolgu : 'bos';
    const egik = b.h2 != null && Number.isFinite(+b.h2) && Math.abs(b.h2 - b.h) > 0.004, en = egik && ['bos', 'sabit'].includes(y.dolgu) ? 0 : 0.4, ust = H - y.alt; // sabit camda bir uç sıfıra inebilir: üçgen
    y.h = sayi(b.h, en, ust, Math.min(2.2, ust));
    if (egik) { y.h2 = sayi(b.h2, en, ust, y.h); if (Math.max(y.h, y.h2) < 0.4) y.h = 0.4; if (Math.abs(y.h2 - y.h) < 0.004) delete y.h2; }
    if (!y.h2 && !egik && +b.kemer > 0.02) y.kemer = sayi(b.kemer, 0.05, Math.min(y.en / 2, y.h - (['bos', 'sabit'].includes(y.dolgu) ? 0.02 : 0.4)), 0.3);
    const c = b.cita; if (c && typeof c === 'object') { const a = Math.round(sayi(c.y, 0, 6, 0)), d = Math.round(sayi(c.d, 0, 6, 0)); if (a || d) y.cita = { y: a, d, en: sayi(c.en, 0.01, 0.08, 0.03) }; }
    const kp = kapiNorm(b.kapi); if (kp) y.kapi = kp;
    return y;
  });
}
export function yuzluNorm(o, boylar, H) { // { arka: [...] } biçimi
  const y = {};
  for (const k of YUZLER) { const L = boslukNorm(o?.[k], boylar[k], H[k]); if (L.length) y[k] = L; }
  return Object.keys(y).length ? y : null;
}
const kemerY = (b, x) => { const c = b.en / 2, R = (c * c + b.kemer * b.kemer) / (2 * b.kemer); return b.alt + b.h - R + Math.sqrt(Math.max(0, R * R - (x - c) ** 2)); };
export const ustYuk = (b, x) => b.kemer ? kemerY(b, Math.min(b.en, Math.max(0, x))) : b.alt + b.h + (((b.h2 ?? b.h) - b.h) * x) / b.en; // boşluğun x noktasında üst kotu
/** Üst üste binen iki boşluk var mı? */
export const cakisma = (L) => L.some((a, i) => L.some((b, j) => j > i && a.u < b.u + b.en - 0.005 && b.u < a.u + a.en - 0.005 && a.alt < b.alt + Math.max(b.h, b.h2 ?? 0) - 0.005 && b.alt < a.alt + Math.max(a.h, a.h2 ?? 0) - 0.005));
/** Yeni boşluk için boş yer; yoksa null. */
export function yerBul(L, boy, en, alt, h) {
  for (let u = Math.max(0, (boy - en) / 2), k = 0; k < 200; k++) {
    const v = k ? ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1) + u : u;
    if (v < 0.05 || v + en > boy - 0.05) continue;
    if (!cakisma([...L, { u: v - 0.1, en: en + 0.2, alt, h }])) return Math.round(v * 100) / 100;
  }
  return null;
}

/** Boşlukları düşülmüş duvar: yerel x a..b, y 0..H, z z0..z1. */
export function delikliDuvar(a, b, H, z0, z1, L, mat) {
  const g = new THREE.Group(), kes = new Set([a, b]);
  for (const o of L) for (const x of [o.u, o.u + o.en]) if (x > a + 1e-4 && x < b - 1e-4) kes.add(x);
  for (const o of L) if (o.kemer) for (let i = 1; i < 28; i++) { const x = o.u + (o.en / 2) * (1 - Math.cos((Math.PI * i) / 28)); if (x > a && x < b) kes.add(x); }
  const xs = [...kes].sort((p, q) => p - q);
  const parca = (x0, x1, l0, l1, h0, h1) => { // alt kot l, üst kot h (iki uçta)
    if (Math.max(h0 - l0, h1 - l1) < 0.004) return;
    let m;
    if (Math.abs(l0 - l1) < 1e-4 && Math.abs(h0 - h1) < 1e-4) { m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h0 - l0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (l0 + h0) / 2, (z0 + z1) / 2); }
    else { m = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([[x0, l0], [x1, l1], [x1, Math.max(h1, l1)], [x0, Math.max(h0, l0)]].map((p) => new THREE.Vector2(...p))), { depth: z1 - z0, bevelEnabled: false }), mat); m.position.z = z0; }
    m.castShadow = m.receiveShadow = true; g.add(m);
  };
  for (let i = 1; i < xs.length; i++) {
    const x0 = xs[i - 1], x1 = xs[i], xm = (x0 + x1) / 2; if (x1 - x0 < 1e-4) continue;
    let l0 = 0, l1 = 0;
    for (const o of L.filter((o) => o.u < xm && o.u + o.en > xm).sort((p, q) => p.alt - q.alt)) {
      parca(x0, x1, l0, l1, Math.max(l0, o.alt), Math.max(l1, o.alt));
      l0 = Math.max(l0, Math.min(H, ustYuk(o, x0 - o.u))); l1 = Math.max(l1, Math.min(H, ustYuk(o, x1 - o.u)));
    }
    parca(x0, x1, l0, l1, H, H);
  }
  return g;
}
