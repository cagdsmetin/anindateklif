// Zemin, duvar ve çevre dokuları: hepsi sayfada çizilir (indirme yok). Dünya ölçüsünde döşenir:
// 60 santimlik seramik her modelde gerçekten 60 santim görünür.
import * as THREE from 'three';

// ad, m: dokunun kapladığı uzunluk (metre), r: pürüz, ciz: 2B çizim
const tuval = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
function rastgele(t) { let a = t; return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const renk = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const leke = (x, n, R, adet, renkler, boy) => { for (let i = 0; i < adet; i++) { const r = boy * (0.4 + R()), a = R() * n, b = R() * n, k = renkler[(R() * renkler.length) | 0]; for (const u of [-n, 0, n]) for (const v of [-n, 0, n]) { if (a + u + r < 0 || a + u - r > n || b + v + r < 0 || b + v - r > n) continue; const g = x.createRadialGradient(a + u, b + v, 0, a + u, b + v, r); g.addColorStop(0, `rgba(${k},.3)`); g.addColorStop(1, `rgba(${k},0)`); x.fillStyle = g; x.fillRect(a + u - r, b + v - r, 2 * r, 2 * r); } } };
const kum = (x, n, R, adet, a0, a1, o) => { for (let i = 0; i < adet; i++) { const g = a0 + R() * (a1 - a0); x.fillStyle = renk(g, g - 3, g - 9, o); x.fillRect(R() * n, R() * n, 1.4, 1.4); } };

function tahta(x, n, R, adet, taban, derz, dik) { // yan yana tahtalar; dik: duvarda dikey
  const w = n / adet; x.save(); if (!dik) { x.translate(n, 0); x.rotate(Math.PI / 2); }
  for (let i = 0; i < adet; i++) {
    const k = 0.82 + R() * 0.34, ek = R() * n, t = taban.map((c) => Math.min(255, c * k));
    for (const [y0, y1, f] of [[0, ek, 1], [ek, n, 0.93 + R() * 0.12]]) {
      x.save(); x.beginPath(); x.rect(i * w, y0, w, y1 - y0); x.clip();
      x.fillStyle = renk(t[0] * f, t[1] * f, t[2] * f); x.fillRect(i * w, y0, w, y1 - y0);
      for (let j = 0; j < 26; j++) { const a = i * w + R() * w, s = (R() - 0.5) * w * 0.25; x.strokeStyle = R() < 0.5 ? 'rgba(40,22,8,.16)' : 'rgba(255,225,185,.1)'; x.lineWidth = 0.6 + R() * 1.6; x.beginPath(); x.moveTo(a, y0); x.bezierCurveTo(a + s, y0 + (y1 - y0) / 3, a - s, y0 + (2 * (y1 - y0)) / 3, a, y1); x.stroke(); }
      x.restore();
    }
    x.fillStyle = derz; x.fillRect(i * w, 0, Math.max(2, n * 0.004), n); if (!dik || R() < 0.5) x.fillRect(i * w, ek - 1, w, 2.5);
  }
  x.restore();
}
function orme(x, n, R, sut, sat, renkler, derz, d, leker = 0.12) { // yarım kaydırmalı örgü (tuğla, kesme taş)
  x.fillStyle = derz; x.fillRect(0, 0, n, n); const w = n / sut, h = n / sat;
  for (let j = 0; j < sat; j++) for (let i = 0; i < sut; i++) {
    const t = renkler[(R() * renkler.length) | 0], k = 1 - leker + R() * leker * 2, c = renk(t[0] * k, t[1] * k, t[2] * k), kay = j % 2 ? w / 2 : 0;
    const b = []; for (let q = 0; q < 12; q++) b.push([R(), R(), R(), R()]);
    for (const u of i === sut - 1 && kay ? [0, -n] : [0]) {
      const a = i * w + kay + u + d / 2, y = j * h + d / 2; x.fillStyle = c; x.beginPath(); x.roundRect(a, y, w - d, h - d, d * 0.6); x.fill();
      x.save(); x.clip(); for (const [p, q, r, s] of b) { x.fillStyle = s < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.07)'; x.beginPath(); x.ellipse(a + p * w, y + q * h, w * 0.18 * (0.3 + r), h * 0.2 * (0.3 + s), p * 3, 0, 7); x.fill(); }
      x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(a, y, w, 2); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(a, y + h - d - 2, w, 2); x.restore();
    }
  }
}
function karo(x, n, R, adet, taban, derz, damar) {
  const w = n / adet; for (let j = 0; j < adet; j++) for (let i = 0; i < adet; i++) {
    const k = 0.965 + R() * 0.06; x.save(); x.beginPath(); x.rect(i * w, j * w, w, w); x.clip(); x.fillStyle = renk(taban[0] * k, taban[1] * k, taban[2] * k); x.fillRect(i * w, j * w, w, w);
    for (let q = 0; q < damar; q++) { let a = i * w + R() * w, b = j * w + R() * w; x.strokeStyle = R() < 0.6 ? 'rgba(90,86,80,.13)' : 'rgba(255,255,255,.22)'; x.lineWidth = 0.6 + R() * 2; x.beginPath(); x.moveTo(a, b); for (let s = 0; s < 6; s++) x.lineTo(a += (R() - 0.3) * w * 0.28, b += (R() - 0.4) * w * 0.28); x.stroke(); }
    x.restore();
  }
  x.fillStyle = derz; for (let i = 0; i < adet; i++) { x.fillRect(i * w, 0, 3, n); x.fillRect(0, i * w, n, 3); }
}
const beton = (x, n, R) => { x.fillStyle = '#a9a7a2'; x.fillRect(0, 0, n, n); leke(x, n, R, 110, ['140,138,133', '188,186,181', '156,153,147'], n * 0.16); kum(x, n, R, 30000, 110, 215, 0.2); };
const CAKIL = [[176, 168, 154], [142, 136, 126], [205, 198, 186], [120, 114, 106], [188, 170, 146]];

export const DOSEMELER = {
  duz: { ad: 'Düz açık beton' },
  deck: { ad: 'Ahşap deck', m: 1.68, r: 0.72, ciz: (x, n, R) => tahta(x, n, R, 12, [150, 104, 66], '#2a1a0e') },
  deckGri: { ad: 'Gri kompozit deck', m: 1.68, r: 0.78, ciz: (x, n, R) => tahta(x, n, R, 12, [124, 120, 114], '#232221') },
  seramik: { ad: 'Seramik 60×60', m: 2.4, r: 0.38, ciz: (x, n, R) => karo(x, n, R, 4, [214, 208, 198], '#9b958b', 5) },
  mermer: { ad: 'Mermer görünümlü', m: 2.4, r: 0.2, ciz: (x, n, R) => karo(x, n, R, 2, [232, 229, 224], '#bdb8b0', 16) },
  tas: { ad: 'Traverten taş', m: 2.4, r: 0.85, ciz: (x, n, R) => orme(x, n, R, 4, 6, [[206, 188, 158], [192, 172, 142], [216, 201, 174]], '#8f8067', 7) },
  beton: { ad: 'Cilalı beton', m: 3, r: 0.45, ciz: beton },
};
export const DUVARLAR = {
  duz: { ad: 'Düz boya' },
  siva: { ad: 'Beyaz dokulu sıva', m: 1.6, r: 0.97, ciz: (x, n, R) => { x.fillStyle = '#e9e6df'; x.fillRect(0, 0, n, n); leke(x, n, R, 160, ['221,217,209', '244,242,236'], n * 0.06); kum(x, n, R, 42000, 170, 255, 0.24); } },
  tugla: { ad: 'Kırmızı tuğla', m: 1.76, r: 0.9, ciz: (x, n, R) => orme(x, n, R, 8, 24, [[158, 78, 56], [143, 66, 48], [172, 92, 66], [128, 62, 50]], '#b9ada0', 5, 0.14) },
  tuglaBeyaz: { ad: 'Beyaz tuğla', m: 1.76, r: 0.88, ciz: (x, n, R) => orme(x, n, R, 8, 24, [[226, 222, 214], [214, 209, 200], [234, 231, 225]], '#b3ada4', 5, 0.05) },
  tas: { ad: 'Taş kaplama', m: 2, r: 0.93, ciz: (x, n, R) => orme(x, n, R, 5, 13, [[158, 146, 128], [132, 122, 108], [178, 164, 142], [114, 106, 96], [168, 148, 118]], '#5e564b', 5, 0.16) },
  ahsap: { ad: 'Ahşap lambri', m: 1.6, r: 0.7, ciz: (x, n, R) => tahta(x, n, R, 14, [158, 106, 64], '#2b190c', true) },
  beton: { ad: 'Brüt beton', m: 3, r: 0.85, ciz: (x, n, R) => { beton(x, n, R); x.fillStyle = 'rgba(60,58,54,.35)'; x.fillRect(0, 0, n, 3); x.fillRect(0, 0, 3, n); for (const a of [0.25, 0.75]) for (const b of [0.25, 0.75]) { x.beginPath(); x.arc(a * n, b * n, n * 0.006, 0, 7); x.fill(); } } },
};
export const YERLER = {
  duz: { ad: 'Koyu stüdyo' },
  cim: { ad: 'Çim', m: 4, r: 1, ciz: (x, n, R) => { x.fillStyle = '#5d7a3a'; x.fillRect(0, 0, n, n); leke(x, n, R, 90, ['78,104,46', '112,138,64'], n * 0.12); for (let i = 0; i < 90000; i++) { const g = 70 + R() * 95; x.fillStyle = renk(g * 0.75, g, g * 0.45, 0.4); x.fillRect(R() * n, R() * n, 1.1, 3 + R() * 3); } } },
  cakil: { ad: 'Çakıl', m: 1.4, r: 0.95, ciz: (x, n, R) => { x.fillStyle = '#6f685d'; x.fillRect(0, 0, n, n); for (let i = 0; i < 5200; i++) { const t = CAKIL[(R() * 5) | 0], a = R() * n, b = R() * n, r = 5 + R() * 9, e = 0.6 + R() * 0.4, d = R() * 3, k = 0.85 + R() * 0.3; for (const u of [-n, 0, n]) for (const v of [-n, 0, n]) { if (a + u < -20 || a + u > n + 20 || b + v < -20 || b + v > n + 20) continue; x.fillStyle = 'rgba(30,26,20,.35)'; x.beginPath(); x.ellipse(a + u + 1.5, b + v + 2, r, r * e, d, 0, 7); x.fill(); x.fillStyle = renk(t[0] * k, t[1] * k, t[2] * k); x.beginPath(); x.ellipse(a + u, b + v, r, r * e, d, 0, 7); x.fill(); } } } },
  parke: { ad: 'Kilit parke taşı', m: 1.6, r: 0.93, ciz: (x, n, R) => orme(x, n, R, 8, 16, [[150, 146, 139], [136, 132, 126], [162, 157, 149], [142, 128, 116]], '#6b665e', 6) },
  beton: { ad: 'Beton', m: 4, r: 0.92, ciz: beton },
};

const hazir = new Map(); // çizilen tuvaller
const ham = (t, k, v) => { const a = `${t}.${k}`; if (!hazir.has(a)) { const n = 1024, c = tuval(n); let h = 7; for (const s of a) h = (h * 31 + s.charCodeAt(0)) | 0; v.ciz(c.getContext('2d'), n, rastgele(h)); hazir.set(a, { c }); } return hazir.get(a); };
function dokuAl(t, k, v) {
  const h = ham(t, k, v);
  if (!h.t) { h.t = new THREE.CanvasTexture(h.c); h.t.colorSpace = THREE.SRGBColorSpace; h.t.wrapS = h.t.wrapT = THREE.RepeatWrapping; h.t.anisotropy = 8; }
  return h.t;
}
/** Seçim düğmesindeki küçük örnek; doku ancak düğme görününce çizilir (telefonda açılış yavaşlamasın). */
const gozcu = new IntersectionObserver((L) => L.forEach((e) => { if (e.isIntersecting) { gozcu.unobserve(e.target); sira.push(e.target.ciz); if (sira.length === 1) setTimeout(sonraki, 0); } }));
const sira = [], sonraki = () => { sira[0]?.(); sira.shift(); if (sira.length) setTimeout(sonraki, 0); };
export function ornek(t, k, v, duz) {
  const c = tuval(112); c.height = 64; const x = c.getContext('2d'); x.fillStyle = duz; x.fillRect(0, 0, 112, 64);
  if (v.ciz) { c.ciz = () => { const g = Math.min(1024, (1.1 / v.m) * 1024); x.drawImage(ham(t, k, v).c, 0, 0, g, (g * 64) / 112, 0, 0, 112, 64); }; gozcu.observe(c); }
  return c;
}

// Malzemeye dünya ölçüsünde doku ekler: yatay yüz x-z, dikey yüz kendi yönünde okunur.
export function dokuluYap(m) {
  const u = { dkT: { value: null }, dkM: { value: 1 }, dkV: { value: 0 } };
  m.userData.dk = u; m.userData.r0 = m.roughness; m.userData.c0 = m.color.clone();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vDk,vDkN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvDk=(modelMatrix*vec4(transformed,1.)).xyz; vDkN=mat3(modelMatrix)*normal;');
    s.fragmentShader = 'varying vec3 vDk,vDkN; uniform sampler2D dkT; uniform float dkM,dkV;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      if(dkV>.5){ vec3 n=normalize(vDkN); vec2 d=abs(n.y)>.6?vec2(vDk.x,vDk.z):vec2(dot(vDk.xz,normalize(vec2(-n.z,n.x)+1e-6)),-vDk.y); diffuseColor.rgb*=texture2D(dkT,d/dkM).rgb; }`);
  };
  m.customProgramCacheKey = () => 'dokulu';
  return m;
}
export function dokuSec(m, t, L, k) {
  const v = L[k], u = m.userData.dk, var_ = !!v?.ciz;
  u.dkV.value = var_ ? 1 : 0; if (var_) { u.dkT.value = dokuAl(t, k, v); u.dkM.value = v.m; }
  m.color.copy(var_ ? BEYAZ : m.userData.c0); m.roughness = var_ ? v.r : m.userData.r0;
}
const BEYAZ = new THREE.Color('#fff');
/** Geniş çevre zemini kendi dokusuyla: UV daireye göre tekrarlanır */
export function yerDokusu(k, cap) {
  const v = YERLER[k]; if (!v?.ciz) return null;
  const t = dokuAl('yer', k, v); t.repeat.set(cap / v.m, cap / v.m); return t;
}
