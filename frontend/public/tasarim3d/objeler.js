// Plana eklenen çevre objeleri: sade, az çokgenli, ölçek hissi veren mobilya, bitki, insan ve araç.
// Yerel koordinat: zemin y = 0, merkez (0,0), ön yüz -z yönüne bakar. en × derinlik plan izi (metre).
import * as THREE from 'three';
import { kendiYap } from './kendimodel.js';

export const OBJELER = {
  masa: { ad: 'Yemek masası', en: 1.9, derinlik: 1.9, sekil: 'daire' },
  kanepe: { ad: 'Oturma grubu', en: 2.3, derinlik: 1.7, sekil: 'kutu' },
  sezlong: { ad: 'Şezlong', en: 0.7, derinlik: 1.95, sekil: 'kutu' },
  semsiye: { ad: 'Şemsiye', en: 2.8, derinlik: 2.8, sekil: 'daire' },
  saksi: { ad: 'Saksı bitki', en: 0.7, derinlik: 0.7, sekil: 'daire' },
  agac: { ad: 'Ağaç', en: 3.2, derinlik: 3.2, sekil: 'daire' },
  insan: { ad: 'İnsan', en: 0.55, derinlik: 0.35, sekil: 'daire' },
  araba: { ad: 'Araba', en: 1.85, derinlik: 4.5, sekil: 'kutu' },
  jakuzi: { ad: 'Jakuzi', en: 2.2, derinlik: 2.2, sekil: 'kutu' },
  havuz: { ad: 'Havuz', en: 4, derinlik: 8, sekil: 'kutu' },
};

/** Objenin adı, plan ölçüsü ve biçimi (yüklenen modelde objenin kendi ölçüsü). */
export const objeBilgi = (o) => (o.tip === 'model' ? { ad: o.ad || 'Kendi modelim', en: o.en, derinlik: o.derinlik, sekil: 'kutu' } : OBJELER[o.tip]);

const mt = (renk, r = 0.7, m = 0, ek = {}) => new THREE.MeshStandardMaterial({ color: renk, roughness: r, metalness: m, ...ek });
const MT = {
  ahsap: mt('#8a6a4a', 0.75), kumas: mt('#e6e0d4', 0.95), minder: mt('#cfc6b4', 0.95), metal: mt('#2b2f33', 0.45, 0.6),
  yaprak: mt('#5d7d43', 0.9), yaprak2: mt('#4b6a36', 0.9), govde: mt('#5a4632', 0.9), saksi: mt('#b2714d', 0.8),
  insan: mt('#a3abb0', 0.6), boya: mt('#566676', 0.35, 0.5), cam: mt('#1d2428', 0.15, 0.4), lastik: mt('#18191a', 0.9),
  su: mt('#5aa8c4', 0.1, 0, { transparent: true, opacity: 0.85 }), beyaz: mt('#eef0ef', 0.5),
  tas: mt('#d9d3c7', 0.85), havuzIc: mt('#1f6f8f', 0.6), havuzSu: mt('#4fb3d6', 0.04, 0.05, { transparent: true, opacity: 0.72 }),
};

function k(g, w, h, d, m, x, y, z) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
function sil(g, r1, r2, h, m, x, y, z, n = 16) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
function top(g, r, m, x, y, z, d = 1, sy = 1) {
  const o = new THREE.Mesh(new THREE.IcosahedronGeometry(r, d), m); o.position.set(x, y, z); o.scale.y = sy; o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
function sandalye(g, x, z, a) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = a; g.add(s);
  k(s, 0.46, 0.05, 0.46, MT.ahsap, 0, 0.45, 0);
  k(s, 0.46, 0.45, 0.04, MT.ahsap, 0, 0.7, 0.21);
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k(s, 0.035, 0.45, 0.035, MT.metal, i * 0.2, 0.225, j * 0.2);
}

const YAP = {
  masa(g) {
    sil(g, 0.55, 0.55, 0.04, MT.ahsap, 0, 0.74, 0, 28);
    sil(g, 0.04, 0.04, 0.72, MT.metal, 0, 0.36, 0, 8);
    sil(g, 0.25, 0.25, 0.02, MT.metal, 0, 0.01, 0, 16);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; sandalye(g, Math.sin(a) * 0.72, Math.cos(a) * 0.72, a); }
  },
  kanepe(g) {
    k(g, 2.1, 0.42, 0.85, MT.minder, 0, 0.21, 0.35);
    k(g, 2.1, 0.4, 0.18, MT.minder, 0, 0.6, 0.69);
    for (const x of [-1, 1]) k(g, 0.16, 0.28, 0.85, MT.minder, x * 0.97, 0.55, 0.35);
    for (const x of [-0.68, 0, 0.68]) k(g, 0.64, 0.1, 0.62, MT.kumas, x, 0.47, 0.32);
    k(g, 1.0, 0.06, 0.55, MT.ahsap, 0, 0.38, -0.5);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k(g, 0.04, 0.35, 0.04, MT.metal, i * 0.45, 0.175, -0.5 + j * 0.23);
  },
  sezlong(g) {
    k(g, 0.62, 0.08, 1.35, MT.minder, 0, 0.36, -0.25);
    const s = k(g, 0.62, 0.08, 0.7, MT.minder, 0, 0.62, 0.68); s.rotation.x = -0.75;
    k(g, 0.66, 0.04, 1.9, MT.ahsap, 0, 0.3, 0);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k(g, 0.05, 0.28, 0.05, MT.ahsap, i * 0.28, 0.14, j * 0.85);
  },
  semsiye(g) {
    sil(g, 0.025, 0.025, 2.5, MT.metal, 0, 1.25, 0, 8);
    sil(g, 0.32, 0.32, 0.08, MT.metal, 0, 0.04, 0, 16);
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.45, 8, 1, true), MT.kumas); c.position.y = 2.45; c.castShadow = true; g.add(c);
    c.material = c.material.clone(); c.material.side = THREE.DoubleSide;
  },
  saksi(g) {
    sil(g, 0.27, 0.2, 0.5, MT.saksi, 0, 0.25, 0, 14);
    top(g, 0.38, MT.yaprak, 0, 0.82, 0, 1, 1.15); top(g, 0.25, MT.yaprak2, 0.15, 1.05, 0.08);
  },
  agac(g) {
    sil(g, 0.11, 0.16, 2.4, MT.govde, 0, 1.2, 0, 9);
    top(g, 1.45, MT.yaprak, 0, 3.3, 0, 1, 0.85); top(g, 0.95, MT.yaprak2, 0.65, 3.9, 0.3); top(g, 0.85, MT.yaprak2, -0.6, 3.0, -0.35);
  },
  insan(g) {
    for (const x of [-0.1, 0.1]) sil(g, 0.065, 0.06, 0.86, MT.insan, x, 0.43, 0, 10);
    const gv = k(g, 0.42, 0.62, 0.24, MT.insan, 0, 1.17, 0); gv.geometry = new THREE.CapsuleGeometry(0.17, 0.32, 4, 10); gv.scale.set(1.2, 1, 0.75);
    for (const x of [-0.25, 0.25]) sil(g, 0.05, 0.045, 0.62, MT.insan, x, 1.12, 0, 8);
    top(g, 0.115, MT.insan, 0, 1.62, 0, 2);
  },
  araba(g) {
    k(g, 1.8, 0.62, 4.4, MT.boya, 0, 0.55, 0);
    const u = k(g, 1.56, 0.5, 2.2, MT.boya, 0, 1.1, 0.2); u.scale.set(1, 1, 1);
    k(g, 1.58, 0.4, 2.0, MT.cam, 0, 1.1, 0.2);
    for (const [i, j] of [[-1, -1.38], [1, -1.38], [-1, 1.38], [1, 1.38]]) { const w = sil(g, 0.33, 0.33, 0.24, MT.lastik, i * 0.82, 0.33, j, 16); w.rotation.z = Math.PI / 2; }
  },
  jakuzi(g) {
    k(g, 2.2, 0.6, 2.2, MT.ahsap, 0, 0.3, 0);
    for (const [w, d, x, z] of [[2.2, 0.16, 0, 1.02], [2.2, 0.16, 0, -1.02], [0.16, 1.88, 1.02, 0], [0.16, 1.88, -1.02, 0]]) k(g, w, 0.28, d, MT.ahsap, x, 0.74, z);
    k(g, 1.88, 0.02, 1.88, MT.su, 0, 0.8, 0);
  },
  havuz(g) { // zemine gömülü: taş kenar + su yüzeyi + koyu iç
    const W = 4, D = 8, b = 0.35;
    for (const [w, d, x, z] of [[W + 2 * b, b, 0, D / 2 + b / 2], [W + 2 * b, b, 0, -D / 2 - b / 2], [b, D, W / 2 + b / 2, 0], [b, D, -W / 2 - b / 2, 0]]) k(g, w, 0.06, d, MT.tas, x, 0.03, z);
    const ic = k(g, W, 0.01, D, MT.havuzIc, 0, 0.012, 0); ic.castShadow = false;
    const su = k(g, W, 0.01, D, MT.havuzSu, 0, 0.03, 0); su.castShadow = false;
    for (const x of [-0.35, 0.35]) k(g, 0.04, 0.7, 0.04, MT.metal, x, 0.35, -D / 2 + 0.15); // merdiven tutamakları
  },
};

/** Obje modeli (her çağrıda yeni geometri: model yenilenince geometriler serbest bırakılır). */
export function objeYap(o) {
  if (o.tip === 'model') return kendiYap(o);
  const tip = o.tip, g = new THREE.Group();
  (YAP[tip] || YAP.saksi)(g);
  return g;
}
