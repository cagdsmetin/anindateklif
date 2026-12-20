// AR dışa aktarımı: sahnedeki ürünü (ölçü çizgileri ve çevre hariç) telefonların kendi
// AR görüntüleyicilerinin açtığı biçimlere çevirir: GLB (Android Scene Viewer) ve USDZ (iPhone Quick Look).
// Özel shader yamaları bu biçimlere geçmediği için her malzeme sade bir PBR kopyasıyla aktarılır.
import * as THREE from 'three';
import { GLTFExporter } from './vendor/GLTFExporter.js';
import { USDZExporter } from './vendor/USDZExporter.js';

// Ürünü dünya koordinatlarına "pişmiş" sade örgülerden oluşan yeni bir gruba kopyalar.
export function arSahne(root, olcu) {
  root.updateMatrixWorld(true);
  const grup = new THREE.Group(), malz = new Map();
  const kopya = (m) => {
    if (malz.has(m.uuid)) return malz.get(m.uuid);
    if (m.userData?.kendi && m.isMeshStandardMaterial) { const k = m.clone(); malz.set(m.uuid, k); return k; } // yüklenen model dokusuyla aktarılır
    const yeni = new THREE.MeshStandardMaterial({
      color: m.color ? m.color.clone() : new THREE.Color('#888'),
      roughness: m.roughness ?? 0.6, metalness: m.metalness ?? 0,
      transparent: !!m.transparent || (m.opacity ?? 1) < 1, opacity: m.opacity ?? 1,
      side: m.side ?? THREE.FrontSide, name: m.name || 'malzeme',
    });
    if (m.transmission > 0) { yeni.transparent = true; yeni.opacity = Math.min(yeni.opacity, 0.35); }
    malz.set(m.uuid, yeni); return yeni;
  };
  const ekle = (geo, mat, matris) => {
    const g = geo.clone(); g.applyMatrix4(matris);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    grup.add(new THREE.Mesh(g, kopya(mat)));
  };
  const m4 = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh || o.isSprite) return;
    let p = o, iz = true;
    for (; p; p = p.parent) { if (!p.visible || p === olcu || p.name === 'cevre') { iz = false; break; } if (p === root) break; }
    if (!iz) return;
    const mat = Array.isArray(o.material) ? null : o.material;
    if (!mat || mat.visible === false || mat.opacity === 0) return; // çok malzemeli cam kenarları vb. atlanır
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); ekle(o.geometry, mat, m4.clone().premultiply(o.matrixWorld)); }
    } else ekle(o.geometry, mat, o.matrixWorld);
  });
  // yere oturt ve ortala: AR görüntüleyici modeli dokunulan noktaya koyar
  const kutu = new THREE.Box3().setFromObject(grup), mer = kutu.getCenter(new THREE.Vector3());
  grup.children.forEach((c) => c.geometry.translate(-mer.x, -kutu.min.y, -mer.z));
  return grup;
}

export async function arDosyalari(root, olcu) {
  const g = arSahne(root, olcu);
  const sahne = new THREE.Scene(); sahne.add(g);
  const glb = await new GLTFExporter().parseAsync(sahne, { binary: true });
  let usdz = null;
  try { usdz = await new USDZExporter().parseAsync(sahne); } catch (h) { console.warn('USDZ üretilemedi', h); }
  g.traverse((o) => o.geometry?.dispose());
  return { glb: new Uint8Array(glb), usdz };
}

export function b64(u8) {
  let s = ''; const P = 0x8000;
  for (let i = 0; i < u8.length; i += P) s += String.fromCharCode.apply(null, u8.subarray(i, i + P));
  return btoa(s);
}
