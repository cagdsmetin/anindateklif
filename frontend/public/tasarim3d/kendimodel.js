// Firmanın yüklediği 3B modeller (GLB): okuma, denetleme, küçültme ve sahneye koyma.
// Model sunucuda bir kez durur; tasarımda yalnız kimliği, ölçüsü ve yeri saklanır.
import * as THREE from 'three';

export const MODEL_KIMLIK = /^[A-Za-z0-9_-]{6,32}$/;
const EN_COK = 8 * 1024 * 1024, DOSYA = 40 * 1024 * 1024, UCGEN = 400000;
const bellek = new Map(); // kimlik → { nesne, en } | 'bekliyor' | 'yok'
let adres = (id) => id, geldi = () => {};
export function modelAyar(a, g) { adres = a; geldi = g; }

const oku = async (ab) => { const { GLTFLoader } = await import('./vendor/GLTFLoader.js'); return (await new GLTFLoader().parseAsync(ab, '')).scene; };

// Ayağı yerde, ortası sıfırda, yalnız örgülerden oluşan temiz nesne
function duzenle(sahne) {
  const at = []; sahne.traverse((o) => { if (o.isLight || o.isCamera) at.push(o); if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData = {}; for (const m of [].concat(o.material)) m.userData = { kendi: true }; } });
  at.forEach((o) => o.removeFromParent());
  sahne.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(sahne), c = b.getCenter(new THREE.Vector3()), ol = b.getSize(new THREE.Vector3());
  const n = new THREE.Group(); sahne.position.x -= c.x; sahne.position.y -= b.min.y; sahne.position.z -= c.z; n.add(sahne);
  return { nesne: n, en: ol.x, h: ol.y, derinlik: ol.z };
}
function ucgen(s) { let n = 0; s.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return n; }

function basligiDenetle(ab) {
  const v = new DataView(ab);
  if (ab.byteLength < 20 || v.getUint32(0, true) !== 0x46546c67) throw new Error('Bu dosya GLB değil. Modelinizi GLB (glTF Binary) olarak dışa aktarın.');
  let j; try { j = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, v.getUint32(12, true)))); } catch { throw new Error('GLB dosyası bozuk görünüyor.'); }
  const ek = j.extensionsRequired || [];
  if (ek.some((e) => /draco|meshopt|basisu/i.test(e))) throw new Error('Model sıkıştırılmış (Draco, Meshopt ya da KTX2). Sıkıştırmadan dışa aktarıp yeniden deneyin.');
  if ([...(j.buffers || []), ...(j.images || [])].some((x) => x.uri && !x.uri.startsWith('data:'))) throw new Error('Model başka dosyalara bağlı. Dokuları dosyanın içine gömerek GLB alın.');
}

async function kucult(sahne) { // dokular en çok 1024 piksel; animasyon ve ışıklar atılır
  const g = new Set(); sahne.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k in m) if (m[k]?.isTexture) g.add(m[k]); });
  for (const t of g) { const w = t.image?.width, h = t.image?.height, o = Math.min(1, 1024 / Math.max(w || 1, h || 1)); if (o < 1) { const c = document.createElement('canvas'); c.width = Math.round(w * o); c.height = Math.round(h * o); c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t.image = c; t.source = new THREE.Source(c); t.needsUpdate = true; } }
  const { GLTFExporter } = await import('./vendor/GLTFExporter.js');
  return new GLTFExporter().parseAsync(sahne, { binary: true });
}

/** Dosyayı okur; gönderilecek veriyi ve gerçek ölçüyü döner. Sorun varsa anlaşılır bir hata atar. */
export async function dosyaHazirla(f) {
  if (f.size > DOSYA) throw new Error('Dosya 40 MB\'tan büyük. Daha sade bir model seçin.');
  let ab = await f.arrayBuffer(); basligiDenetle(ab);
  let s; try { s = await oku(ab.slice(0)); } catch { throw new Error('Model açılamadı. Başka bir programdan yeniden GLB alıp deneyin.'); }
  const u = ucgen(s); if (!u) throw new Error('Dosyada görünür bir 3B parça yok.');
  if (u > UCGEN) throw new Error(`Model çok ayrıntılı (${Math.round(u / 1000)} bin üçgen). En çok 400 bin olabilir.`);
  if (ab.byteLength > EN_COK) { ab = await kucult(s); if (ab.byteLength > EN_COK) throw new Error('Model küçültüldüğü halde 8 MB\'ı aşıyor. Daha sade bir model seçin.'); }
  const d = duzenle(s), B = Math.max(d.en, d.h, d.derinlik); if (!(B > 0)) throw new Error('Modelin ölçüsü okunamadı.');
  // Kimi programlar mm ya da cm yazar: akla yatkın büyüklüğe getirilir, kullanıcı sonra değiştirebilir.
  const k = B > 300 ? 0.001 : B > 30 ? 0.01 : B < 0.03 ? 1 / B : 1, y = (n) => Math.max(0.01, Math.round(n * k * 1000) / 1000);
  return { u8: new Uint8Array(ab), nesne: d, en: y(d.en), derinlik: y(d.derinlik), h: y(d.h) };
}
export const bellegeKoy = (id, d) => bellek.set(id, d);

async function cek(id) {
  bellek.set(id, 'bekliyor');
  try {
    const r = await fetch(adres(id)); if (!r.ok) throw r.status;
    bellek.set(id, duzenle(await oku(await r.arrayBuffer())));
  } catch { bellek.set(id, 'yok'); }
  geldi(id);
}
const KUTU = new THREE.MeshStandardMaterial({ color: '#b98a5e', transparent: true, opacity: 0.35, roughness: 0.8 });
/** Objenin modeli; daha inmediyse yerini tutan saydam kutu. */
export function kendiYap(o) {
  const g = new THREE.Group(), d = bellek.get(o.m);
  if (d?.nesne) { const k = d.nesne.clone(true), s = o.h / (d.h || 1), t = o.en / (d.en || 1); k.scale.setScalar(d.en > d.h ? t : s); g.add(k); return g; }
  if (!d) cek(o.m);
  const b = new THREE.Mesh(new THREE.BoxGeometry(o.en, o.h, o.derinlik), KUTU); b.position.y = o.h / 2; g.add(b);
  return g;
}
/** Tasarımdaki modellerin inmesini bekler (görsel üretmeden önce). */
export async function modelBekle(s, ms = 12000) {
  const son = Date.now() + ms; let bekledi = false;
  while (Date.now() < son && (s.objeler || []).some((o) => o.tip === 'model' && (bellek.get(o.m) || 'bekliyor') === 'bekliyor')) { bekledi = true; await new Promise((r) => setTimeout(r, 150)); }
  return bekledi;
}
