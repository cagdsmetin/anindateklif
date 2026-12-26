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
  yaprak: mt('#5d7d43', 0.9), yaprak2: mt('#4b6a36', 0.9), yaprakV: mt('#ffffff', 0.85, 0, { vertexColors: true, flatShading: false }),
  kabuk: mt('#6b5643', 0.95), keten: mt('#d8d0c0', 0.97), yastik: mt('#9aa59a', 0.95), tik: mt('#9b7550', 0.6), govde: mt('#5a4632', 0.9), saksi: mt('#b2714d', 0.8),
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
// Yuvarlatılmış kutu (minder, oturak): köşeler r yarıçapıyla yumuşatılır.
function yuvarlak(w, h, d, r, n = 3) {
  const geo = new THREE.BoxGeometry(w, h, d, n * 2, n * 2, n * 2), p = geo.attributes.position, v = new THREE.Vector3(), ic = new THREE.Vector3();
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    ic.set(THREE.MathUtils.clamp(v.x, -hx, hx), THREE.MathUtils.clamp(v.y, -hy, hy), THREE.MathUtils.clamp(v.z, -hz, hz));
    v.sub(ic).normalize().multiplyScalar(r).add(ic); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); return geo;
}
function yk(g, w, h, d, r, m, x, y, z) { const o = new THREE.Mesh(yuvarlak(w, h, d, r), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
// Tohumlu rastgele: aynı obje her çizimde aynı görünür.
const tohum = (t) => () => ((t = (t * 16807) % 2147483647) - 1) / 2147483646;
// Yaprak kümesi: yüzeyi gürültüyle bozulmuş küre, renk tepe-gölge tonlu (vertex rengi).
function kume(r, rnd, renk1, renk2) {
  const geo = new THREE.IcosahedronGeometry(r, 3), p = geo.attributes.position, v = new THREE.Vector3(), c = [], a = new THREE.Color(renk1), b = new THREE.Color(renk2), t = new THREE.Color();
  const f1 = 2 + rnd() * 3, f2 = 5 + rnd() * 4, ph = rnd() * 6;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    const k = 1 + 0.14 * Math.sin(n.x * f1 + ph) * Math.cos(n.z * f1) + 0.08 * Math.sin(n.y * f2 + n.x * f2 + ph) + (rnd() - 0.5) * 0.12;
    v.copy(n).multiplyScalar(r * k); p.setXYZ(i, v.x, v.y, v.z);
    t.copy(b).lerp(a, THREE.MathUtils.clamp(0.5 + n.y * 0.5 + (rnd() - 0.5) * 0.35, 0, 1)); c.push(t.r, t.g, t.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.computeVertexNormals(); return geo;
}
function sandalye(g, x, z, a) {
  const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = a; g.add(s);
  yk(s, 0.46, 0.05, 0.46, 0.015, MT.tik, 0, 0.45, 0);
  yk(s, 0.42, 0.05, 0.42, 0.02, MT.keten, 0, 0.495, 0);
  for (const y of [0.6, 0.72, 0.84]) yk(s, 0.46, 0.07, 0.03, 0.012, MT.tik, 0, y, 0.215);
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k(s, 0.035, 0.45, 0.035, MT.metal, i * 0.2, 0.225, j * 0.2);
}

const YAP = {
  masa(g) {
    sil(g, 0.55, 0.55, 0.04, MT.tik, 0, 0.74, 0, 40);
    sil(g, 0.04, 0.04, 0.72, MT.metal, 0, 0.36, 0, 8);
    sil(g, 0.25, 0.25, 0.02, MT.metal, 0, 0.01, 0, 16);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; sandalye(g, Math.sin(a) * 0.72, Math.cos(a) * 0.72, a); }
  },
  kanepe(g) { // tik iskelet + yuvarlak keten minderler + dekor yastık + sehpa
    k(g, 2.14, 0.06, 0.88, MT.tik, 0, 0.16, 0.35);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k(g, 0.05, 0.14, 0.05, MT.tik, i * 1.02, 0.07, 0.35 + j * 0.39);
    for (const x of [-1, 1]) yk(g, 0.16, 0.5, 0.88, 0.05, MT.keten, x * 0.99, 0.43, 0.35);
    for (const x of [-0.62, 0.62]) {
      yk(g, 1.2, 0.2, 0.74, 0.07, MT.keten, x * 0.79, 0.29, 0.31);
      const s = yk(g, 0.88, 0.5, 0.2, 0.08, MT.keten, x * 0.79, 0.62, 0.68); s.rotation.x = -0.18;
    }
    for (const x of [-0.7, 0.7]) { const y = yk(g, 0.42, 0.4, 0.13, 0.07, MT.yastik, x, 0.6, 0.55); y.rotation.set(-0.3, x * -0.3, x * 0.12); }
    yk(g, 1.0, 0.05, 0.56, 0.02, MT.tik, 0, 0.4, -0.5);
    k(g, 0.94, 0.03, 0.5, MT.tik, 0, 0.12, -0.5);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k(g, 0.04, 0.38, 0.04, MT.tik, i * 0.46, 0.19, -0.5 + j * 0.24);
    sil(g, 0.06, 0.05, 0.16, MT.beyaz, 0.25, 0.5, -0.5, 14); top(g, 0.09, MT.yaprak, 0.25, 0.64, -0.5, 1);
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
  saksi(g) { // ağız kenarlı saksı + toprak + gürültülü yaprak kümeleri
    sil(g, 0.27, 0.2, 0.5, MT.saksi, 0, 0.25, 0, 24); sil(g, 0.29, 0.29, 0.05, MT.saksi, 0, 0.5, 0, 24);
    sil(g, 0.25, 0.25, 0.02, MT.govde, 0, 0.5, 0, 20);
    const rnd = tohum(7);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05, rr = i ? 0.17 : 0.24, o = new THREE.Mesh(kume(rr, rnd, '#7fa257', '#3c5a2a'), MT.yaprakV);
      o.position.set(i ? Math.cos(a) * 0.16 : 0, i ? 0.72 + rnd() * 0.25 : 0.9, i ? Math.sin(a) * 0.16 : 0); o.castShadow = o.receiveShadow = true; g.add(o);
    }
  },
  agac(g) { // konik gövde + 3 dal + 16 gürültülü, tepe-gölge tonlu yaprak kümesi
    const rnd = tohum(31);
    sil(g, 0.1, 0.19, 2.3, MT.kabuk, 0, 1.15, 0, 12);
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4, d = sil(g, 0.035, 0.07, 1.2, MT.kabuk, Math.cos(a) * 0.3, 2.55, Math.sin(a) * 0.3, 8); d.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); }
    for (let i = 0; i < 16; i++) {
      const a = rnd() * Math.PI * 2, u = rnd(), rad = 0.25 + u * 0.95, y = 2.7 + rnd() * 1.6 - rad * 0.35, r = 0.55 + rnd() * 0.45 - rad * 0.12;
      const o = new THREE.Mesh(kume(r, rnd, '#86a85a', '#2f4a24'), MT.yaprakV);
      o.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad); o.scale.y = 0.85; o.castShadow = o.receiveShadow = true; g.add(o);
    }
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
