// Gerçek profil kesitinden katı üretimi. Kesitler mm, model metre.
import * as THREE from 'three';

// Profil: { w, h, dis:[[x,y],...], ic?:[[[x,y],...],...] } — mm, kesit kutusunun MERKEZİ (0,0).
const sekiller = new Map();
function sekil(p) {
  if (!sekiller.has(p)) {
    const s = new THREE.Shape(p.dis.map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000)));
    for (const d of p.ic || []) s.holes.push(new THREE.Path(d.map(([x, y]) => new THREE.Vector2(x / 1000, y / 1000))));
    sekiller.set(p, s);
  }
  return sekiller.get(p);
}

/** Kesiti +Z boyunca L metre uzatır; orta nokta başlangıçtadır (z: -L/2..L/2). */
export function profilGeo(p, L) {
  const g = new THREE.ExtrudeGeometry(sekil(p), { depth: L, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, -L / 2);
  return g;
}

/**
 * Profili a noktasından b noktasına yerleştirir (metre). Kesitin +Y'si `ust`
 * yönüne bakar. Yatay kirişte ust = [0,1,0]; dikmede kesitin dış yüzü hangi yöne bakacaksa o.
 */
export function profilCubuk(p, a, b, mat, ust = [0, 1, 0]) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const z = B.clone().sub(A), L = z.length(); z.normalize();
  const y = new THREE.Vector3(...ust); y.addScaledVector(z, -y.dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  const m = new THREE.Mesh(profilGeo(p, L), mat);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ---------- cam kenarı: levhanın kalınlığını ve yandan görünen yeşilimsi kesitini çizer ----------
// Yalnız dört yan yüz boyanır; ön/arka yüzler camın kendi düzlemine bırakılır (çift kat koyulaşmasın).
const GIZLI = new THREE.MeshBasicMaterial({ visible: false });
export function camKenar(w, h, t, M, cita = true) {
  if (!M.camKenar || w < 0.02 || h < 0.02) return new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), [M.camKenar, M.camKenar, M.camKenar, M.camKenar, GIZLI, GIZLI]);
  m.renderOrder = 2;
  if (cita && M.cita) m.add(camCita(w, h, t, M));
  return m;
}
// ---------- cam bölme çıtası: camı görsel olarak bölen yatay / dikey ince kayıtlar ----------
// Cam tek parça kalır; çıta iki yüzden 3 mm taşar. Cam başına tek geometri (hafif olsun diye birleşik).
function camCita(w, h, t, M) {
  const { y = 0, d = 0, en } = M.cita, P = [], N = [], I = [];
  const ekle = (bw, bh, x, yy) => {
    const g = new THREE.BoxGeometry(bw, bh, t + 0.006), p = g.attributes.position, k = P.length / 3;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + x, p.getY(i) + yy, p.getZ(i)); N.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); }
    for (const i of g.index.array) I.push(i + k);
    g.dispose();
  };
  for (let i = 1; i <= y; i++) ekle(w, en, 0, -h / 2 + (h * i) / (y + 1));
  for (let i = 1; i <= d; i++) ekle(en, h, -w / 2 + (w * i) / (d + 1), 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, M.frame); m.name = 'cita'; m.castShadow = true; return m;
}
