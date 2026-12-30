// AnındaTeklif 3B Tasarım — parametrik yapı modelleri.
// Koordinatlar metre: x = en (ön cephe boyunca), z = derinlik (0 = ön, D = arka/duvar), y = yukarı.
// Yapı bir ya da daha çok dikdörtgen modülden oluşur (yan yana, L, U). Modül 0 ana modüldür; ek modüller
// bir modülün kenarına bağlanır. Bitişik kenarlarda cephe ve dikme üretilmez, köşe dikmeleri ortaklaşır.
import * as THREE from 'three';
import { DOSEMELER, DUVARLAR, YERLER } from './dokular.js';
import { MODEL_KIMLIK } from './kendimodel.js';
import { OBJELER, objeYap } from './objeler.js';
import { camKenar } from './profil.js';
import { bioflexYapi, bioflexDikme, agModul } from './sistem-bioflex.js';
import { dolguGiyotin } from './sistem-giyotin.js';
import { dolguSurme, dolguSabit } from './sistem-surme.js';
import { dolguEgik, dolguKemer, dolguKavis, dolguDograma, DOGRAMA, alan as cokgenAlan } from './sistem-dograma.js';
import { binaSus, binaDuvarMat, BINA_CATI, BINA_KAPLAMA, BINA_RENK, BINA_DOGRAMA, BINA_KIREMIT } from './bina.js';
import { boslukNorm, yuzluNorm, delikliDuvar, ustYuk, kapiNorm } from './bosluk.js';
export { kapiNorm };
import { agirlikYazi } from './agirlik.js';
import { RAL_POPULER, CAMLAR, DOKULAR, ZIP_RENK, ZIP_SERI } from './renkler.js';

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
  kavis: 'Kavisli (bombeli) cam',
  egik: 'Eğimli sabit cam (tek parça)',
  ucgen: 'Üçgen sabit doğrama (altı açık)',
  c60sabit: 'C60 sabit cam',
  c60kapi: 'C60 kapı',
  c60dograma: 'C60 doğrama',
  aldox: 'Aldox doğrama',
  alukapi: 'Aldox kapı',
  alupencere: 'Alüminyum pencere',
  duvar: 'Mevcut duvar',
};
export const EGIMLI = ['egik', 'ucgen']; // yalnız çatının eğimli yan cephelerinde
export const DOGRAMALAR = Object.keys(DOGRAMA);

export const ORTULER = {
  camSabit: 'Sabit cam tavan',
  camSurme: 'Açılır (sürme) cam tavan',
  panel: 'Sabit tavan (sandviç panel)',
  kompozit: 'Sabit tavan (kompozit panel)',
  lamel: 'Bioklimatik lamel',
  kumas: 'Pergola tente kumaşı',
  tente: 'Kasetli mafsallı tente',
};
/** Köşe parçası hep sabittir: açılan tavanların (lamel, tente, sürme cam) köşesi sabit camla döner. */
export const koseOrtu = (o) => (doluTavan(o) ? o : 'camSabit');
export const doluTavan = (o) => o === 'panel' || o === 'kompozit';
export const ISIKLAR = { yok: 'Aydınlatma yok', serit: 'LED şerit', spot: 'Parmak spot (gömme)', 'serit+spot': 'LED şerit + parmak spot' };
export const ISIK_RENK = { sicak: { ad: 'Sıcak beyaz (3000 K)', hex: '#ffc27e' }, notr: { ad: 'Gün ışığı (4000 K)', hex: '#ffe2bd' }, soguk: { ad: 'Soğuk beyaz (6000 K)', hex: '#eef3ff' } };

const TABAN = {
  sistem: 'camTavan', ad: '', musteri: '', en: 6, derinlik: 4, h1: 2.5, h2: 3.0,
  cati: 'tek', montaj: 'duvar', ortu: 'camSabit',
  cephe: { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos' },
  renk: RAL_POPULER[0].hex, renkAd: RAL_POPULER[0].ad, doku: 'ince',
  camTip: 'seffaf', tavanCam: 'seffaf', zipRenk: '030-030',
  cam: '4+12+4 temperli ısıcam', maxAks: 3.5, ekler: [], yon: 'z', isik: 'yok', isikRenk: 'sicak', binalar: [], duvarlar: [], objeler: [],
};

export const SISTEMLER = {
  camTavan: { ad: 'Cam tavan', p: { ortu: 'camSurme' } },
  sabitCamTavan: { ad: 'Sabit cam tavan', p: { ortu: 'camSabit' } },
  sabitTavan: { ad: 'Sabit tavan', p: { ortu: 'panel', h1: 2.6, h2: 2.9, isik: 'spot' } },
  pergola: { ad: 'Pergola', p: { ortu: 'kumas', cati: 'duz', h1: 2.7, h2: 2.7, en: 6, derinlik: 5 } },
  bioklimatik: { ad: 'Bioklimatik pergola', p: { ortu: 'lamel', cati: 'duz', montaj: 'serbest', h1: 2.8, h2: 2.8, en: 5, derinlik: 4 } },
  giyotin: { ad: 'Giyotin cam', p: { ortu: 'camSabit', cephe: { on: 'giyotin', arka: 'bos', sol: 'sabit', sag: 'sabit' } } },
  zip: { ad: 'Zip perde', p: { ortu: 'lamel', cati: 'duz', montaj: 'serbest', h1: 2.8, h2: 2.8, en: 5, derinlik: 4, cephe: { on: 'zip', arka: 'zip', sol: 'zip', sag: 'zip' } } },
  surme: { ad: 'Sürme sistemler', p: { ortu: 'camSabit', cephe: { on: 'surme', arka: 'bos', sol: 'surme', sag: 'surme' } } },
  katlanir: { ad: 'Katlanır sistemler', p: { ortu: 'camSabit', cephe: { on: 'katlanir', arka: 'bos', sol: 'sabit', sag: 'sabit' } } },
  pavyon: { ad: 'Cam tavan (beşik çatı)', p: { ortu: 'camSabit', cati: 'besik', montaj: 'serbest', en: 20, derinlik: 10, h1: 3, h2: 5, cephe: { on: 'surme', arka: 'sabit', sol: 'giyotin', sag: 'giyotin' } } },
  pergolaCam: { ad: 'Cam tavanlı pergola', p: { ortu: 'camSabit', cati: 'duz', montaj: 'serbest', h1: 2.7, h2: 2.7 } },
  tente: { ad: 'Kasetli tente', p: { simge: 'tente', ortu: 'tente', cati: 'tek', montaj: 'duvar', en: 5, derinlik: 3, h1: 2.3, h2: 2.9, isik: 'yok', cephe: { on: 'bos', arka: 'duvar', sol: 'bos', sag: 'bos' } } },
  pergolaKompozit: { ad: 'Kompozit tavanlı pergola', p: { ortu: 'kompozit', cati: 'duz', montaj: 'serbest', h1: 2.7, h2: 2.7 } },
  lkose: { ad: 'Köşe (L) tavan', p: { simge: 'lkose', ortu: 'camSabit', en: 5, derinlik: 3, h1: 2.5, h2: 3, cephe: { on: 'surme', arka: 'bos', sol: 'sabit', sag: 'sabit' } } },
  duvar: { ad: 'Yalnız duvar', p: { simge: 'duvar', cati: 'duz', montaj: 'serbest' } },
};

// ---------- yalnız duvar: ana yapı yoktur; duvarlar (s.duvarlar) ve içlerindeki kapı, pencere, camlar tasarımın kendisidir ----------
export const yalnizMi = (s) => s?.sistem === 'duvar';
/** Sürme / giyotin cam duvarın tamamını kaplıyorsa ortada duvar yoktur: ürün tek başına (boşta) çizilir ve anlatılır. */
export const bostaMi = (s) => yalnizMi(s) && !!s.duvarlar?.length && s.duvarlar.every((d) => {
  const b = d.bosluk?.length === 1 && d.bosluk[0];
  return !!b && ['surme', 'giyotin'].includes(b.dolgu) && !b.kemer && b.h2 == null && b.u < 0.02 && b.alt < 0.02 && b.en > Math.hypot(d.x2 - d.x1, d.z2 - d.z1) - 0.02 && b.h > d.h - 0.02;
});
export const duvarBoy = (d) => Math.hypot(d.x2 - d.x1, d.z2 - d.z1);
/** Ürüne göre hazır boşluk ölçüsü (konumu hariç); H: duvar yüksekliği. */
export function duvarBosluk(dolgu, L, H) {
  const [en, h, alt] = ['c60kapi', 'alukapi'].includes(dolgu) ? [1, 2.2, 0] : ['alupencere', 'c60sabit', 'c60dograma', 'aldox'].includes(dolgu) ? [1.5, 1.3, 0.9] : [Math.min(3, L - 0.6), 2.3, 0];
  const e = Math.max(0.4, Math.min(en, L - 0.2)), a = Math.min(alt, Math.max(0, H - 1));
  return { en: e, alt: a, h: Math.max(0.4, Math.min(h, H - a - 0.2)), dolgu };
}
/** Tek düz duvar. dolgu verilmezse örnek pencere + kapı, 'yok' ise boşluksuz. */
export function duvarKur(en = 5, h = 2.7, dolgu) {
  const d = { x1: 0, z1: 0, x2: en, z2: 0, h, k: 0.2 }, orta = (t, p) => { const b = duvarBosluk(t, en, h); return { ...b, u: Math.max(0, en * p - b.en / 2) }; };
  if (!dolgu) d.bosluk = en >= 4 ? [orta('alupencere', 0.7), orta('c60kapi', 0.25)] : [orta('c60kapi', 0.5)];
  else if (dolgu !== 'yok') d.bosluk = [orta(dolgu, 0.5)];
  return d;
}
function duvarKutu(L) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, h = 0;
  for (const d of L || []) {
    const b = duvarBoy(d) || 1, px = (Math.abs(d.z2 - d.z1) / b) * d.k / 2, pz = (Math.abs(d.x2 - d.x1) / b) * d.k / 2;
    x0 = Math.min(x0, d.x1 - px, d.x2 - px); x1 = Math.max(x1, d.x1 + px, d.x2 + px); z0 = Math.min(z0, d.z1 - pz, d.z2 - pz); z1 = Math.max(z1, d.z1 + pz, d.z2 + pz); h = Math.max(h, d.h);
  }
  return Number.isFinite(x0) ? { x0, x1, z0, z1, h } : { x0: 0, x1: 6, z0: 0, z1: 4, h: 2.5 };
}
/** Yalnız duvarda uç, yalnız başka bir duvarla birleştiği köşede yarım kalınlık uzar. */
export const duvarUc = (s, d) => [[d.x1, d.z1], [d.x2, d.z2]].map(([x, z]) => { const o = s.duvarlar.find((w) => w !== d && [[w.x1, w.z1], [w.x2, w.z2]].some(([a, b]) => Math.hypot(a - x, b - z) < 0.03)); return o ? o.k / 2 : 0; });
function duvarNorm(s) {
  if (s.duvarlar.length) delete s.bos;
  else if (!s.bos) s.duvarlar = [{ x1: 0, z1: 0, x2: 4, z2: 0, h: 2.7, k: 0.2 }];
  const k = duvarKutu(s.duvarlar);
  Object.assign(s, { en: k.x1 - k.x0, derinlik: k.z1 - k.z0, h1: k.h, h2: k.h, cati: 'duz', montaj: 'serbest', ortu: 'yok', ekler: [], isik: 'yok', cephe: { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos', pah: 'bos' } });
  for (const a of ['bosluk', 'pah', 'cita', 'tavanZip', 'zeminY']) delete s[a];
  return s;
}
/** Toplam duvar boyu × en yüksek duvar: "12 × 2,7 m". */
export const duvarOlcu = (s) => { const f = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 }); return `${f((s.duvarlar || []).reduce((t, d) => t + duvarBoy(d), 0))} × ${f(Math.max(0, ...(s.duvarlar || []).map((d) => d.h)))} m`; };
/** Bütün duvarlar, içindeki ürünlerle: teknik çizim ve özet için. */
export const duvarListe = (s, b) => s.duvarlar.map((d, i) => ({ ad: `Duvar ${i + 1}`, boy: duvarBoy(d), duv: d.h, k: d.k, solda0: duvarSolda0(s, d), L: (b?.bosluklar || []).filter((x) => x.ad === `Duvar ${i + 1}`) }));

export function hazirSpec(sistem, ust = {}) {
  if (sistem === 'duvar' && !ust.bos && !ust.duvarlar?.length) ust = { ...ust, duvarlar: [duvarKur(ust.en, ust.h1)] };
  const tanim = SISTEMLER[sistem] || SISTEMLER.camTavan;
  const s = { ...TABAN, ...tanim.p, sistem, cephe: { ...TABAN.cephe, ...(tanim.p.cephe || {}) } };
  const y = normalize({ ...s, ...ust, cephe: { ...s.cephe, ...(ust.cephe || {}) }, ekler: structuredClone(ust.ekler || []) });
  if (sistem === 'lkose' && !ust.ekler) { koseDon(y, 0, 'sol'); normalize(y); } // evin köşesini saran L: iki kanat + sabit köşe
  return y;
}

const sayi = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
function modulNorm(m, ortu) {
  m.en = sayi(m.en, 1, 40, 4); m.derinlik = sayi(m.derinlik, 1, 20, 3);
  m.h1 = sayi(m.h1, 1.8, 8, 2.5); m.h2 = sayi(m.h2, 1.8, 10, m.h1);
  if (!['tek', 'besik', 'duz', 'kose'].includes(m.cati)) m.cati = 'tek';
  if (m.cati === 'kose') { if (!PAH_KOSE[m.kk]) m.kk = 'arkaSag'; delete m.pah; delete m.tavanZip; } else delete m.kk; // köşe modülü: kk = evin köşesinin geldiği köşe
  if ((ortu === 'lamel' || ortu === 'kumas') && m.cati === 'besik') m.cati = 'duz';
  if (ortu === 'lamel') m.cati = 'duz';
  if (ortu === 'tente') { m.cati = 'tek'; m.derinlik = Math.min(m.derinlik, 4); m.en = Math.min(m.en, 7); if (m.h2 - m.h1 < 0.3) m.h2 = m.h1 + 0.6; m.cephe = { on: 'bos', arka: 'duvar', sol: 'bos', sag: 'bos' }; delete m.pah; delete m.tavanZip; delete m.ayak; } // kasetli tente: duvara bağlı, ayaksız, en çok 7 × 4 m
  if (m.cati === 'duz') m.h2 = m.h1;
  if (m.yon !== 'x') m.yon = 'z';
  if (m.h2 < m.h1) m.h2 = m.h1;
  m.cephe = { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos', pah: 'bos', ...(m.cephe || {}) };
  for (const k of ['on', 'arka', 'sol', 'sag', 'pah']) if (!DOLGULAR[m.cephe[k]]) m.cephe[k] = 'bos';
  if (m.cephe.pah === 'duvar') m.cephe.pah = 'bos';
  if (m.kapi) { const k = {}; for (const y of ['on', 'arka', 'sol', 'sag', 'pah']) { const v = kapiNorm(m.kapi[y]); if (v) k[y] = v; } if (Object.keys(k).length) m.kapi = k; else delete m.kapi; }
  if (m.ayak) { const t = (L) => (Array.isArray(L) ? L : []).filter((q) => ['on', 'arka', 'sol', 'sag', 'pah'].includes(q?.y) && Number.isFinite(q.u)).slice(0, 60).map((q) => ({ y: q.y, u: Math.round(q.u * 1000) / 1000 })); const a = { sil: t(m.ayak.sil), ek: t(m.ayak.ek) }; if (a.sil.length || a.ek.length) m.ayak = a; else delete m.ayak; } // elle eklenen / kaldırılan ayaklar
  const egimli = m.cati !== 'duz' && m.cati !== 'kose' && m.h2 - m.h1 > 0.04; // eğim yoksa eğimli cam düz sabit cama, üçgen boşluğa döner
  for (const k of ['on', 'arka', 'sol', 'sag', 'pah']) if (EGIMLI.includes(m.cephe[k]) && (!egimli || !['sol', 'sag'].includes(k))) m.cephe[k] = m.cephe[k] === 'egik' ? 'sabit' : 'bos';
  const yb = m.h1 - 0.25, bs = yuzluNorm(m.bosluk, { on: m.en, arka: m.en, sol: m.derinlik, sag: m.derinlik }, { on: yb, arka: m.cati === 'tek' ? m.h2 - 0.25 : yb, sol: yb, sag: yb });
  if (bs) m.bosluk = bs; else delete m.bosluk;
  const ac = aciNorm(m.aci); if (ac) m.aci = ac; else delete m.aci; // plandaki dönüş, kendi ortasında
  // pahlı (açılı) köşe: kose + x yönünde a, z yönünde b metre kesilir; bioklimatik lamel dikdörtgen kalır
  const p = m.pah;
  if (p && PAH_KOSE[p.kose] && ortu !== 'lamel') m.pah = { kose: p.kose, a: sayi(p.a, 0.2, m.en - 0.3, 1), b: sayi(p.b, 0.2, m.derinlik - 0.3, 1) };
  else delete m.pah;
  // cam çıtası: cephe başına yatay (y) ve dikey (d) bölme sayısı, en = çıta eni (m)
  const ct = {};
  for (const k of ['on', 'arka', 'sol', 'sag', 'pah']) {
    const c = m.cita?.[k]; if (!c || typeof c !== 'object') continue;
    const y = Math.round(sayi(c.y, 0, 6, 0)), d = Math.round(sayi(c.d, 0, 6, 0));
    if (y || d) ct[k] = { y, d, en: sayi(c.en, 0.01, 0.08, 0.03) };
  }
  if (Object.keys(ct).length) m.cita = ct; else delete m.cita;
  // tavan zip perde: çatı üstünde, arka kasadan öne doğru açılan yatay zip; kapalı çatılarda anlamsız
  if (m.tavanZip && !doluTavan(ortu)) m.tavanZip = true; else delete m.tavanZip;
  return m;
}
export const FILM_ANIM = ['tavan', 'tavanZip', 'giyotin', 'surme', 'katlanir', 'kapi', 'zip'];
export const LOGO_RENK = { renkli: 'Renkli', beyaz: 'Beyaz', siyah: 'Siyah' };
export const FILM_KAM = { sabit: 'Kamera sabit', yaklas: 'Yavaşça yaklaş', uzaklas: 'Yavaşça uzaklaş', sag: 'Sağa dön', sol: 'Sola dön', suzul: 'Sonraki sahneye süzül' };
export function normalize(s) {
  if (s.sistem === 'lkose' && s.ekler === undefined) { s.ekler = []; normalize(s); koseDon(s, 0, 'sol'); } // Claude bağlantısından gelen çizim kanatsızdır
  s.maxAks = sayi(s.maxAks, 1.5, 6, 3.5);
  if (!ORTULER[s.ortu]) s.ortu = 'camSabit';
  if (s.cati === 'kose') s.ortu = koseOrtu(s.ortu);
  modulNorm(s, s.ortu);
  // ana modülde arka duvar = duvara bağlı montaj
  if (s.ortu === 'tente') { s.isik = 'yok'; s.ekler = []; }
  if (s.cephe.arka === 'duvar') s.montaj = 'duvar'; else if (s.montaj === 'duvar') s.cephe.arka = 'duvar';
  if (s.montaj !== 'duvar') s.montaj = 'serbest';
  if (s.kavis && typeof s.kavis === 'object') s.kavis = { oran: sayi(s.kavis.oran, 0.05, 0.5, 0.2), ...(s.kavis.ic ? { ic: true } : {}) }; else delete s.kavis;
  if (!CAMLAR[s.camTip]) s.camTip = 'seffaf';
  if (!CAMLAR[s.tavanCam]) s.tavanCam = 'seffaf';
  if (!DOKULAR[s.doku]) s.doku = 'ince';
  if (!ZIP_RENK[s.zipRenk]) s.zipRenk = '030-030';
  if (!ISIKLAR[s.isik]) s.isik = 'yok';
  if (!ISIK_RENK[s.isikRenk]) s.isikRenk = 'sicak';
  s.dimmer = sayi(s.dimmer, 0.1, 1, 1); if (s.dimmer === 1) delete s.dimmer;
  const dizi = (v, n) => (Array.isArray(v) ? v : []).slice(0, n);
  s.binalar = dizi(s.binalar, 20).map((b) => {
    const y = { x: sayi(b.x, -300, 300, 0), z: sayi(b.z, -300, 300, 0), en: sayi(b.en, 1, 200, 10), derinlik: sayi(b.derinlik, 1, 200, 8), h: sayi(b.h, 2, 60, 6), katH: sayi(b.katH, 2.5, 4.5, 3) };
    if (['on', 'cevre'].includes(b.balkon)) y.balkon = b.balkon; // balkon: ön cephe ya da dört cephe
    if (b.zemin === 'dukkan') y.zemin = 'dukkan';                 // zemin kat dükkân vitrini
    if (b.teras) y.teras = true;                                   // çatı terası korkuluğu
    else if (['besik', 'kirma'].includes(b.cati)) y.cati = b.cati;  // kiremit çatı
    for (const [k, L] of [['kaplama', BINA_KAPLAMA], ['renk', BINA_RENK], ['dograma', BINA_DOGRAMA], ['kiremit', BINA_KIREMIT]]) if (Object.hasOwn(L, b[k] ?? '')) y[k] = b[k];
    const bs = yuzluNorm(b.bosluk, { on: y.en, arka: y.en, sol: y.derinlik, sag: y.derinlik }, { on: y.h, arka: y.h, sol: y.h, sag: y.h }); if (bs) y.bosluk = bs;
    return y;
  });
  s.zeminY = sayi(s.zeminY, 0, 60, 0); if (s.zeminY < 0.05) delete s.zeminY; // tasarımın oturduğu kot (balkon / çatı terası)
  s.duvarlar = dizi(s.duvarlar, 40).map((d) => ({ x1: sayi(d.x1, -300, 300, 0), z1: sayi(d.z1, -300, 300, 0), x2: sayi(d.x2, -300, 300, 1), z2: sayi(d.z2, -300, 300, 0), h: sayi(d.h, 0.3, 15, 2.5), k: sayi(d.k, 0.08, 1, 0.2), bosluk: d.bosluk })).filter((d) => Math.hypot(d.x2 - d.x1, d.z2 - d.z1) > 0.15);
  for (const d of s.duvarlar) { const L = boslukNorm(d.bosluk, Math.hypot(d.x2 - d.x1, d.z2 - d.z1), d.h); if (L.length) d.bosluk = L; else delete d.bosluk; }
  // müşteri logosu zip kumaşında: img küçük resim, en = kumaş enine oranı, y = alttan yukarı konum
  const zl = s.zipLogo;
  if (zl && /^data:image\/(png|jpeg|webp);base64,/.test(zl.img) && zl.img.length < 60000) s.zipLogo = { img: zl.img, oran: sayi(zl.oran, 0.05, 8, 0.5), en: sayi(zl.en, 0.1, 0.95, 0.5), y: sayi(zl.y, 0, 1, 0.5), yuz: zl.yuz === 'hepsi' ? 'hepsi' : 'on', renk: LOGO_RENK[zl.renk] ? zl.renk : 'renkli' };
  else delete s.zipLogo;
  { const u = s.ustDolgu || {}; s.ustDolgu = { tip: ['cam', 'kompozit', 'yok'].includes(u.tip) ? u.tip : 'cam', profil: u.profil === 'aldox' ? 'aldox' : 'c60' }; } // yüksek modülün alçak komşusu üstünde kalan üçgen / yamuk boşluk
  s.objeler = dizi(s.objeler, 60).filter((o) => OBJELER[o.tip] || (o.tip === 'model' && MODEL_KIMLIK.test(o.m))).map((o) => ({ tip: o.tip, x: sayi(o.x, -300, 300, 0), z: sayi(o.z, -300, 300, 0), aci: sayi(o.aci, -720, 720, 0),
    ...(o.tip === 'model' ? { m: o.m, ad: String(o.ad || '').slice(0, 60), en: sayi(o.en, 0.01, 60, 1), derinlik: sayi(o.derinlik, 0.01, 60, 1), h: sayi(o.h, 0.01, 60, 1) } : {}) }));
  for (const [k, L] of [['zeminD', DOSEMELER], ['duvarD', DUVARLAR], ['yerD', YERLER]]) if (s[k] === 'duz' || !Object.hasOwn(L, s[k] ?? '')) delete s[k];
  const nokta = (p) => (Array.isArray(p) ? [sayi(p[0], -300, 300, 0), sayi(p[1], -5, 60, 0), sayi(p[2], -300, 300, 0)] : [0, 0, 0]);
  s.olcumler = dizi(s.olcumler, 30).map((o) => ({ a: nokta(o?.a), b: nokta(o?.b) }));
  s.notlar = dizi(s.notlar, 30).map((n) => ({ p: nokta(n?.p), yazi: String(n?.yazi ?? '').slice(0, 80) })).filter((n) => n.yazi.trim());
  // kendi filmi: kaydedilen bakışlar, sırayla; hrk = oynayacak hareket ('giyotin:ac'), kam = kamera hareketi
  s.film = dizi(s.film, 12).filter((f) => Array.isArray(f?.p) && Array.isArray(f?.h)).map((f) => {
    const [k, y] = String(f.hrk || '').split(':'), acik = {};
    for (const a of FILM_ANIM) if (f.acik?.[a] > 0) acik[a] = sayi(f.acik[a], 0, 1, 0);
    return {
      ad: String(f.ad ?? '').slice(0, 60), p: nokta(f.p), h: nokta(f.h), fov: sayi(f.fov, 20, 100, 38), o: sayi(f.o, 0.3, 4, 1.5), acik,
      hrk: FILM_ANIM.includes(k) && ['ac', 'kapat', 'acKapat'].includes(y) ? `${k}:${y}` : '', kam: FILM_KAM[f.kam] ? f.kam : 'sabit', gece: !!f.gece, sure: sayi(f.sure, 2, 10, 4),
    };
  });
  if (!s.film.length) delete s.film;
  s.ekler = (Array.isArray(s.ekler) ? s.ekler : []).slice(0, 15).map((e, j) => {
    if (!ORTULER[e.ortu]) e.ortu = s.ortu;
    if (e.cati === 'kose') e.ortu = koseOrtu(e.ortu);
    e = modulNorm({ ...e }, e.ortu);
    e.kay = sayi(e.kay, -30, 30, 0);
    if (Number.isFinite(+e.x) && Number.isFinite(+e.z) && e.x !== null && e.z !== null) { e.x = sayi(e.x, -300, 300, 0); e.z = sayi(e.z, -300, 300, 0); } else { delete e.x; delete e.z; }
    if (!['sol', 'sag', 'arka', 'on'].includes(e.bag)) e.bag = 'sol';
    e.ana = Math.min(j, Math.max(0, Math.round(+e.ana || 0)));
    if (!['bas', 'son', 'orta'].includes(e.hiza)) e.hiza = 'bas';
    return e;
  });
  if (yalnizMi(s)) return duvarNorm(s);
  delete s.bos; return s; // bos: üstünde henüz hiçbir şey olmayan plan
}

/** Modüllerin dünyadaki yerleri. bag: ana modülün hangi kenarına; hiza: bas = küçük koordinat ucu, son = büyük, orta = ortalı. */
export function moduller(s) {
  const dk = yalnizMi(s) ? duvarKutu(s.duvarlar) : null; // yalnız duvarda modül yalnızca kaplanan alandır, çizilmez
  const L = [{ i: 0, x: dk ? dk.x0 : 0, z: dk ? dk.z0 : 0, ...(dk ? { gizli: true } : {}), en: dk ? dk.x1 - dk.x0 : s.en, derinlik: dk ? dk.z1 - dk.z0 : s.derinlik, h1: dk ? dk.h : s.h1, h2: dk ? dk.h : s.h2, cati: s.cati, kk: s.kk, cephe: s.cephe, yon: s.yon, ortu: s.ortu, pah: s.pah, tavanZip: s.tavanZip, cita: s.cita, bosluk: s.bosluk, aci: dk ? undefined : s.aci, ayak: s.ayak, kapi: s.kapi }];
  const hz = (e, a, b) => (e.hiza === 'son' ? a + b : e.hiza === 'orta' ? a + b / 2 : a);
  for (const e of s.ekler || []) {
    const p = L[Math.min(e.ana, L.length - 1)];
    let x, z;
    if (Number.isFinite(e.x) && Number.isFinite(e.z)) { x = e.x; z = e.z; } // planda serbest konum
    else if (e.bag === 'sol' || e.bag === 'sag') {
      x = e.bag === 'sol' ? p.x + p.en : p.x - e.en;
      z = hz(e, p.z, p.derinlik - e.derinlik) + (e.kay || 0);
    } else {
      z = e.bag === 'arka' ? p.z + p.derinlik : p.z - e.derinlik;
      x = hz(e, p.x, p.en - e.en) - (e.kay || 0);
    }
    L.push({ i: L.length, x, z, en: e.en, derinlik: e.derinlik, h1: e.h1, h2: e.h2, cati: e.cati, kk: e.kk, cephe: e.cephe, yon: e.yon, ortu: e.ortu || s.ortu, pah: e.pah, tavanZip: e.tavanZip, cita: e.cita, bosluk: e.bosluk, aci: e.aci, ayak: e.ayak, kapi: e.kapi });
  }
  return L;
}
// ---------- döndürme: modül kendi ortasında aci derece döner (three'deki rotation.y yönü) ----------
export const aciNorm = (a) => { a = Math.round((Number(a) || 0) * 10) / 10 % 360; if (a > 180) a -= 360; if (a <= -180) a += 360; return a || 0; };
const cevir = ([x, z], d) => { const a = (d * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); return [x * c + z * n, z * c - x * n]; };
const orta = (m) => [m.x + m.en / 2, m.z + m.derinlik / 2];
/** Modülün düz (dönmemiş) eksenindeki nokta → dünya, ve tersi. */
export const dondur = (m, p) => { if (!m.aci) return p; const [a, b] = orta(m), [x, z] = cevir([p[0] - a, p[1] - b], m.aci); return [a + x, b + z]; };
export const coz = (m, p) => { if (!m.aci) return p; const [a, b] = orta(m), [x, z] = cevir([p[0] - a, p[1] - b], -m.aci); return [a + x, b + z]; };
/** m ekseninde verilen kutunun, aynı açıda duran yeni modül olarak köşesi. */
export function cerceveKose(m, x, z, en, d) { const [a, b] = dondur(m, [x + en / 2, z + d / 2]); return m.aci ? { x: a - en / 2, z: b - d / 2 } : { x, z }; }
export const ayniAci = (a, b) => Math.abs((a.aci || 0) - (b.aci || 0)) < 0.01;
const ceyrek = (a, b) => Math.round(((a.aci || 0) - (b.aci || 0)) / 90);
/** Eksenleri paralel ya da dik: kenar paylaşabilirler (L köşede yan kanat 90° döner). */
export const dikAci = (a, b) => Math.abs((a.aci || 0) - (b.aci || 0) - 90 * ceyrek(a, b)) < 0.01;
/** o modülünün m eksenindeki düz kutusu (açıları aynı ya da dikse). */
export function cercevede(m, o) { if (!m.aci && !o.aci) return o; const [a, b] = coz(m, orta(o)), t = ceyrek(m, o) % 2, en = t ? o.derinlik : o.en, derinlik = t ? o.en : o.derinlik; return { ...o, x: a - en / 2, z: b - derinlik / 2, en, derinlik, aci: undefined }; }
/** m ekseninde verilen kutuya aci açısıyla oturan modülün alanları. */
function kutuKoy(m, x, z, en, d, aci) { const [a, b] = dondur(m, [x + en / 2, z + d / 2]), t = ceyrek({ aci }, m) % 2, w = t ? d : en, h = t ? en : d; const yv = (v) => Math.round(v * 1e5) / 1e5 || 0; return { x: yv(a - w / 2), z: yv(b - h / 2), en: w, derinlik: h }; }
const modulKose = (m) => [[m.x, m.z], [m.x + m.en, m.z], [m.x + m.en, m.z + m.derinlik], [m.x, m.z + m.derinlik]].map((p) => dondur(m, p));
/** İki modül üst üste mi (1 cm pay)? */
export function modulCakis(a, b) {
  const A = modulKose(a), B = modulKose(b);
  for (const d of [a.aci || 0, (a.aci || 0) + 90, b.aci || 0, (b.aci || 0) + 90]) {
    const [ux, uz] = cevir([1, 0], d), P = A.map(([x, z]) => x * ux + z * uz), Q = B.map(([x, z]) => x * ux + z * uz);
    if (Math.min(Math.max(...P), Math.max(...Q)) - Math.max(Math.min(...P), Math.min(...Q)) <= 0.01) return false;
  }
  return true;
}
export const ustUste = (s) => { const L = moduller(s); return L.some((a, i) => L.some((b, j) => j > i && modulCakis(a, b))); };
/** Tüm yapının taban kutusu. */
export function kapsam(s) {
  const L = moduller(s);
  const K = L.flatMap(modulKose), xs = K.map((p) => p[0]), zs = K.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  return { x0, z0, x1, z1, W: x1 - x0, D: z1 - z0, H: Math.max(...L.map((m) => Math.max(m.h1, m.h2))), n: L.length };
}

// ---------- modül ekleme / değiştirme / silme (plan ve 3B ortak kullanır) ----------
const MODUL_ALAN = ['en', 'derinlik', 'h1', 'h2', 'cati', 'kk', 'ortu', 'yon', 'cephe', 'pah', 'tavanZip', 'cita', 'bosluk', 'aci', 'ayak', 'kapi'];
const ORTU_SISTEM = { tente: 'tente', lamel: 'bioklimatik', camSurme: 'camTavan', camSabit: 'sabitCamTavan', panel: 'sabitTavan', kompozit: 'sabitTavan', kumas: 'pergola' };
export const SISTEM_TIP = Object.keys(SISTEMLER).filter((k) => k !== 'duvar' && k !== 'lkose');
/** Bağlı modülleri planda sabit konuma çevirir. */
export function modulSabitle(s) { const L = moduller(s); s.ekler.forEach((e, j) => { e.x = L[j + 1].x; e.z = L[j + 1].z; e.ana = 0; }); return s; }
/** Ana modül hep (0,0)'da durduğu için yeri değişince dünyanın kalanı kayar. */
export function dunyaKaydir(s, dx, dz) {
  for (const L of [s.ekler, s.binalar, s.objeler]) for (const e of L || []) { e.x += dx; e.z += dz; }
  for (const d of s.duvarlar || []) { d.x1 += dx; d.x2 += dx; d.z1 += dz; d.z2 += dz; }
  const n = (q) => { q[0] += dx; q[2] += dz; };
  for (const o of s.olcumler || []) { n(o.a); n(o.b); }
  for (const o of s.notlar || []) n(o.p);
  for (const f of s.film || []) { n(f.p); n(f.h); }
}
/** i. modüle kenardan bitişik duran modüller (kendisi dahil). */
export function modulGrup(s, i) {
  const L = moduller(s), G = [i];
  for (const a of G) for (const b of L) if (!G.includes(b.i) && ['on', 'arka', 'sol', 'sag'].some((y) => ortaklar([L[a], b], L[a], y).length)) G.push(b.i);
  return G;
}
/** Öğenin şimdiki açısı (derece). */
export function ogeAci(s, { tur, i }) {
  if (tur === 'modul') return moduller(s)[i]?.aci || 0;
  if (tur === 'obje') return aciNorm(s.objeler[i].aci);
  if (tur === 'duvar') { const d = s.duvarlar[i]; return aciNorm((-Math.atan2(d.z2 - d.z1, d.x2 - d.x1) * 180) / Math.PI); }
  return 0;
}
/** Öğeyi kendi ortasında derece kadar döndürür; birlikte: bitişik modüller de aynı merkezde döner. Ana modülün kaydığı [x, z] döner. */
export function ogeDondur(s, { tur, i }, derece, birlikte) {
  if (tur === 'obje') { s.objeler[i].aci = aciNorm(s.objeler[i].aci + derece); return [0, 0]; }
  if (tur === 'duvar') {
    const d = s.duvarlar[i], cx = (d.x1 + d.x2) / 2, cz = (d.z1 + d.z2) / 2, [x, z] = cevir([d.x2 - cx, d.z2 - cz], derece);
    Object.assign(d, { x1: cx - x, z1: cz - z, x2: cx + x, z2: cz + z }); return [0, 0];
  }
  if (tur === 'bina') { // bina 90°'lik adımlarla döner; boşluklar yüzleriyle gider
    for (let n = ((Math.round(derece / 90) % 4) + 4) % 4; n > 0; n--) {
      const b = s.binalar[i], [cx, cz] = orta(b), q = b.bosluk;
      Object.assign(b, { x: cx - b.derinlik / 2, z: cz - b.en / 2, en: b.derinlik, derinlik: b.en });
      if (q) { const y = { sag: q.on, arka: q.sag, sol: q.arka, on: q.sol }; for (const k in y) if (!y[k]) delete y[k]; b.bosluk = y; }
    }
    return [0, 0];
  }
  const G = birlikte ? modulGrup(s, i) : [i]; modulSabitle(s);
  const L = moduller(s), [px, pz] = orta(L[i]); let kay = [0, 0];
  for (const j of G) {
    const m = L[j], [cx, cz] = orta(m), [x, z] = cevir([cx - px, cz - pz], derece), aci = aciNorm((m.aci || 0) + derece);
    const h = j ? s.ekler[j - 1] : s; if (aci) h.aci = aci; else delete h.aci;
    const k = [px + x - m.en / 2, pz + z - m.derinlik / 2];
    if (j) { h.x = k[0]; h.z = k[1]; } else kay = k;
  }
  if (kay[0] || kay[1]) dunyaKaydir(s, -kay[0], -kay[1]);
  return kay;
}
/** Hazır sistemin modül alanları. */
export function sistemModul(k) {
  const t = { ...TABAN, ...SISTEMLER[k].p };
  return { en: t.en, derinlik: t.derinlik, h1: t.h1, h2: t.cati === 'duz' ? t.h1 : t.h2, cati: t.cati, ortu: t.ortu, yon: 'z', cephe: { ...TABAN.cephe, ...(t.cephe || {}) } };
}
/** i. modülün sistemini değiştirir; yeri, ölçüsü ve duvarlı kenarları kalır. */
export function sistemDegis(s, i, k) {
  const m = i ? s.ekler[i - 1] : s, y = sistemModul(k), fark = y.h2 - y.h1, cephe = { ...y.cephe };
  for (const c of ['on', 'arka', 'sol', 'sag']) if (m.cephe[c] === 'duvar') cephe[c] = 'duvar';
  if (m.cati === 'kose') { m.ortu = koseOrtu(y.ortu); return; } // köşe parçası köşe kalır, yalnız malzemesi değişir
  Object.assign(m, { ortu: y.ortu, cati: y.cati, yon: 'z', h2: m.h1 + fark, cephe }); delete m.cita; delete m.tavanZip;
  if (!i) s.sistem = k;
}
/** Yalnız duvardan oluşan tasarıma ilk sistemi koyar; duvarlar ve çevre yerinde kalır. */
export function ilkSistem(s, k, x, z, en, derinlik) {
  dunyaKaydir(s, -x, -z); Object.assign(s, sistemModul(k), { sistem: k, en, derinlik, montaj: 'serbest', ekler: [] });
}
// ---------- evin köşesini saran L: kanat + sabit köşe + 90° dönmüş kanat ----------
/** i. modülden köşeyi döner: yan 'sol' ya da 'sag'. Eklenen kanadın sırasını döner. */
export function koseDon(s, i, yan, boy) {
  modulSabitle(s);
  const m = moduller(s)[i], h = i ? s.ekler[i - 1] : s, D = m.derinlik, x = yan === 'sol' ? m.x + m.en : m.x - D, duz = m.cati !== 'tek', L = boy || Math.max(3, Math.min(m.en, 5));
  const c = { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos' }, aci = aciNorm((m.aci || 0) + (yan === 'sol' ? -90 : 90)), on = m.cephe.on;
  const ortak_ = { h1: m.h1, h2: duz ? m.h1 : m.h2, bag: 'sol', hiza: 'bas', ana: 0 };
  s.ekler.push({ ...ortak_, ...kutuKoy(m, x, m.z, D, D, m.aci), aci: m.aci, cati: 'kose', kk: yan === 'sol' ? 'arkaSag' : 'arkaSol', ortu: koseOrtu(m.ortu), yon: 'z', cephe: { ...c, on, [yan]: on } },
    { ...ortak_, ...kutuKoy(m, x, m.z + D, D, L, aci), aci, cati: duz ? 'duz' : 'tek', ortu: m.ortu, yon: m.yon, cephe: { ...c, on, arka: m.cephe.arka, [yan]: m.cephe[yan] } });
  if (m.cati === 'besik') { h.cati = 'duz'; h.h2 = h.h1; } // beşik çatı köşe dönemez
  h.cephe = { ...h.cephe, [yan]: 'bos' }; if (h.bosluk) delete h.bosluk[yan];
  return s.ekler.length;
}
/** Köşeli tasarımda bir kanadın ölçüsü ya da yüksekliği değişince köşe ve öbür kanat ona uyar. Ana modül kayarsa [x, z] döner. */
export function koseEsle(s, once) {
  const kay = [0, 0], E = once?.ekler || [];
  if (!s.ekler?.length || E.length !== s.ekler.length || ![s, ...s.ekler].some((m) => m.cati === 'kose')) return kay;
  const A = moduller(once), ilk = moduller(s), sira = ilk.filter((m, j) => ['en', 'derinlik', 'h1', 'h2', 'cati'].some((k) => m[k] !== A[j][k])).map((m) => m.i), bitti = new Set();
  if (!sira.length) return kay;
  modulSabitle(s);
  const oz = (j) => (j ? s.ekler[j - 1] : s), yaz = (j, k) => { Object.assign(oz(j), { en: k.en, derinlik: k.derinlik }); if (j) { oz(j).x = k.x; oz(j).z = k.z; } else if (k.x || k.z) { dunyaKaydir(s, -k.x, -k.z); kay[0] += k.x; kay[1] += k.z; } };
  for (const i of sira) for (const c of A) {
    if (c.cati !== 'kose' || ilk[c.i].cati !== 'kose' || bitti.has(c.i)) continue;
    const kanat = A.filter((m) => m !== c && m.cati !== 'kose' && dikAci(m, c)).map((m) => ({ j: m.i, yan: ['sol', 'sag'].find((y) => ortaklar([m, c], m, y).length) })).filter((k) => k.yan);
    if (!kanat.length || (i !== c.i && !kanat.some((k) => k.j === i))) continue;
    bitti.add(c.i);
    const a = kanat.find((k) => k.j === i) || kanat[0], b = kanat.find((k) => k.j !== a.j), K = oz(c.i), kaynak = oz(i), boyu = (j) => (ceyrek(A[j], c) % 2 ? K.en : K.derinlik);
    if (i === c.i) for (const k of kanat) oz(k.j).derinlik = boyu(k.j);
    const h1 = kaynak.h1, egik = kaynak.h2 - h1 > 0.001 && ['tek', 'kose'].includes(kaynak.cati), h2 = egik ? kaynak.h2 : h1;
    Object.assign(K, { h1, h2 });
    for (const k of kanat) if (k.j !== i) { const o = oz(k.j), lamel = (o.ortu || s.ortu) === 'lamel'; Object.assign(o, { h1, h2: lamel ? h1 : h2, cati: egik && !lamel ? 'tek' : 'duz' }); }
    const m = moduller(s)[a.j], db = b ? oz(b.j).derinlik : ceyrek(A[a.j], c) % 2 ? K.derinlik : K.en, x = a.yan === 'sol' ? m.x + m.en : m.x - db;
    const ky = kutuKoy(m, x, m.z, db, m.derinlik, c.aci), by = b && kutuKoy(m, x, m.z + m.derinlik, db, oz(b.j).en, A[b.j].aci);
    if (b?.j === 0) { yaz(c.i, ky); yaz(0, by); } else { if (c.i === 0) { if (b) yaz(b.j, by); yaz(0, ky); } else { yaz(c.i, ky); if (b) yaz(b.j, by); } }
    if (b && !sira.includes(b.j)) sira.push(b.j);
  }
  return kay;
}
/** Köşe tavanının yelpazesi: evin köşesi (tepe), dış kenardaki noktalar (P) ve dış köşenin sırası (hip). */
export function koseIsin(m) {
  const W = m.en, D = m.derinlik, x0 = m.x || 0, z0 = m.z || 0, k = m.kk, n = (L) => Math.max(2, Math.round(L / 1.4)), a = n(W), b = n(D);
  const N = (p, q) => [x0 + (k.endsWith('Sag') ? p : W - p), z0 + (k.startsWith('arka') ? D - q : q)];
  return { tepe: N(0, 0), P: [...Array.from({ length: a + 1 }, (_, i) => N((W * i) / a, D)), ...Array.from({ length: b }, (_, i) => N(W, D - (D * (i + 1)) / b))], hip: a };
}
/** Köşe tavanının üçgen parçaları: w dış kenardaki taban, h eğim boyunca yükseklik. */
export function koseCam(m) {
  const { hip: a, P } = koseIsin(m), b = P.length - 1 - a, dh = m.h2 - m.h1, hA = Math.hypot(m.derinlik, dh), hB = Math.hypot(m.en, dh), y = (w, h) => ({ w, h, h2: 0, a: (w * h) / 2 });
  return [...Array.from({ length: a }, () => y(m.en / a, hA)), ...Array.from({ length: b }, () => y(m.derinlik / b, hB))];
}

/** i. modülü siler. Ana modül silinince yerine sıradaki geçer; son sistem silinince duvarlar kalır. Geriye hiçbir şey kalmayacaksa false. */
export function modulCikar(s, i) {
  modulSabitle(s);
  if (i) { s.ekler.splice(i - 1, 1); return true; }
  const e = s.ekler.shift();
  if (e) {
    if (e.ortu !== s.ortu) s.sistem = ORTU_SISTEM[e.ortu] || s.sistem;
    dunyaKaydir(s, -e.x, -e.z);
    for (const k of MODUL_ALAN) if (e[k] === undefined) delete s[k]; else s[k] = e[k];
    s.montaj = s.cephe.arka === 'duvar' ? 'duvar' : 'serbest'; return true;
  }
  s.sistem = 'duvar'; if (!s.duvarlar?.length) s.bos = true; // hepsi silindi: boş plan
  return true;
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
  if (!k) return L;
  for (const o of mods) {
    if (o === m || !dikAci(o, m)) continue; // eğik duran modüller kenar paylaşmaz
    const q = kenar(cercevede(m, o), KARSI[yuz]);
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

// ---------- pahlı köşe ----------
export const PAH_KOSE = { onSol: 'Ön sol', onSag: 'Ön sağ', arkaSol: 'Arka sol', arkaSag: 'Arka sağ' };
/** Kesilen köşenin iki ucu (dünya): p1 ön/arka kenarda, p2 sol/sağ kenarda. */
export function pahNoktalar(m) {
  const { x, z, en: W, derinlik: D, pah: p } = m;
  if (!p) return null;
  return {
    onSol: { c: [x + W, z], p1: [x + W - p.a, z], p2: [x + W, z + p.b], y1: 'on', y2: 'sol' },
    onSag: { c: [x, z], p1: [x + p.a, z], p2: [x, z + p.b], y1: 'on', y2: 'sag' },
    arkaSol: { c: [x + W, z + D], p1: [x + W - p.a, z + D], p2: [x + W, z + D - p.b], y1: 'arka', y2: 'sol' },
    arkaSag: { c: [x, z + D], p1: [x + p.a, z + D], p2: [x, z + D - p.b], y1: 'arka', y2: 'sag' },
  }[p.kose];
}
/** Köşe kesildiği için kenardan düşen aralık (u cinsinden). */
export function kesikler(m, yuz) {
  const p = m.pah; if (!p) return [];
  const W = m.en, D = m.derinlik;
  const t = {
    onSol: { on: [W - p.a, W], sol: [0, p.b] }, onSag: { on: [0, p.a], sag: [D - p.b, D] },
    arkaSol: { arka: [0, p.a], sol: [D - p.b, D] }, arkaSag: { arka: [W - p.a, W], sag: [0, p.b] },
  }[p.kose][yuz];
  return t ? [t] : [];
}
/** Modülün plan çokgeni (dünya). */
export function modulPoligon(m) {
  const { x, z, en: W, derinlik: D } = m, pn = pahNoktalar(m);
  const K = [['onSag', [x, z]], ['onSol', [x + W, z]], ['arkaSol', [x + W, z + D]], ['arkaSag', [x, z + D]]];
  const r = [];
  for (const [k, c] of K) {
    if (!pn || m.pah.kose !== k) { r.push(c); continue; }
    r.push(...(k === 'onSol' || k === 'arkaSag' ? [pn.p1, pn.p2] : [pn.p2, pn.p1]));
  }
  return r;
}
export const modulAlan = (m) => m.en * m.derinlik - (m.pah ? (m.pah.a * m.pah.b) / 2 : 0);
/** Kenarın bina ya da duvara dayanan aralıkları (u cinsinden): dikme ve cephe konmaz. */
export function engeller(s, m, yuz) {
  const k = kenar(m, yuz); if (!k) return [];
  const yatay = yuz === 'on' || yuz === 'arka', L = [], tol = 0.06;
  const ekle = (v, a, b, t = 0) => {
    if (Math.abs(v - k.v) > t + tol) return;
    const p = Math.max(k.a, a), q = Math.min(k.b, b);
    if (q - p > 0.05) { const u0 = k.u(p), u1 = k.u(q); L.push([Math.min(u0, u1), Math.max(u0, u1)]); }
  };
  // duvar ve bina kenarları modülün ekseninde: dönmüş modül aynı açıdaki duvara da yaslanır
  const parca = (x1, z1, x2, z2, t) => {
    const [a, b] = coz(m, [x1, z1]), [c, d] = coz(m, [x2, z2]);
    if (yatay && Math.abs(d - b) < 1e-3) ekle((b + d) / 2, Math.min(a, c), Math.max(a, c), t);
    if (!yatay && Math.abs(c - a) < 1e-3) ekle((a + c) / 2, Math.min(b, d), Math.max(b, d), t);
  };
  for (const b of s.binalar || []) {
    const X = b.x + b.en, Z = b.z + b.derinlik;
    parca(b.x, b.z, X, b.z); parca(b.x, Z, X, Z); parca(b.x, b.z, b.x, Z); parca(X, b.z, X, Z);
  }
  for (const d of s.duvarlar || []) parca(d.x1, d.z1, d.x2, d.z2, d.k / 2);
  return L.sort((p, q) => p[0] - q[0]);
}
/** Kenarın dikme ve cephe alan açık aralıkları: bitişik modül, bina/duvar ve kesik köşe düşülür. */
export function acikAraliklar(s, mods, m, yuz) {
  const L = yuz === 'on' || yuz === 'arka' ? m.en : m.derinlik;
  return serbestler(L, [...ortaklar(mods, m, yuz), ...engeller(s, m, yuz), ...kesikler(m, yuz)].sort((p, q) => p[0] - q[0]));
}
const kapali = (L, ara) => ara.reduce((t, [a, b]) => t + b - a, 0) > L - 0.05;

export function catiH(s, z, x) {
  const { h1, h2, derinlik: D, cati } = s;
  if (cati === 'kose') { // evin köşesinden dışa iki yana eğim
    const b = (s.kk.startsWith('arka') ? D - z : z) / D, a = x == null ? 0 : (s.kk.endsWith('Sag') ? x : s.en - x) / s.en;
    return h1 + (h2 - h1) * (1 - Math.min(1, Math.max(a, b, 0)));
  }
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

// dikme gözü sayısı; bioklimatikte Albert Genau hesabındaki dikme adediyle aynıdır
export function aksSayisi(s, yuz, L) {
  const d = s.cephe[yuz];
  if (s.ortu === 'lamel') {
    const capraz = s.yon === 'x', yan = yuz === 'sol' || yuz === 'sag';
    if (yuz === 'pah' || yan !== capraz) return 1;
    const [w, b] = capraz ? [s.derinlik, s.en] : [s.en, s.derinlik];
    return Math.max(1, Math.round((agModul(w, b).goz * L) / w));
  }
  const lim = (d === 'bos' || d === 'ucgen') && pergolaMi(s) ? 4.5 : d === 'bos' || d === 'ucgen' ? Math.max(s.maxAks, 4.5) : s.maxAks;
  return Math.max(1, Math.ceil(L / lim - 1e-6));
}

/** Kavisli camın plandaki izi: [p, q] kenarında n eşit yay; dış = kenarın dışa bakan birim yönü. Nokta dizileri döner. */
export function kavisIz(p, q, dis, n, kavis) {
  const { oran = 0.2, ic = false } = kavis || {}, L = Math.hypot(q[0] - p[0], q[1] - p[1]) / n, s = oran * L, R = (L * L / 4 + s * s) / (2 * s), ux = (q[0] - p[0]) / (L * n), uz = (q[1] - p[1]) / (L * n);
  return Array.from({ length: n }, (_, i) => Array.from({ length: 13 }, (_, k) => { const x = (L * k) / 12, y = (s - R + Math.sqrt(Math.max(0, R * R - (x - L / 2) ** 2))) * (ic ? -1 : 1), t = i * L + x; return [p[0] + ux * t + dis[0] * y, p[1] + uz * t + dis[1] * y]; }));
}

export function yuzler(s) {
  const W = s.en, D = s.derinlik;
  // Yan adları ön cepheye DIŞARIDAN bakana göredir: x = W solda kalır.
  return [
    { ad: 'on', L: W, rot: 0, org: [0, 0, 0], top: (u) => catiH(s, 0, u) },
    { ad: 'sol', L: D, rot: -Math.PI / 2, org: [W, 0, 0], top: (u) => catiH(s, u, W) },
    { ad: 'arka', L: W, rot: Math.PI, org: [W, 0, D], top: (u) => catiH(s, D, W - u) },
    { ad: 'sag', L: D, rot: Math.PI / 2, org: [0, 0, D], top: (u) => catiH(s, D - u, 0) },
    ...(s.pah ? [pahYuzu(s)] : []),
  ];
}
// kesik köşenin cephesi: yerel x kenar boyunca, +z içeri
function pahYuzu(s) {
  const pn = pahNoktalar({ ...s, x: 0, z: 0 });
  let [a, b] = [pn.p1, pn.p2];
  const ic = (p, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], th = Math.atan2(-dz, dx); return [Math.sin(th), Math.cos(th), th]; };
  let [nx, nz, th] = ic(a, b);
  const cx = s.en / 2 - a[0], cz = s.derinlik / 2 - a[1];
  if (nx * cx + nz * cz < 0) { [a, b] = [b, a]; [nx, nz, th] = ic(a, b); }
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { ad: 'pah', L, rot: th, org: [a[0], 0, a[1]], top: (u) => catiH(s, a[1] + ((b[1] - a[1]) * u) / L), pah: true };
}

// ---------- yardımcılar ----------
function kutu(w, h, d, mat, x, y, z, golge = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = golge; m.receiveShadow = true;
  return m;
}
/** Üç noktalı levha: t kalınlık (0 ise tek yüzey, cam). */
function levha(U, t, mat) {
  const [a, b, c] = U, n = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) > 0 ? [a, c, b] : [a, b, c], P = [], uv = [];
  const ucgen = (...K) => { for (const k of K) { P.push(...k); uv.push(k[0], k[2]); } };
  const ust = n.map(([x, y, z]) => [x, y + t, z]); ucgen(...ust);
  if (t) { ucgen(n[0], n[2], n[1]); for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; ucgen(ust[i], n[i], n[j]); ucgen(ust[i], n[j], ust[j]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = !!t; m.receiveShadow = true; return m;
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
let KM = null; // cam kenarı malzemesi (olustur çağrısında M'den)
function cam(w, h, mat, x, y, z = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x + w / 2, y + h / 2, z);
  m.renderOrder = 2;
  if (KM) m.add(camKenar(w, h, 0.02, KM)); // 4+12+4 ısıcam kalınlığı
  return m;
}

// ---------- cephe dolguları (yerel: x 0..Lb, y 0..H, z = 0 düzlem, +z içeri) ----------
function dolguKatlanir(Lb, H, M) {
  const g = new THREE.Group();
  const k = Math.max(2, Math.ceil(Lb / 0.6 - 1e-6)); // kanat en fazla 600 mm (2B hesapla aynı: ag_geometry)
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
const M_LOGO_Z = 0.006;
const KUMAS_OLCEK = 14; // dokuda 1 m'de 14 tekrar (dokunun kendi hücresi ince)
function kumasUV(mesh, w, h) { const uv = mesh.geometry.attributes.uv; uv.setXY(0, 0, h * KUMAS_OLCEK); uv.setXY(1, w * KUMAS_OLCEK, h * KUMAS_OLCEK); uv.setXY(2, 0, 0); uv.setXY(3, w * KUMAS_OLCEK, 0); uv.needsUpdate = true; }
function dolguZip(Lb, H, M) {
  const g = new THREE.Group();
  // kasa: kare gövde + yuvarlatılmış ön kapak + uç kapakları
  g.add(kutu(Lb, 0.12, 0.1, M.frame, Lb / 2, H - 0.06, 0.012));
  const on = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, Lb, 24, 1, false, 0, Math.PI), M.frame);
  on.rotation.z = Math.PI / 2; on.scale.set(1, 1, 0.45); on.position.set(Lb / 2, H - 0.06, -0.038); on.castShadow = true; g.add(on);
  const kap = M.zipKapak || (M.zipKapak = new THREE.MeshStandardMaterial({ color: '#2a2d30', roughness: 0.6 }));
  for (const x of [0.004, Lb - 0.004]) g.add(kutu(0.008, 0.13, 0.13, kap, x, H - 0.06, 0));
  // yan raylar: U profil, içinde fermuar kanalı
  for (const x of [0.022, Lb - 0.022]) { g.add(kutu(0.044, H - 0.12, 0.062, M.frame, x, (H - 0.12) / 2, 0)); g.add(kutu(0.012, H - 0.13, 0.064, kap, x + (x < Lb / 2 ? 0.012 : -0.012), (H - 0.12) / 2, -0.001, false)); }
  const kumas = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.zip);
  kumas.renderOrder = 3;
  const bar = new THREE.Group(), bw = Lb - 0.06;
  bar.add(kutu(bw, 0.05, 0.045, M.frame, Lb / 2, 0.006, 0), kutu(bw, 0.012, 0.03, kap, Lb / 2, -0.024, 0, false)); // alt profil + fitil
  g.add(kumas, bar);
  const kw = Lb - 0.07;
  const ust = H - 0.13, zl = M.logoBu && M.zipLogo;
  let logo = null;
  if (zl) { // müşteri logosu: kumaşla birlikte iner, kasaya sarılan kısmı görünmez
    const w = Math.min(Lb * zl.en, (ust * 0.92) / zl.oran), h = w * zl.oran, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), zl.mat);
    m.rotation.y = M.logoTers ? 0 : Math.PI; m.renderOrder = 4; m.castShadow = false; g.add(m); logo = { m, h, y: zl.y * (ust - h) };
  }
  const upd = (t) => {
    const hz = Math.max(0.01, ust * (1 - t));
    kumas.scale.set(kw, hz, 1); kumasUV(kumas, kw, hz);
    kumas.position.set(Lb / 2, ust - hz / 2, 0);
    kumas.visible = hz > 0.02;
    bar.position.y = ust - hz;
    if (logo) {
      const y = ust - hz + logo.y, gor = Math.min(logo.h, ust - y), uv = logo.m.geometry.attributes.uv;
      logo.m.visible = gor > 0.01;
      if (gor > 0.01) { logo.m.scale.y = gor / logo.h; logo.m.position.set(Lb / 2, y + gor / 2, M_LOGO_Z * Math.cos(logo.m.rotation.y)); uv.setY(0, gor / logo.h); uv.setY(1, gor / logo.h); uv.needsUpdate = true; }
    }
  };
  upd(1);
  return { g, k: 1, upd };
}
const citaVar = (ana, c) => (c && !['bos', 'duvar', 'zip'].includes(ana) ? c : null); // çıta yalnız camlı dolguda
const DOLGU_FN = { sabit: dolguSabit, kavis: dolguKavis, surme: dolguSurme, giyotin: dolguGiyotin, katlanir: dolguKatlanir, zip: dolguZip,
  ...Object.fromEntries(Object.keys(DOGRAMA).map((k) => [k, (L, H, M) => dolguDograma(k, L, H, M)])) };
const ANIM_AD = { surme: 'surme', giyotin: 'giyotin', katlanir: 'katlanir', zip: 'zip', c60kapi: 'kapi', c60dograma: 'kapi', aldox: 'kapi', alukapi: 'kapi', alupencere: 'kapi' };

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
// yalnız duvar: her duvarın boyu dışarıdan, yüksekliği ucundan
function duvarOlculer(s) {
  const g = new THREE.Group(), K = duvarKutu(s.duvarlar), cx = (K.x0 + K.x1) / 2, cz = (K.z0 + K.z1) / 2;
  const sc = Math.max(0.6, Math.min(1.4, Math.max(K.x1 - K.x0, K.z1 - K.z0) * 0.115)), o = 0.35 + sc * 0.4;
  const mat = new THREE.LineBasicMaterial({ color: 0x24323a, depthTest: false });
  const cizgi = (...p) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p.map((q) => new THREE.Vector3(...q))), mat); l.renderOrder = 9; g.add(l); };
  s.duvarlar.forEach((d, i) => {
    const L = duvarBoy(d) || 1, ux = (d.x2 - d.x1) / L, uz = (d.z2 - d.z1) / L; let nx = uz, nz = -ux;
    const yon = nx * ((d.x1 + d.x2) / 2 - cx) + nz * ((d.z1 + d.z2) / 2 - cz); if (yon < -0.01 || (Math.abs(yon) <= 0.01 && nz > 0)) { nx = -nx; nz = -nz; }
    const a = [d.x1 + nx * o, 0.03, d.z1 + nz * o], b = [d.x2 + nx * o, 0.03, d.z2 + nz * o];
    cizgi(a, b); for (const p of [a, b]) cizgi([p[0] - nx * 0.2, 0.03, p[2] - nz * 0.2], [p[0] + nx * 0.2, 0.03, p[2] + nz * 0.2]);
    let e = etiket(m_(L), sc); e.position.set((a[0] + b[0]) / 2, 0.3, (a[2] + b[2]) / 2); g.add(e);
    if (i && Math.abs(s.duvarlar[i - 1].h - d.h) < 0.005) return; // aynı yükseklik yinelenmez
    const hx = d.x1 - ux * 0.35 + nx * 0.2, hz = d.z1 - uz * 0.35 + nz * 0.2;
    cizgi([hx, 0, hz], [hx, d.h, hz]); e = etiket(m_(d.h), sc); e.position.set(hx, d.h / 2, hz); g.add(e);
  });
  return g;
}

/** Duvara ön taraftan (yan duvarda dışarıdan) bakınca yerel başlangıç solda mı? Ekranda sol, x'in büyük ucudur. */
export function duvarSolda0(s, d) {
  const dx = d.x2 - d.x1, dz = d.z2 - d.z1;
  if (Math.abs(dx) > 0.05 * Math.hypot(dx, dz)) return dx < 0;
  const k = kapsam(s); // derinlik boyunca duvar: dışarıdan bakılır; yerel +z = (−dz, dx) / L yönünde x
  return -dz * ((k.x0 + k.x1) / 2 - (d.x1 + d.x2) / 2) < 0;
}

// ---------- ana kurucu ----------
export function olustur(s, M) {
  s = normalize(s);
  KM = M;
  const root = new THREE.Group();
  let yer = ''; // hareketli parçanın sahibi: m0:on, m1:tavan, d2:0, b0:on:1. Dokunulan sistem tek başına çalışsın diye.
  const anim = Object.fromEntries(['surme', 'giyotin', 'katlanir', 'kapi', 'zip', 'tavan', 'tavanZip'].map((k) => [k, []]));
  const animEkle = (k, f) => { f.yer = yer; anim[k].push(f); };
  const olcu = new THREE.Group();
  const mods = moduller(s);
  const perg = pergolaMi(s);
  const tek = mods.length === 1;
  const yapi = new THREE.Group(), tasarim = new THREE.Group(), Y0 = s.zeminY || 0;
  tasarim.position.y = Y0; olcu.position.y = Y0; yapi.add(tasarim);
  root.add(yapi, olcu);

  // duvar kenarları (dünya): üzerlerine dikme konmaz
  const duvarlar = [];
  for (const md of mods) for (const y of ['on', 'arka', 'sol', 'sag']) {
    for (const [a, b] of engeller(s, md, y)) duvarlar.push([a, b].map((u) => dondur(md, yuzNokta(md, y, u)))); // bina / duvar dayanağı
    if (md.cephe[y] !== 'duvar') continue;
    for (const [a, b] of acikAraliklar(s, mods, md, y)) duvarlar.push([a, b].map((u) => dondur(md, yuzNokta(md, y, u))));
  }
  const duvarUstu = (x, z) => duvarlar.some(([[ax, az], [bx, bz]]) => Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) < 1e-6 && x >= Math.min(ax, bx) - 1e-4 && x <= Math.max(ax, bx) + 1e-4 && z >= Math.min(az, bz) - 1e-4 && z <= Math.max(az, bz) + 1e-4);

  // dikmeler dünya koordinatında tutulur; iki modülün köşe dikmesi yakınsa ortadaki tek dikmeye iner
  const dikmeler = [];
  const bilgiler = [], boslukBilgi = [];
  // ---------- duvar boşluklarına ürün: her ev sahibi duvarın yerel ekseninde ----------
  const logoVar = (k) => !!s.zipLogo && (s.zipLogo.yuz === 'hepsi' || k === 'on');
  M.kavis = s.kavis;
  const boslukKur = (grup, liste, zc, ad, boy, duv, solda0, on) => {
    const sahip = yer;
    liste.forEach((b, j) => {
      yer = `${sahip}:${j}`;
      const W = b.en - 0.01, hMin = Math.min(b.h, b.h2 ?? b.h), hMax = Math.max(b.h, b.h2 ?? b.h), H = hMin - (b.kemer && b.dolgu !== 'sabit' ? b.kemer : 0) - 0.005, egimli = b.h2 != null;
      const kayit = { ad, no: j + 1, boy, duv, solda0, b, dolgu: b.dolgu, aks: 1, kanat: 0, L: W, H, parca: [], alu: 0 };
      boslukBilgi.push(kayit);
      if (b.dolgu === 'bos') return;
      const g = new THREE.Group(); g.position.set(b.u + 0.005, b.alt, zc); grup.add(g);
      M.cita = citaVar(b.dolgu, b.cita); M.kapi = b.kapi; M.logoBu = b.dolgu === 'zip' && (s.zipLogo?.yuz === 'hepsi' || on); M.logoTers = solda0;
      const ust = (x) => ustYuk(b, x) - b.alt - 0.005;
      const koy = (d, x0) => { d.g.position.set(x0, 0, !d.orta && b.dolgu === 'giyotin' ? -d.derinlik / 2 : 0); g.add(d.g); kayit.kanat += d.k; kayit.alu += d.alu || 0; if (d.upd) animEkle(ANIM_AD[b.dolgu], d.upd); for (const p of d.parca || []) kayit.parca.push({ ...p, p: p.p.map(([x, y]) => [x + x0, y]) }); };
      if (egimli && b.dolgu === 'sabit') koy(dolguEgik(W, ust, M), 0);
      else if (b.kemer && b.dolgu === 'sabit') koy(dolguKemer(W, b.h - 0.005, b.kemer, M), 0);
      else {
        const na = kayit.aks = Math.max(1, Math.ceil(W / (DOGRAMA[b.dolgu] ? 99 : b.dolgu === 'zip' ? 6 : s.maxAks) - 1e-6));
        for (let i = 0; i < na; i++) koy(DOLGU_FN[b.dolgu](W / na, H, M), (i * W) / na);
        if (b.kemer) { const d = dolguKemer(W, b.h - 0.005, b.kemer, M, H); g.add(d.g); kayit.ust = d.parca; kayit.alu += d.alu; kayit.ustAlu = d.alu; }
        if (hMax - hMin > 0.1) { const d = dolguEgik(W, ust, M, { taban: H }); g.add(d.g); kayit.ust = d.parca; kayit.alu += d.alu; kayit.ustAlu = d.alu; }
      }
      M.cita = null; M.kapi = null; M.logoBu = false; M.logoTers = false;
    });
  };
  // ---------- yüksek modülün alçak komşusu üstündeki boşluk: üçgen / yamuk sabit dolgu (cam ya da kompozit, C60 / Aldox kasa) ----------
  const ustBilgi = [];
  const ustBosluk = (fg, md, y, a, b) => {
    const komsuH = (u) => { const p = dondur(md, yuzNokta(md, y.ad, u)); let h = 0; for (const o of mods) { if (o === md || o.gizli) continue; const [lx, lz] = coz(o, p); if (lx < o.x - 0.03 || lx > o.x + o.en + 0.03 || lz < o.z - 0.03 || lz > o.z + o.derinlik + 0.03) continue; h = Math.max(h, catiH(o, Math.min(o.derinlik, Math.max(0, lz - o.z)), Math.min(o.en, Math.max(0, lx - o.x))) + 0.06); } return h; };
    const n = Math.max(2, Math.ceil((b - a) / 0.25)), U = Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n);
    const alt = U.map(komsuH), ust = U.map((u) => y.top(u) - 0.16);
    if (!alt.some((h, k) => ust[k] - h > 0.08) || alt.every((h) => h <= 0.1)) return;
    const PR = s.ustDolgu.profil === 'aldox' ? { f: 0.0425, d: 0.0454 } : { f: 0.0492, d: 0.06 }, kompozit = s.ustDolgu.tip === 'kompozit';
    const grp = new THREE.Group(); grp.name = 'ustDolgu'; fg.add(grp);
    const cub = (p, q, w, mat) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.01) return; const m = kutu(L, w, PR.d, mat, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0); m.rotation.z = Math.atan2(q[1] - p[1], q[0] - p[0]); grp.add(m); };
    const P = U.map((u, k) => [u, alt[k], Math.max(alt[k], ust[k])]);
    for (let k = 1; k < P.length; k++) { cub([P[k - 1][0], P[k - 1][1] + PR.f / 2], [P[k][0], P[k][1] + PR.f / 2], PR.f, M.frame); cub([P[k - 1][0], P[k - 1][2] - PR.f / 2], [P[k][0], P[k][2] - PR.f / 2], PR.f, M.frame); }
    const nd = Math.max(1, Math.round((b - a) / 0.9)), dik = [];
    for (let k = 0; k <= nd; k++) { const u = a + ((b - a) * k) / nd, h0 = komsuH(u), h1 = y.top(u) - 0.16; dik.push(u); if (h1 - h0 > PR.f * 2) cub([u + (k === 0 ? PR.f / 2 : k === nd ? -PR.f / 2 : 0), h0], [u + (k === 0 ? PR.f / 2 : k === nd ? -PR.f / 2 : 0), h1], PR.f, M.frame); }
    let alan_ = 0;
    for (let k = 1; k < dik.length; k++) { // her gözde dolgu levhası
      const u0 = dik[k - 1] + PR.f / 2, u1 = dik[k] - PR.f / 2, ic = U.filter((u) => u > u0 && u < u1), xs = [u0, ...ic, u1];
      const alttan = xs.map((u) => [u, komsuH(u) + PR.f]), usten = xs.map((u) => [u, y.top(u) - 0.16 - PR.f]).reverse();
      const pts = [...alttan, ...usten].filter((q, j, A) => j === 0 || Math.hypot(q[0] - A[j - 1][0], q[1] - A[j - 1][1]) > 1e-4);
      const yuk = xs.map((u) => y.top(u) - 0.16 - komsuH(u) - 2 * PR.f); if (Math.max(...yuk) < 0.03) continue;
      const sh = new THREE.Shape(pts.map(([x, yy]) => new THREE.Vector2(x, Math.max(yy, komsuH(x) + PR.f))));
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(sh), kompozit ? M.kompozit || M.panel : M.glass); mesh.renderOrder = 2; mesh.material.side = THREE.DoubleSide; grp.add(mesh);
      alan_ += xs.slice(1).reduce((t, u, j) => t + ((u - xs[j]) * (Math.max(0, yuk[j]) + Math.max(0, yuk[j + 1]))) / 2, 0);
    }
    ustBilgi.push({ i: md.i, yuz: y.ad, L: b - a, hMax: Math.max(...P.map((q) => q[2] - q[1])), alan: alan_, tip: s.ustDolgu.tip, profil: s.ustDolgu.profil });
  };
  const delikler = []; // modül duvarındaki boşluklar, dünya: binaya yaslı duvarda bina da delinir
  const urunG = new THREE.Group(); // serbest duvar ve binadaki ürünler: fotoğraf modunda da görünür
  const lambalar = [], isikBilgi = { metre: 0, spot: 0 };
  let P0 = 0.12, BH0 = 0.16;

  for (const md of mods) {
    if (md.gizli) {
      olcu.add(duvarOlculer(s));
      bilgiler.push({ i: 0, x: md.x, z: md.z, en: md.en, derinlik: md.derinlik, aks: {}, cepheBilgi: {}, ortak: {}, engel: {}, P: P0, BH: BH0, montaj: 'serbest' });
      continue;
    }
    const ms = { ...s, ayak: md.ayak, kapi: md.kapi, en: md.en, derinlik: md.derinlik, h1: md.h1, h2: md.h2, cati: md.cati, kk: md.kk, cephe: md.cephe, yon: md.yon, ortu: md.ortu, pah: md.pah, tavanZip: md.tavanZip, cita: md.cita, bosluk: md.bosluk };
    const [gx, gz] = dondur(md, [md.x, md.z]), ga = ((md.aci || 0) * Math.PI) / 180;
    ms.montaj = (md.cephe.arka === 'duvar' && !ortaklar(mods, md, 'arka').length) || kapali(md.en, engeller(s, md, 'arka')) ? 'duvar' : 'serbest';
    const W = ms.en, D = ms.derinlik;
    const capraz = ms.yon === 'x';
    const bio = ms.ortu === 'lamel' ? bioflexYapi(capraz ? { W: D, D: W, H: ms.h1, montaj: ms.montaj } : { W, D, H: ms.h1, montaj: ms.montaj }, M) : null;
    if (bio && capraz) { bio.g.rotation.y = Math.PI / 2; bio.g.position.z = D; } // lameller derinlik boyunca
    if (bio) bio.bilgi.boy = (capraz ? D : W) / bio.bilgi.nb - 0.3;
    const P = bio ? bio.bilgi.P : pergolaMi(ms) ? 0.15 : 0.12;
    const BH = bio ? bio.bilgi.BH : pergolaMi(ms) ? 0.24 : 0.16;
    if (md.i === 0) { P0 = P; BH0 = BH; }
    const g = new THREE.Group();
    g.position.set(gx, 0, gz); g.rotation.y = ga;
    tasarim.add(g);

    // zemin döşemesi
    const pad = kutu(W + 0.8, 0.04, D + 0.8, M.doseme || M.pad, W / 2, 0.02 + md.i * 0.0007, D / 2, false);
    pad.receiveShadow = true; pad.name = 'cevre'; g.add(pad);

    const YZ = yuzler(ms);
    const aks = {}, cepheBilgi = {}, ortak = {}, engel = {};
    let pahFg = null;
    const maxH = Math.max(ms.h1, ms.h2);

    for (const y of YZ) {
      const tip = ms.cephe[y.ad]; yer = `m${md.i}:${y.ad}`;
      ortak[y.ad] = ortaklar(mods, md, y.ad);
      engel[y.ad] = y.pah ? [] : engeller(s, md, y.ad);
      const aralik = y.pah ? [[0, y.L]] : acikAraliklar(s, mods, md, y.ad);
      const fg = new THREE.Group();
      fg.position.set(...y.org); fg.rotation.y = y.rot;
      g.add(fg);
      if (y.pah) pahFg = fg;
      if (!y.pah && s.ustDolgu?.tip !== 'yok') for (const [a, b] of ortak[y.ad]) ustBosluk(fg, md, y, a, b);
      if (tip === 'duvar') {
        for (const [a, b] of aralik) {
          const uz = tek ? b - a + 2.4 : b - a, hW = maxH + 0.9, bl = (ms.bosluk?.[y.ad] || []).filter((o) => o.u > a - 1e-3 && o.u + o.en < b + 1e-3);
          if (bl.length) {
            const w = delikliDuvar((a + b - uz) / 2, (a + b + uz) / 2, hW, -0.3, 0, bl, M.wall); w.traverse((o) => { o.name = 'cevre'; }); fg.add(w);
            boslukKur(fg, bl, -0.15, `${mods.length > 1 ? `M${md.i + 1} ` : ''}${AD[y.ad]}`, y.L, hW, true, false);
            for (const o of bl) { const p = dondur(md, yuzNokta(md, y.ad, o.u)), q = dondur(md, yuzNokta(md, y.ad, o.u + o.en)); delikler.push({ a: p, b: q, o }); }
            continue;
          }
          const w = kutu(uz, hW, 0.3, M.wall, (a + b) / 2, hW / 2, -0.15);
          w.name = 'cevre'; fg.add(w);
        }
        continue;
      }
      const [ana, ek] = tip.split('+');
      let n = 0, gozler = 0, kanat = 0, Hmin = Infinity, Ls = 0, ucgen = false, alu = 0;
      const parca = [], ustCam = [];
      for (const [a, b] of aralik) {
        const len = b - a, na = aksSayisi(ms, y.ad, len);
        // dolgu dikme gözünden geniş olabilir: bioklimatikte göz, dikme eklemeden bölünür (zip tek parça 6 m'ye kadar)
        const bol = bio && tip !== 'bos' ? Math.max(1, Math.ceil(len / na / (ana === 'zip' ? 6 : s.maxAks) - 1e-6)) : 1, nd = na * bol;
        gozler += na; n += nd; Ls += len;
        // dikmeler
        const araDikme = y.ad === 'on' || y.ad === 'arka' || tip !== 'bos' || (!pergolaMi(ms) && D > 6.5);
        // dikme koy: u kenar boyu konumu; ek = kullanıcının eklediği ayak
        const ayakKoy = (u, ek) => {
          if (ms.ortu === 'tente') return; // tente duvara asılır, ayağı yoktur
          let lx = y.org[0] + Math.cos(y.rot) * u, lz = y.org[2] - Math.sin(y.rot) * u;
          if (y.pah) { lx += Math.sin(y.rot) * P * 0.5; lz += Math.cos(y.rot) * P * 0.5; } // açılı kenarda dikme içeri
          if (duvarUstu(...dondur(md, [md.x + lx, md.z + lz]))) return;
          const cx = Math.min(W - P / 2, Math.max(P / 2, lx)), cz = Math.min(D - P / 2, Math.max(P / 2, lz));
          const [wx, wz] = dondur(md, [md.x + cx, md.z + cz]);
          const h = catiH(ms, cz, cx) - 0.02;
          const var_ = dikmeler.find((d) => dikAci(d.md, md) && Math.hypot(d.x - wx, d.z - wz) < Math.max(0.3, P * 2.2));
          if (var_) {
            if (var_.md !== md) { // komşu modülün dikmesi: ikisinin ortasına al
              var_.x = (var_.x + wx) / 2; var_.z = (var_.z + wz) / 2;
              const [vx, vz] = coz(var_.md, [var_.x, var_.z]);
              var_.mesh.position.x = vx - var_.md.x; var_.mesh.position.z = vz - var_.md.z;
            }
            return;
          }
          let mesh;
          if (bio) {
            mesh = bioflexDikme(ms.h1, M, { kose: [cx < W / 2 ? -1 : 1, cz < D / 2 ? -1 : 1] });
            mesh.position.set(cx, 0.04, cz); mesh.scale.y = (ms.h1 - BH - 0.04) / (ms.h1 - BH);
          } else { mesh = kutu(P, h, P, M.frame, cx, h / 2, cz); }
          g.add(mesh);
          dikmeler.push({ x: wx, z: wz, md, mesh, P, i: md.i, y: y.ad, u: +u.toFixed(3), ek });
        };
        const silinen = (u) => (ms.ayak?.sil || []).some((q) => q.y === y.ad && Math.abs(q.u - u) < 0.05);
        for (let i = 0; i <= na; i++) {
          if (!araDikme && i > 0 && i < na) continue;
          const u = a + (i * len) / na;
          if (silinen(u)) continue;
          ayakKoy(u, false);
        }
        for (const q of ms.ayak?.ek || []) if (q.y === y.ad && q.u > a - 1e-3 && q.u < b + 1e-3) ayakKoy(q.u, true);
        if (tip === 'bos') continue;
        // cephe dolgusu
        const H = Math.min(y.top(a), y.top(b)) - BH - 0.04; // 4 cm zemin döşemesi
        Hmin = Math.min(Hmin, H);
        const tepe = (u) => y.top(u) - BH, egimliDolgu = EGIMLI.includes(ana);
        for (let i = 0; i < nd; i++) {
          const u0 = a + (i * len) / nd - (i % bol ? P / 2 : 0), u1 = a + ((i + 1) * len) / nd + ((i + 1) % bol ? P / 2 : 0);
          const Lb = u1 - u0 - P - 0.01;
          M.cita = citaVar(ana, ms.cita?.[y.ad]); M.kapi = ms.kapi?.[y.ad];
          M.logoBu = logoVar(y.ad);
          const xb = u0 + P / 2 + 0.005;
          const d = egimliDolgu ? dolguEgik(Lb, (x) => tepe(xb + x) - 0.04, M, { kir: ms.cati === 'besik' ? [y.L / 2 - xb] : [], taban: ana === 'ucgen' ? H : 0 }) : DOLGU_FN[ana](Lb, H, M);
          M.cita = null; M.kapi = null;
          d.g.position.set(xb, 0.04, d.orta ? P / 2 : d.derinlik ? Math.max(0, (P - d.derinlik) / 2) : P / 2);
          for (const p of d.parca || []) parca.push({ ...p, p: p.p.map(([x, yy]) => [x + xb, yy + 0.04]) });
          alu += d.alu || 0;
          fg.add(d.g);
          kanat += d.k;
          if (d.upd) animEkle(ANIM_AD[ana], d.upd);
          if (ek === 'zip') { // zip perde dış yüzde, camın önünde
            const z = dolguZip(Lb + P * 0.6, H, M);
            z.g.position.set(u0 + P * 0.2 + 0.005, 0.04, -0.075);
            fg.add(z.g); animEkle('zip', z.upd);
          }
          M.logoBu = false;
        }
        // üstte üçgen / yamuk sabit cam
        const Hu = H + 0.04;
        const ustMax = Math.max(tepe(a), tepe(b), tepe((a + b) / 2));
        if (ana !== 'zip' && !egimliDolgu && ustMax - Hu > 0.08) {
          fg.add(kutu(len, 0.08, 0.08, M.frame, (a + b) / 2, Hu + 0.04, P / 2));
          const sh = new THREE.Shape();
          sh.moveTo(a, Hu + 0.08); sh.lineTo(b, Hu + 0.08); sh.lineTo(b, tepe(b));
          if (ms.cati === 'besik' && (y.ad === 'sag' || y.ad === 'sol') && a < y.L / 2 && b > y.L / 2) sh.lineTo(y.L / 2, tepe(y.L / 2));
          sh.lineTo(a, tepe(a)); sh.closePath();
          const tri = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.glass);
          tri.position.z = P / 2; tri.renderOrder = 2; fg.add(tri);
          for (let i = 1; i < nd; i++) {
            const u = a + (i * len) / nd;
            const hh = tepe(u) - (Hu + 0.08);
            if (hh > 0.05) fg.add(kutu(0.05, hh, 0.06, M.frame, u, Hu + 0.08 + hh / 2, P / 2));
          }
          ucgen = true;
          for (let i = 0; i < nd; i++) { const q = a + (i * len) / nd, w = a + ((i + 1) * len) / nd, h = [q, w, ...(ms.cati === 'besik' && q < y.L / 2 && w > y.L / 2 ? [y.L / 2] : [])].map((u) => Math.max(0, tepe(u) - Hu - 0.08)); ustCam.push({ w: len / nd, h: Math.max(...h), h2: Math.min(...h) }); }
        }
      }
      aks[y.ad] = gozler;
      if (tip !== 'bos' && n) cepheBilgi[y.ad] = { aks: n, kanat, H: Hmin, L: Ls, ucgen, cita: citaVar(ana, ms.cita?.[y.ad]), ustCam, ...(parca.length ? { parca, alu } : {}) };
    }

    // kirişler (çevre + mahya)
    if (ms.cati === 'kose') {
      const yb = (x, z) => catiH(ms, z, x) - BH / 2, kr = (x0, z0, x1, z1) => g.add(cubuk([x0, yb(x0, z0), z0], [x1, yb(x1, z1), z1], P, BH, M.frame)), q = P / 2;
      kr(0, q, W, q); kr(0, D - q, W, D - q); kr(q, 0, q, D); kr(W - q, 0, W - q, D);
      const { tepe, P: U, hip } = koseIsin({ ...ms, x: 0, z: 0 }); kr(...tepe, ...U[hip]); // köşegen taşıyıcı
    } else if (!bio && ms.ortu !== 'tente') {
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
    const roofG = new THREE.Group(); yer = `m${md.i}:tavan`;
    g.add(roofG);
    const camM = M.tavanCam || M.glass;
    if (ms.cati === 'kose') {
      const { tepe, P: U } = koseIsin({ ...ms, x: 0, z: 0 }), dolu = doluTavan(ms.ortu), mat = ms.ortu === 'panel' ? M.panel : ms.ortu === 'kompozit' ? M.kompozit || M.panel : camM, N = ([x, z], y) => [x, catiH(ms, z, x) + y, z];
      const ray = (u, y, w, h, m0) => roofG.add(cubuk(N(tepe, y), N(u, y), w, h, m0));
      if (dolu) { for (const u of U.slice(1, -1)) ms.ortu === 'panel' ? ray(u, 0.08, 0.04, 0.03, M.panel) : ray(u, 0.057, 0.012, 0.006, M.fitil || M.frame); } else for (const u of U) ray(u, 0.05, 0.07, 0.1, M.frame);
      for (let i = 1; i < U.length; i++) { const m0 = levha([tepe, U[i - 1], U[i]].map((u) => N(u, dolu ? 0.005 : 0.11)), dolu ? 0.05 : 0, mat); if (!dolu) m0.renderOrder = 2; roofG.add(m0); }
    } else if (ms.ortu === 'camSabit' || ms.ortu === 'camSurme' || doluTavan(ms.ortu)) {
      const nr = Math.max(2, Math.ceil(W / 0.75));
      const xs = Array.from({ length: nr + 1 }, (_, i) => (i * W) / nr);
      for (const [z0, z1] of profil(ms)) {
        const y0 = catiH(ms, z0), y1 = catiH(ms, z1);
        if (!doluTavan(ms.ortu)) {
          for (const x of xs) {
            const cx = Math.min(W - 0.03, Math.max(0.03, x));
            roofG.add(cubuk([cx, y0 + 0.05, z0], [cx, y1 + 0.05, z1], 0.06, 0.1, M.frame));
          }
        }
        const dz = z1 - z0, dy = y1 - y0, len = Math.hypot(dz, dy);
        const ang = -Math.atan2(dy, dz);
        const u = new THREE.Vector3(0, dy / len, dz / len);
        if (ms.ortu === 'panel') {
          const pn = kutu(W + 0.1, 0.06, len + 0.05, M.panel, W / 2, (y0 + y1) / 2 + 0.03, (z0 + z1) / 2);
          pn.rotation.x = ang; roofG.add(pn);
          const nrib = Math.ceil(W / 0.333);
          for (let i = 0; i <= nrib; i++) {
            const rx = Math.min(W, (i * W) / nrib);
            roofG.add(cubuk([rx, y0 + 0.08, z0], [rx, y1 + 0.08, z1], 0.04, 0.03, M.panel));
          }
          continue;
        }
        if (ms.ortu === 'kompozit') { // düz yüzeyli alüminyum kompozit levha, 125 cm'de bir derz
          const kp = M.kompozit || M.panel;
          const pn = kutu(W + 0.08, 0.05, len + 0.04, kp, W / 2, (y0 + y1) / 2 + 0.03, (z0 + z1) / 2);
          pn.rotation.x = ang; roofG.add(pn);
          const nd = Math.max(1, Math.round(W / 1.25));
          for (let i = 1; i < nd; i++) roofG.add(cubuk([(i * W) / nd, y0 + 0.057, z0], [(i * W) / nd, y1 + 0.057, z1], 0.012, 0.006, M.fitil || M.frame));
          continue;
        }
        for (let i = 0; i < nr; i++) {
          const xa = xs[i] + 0.03, xb = xs[i + 1] - 0.03, bw = xb - xa;
          const parca = ms.ortu === 'camSurme' ? 3 : 1;
          const pl = len / parca;
          for (let k = 0; k < parca; k++) {
            const geo = new THREE.PlaneGeometry(bw, pl * 1.02);
            geo.rotateX(-Math.PI / 2);
            const mesh = new THREE.Mesh(geo, camM); mesh.renderOrder = 2;
            const kn = camKenar(bw, pl * 1.02, 0.012, M, false); kn.rotation.x = -Math.PI / 2; mesh.add(kn);
            const zc = z0 + (dz * (k + 0.5)) / parca, yc = y0 + (dy * (k + 0.5)) / parca + 0.11;
            const off = ms.ortu === 'camSurme' && k < parca - 1 ? -0.03 * (parca - 1 - k) : 0;
            const base = new THREE.Vector3(xa + bw / 2, yc + off, zc);
            mesh.position.copy(base);
            mesh.rotation.x = ang;
            roofG.add(mesh);
            if (ms.ortu === 'camSurme' && k < parca - 1) {
              const dist = (parca - 1 - k) * pl * 0.94;
              animEkle('tavan', (t) => mesh.position.copy(base).addScaledVector(u, t * dist));
            }
          }
        }
      }
    } else if (bio) {
      roofG.add(bio.g);
      animEkle('tavan', bio.upd);
    } else if (ms.ortu === 'tente') { // kaset duvarda (z = D, h2); kumaş mafsallı kollarla öne açılır, ön profil h1'de
      const hk = ms.h2 - 0.1, kol = Math.max(2, Math.ceil(W / 3.5) + (W > 6 ? 1 : 0)), xs = Array.from({ length: kol }, (_, i) => 0.35 + ((W - 0.7) * i) / (kol - 1));
      const kaset = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, W, 20, 1, false), M.frame); kaset.rotation.z = Math.PI / 2; kaset.scale.set(1, 1, 1.25); kaset.position.set(W / 2, hk, D - 0.13); kaset.castShadow = true; roofG.add(kaset);
      for (const x of [...xs, 0.05, W - 0.05]) roofG.add(kutu(0.12, 0.3, 0.06, M.frame, x, hk, D - 0.03)); // duvar konsolları + yan kapaklar
      const kumas = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.fabric); kumas.castShadow = true; kumas.receiveShadow = true; roofG.add(kumas);
      const volan = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.fabric); roofG.add(volan);
      const bar = kutu(W, 0.1, 0.1, M.frame, W / 2, 0, 0); roofG.add(bar);
      const kollar = xs.map((x) => { const a = cubuk([0, 0, 0], [0, 0, 1], 0.05, 0.07, M.frame), b = cubuk([0, 0, 0], [0, 0, 1], 0.045, 0.06, M.frame); roofG.add(a, b); return { x, a, b }; });
      const Z1 = new THREE.Vector3(0, 0, 1);
      const kolBoy = Math.hypot(D - 0.2, ms.h2 - ms.h1) / 2 * 1.02;
      const cubukKoy = (m, p, q) => { const v = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), L = v.length(); m.position.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); m.quaternion.setFromUnitVectors(Z1, v.divideScalar(L || 1)); m.scale.set(1, 1, L); };
      const upd = (t) => { // t = 1: tente toplanmış (kasetin içinde)
        const L = Math.max(0.12, (D - 0.2) * (1 - 0.97 * t)), zf = D - 0.2 - L, yf = hk - (hk - ms.h1) * (L / (D - 0.2));
        const ln = Math.hypot(L, hk - yf);
        kumas.scale.set(W - 0.1, ln, 1); kumas.position.set(W / 2, (hk + yf) / 2 + 0.03, (D - 0.2 + zf) / 2); kumas.rotation.set(Math.atan2(L, hk - yf), 0, 0);
        bar.position.set(W / 2, yf, zf); volan.scale.set(W, 0.22, 1); volan.position.set(W / 2, yf - 0.16, zf - 0.052); volan.visible = t < 0.95;
        const yari = Math.min(kolBoy, ln / 2), yan = Math.sqrt(Math.max(0, kolBoy * kolBoy - yari * yari));
        for (const k of kollar) {
          const r = [k.x, hk - 0.08, D - 0.18], u = [k.x, yf - 0.04, zf + 0.04], dir = k.x < W / 2 ? 1 : -1, m = [(r[0] + u[0]) / 2 + dir * yan, (r[1] + u[1]) / 2 - 0.05, (r[2] + u[2]) / 2];
          cubukKoy(k.a, r, m); cubukKoy(k.b, m, u);
        }
      };
      upd(0);
      animEkle('tavan', upd);
    } else if (ms.ortu === 'kumas') {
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
      animEkle('tavan', upd);
    }

    // ---------- aydınlatma ----------
    if (s.isik !== 'yok') {
      const ust = (z, x) => (bio ? ms.h1 - 0.24 : catiH(ms, z, x) - BH - 0.004);
      const ic = bio ? 0.2 : P + 0.03;
      let metre = 0, spot = 0;
      if (s.isik.includes('serit')) { // kirişlerin iç alt kenarında sürekli şerit
        const L = [[ic, ic, W - ic, ic], [W - ic, ic, W - ic, D - ic], [W - ic, D - ic, ic, D - ic], [ic, D - ic, ic, ic]];
        for (const [x0, z0, x1, z1] of L) {
          g.add(cubuk([x0, ust(z0, x0) - 0.006, z0], [x1, ust(z1, x1) - 0.006, z1], 0.022, 0.01, M.ledSerit || M.led));
          metre += Math.hypot(x1 - x0, z1 - z0);
        }
      }
      if (s.isik.includes('spot')) { // parmak spot: tavan altında ızgara (dolu tavanda sık, ~1 m)
        const ad = doluTavan(ms.ortu) ? 1.0 : 1.5, nx = Math.max(1, Math.round((W - 2 * ic) / ad)), nz = Math.max(1, Math.round((D - 2 * ic) / ad));
        const halka = new THREE.CylinderGeometry(0.03, 0.03, 0.008, 20), mercek = new THREE.CylinderGeometry(0.017, 0.017, 0.004, 16);
        const halkaM = M.spotHalka || (M.spotHalka = new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 0.7, roughness: 0.35 }));
        for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
          const x = ic + ((a + 0.5) * (W - 2 * ic)) / nx, z = ic + ((b + 0.5) * (D - 2 * ic)) / nz, y = ust(z, x) - 0.006;
          const h = new THREE.Mesh(halka, halkaM); h.position.set(x, y, z); g.add(h);
          const sm = new THREE.Mesh(mercek, M.ledSpot || M.led); sm.position.set(x, y - 0.005, z); g.add(sm); spot++;
        }
      }
      // aydınlatma etkisi: modül başına bir iki nokta ışık (gölgesiz)
      const nl = Math.max(W, D) > 4.5 ? 2 : 1;
      for (let k = 0; k < nl; k++) {
        const t = (k + 0.5) / nl, x = W >= D ? W * t : W / 2, z = W >= D ? D / 2 : D * t;
        const l = new THREE.PointLight(ISIK_RENK[s.isikRenk].hex, 0, Math.max(W, D) * 2.2, 1.6);
        l.position.set(x, ust(z, x) - 0.25, z); l.userData.alan = (W * D) / nl; g.add(l); lambalar.push(l);
      }
      isikBilgi.metre += metre; isikBilgi.spot += spot;
    }

    // tavan zip perde: arkadaki kasadan çıkan kumaş yan raylarda öne doğru kayar (t=1 toplu)
    if (ms.tavanZip) {
      const yuk = BH + 0.06, kz = D - 0.09, ray = 0.06;
      const y = (z) => catiH(ms, z) + yuk;
      const kasa = kutu(W, 0.14, 0.15, M.frame, W / 2, y(kz) + 0.03, kz); g.add(kasa);
      const kon = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, W, 24, 1, false, 0, Math.PI), M.frame); kon.rotation.set(0, 0, Math.PI / 2); kon.position.set(W / 2, y(kz) + 0.1, kz); kon.scale.set(1, 1, 1); kon.castShadow = true; g.add(kon);
      for (const x of [ray / 2, W - ray / 2]) { g.add(cubuk([x, y(0.04), 0.04], [x, y(kz), kz], ray, 0.07, M.frame)); g.add(cubuk([x, y(0.04) + 0.036, 0.04], [x, y(kz) + 0.036, kz], 0.014, 0.004, M.zipKapak || M.frame)); }
      const kumas = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.zip); kumas.renderOrder = 3; g.add(kumas);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(W - ray * 2, 0.05, 0.07), M.frame); g.add(bar);
      const z0 = 0.06, Lz = kz - 0.08 - z0;
      const upd = (t) => {
        const uc = z0 + Lz * t, b0 = kz - 0.08, ln = b0 - uc;
        const ya = y(uc), yb = y(b0), boy = Math.hypot(ln, yb - ya);
        kumas.visible = ln > 0.03;
        kumas.scale.set(W - ray * 2, Math.max(0.01, boy), 1); kumasUV(kumas, W - ray * 2, Math.max(0.01, boy));
        kumas.position.set(W / 2, (ya + yb) / 2 - 0.01, (uc + b0) / 2);
        kumas.rotation.set(-Math.PI / 2 + Math.atan2(ya - yb, ln), 0, 0);
        bar.position.set(W / 2, ya, uc);
      };
      upd(0); animEkle('tavanZip', upd);
    }

    // açılı köşe: modülün tüm parçaları kesik doğrusunda kırpılır, kesik boyunca kiriş eklenir
    if (md.pah) {
      const pn = pahNoktalar(md), [a, b] = [pn.p1, pn.p2];
      let nx = a[1] - b[1], nz = b[0] - a[0]; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
      if (nx * (md.x + W / 2 - a[0]) + nz * (md.z + D / 2 - a[1]) < 0) { nx = -nx; nz = -nz; }
      const [kx, kz] = cevir([nx, nz], md.aci || 0), ka = dondur(md, a); // kırpma düzlemi dünya ekseninde
      const pl = new THREE.Plane(new THREE.Vector3(kx, 0, kz), -(kx * ka[0] + kz * ka[1]) + 0.001);
      const kopya = new Map();
      const kl = (m0) => {
        if (!kopya.has(m0)) {
          const c = m0.clone(); c.clippingPlanes = [pl]; c.clipShadows = true;
          c.onBeforeCompile = m0.onBeforeCompile; c.customProgramCacheKey = m0.customProgramCacheKey;
          c.userData = { ...m0.userData, kaynak: m0.userData.kaynak || m0 };
          kopya.set(m0, c);
        }
        return kopya.get(m0);
      };
      const gez = (o) => { if (o === pahFg) return; if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(kl) : kl(o.material); o.children.forEach(gez); };
      gez(g);
      if (!bio) {
        const la = [a[0] - md.x, a[1] - md.z], lb = [b[0] - md.x, b[1] - md.z], ic = [nx * P / 2, nz * P / 2];
        g.add(cubuk([la[0] + ic[0], catiH(ms, la[1]) - BH / 2, la[1] + ic[1]], [lb[0] + ic[0], catiH(ms, lb[1]) - BH / 2, lb[1] + ic[1]], P, BH, M.frame));
      }
    }

    const og = olculer(ms, md, mods);
    og.position.set(gx, 0, gz); og.rotation.y = ga;
    olcu.add(og);
    bilgiler.push({ i: md.i, x: md.x, z: md.z, en: W, derinlik: D, aks, cepheBilgi, ortak, P, BH, lamel: bio?.bilgi, montaj: ms.montaj, engel, pah: md.pah, aci: md.aci });
  }

  // ---------- çevre: binalar, serbest duvarlar, objeler ----------
  const cevre = new THREE.Group(); cevre.name = 'cevre'; yapi.add(cevre);
  const binaM = M.bina || M.wall, pencM = M.binaCam || M.fitil || M.frame, K = kapsam(s);
  const korkulukM = M.korkuluk || (M.korkuluk = new THREE.MeshStandardMaterial({ color: '#cfe3e6', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false }));
  const tasarimda = (x0, x1, z0, z1, y0, y1) => Y0 > 0 && x1 > K.x0 - 0.05 && x0 < K.x1 + 0.05 && z1 > K.z0 - 0.05 && z0 < K.z1 + 0.05 && y1 > Y0 - 0.3 && y0 < Y0 + 3.2;
  const korkuluk = (L, x, y, z, yan) => { // cam korkuluk + küpeşte, 1,0 m
    cevre.add(yan ? kutu(0.02, 0.9, L, korkulukM, x, y + 0.5, z, false) : kutu(L, 0.9, 0.02, korkulukM, x, y + 0.5, z, false));
    cevre.add(yan ? kutu(0.05, 0.05, L, M.frame, x, y + 1.0, z) : kutu(L, 0.05, 0.05, M.frame, x, y + 1.0, z));
  };
  for (const b of s.binalar || []) {
    const kh = b.katH || 3, kat = Math.max(1, Math.round(b.h / kh)), cx = b.x + b.en / 2, cz = b.z + b.derinlik / 2;
    // boşluklu bina içi boş kurulur: dört duvar + zemin; modülün duvar boşlukları da binayı deler
    const bv = { en: b.en, derinlik: b.derinlik, h1: b.h, h2: b.h, cati: 'duz' }, bYuz = yuzler(bv).map((y) => {
      const kendi = b.bosluk?.[y.ad] || [], ux = Math.cos(y.rot), uz = -Math.sin(y.rot), ox = b.x + y.org[0], oz = b.z + y.org[2];
      const u = ([x, z]) => (x - ox) * ux + (z - oz) * uz, uzak = ([x, z]) => Math.abs((x - ox) * uz - (z - oz) * ux);
      const misafir = delikler.filter((d) => uzak(d.a) < 0.35 && uzak(d.b) < 0.35).map((d) => { const p = u(d.a), q = u(d.b), ters = q < p; return { u: Math.min(p, q), en: d.o.en, alt: d.o.alt + Y0, h: ters ? d.o.h2 ?? d.o.h : d.o.h, h2: ters ? d.o.h : d.o.h2 }; }).filter((o) => o.u > -0.01 && o.u + o.en < y.L + 0.01);
      return { y, kendi, hepsi: [...kendi, ...misafir], ox, oz, ux, uz };
    });
    const delik = bYuz.some((v) => v.hepsi.length);
    const bm = binaDuvarMat(b, binaM, s.duvarD);
    if (!delik) cevre.add(kutu(b.en, b.h, b.derinlik, bm, cx, b.h / 2, cz));
    else {
      cevre.add(kutu(b.en - 0.02, 0.03, b.derinlik - 0.02, M.doseme || M.pad, cx, 0.015, cz, false), kutu(b.en - 0.02, 0.1, b.derinlik - 0.02, bm, cx, b.h - 0.05, cz));
      for (const v of bYuz) {
        const yanMi = v.y.ad === 'sol' || v.y.ad === 'sag', t = 0.3, dg = delikliDuvar(yanMi ? t : 0, v.y.L - (yanMi ? t : 0), b.h, 0, t, v.hepsi, bm), ug = new THREE.Group();
        for (const g of [dg, ug]) { g.position.set(v.ox, 0, v.oz); g.rotation.y = v.y.rot; }
        cevre.add(dg); urunG.add(ug);
        yer = `b${s.binalar.indexOf(b)}:${v.y.ad}`;
        if (v.kendi.length) boslukKur(ug, v.kendi, t / 2, `Bina ${s.binalar.indexOf(b) + 1} ${AD[v.y.ad].toLocaleLowerCase('tr')}`, v.y.L, b.h, false, v.y.ad === 'on');
      }
    }
    const delinen = (x, z, w, y0, y1) => bYuz.some((v) => Math.abs((x - v.ox) * v.uz - (z - v.oz) * v.ux) < 0.1 && v.hepsi.some((o) => { const u = (x - v.ox) * v.ux + (z - v.oz) * v.uz; return u + w / 2 > o.u && u - w / 2 < o.u + o.en && y1 > o.alt && y0 < o.alt + Math.max(o.h, o.h2 ?? 0); }));
    cevre.add(binaSus(b, { kat, kh, atla: tasarimda, delinen, duvarMat: bm, korkulukM, onunde: (x0, x1, z0, z1) => !Y0 && x1 > K.x0 && x0 < K.x1 && z1 > K.z0 && z0 < K.z1 }));
    if (b.teras) { // çatı terası: kenarda 1,1 m cam korkuluk
      const y = b.h + 0.1;
      korkuluk(b.en, cx, y, b.z + 0.05, 0); korkuluk(b.en, cx, y, b.z + b.derinlik - 0.05, 0);
      korkuluk(b.derinlik, b.x + 0.05, y, cz, 1); korkuluk(b.derinlik, b.x + b.en - 0.05, y, cz, 1);
    }
  }
  // tasarım yükseltilmişse ve altında bina çatısı yoksa balkon döşemesi
  if (Y0 > 0 && !(s.binalar || []).some((b) => Math.abs(b.h - Y0) < 0.25 && b.x <= K.x0 + 0.05 && b.x + b.en >= K.x1 - 0.05 && b.z <= K.z0 + 0.05 && b.z + b.derinlik >= K.z1 - 0.05)) {
    cevre.add(kutu(K.W + 0.3, 0.22, K.D + 0.15, M.doseme || M.pad, (K.x0 + K.x1) / 2, Y0 - 0.11, (K.z0 + K.z1) / 2 - 0.075));
  }
  const yalniz = yalnizMi(s), duvarG = yalniz ? tasarim : cevre; // yalnız duvarda duvarlar tasarımın kendisidir: fotoğrafta ve AR'de de görünür
  (s.duvarlar || []).forEach((d, di) => {
    const L = Math.hypot(d.x2 - d.x1, d.z2 - d.z1), a = -Math.atan2(d.z2 - d.z1, d.x2 - d.x1), [u0, u1] = yalniz ? duvarUc(s, d) : [d.k / 2, d.k / 2];
    if (d.bosluk) {
      const dg = delikliDuvar(-u0, L + u1, d.h, -d.k / 2, d.k / 2, d.bosluk, M.wall), ug = new THREE.Group();
      for (const g of [dg, ug]) { g.position.set(d.x1, 0, d.z1); g.rotation.y = a; }
      duvarG.add(dg); urunG.add(ug);
      yer = `d${di}`;
      boslukKur(ug, d.bosluk, 0, `Duvar ${di + 1}`, L, d.h, duvarSolda0(s, d), true);
    } else { const o = (u1 - u0) / 2 / (L || 1), w = kutu(L + u0 + u1, d.h, d.k, M.wall, (d.x1 + d.x2) / 2 + (d.x2 - d.x1) * o, d.h / 2, (d.z1 + d.z2) / 2 + (d.z2 - d.z1) * o); w.rotation.y = a; duvarG.add(w); }
    if (yalniz) return;
    const c = kutu(L + d.k + 0.04, 0.05, d.k + 0.04, M.pad, (d.x1 + d.x2) / 2, d.h + 0.025, (d.z1 + d.z2) / 2); c.rotation.y = a; cevre.add(c);
  });
  if (urunG.children.length) yapi.add(urunG);
  const objG = new THREE.Group(); yapi.add(objG);
  for (const o of s.objeler || []) {
    const ust = Y0 > 0 && o.x > K.x0 && o.x < K.x1 && o.z > K.z0 && o.z < K.z1; // tasarımın içindeki obje onunla birlikte yükselir
    const g = objeYap(o); g.position.set(o.x, (ust ? Y0 : 0) + 0.04, o.z); g.rotation.y = (o.aci * Math.PI) / 180; g.userData.obje = s.objeler.indexOf(o); objG.add(g);
  }

  const b0 = bilgiler[0];
  return {
    root, anim, olcu, spec: s, lambalar,
    bilgi: { aks: b0.aks, cepheBilgi: b0.cepheBilgi, P: P0, BH: BH0, lamel: b0.lamel, dikmeler: dikmeler.map((d) => Object.assign([d.x, d.z], { i: d.i, y: d.y, u: d.u, ek: d.ek })), moduller: bilgiler, isik: isikBilgi, bosluklar: boslukBilgi, ustDolgu: ustBilgi },
  };
}

// ---------- teknik özet ----------
const f2 = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
const KANAT = { sabit: 'cam sabit', surme: 'kanat sürme', giyotin: 'panel giyotin (aşağı toplanır)', katlanir: 'kanat katlanır', zip: 'zip perde' };
/** Cam alanı (m²): parçalı dolguda gerçek çokgenlerden, diğerinde açıklık ölçüsünden. */
export const parcaAlan = (L) => L.reduce((t, c) => t + (c.bombe ? c.a : cokgenAlan(c.p)), 0);
function catiHesap(s, ms, mb) {
  if (ms.cati === 'kose') {
    const C = koseCam(ms), alan = C.reduce((t, c) => t + c.a, 0), egim = Math.max(Math.atan2(ms.h2 - ms.h1, ms.derinlik), Math.atan2(ms.h2 - ms.h1, ms.en)), dolu = doluTavan(ms.ortu);
    return { yazi: `${dolu ? (ms.ortu === 'panel' ? 'Sandviç panel' : 'Alüminyum kompozit panel') : ORTULER.camSabit} · köşe parçası · ${C.length} üçgen ${dolu ? 'levha' : 'cam'}${egim ? ` · eğim ≈ ${f2((egim * 180) / Math.PI)}°` : ''} · ≈ ${f2(alan)} m²`, cam: dolu ? 0 : alan, catiAlan: alan, egim };
  }
  const W = ms.en, D = ms.derinlik;
  let egim = 0, dilim = 1, slopeLen = D;
  if (ms.cati === 'tek') { slopeLen = Math.hypot(D, ms.h2 - ms.h1); egim = Math.atan2(ms.h2 - ms.h1, D); }
  if (ms.cati === 'besik') { slopeLen = Math.hypot(D / 2, ms.h2 - ms.h1); egim = Math.atan2(ms.h2 - ms.h1, D / 2); dilim = 2; }
  const catiAlan = W * slopeLen * dilim;
  const egimTxt = egim ? ` · eğim ≈ ${f2((egim * 180) / Math.PI)}°` : '';
  let yazi = '', cam = 0;
  if (ms.ortu === 'camSabit' || ms.ortu === 'camSurme') {
    const nr = Math.max(2, Math.ceil(W / 0.75));
    const parca = ms.ortu === 'camSurme' ? 3 : 1;
    const adet = nr * dilim * parca;
    yazi = `${ORTULER[ms.ortu]} · ${dilim * parca > 1 ? [dilim, parca].filter((v) => v > 1).join(' × ') + ` × ${nr} = ` : ''}${adet} cam, her biri ≈ ${f2(W / nr)} × ${f2(slopeLen / parca)} m${egimTxt} · ≈ ${f2(catiAlan)} m²`;
    cam = catiAlan;
  } else if (doluTavan(ms.ortu)) {
    yazi = `${ms.ortu === 'panel' ? 'Sandviç panel' : 'Alüminyum kompozit panel'} · ≈ ${f2(catiAlan)} m²${egimTxt}`;
  } else if (ms.ortu === 'lamel') {
    const { nb = 1, nl = 1, boy = W / nb - 0.3 } = mb?.lamel || {};
    yazi = `Motorlu döner lamel · ${nb} modül × ${nl} = ${nb * nl} lamel, boy ≈ ${f2(boy)} m · ${ms.yon === 'x' ? 'derinlik' : 'genişlik'} boyunca`;
  } else if (ms.ortu === 'tente') {
    const kol = Math.max(2, Math.ceil(W / 3.5) + (W > 6 ? 1 : 0));
    yazi = `Kasetli mafsallı tente · ${kol} kol · açılım ${f2(D)} m · motorlu · akrilik kumaş ≈ ${f2(W * Math.hypot(D, ms.h2 - ms.h1))} m²`;
  } else if (ms.ortu === 'kumas') {
    const nb = Math.max(1, Math.ceil(W / 4.5 - 1e-6));
    yazi = `Motorlu katlanır tente · ${nb} modül · su itici kumaş ≈ ${f2(catiAlan)} m²`;
  }
  return { yazi, cam, catiAlan, egim };
}
const AD = { on: 'Ön cephe', arka: 'Arka cephe', sol: 'Sol yan', sag: 'Sağ yan', pah: 'Açılı köşe' };
function cepheHesap(ms, mb, sat, on, tumu) {
  let cam = 0;
  for (const k of ['on', 'arka', 'sol', 'sag', ...(ms.pah ? ['pah'] : [])]) {
    const tip = ms.cephe[k];
    const Lk = k === 'on' || k === 'arka' ? ms.en : ms.derinlik;
    if (k !== 'pah' && mb?.engel?.[k] && kapali(Lk, mb.engel[k])) { sat.push([on + AD[k], 'Bina / duvar']); continue; }
    const ortakTam = mb?.ortak?.[k]?.length && !mb.cepheBilgi[k] && tip !== 'duvar';
    if (ortakTam) { if (tumu) sat.push([on + AD[k], 'Bitişik modül']); continue; }
    if (tip === 'duvar') { sat.push([on + AD[k], 'Mevcut duvar']); continue; }
    const cb = mb?.cepheBilgi?.[k];
    if (tip === 'bos' || !cb) { if (tumu) sat.push([on + AD[k], 'Açık']); continue; }
    const [ana, ek] = tip.split('+');
    if (cb.parca) {
      const h = cb.parca.map((c) => c.h), kk = cb.parca.filter((c) => c.tip !== 'sabit').length;
      sat.push([on + AD[k], `${DOLGULAR[ana]} · ${cb.parca.length} adet cam${kk ? ` · ${kk} açılır kanat` : ''} · cam yüksekliği ${f2(Math.min(...h))}–${f2(Math.max(...h))} m${cb.ucgen ? ' · üstte sabit cam' : ''}`]);
      cam += parcaAlan(cb.parca) + (cb.ucgen ? (cb.L * (ms.h2 - ms.h1)) / 2 : 0); continue;
    }
    const per = Math.round(cb.kanat / cb.aks);
    sat.push([on + AD[k], `${cb.aks} aks × ${per} ${KANAT[ana]} = ${cb.kanat}${ek ? ' + önünde zip perde' : ''} · aks ${f2(cb.L / cb.aks)} m · yükseklik ≈ ${f2(cb.H)} m${cb.ucgen ? ' · üstte sabit cam' : ''}`]);
    if (ana !== 'zip') cam += cb.L * cb.H + (cb.ucgen ? (cb.L * (ms.h2 - ms.h1)) / 2 : 0);
  }
  return cam;
}
export const citaYazi = (c) => `${[c.y && `${c.y} yatay`, c.d && `${c.d} dikey`].filter(Boolean).join(' + ')} · ${Math.round(c.en * 1000)} mm`;
/** Cam çıtası metresi (tek yüz): kanat eni ve yüksekliği yaklaşık cephe bilgisinden. */
const citaMetre = (cb) => cb.cita.y * cb.L + cb.cita.d * cb.kanat * cb.H;
/** Duvar boşluklarındaki ürünleri özete yazar, cam alanını döndürür. */
function boslukSatir(bsl, satir, bosta = false) {
  let cam = 0;
  bsl.forEach((x, i) => {
    const b = x.b, kk = x.parca.length ? x.parca.filter((c) => c.tip !== 'sabit').length : x.kanat;
    satir.push([bosta ? `Ürün ${i + 1}` : `Duvar boşluğu ${i + 1}`, `${bosta ? '' : `${x.ad} · `}${DOLGULAR[x.dolgu]} · ${f2(b.en)} × ${b.h2 != null ? `${f2(x.solda0 ? b.h : b.h2)} / ${f2(x.solda0 ? b.h2 : b.h)}` : f2(b.h)} m${b.kemer ? ' · kemerli' : ''}${b.alt ? ` · yerden ${f2(b.alt)} m` : ''}${kk && x.dolgu !== 'sabit' && x.dolgu !== 'zip' ? ` · ${kk} kanatlı` : ''}`]);
    if (x.dolgu !== 'zip') cam += x.parca.length ? parcaAlan(x.parca) : x.L * x.H;
    if (x.ust) cam += parcaAlan(x.ust);
  });
  return cam;
}
function duvarHesap(s, bilgi) {
  const satir = [], L = duvarListe(s, bilgi), top = L.reduce((t, d) => t + d.boy, 0), alan = L.reduce((t, d) => t + d.boy * d.duv, 0);
  const bosta = bostaMi(s);
  if (L.length === 1) { satir.push(['Ölçü', `${m(L[0].boy)} × ${m(L[0].duv)} · ${f2(alan)} m²`]); if (!bosta) satir.push(['Duvar kalınlığı', `${Math.round(L[0].k * 100)} cm`]); }
  else { satir.push(['Ölçü', `${L.length} duvar · toplam ${m(top)} · ${f2(alan)} m²`]); for (const d of L) satir.push([d.ad, `${m(d.boy)} × ${m(d.duv)} · ${Math.round(d.k * 100)} cm`]); }
  const bsl = (bilgi?.bosluklar || []).filter((x) => x.dolgu !== 'bos'), cam = boslukSatir(bsl, satir, bosta);
  if (bsl.length) satir.push(['Profil rengi', `${s.renkAd} · ${DOKULAR[s.doku].ad.toLocaleLowerCase('tr')} boya`]);
  if (bsl.some((x) => x.dolgu === 'zip')) { const z = ZIP_RENK[s.zipRenk]; satir.push(['Zip kumaş', z.marka ? `${z.marka} ${ZIP_SERI[z.seri]} · ${z.ad}` : z.ad]); }
  if (cam > 0) satir.push(['Cam', `${s.cam} · ${CAMLAR[s.camTip].ad.toLocaleLowerCase('tr')} · toplam ≈ ${f2(cam)} m²`]);
  if (bsl.length) satir.push(['Ağırlık', agirlikYazi(s, bilgi)]);
  const say = new Map(); for (const x of bsl) say.set(x.dolgu, (say.get(x.dolgu) || 0) + 1);
  const aciklama = [duvarOlcu(s), ...[...say].map(([k, n]) => (n > 1 ? `${n} × ${DOLGULAR[k]}` : DOLGULAR[k])), s.renkAd].join(' · ');
  return { satir, aciklama, alan, catiAlan: 0, camM2: cam, egim: 0 };
}
export function hesapla(s, bilgi) {
  s = normalize(s);
  const mods = moduller(s), cok = mods.length > 1;
  const satir = [];
  if (yalnizMi(s)) return duvarHesap(s, bilgi);
  const alan = mods.reduce((t, md) => t + modulAlan(md), 0);
  const yuk = (md) => (md.cati === 'duz' ? `${m(md.h1)}` : md.cati === 'kose' ? (md.h2 > md.h1 ? `dış kenar ${m(md.h1)} · ev köşesi ${m(md.h2)}` : m(md.h1)) : md.cati === 'besik' ? `saçak ${m(md.h1)} · mahya ${m(md.h2)}` : `ön ${m(md.h1)} · arka ${m(md.h2)}`);
  if (!cok) {
    satir.push(['Ölçü', `${m(s.en)} × ${m(s.derinlik)}${s.pah ? ` · açılı köşe ${m(s.pah.a)} × ${m(s.pah.b)}` : ''} · ${f2(alan)} m²`]);
    satir.push(['Yükseklik', yuk(s)]);
    satir.push(['Montaj', s.montaj === 'duvar' ? 'Duvara bağlı' : 'Bağımsız (4 tarafı dikmeli)']);
  } else {
    const k = kapsam(s);
    satir.push(['Yerleşim', `${mods.length} modül · dış ölçü ${m(k.W)} × ${m(k.D)} · toplam ${f2(alan)} m²`]);
    mods.forEach((md) => satir.push([`Modül ${md.i + 1}`, `${m(md.en)} × ${m(md.derinlik)}${md.pah ? ` · açılı köşe ${m(md.pah.a)} × ${m(md.pah.b)}` : ''} · ${yuk(md)}`]));
  }
  const rk = (c) => (c?.ad || '').toLocaleLowerCase('tr');
  satir.push(['Taşıyıcı', `${mods.every((md) => md.ortu === 'lamel') ? 'Alüminyum · dikme 16 × 16 cm, kiriş 5,9 × 22,7 cm' : 'Alüminyum / çelik takviyeli'} · ${s.renkAd} · ${rk(DOKULAR[s.doku])} boya`]);
  let camM2 = 0, catiAlan = 0, egim = 0;
  mods.forEach((md, j) => {
    const ms = { ...s, ayak: md.ayak, kapi: md.kapi, en: md.en, derinlik: md.derinlik, h1: md.h1, h2: md.h2, cati: md.cati, kk: md.kk, cephe: md.cephe, yon: md.yon, ortu: md.ortu, pah: md.pah, tavanZip: md.tavanZip, cita: md.cita, bosluk: md.bosluk };
    const mb = bilgi?.moduller?.[j] || (j === 0 ? bilgi : null);
    const c = catiHesap(s, ms, mb);
    satir.push([cok ? `M${j + 1} çatı` : 'Çatı', c.yazi]);
    camM2 += c.cam; catiAlan += c.catiAlan; egim = Math.max(egim, c.egim);
    camM2 += cepheHesap(ms, mb, satir, cok ? `M${j + 1} ` : '', !cok);
  });
  const bsl = (bilgi?.bosluklar || []).filter((x) => x.dolgu !== 'bos');
  camM2 += boslukSatir(bsl, satir);
  if (mods.some((md) => md.ortu === 'camSabit' || md.ortu === 'camSurme')) satir.push(['Tavan camı', CAMLAR[s.tavanCam].ad]);
  const zipli = mods.some((md) => Object.values(md.cephe).some((t) => t.includes('zip'))) || bsl.some((x) => x.dolgu === 'zip');
  const tz = mods.filter((md) => md.tavanZip);
  if (tz.length) satir.push(['Tavan zip perde', `${tz.length} adet · ${f2(tz.reduce((t, md) => t + md.en * md.derinlik, 0))} m² · motorlu`]);
  if (zipli || tz.length) { const z = ZIP_RENK[s.zipRenk]; satir.push(['Zip kumaş', z.marka ? `${z.marka} ${ZIP_SERI[z.seri]} · ${z.ad}` : z.ad]); }
  if (zipli && s.zipLogo) satir.push(['Zip perde logosu', `${s.zipLogo.yuz === 'hepsi' ? 'Tüm zip perdeler' : 'Ön cephe'} · ${LOGO_RENK[s.zipLogo.renk].toLocaleLowerCase('tr')} baskı · logo eni kumaş eninin %${Math.round(s.zipLogo.en * 100)}`]);
  if (s.isik !== 'yok') { const ib = bilgi?.isik; satir.push(['Aydınlatma', `${ISIKLAR[s.isik]} · ${ISIK_RENK[s.isikRenk].ad.toLowerCase()}${ib?.metre ? ` · şerit ≈ ${f2(ib.metre)} m` : ''}${ib?.spot ? ` · ${ib.spot} spot` : ''} · dimmerli`]); }
  const citali = mods.flatMap((md, j) => Object.entries((bilgi?.moduller?.[j] || (j === 0 ? bilgi : null))?.cepheBilgi || {}).filter(([, cb]) => cb.cita).map(([k, cb]) => [`${cok ? `M${j + 1} ` : ''}${AD[k]}`, cb]));
  if (citali.length) {
    const g = new Map(); for (const [ad, cb] of citali) { const y = citaYazi(cb.cita); g.set(y, [...(g.get(y) || []), ad]); }
    satir.push(['Cam çıtası', `${[...g].map(([y, L]) => `${L.join(', ')}: her camda ${y}`).join(' · ')} · toplam ≈ ${f2(citali.reduce((t, [, cb]) => t + citaMetre(cb), 0))} m`]);
  }
  if (camM2 > 0) satir.push(['Cam', `${s.cam} · ${CAMLAR[s.camTip].ad.toLocaleLowerCase('tr')} · toplam ≈ ${f2(camM2)} m²`]);
  if (bilgi) satir.push(['Ağırlık', agirlikYazi(s, bilgi)]);
  const olc = cok ? `${mods.length} modül, ${f2(alan)} m²` : `${f2(s.en)} × ${f2(s.derinlik)} m`;
  const aciklama = `${olc} · ${[...new Set(mods.map((md) => ORTULER[md.ortu]))].join(' + ')} · ${s.renkAd}`;
  return { satir, aciklama, alan, catiAlan, camM2, egim };
}
