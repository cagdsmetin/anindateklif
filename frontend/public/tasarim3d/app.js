import { cevir, cevir as T, cevirHtml, dil, YEREL, DIL } from './dil.js'; // ilk sırada: dil, sayfa kurulmadan hazır olsun
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { DOLGULAR, ORTULER, SISTEMLER, ISIKLAR, ISIK_RENK, PAH_KOSE, hazirSpec, normalize, olustur, hesapla, citaYazi, FILM_KAM, moduller, kapsam, ortaklar, yuzNokta, duvarSolda0, EGIMLI, DOGRAMALAR, LOGO_RENK, yalnizMi, bostaMi, duvarOlcu, duvarKur, duvarBoy, SISTEM_TIP, sistemDegis, modulCikar, koseDon, koseEsle, koseCam, dondur, coz, cerceveKose, ustUste, ogeDondur, modulSabitle } from './model.js';
import { BOSLUK_DOLGU, cakisma, yerBul } from './bosluk.js';
import { RAL, RAL_POPULER, CAMLAR, DOKULAR, ZIP_RENK, ZIP_SERI } from './renkler.js';
import { teknikCizimler, teknikFoy, teknikDetay } from './cizim.js';
import { dxfUret } from './dxf.js';
import { camKgM2 } from './agirlik.js';
import { kameraCoz, kameraYansit } from './perspektif.js';
import { anlat, anlatUygula, ORNEKLER } from './anlat.js';
import { giderCoz, yabanciNot } from './gider.js';
import { yabanciPara } from './anlat-dil.js';
// T(metin) ekrandaki dile çevirir; DIL dil, biçim ve para birimi bilgisidir. Kaydedilen değerler her dilde Türkçe kalır.
const ozgun = (e) => { e.translate = false; return e; }; // kullanıcının yazdığı ad ve not çevrilmez
import { donPanel, planKur } from './plan.js';
import { duzelt } from './duzelt.js';
import { koseKur, koseOnizle, KOSE_ILK } from './kose.js';
import './hareket.js';
import { OBJELER } from './objeler.js';
import { binaGece, BINA_CATI, BINA_KAPLAMA, BINA_RENK, BINA_DOGRAMA, BINA_KIREMIT } from './bina.js';
import { DOSEMELER, DUVARLAR, YERLER, dokuluYap, dokuSec, yerDokusu, ornek } from './dokular.js';
import { modelAyar, modelBekle, dosyaHazirla, bellegeKoy } from './kendimodel.js';
import { fotoAnaliz, ortamYap, malzemeIsle, golgeMalzeme, hatKur, firca } from './foto.js';

const $ = (q) => document.querySelector(q);
const RN = window.ReactNativeWebView;
// ?izle=<kod>: müşterinin üyeliksiz açtığı paylaşım linki (yalnız 3B sunum, düzenleme yok)
const IZLE = new URLSearchParams(location.search).get('izle');
// ?dene: üye olmadan deneme. Yer, ölçü ve sistem seçilir; ekleme yapmak isteyen üyeliğe geçer.
const DENE = !IZLE && new URLSearchParams(location.search).has('dene');
// ?kaynak=<site>: denemeyi hangi site açtı. SkyArt'ta tek çizim hakkı vardır, ana yol keşif formudur (yazılım üyeliği değil).
const KAYNAK = /^[a-z0-9-]{1,20}$/.exec(new URLSearchParams(location.search).get('kaynak') || '')?.[0] || '';
const SKY = DENE && KAYNAK === 'skyart';
const MISAFIR = IZLE || DENE; // düzenleme düğmeleri gizli
const API_KOK = 'https://anindateklif-production.up.railway.app/api';
let ozellik = []; // uygulamanın desteklediği işler (basla mesajından)
let acilar = []; // farklı açılardan fotoğraflar: { ad, src }
const gomulu = !DENE && (!!RN || window.parent !== window);
const gonder = (m) => (RN ? RN.postMessage(JSON.stringify(m)) : gomulu && window.parent.postMessage({ ...m, kaynak: 'tasarim3d' }, location.origin));

// ---------- sahne ----------
const sahneEl = $('#sahne'), tuval = $('#tuval');
const telefon = matchMedia('(pointer:coarse)').matches;
const R = new THREE.WebGLRenderer({ canvas: tuval, antialias: false, alpha: true });
R.shadowMap.enabled = true;
R.localClippingEnabled = true; // açılı (pahlı) köşe kırpması
R.shadowMap.type = THREE.PCFSoftShadowMap;
const sahne = new THREE.Scene();
const kam = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
const orb = new OrbitControls(kam, tuval);
orb.enableDamping = true; orb.dampingFactor = 0.09; orb.maxPolarAngle = Math.PI / 2 - 0.02;

// güneş + gökyüzü kubbesi (her karede başka yönden, gölgeli) + zeminden yansıyan ışık
const isikYap = (b) => { const l = new THREE.DirectionalLight('#fff', 1); l.castShadow = true; l.shadow.mapSize.set(b, b); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.025; sahne.add(l, l.target); return l; };
const gunes = isikYap(2048), gok = isikYap(1024), yerIsik = new THREE.HemisphereLight('#000', '#fff', 1);
sahne.add(yerIsik);
function zeminDoku() { // ince çakıllı beton: düz renk yerine iki ölçekli lekelenme
  const n = 512, c = kopyaTuval(n, n), x = c.getContext('2d');
  x.fillStyle = '#b9b6ae'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 260; i++) { const r = 20 + Math.random() * 60, a = Math.random() * n, b = Math.random() * n, k = Math.random() < 0.5 ? '150,146,136' : '206,203,195'; for (const u of [-n, 0, n]) for (const v of [-n, 0, n]) { const g = x.createRadialGradient(a + u, b + v, 0, a + u, b + v, r); g.addColorStop(0, `rgba(${k},.05)`); g.addColorStop(1, `rgba(${k},0)`); x.fillStyle = g; x.fillRect(a + u - r, b + v - r, 2 * r, 2 * r); } }
  for (let i = 0; i < 26000; i++) { const g = 110 + Math.random() * 120; x.fillStyle = `rgba(${g},${g - 3},${g - 9},.3)`; x.fillRect(Math.random() * n, Math.random() * n, 1.5, 1.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.anisotropy = 8; return t;
}
const zeminDokusu = zeminDoku();
const zemin = new THREE.Mesh(new THREE.CircleGeometry(180, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: zeminDokusu, roughness: 0.95 }));
zemin.receiveShadow = true;
const golge = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), golgeMalzeme());
golge.receiveShadow = true; golge.visible = false; golge.renderOrder = -1;
sahne.add(zemin, golge);

// ortam: stüdyoda hafif bulutlu gökyüzü, fotoğraf modunda fotoğrafın kendisi
const pm = new THREE.PMREMGenerator(R);
const STUDYO = { ust: [0.16, 0.33, 0.62], ufuk: [0.66, 0.76, 0.84], zem: [0.42, 0.41, 0.38], goklu: true, bulut: true };
const studyoGok = ortamYap(STUDYO), studyoOrtam = pm.fromEquirectangular(studyoGok);
// karanlık oda sergisi: ışık stüdyo gökyüzünden gelir ama görünen arka plan ceviz karanlığıdır; zemin sise karışıp kaybolur
const KARANLIK = new THREE.Color('#140c06'), ZEMIN_TON = new THREE.Color(0.22, 0.18, 0.14);
const sis = new THREE.Fog(KARANLIK.clone(), 18, 70);
sahne.environment = studyoOrtam.texture; sahne.background = KARANLIK.clone(); sahne.fog = sis;
zemin.material.color.copy(ZEMIN_TON);
const hat = hatKur({ R, sahne, kam, gunes, gok, golge });
const ORNEK = telefon ? 24 : 48;

function kumasDoku() { // screen kumaş: atkı-çözgü örgüsü, rengi malzeme verir
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
  x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 32; i += 4) { x.fillStyle = (i / 4) % 2 ? '#ffffff' : '#bdbdbd'; x.fillRect(i, 0, 2, 32); x.fillStyle = (i / 4) % 2 ? '#c4c4c4' : '#f2f2f2'; x.fillRect(0, i + 1, 32, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const M = {
  frame: new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.5 }),
  lamel: new THREE.MeshStandardMaterial({ metalness: 0.12, roughness: 0.55 }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#b9d6d2', roughness: 0.03, metalness: 0, ior: 1.92, transparent: true, opacity: 0.1, premultipliedAlpha: true, side: THREE.DoubleSide, depthWrite: false }),
  panel: new THREE.MeshStandardMaterial({ color: '#dcdedf', roughness: 0.6, metalness: 0.15 }),
  fabric: new THREE.MeshStandardMaterial({ color: '#e9e3d5', roughness: 0.95, side: THREE.DoubleSide }),
  zip: new THREE.MeshStandardMaterial({ color: '#666c70', roughness: 0.95, transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false, map: kumasDoku() }),
  pad: new THREE.MeshStandardMaterial({ color: '#d3cfc5', roughness: 0.95 }),
  wall: new THREE.MeshStandardMaterial({ color: '#e6dfd1', roughness: 0.96 }),
  fitil: new THREE.MeshStandardMaterial({ color: '#17191b', roughness: 0.9, metalness: 0 }),
  led: new THREE.MeshStandardMaterial({ color: '#f4efe4', emissive: '#ffd9a0', emissiveIntensity: 0.25, roughness: 0.6 }),
  kompozit: new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.3 }),
  bina: new THREE.MeshStandardMaterial({ color: '#ebe6dc', roughness: 0.95 }),
  binaCam: new THREE.MeshStandardMaterial({ color: '#2a3236', roughness: 0.18, metalness: 0.35 }),
  korkuluk: new THREE.MeshStandardMaterial({ color: '#cfe3e6', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false }),
  ledSerit: new THREE.MeshStandardMaterial({ color: '#f6f3ee', emissive: '#ffc27e', emissiveIntensity: 0.1, roughness: 0.5 }),
  ledSpot: new THREE.MeshStandardMaterial({ color: '#d9dadb', emissive: '#ffc27e', emissiveIntensity: 0.1, roughness: 0.4, metalness: 0.4 }),
  camKenar: new THREE.MeshStandardMaterial({ color: '#5f8c7d', roughness: 0.12, metalness: 0, transparent: true, opacity: 0.78 }), // camın kesit kenarı: yandan yeşilimsi görünür
};
M.tavanCam = M.glass.clone();
M.doseme = M.pad.clone(); // yapının kendi zemini: dokusu seçilebilir
for (const m of [M.doseme, M.wall, M.bina]) dokuluYap(m);
malzemeIsle(M);
function camUygula(mt, c) { mt.color.set(c.hex); mt.opacity = c.a; mt.roughness = c.r ?? 0.03; mt.metalness = c.p ?? 0; mt.needsUpdate = true; }

// ---------- durum ----------
let spec = hazirSpec('camTavan');
let model = null, firma = '', logo = '';
let olcuAcik = true, gorunum = '3d', kirli = true, kayitta = false, isikAcik = false, geceMod = false, hiz = 1, planAcik = true, planSec = null, editor = null;
const acik = { tavan: 0, surme: 0, giyotin: 0, katlanir: 0, kapi: 0, zip: 0, tavanZip: 0 };
const hedef = { ...acik };
let foto = null; // { c, oran, kose:[[x,y]*4], kam, an: çözümleme, tex, firca }
let sonRender = null; // { once, sonra, kucuk, imza }; tekliften gelende yalnız kucuk + imza
let sonFoto = null; // adım değişince fotoğraf, köşeler ve boyama kaybolmasın
let tween = null;

try { const k = JSON.parse(localStorage.getItem('tasarim3d_son')); if (k?.sistem) spec = hazirSpec(k.sistem, k); } catch {}

const YER_TON = new THREE.Color(0.5, 0.48, 0.44); // seçilen çevre zemini koyu sergide de okunur
const yerTon = () => (spec.yerD ? YER_TON : ZEMIN_TON);
const dokulariKur = () => { const v = maket ? {} : spec; dokuSec(M.doseme, 'doseme', DOSEMELER, v.zeminD); dokuSec(M.wall, 'duvar', DUVARLAR, v.duvarD); dokuSec(M.bina, 'duvar', DUVARLAR, v.duvarD); }; // beyaz makette dokusuz
function yerKur() {
  if (maket || zemin.material.userData.yer === (spec.yerD || '')) return;
  zemin.material.userData.yer = spec.yerD || ''; zemin.material.map = yerDokusu(spec.yerD, 360) || zeminDokusu; zemin.material.color.copy(yerTon()); zemin.material.needsUpdate = true;
}
let filmCizT = 0, surumCizT = 0;
// Almanca ve İngilizcede gider ve fiyatların para birimi tasarımla saklanır; başka dilde yeniden açılınca değişmez.
function paraKur() {
  if (DIL.tr || MISAFIR && !DENE) return;
  if (!['EUR', 'USD'].includes(spec.paraBirimi)) spec.paraBirimi = DIL.pb;
  if (DIL.pb !== spec.paraBirimi) { DIL.pb = spec.paraBirimi; fiyatAyar = ayarOku(); fiyat = null; }
}
// ---------- zip perde kumaşında müşteri logosu ----------
let logoAnahtar = '', logoMat = null, logoYol = '';
function logoHazirla() {
  const z = spec.zipLogo; M.zipLogo = null; if (!z) return;
  const k = z.renk + z.img;
  if (k === logoAnahtar) { M.zipLogo = { ...z, mat: logoMat }; return; }
  if (k === logoYol) return; logoYol = k;
  const i = new Image();
  i.onload = () => {
    if (logoYol !== k) return;
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = i.naturalWidth; c.height = i.naturalHeight; x.drawImage(i, 0, 0);
    if (z.renk !== 'renkli') { x.globalCompositeOperation = 'source-in'; x.fillStyle = z.renk === 'beyaz' ? '#f4f4f2' : '#141414'; x.fillRect(0, 0, c.width, c.height); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    logoMat?.map?.dispose(); logoMat?.dispose();
    logoMat = new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: 0.96, roughness: 0.95, side: THREE.DoubleSide, depthWrite: false }); logoAnahtar = k; logoYol = ''; kur();
  };
  i.onerror = () => { logoYol = ''; };
  i.src = z.img;
}
/** Seçilen logoyu küçültür: beyaz zemini siler, boş kenarları kırpar, linke sığacak boyuta indirir. */
function logoOku(dosya) {
  return new Promise((coz, red) => {
    const u = URL.createObjectURL(dosya), i = new Image();
    i.onerror = () => { URL.revokeObjectURL(u); red(new Error('Bu resim açılamadı. PNG ya da JPG logo seçin.')); };
    i.onload = () => {
      URL.revokeObjectURL(u);
      const W = i.naturalWidth || 600, H = i.naturalHeight || 300, o = Math.min(1, 900 / Math.max(W, H)), w = Math.max(1, Math.round(W * o)), h = Math.max(1, Math.round(H * o));
      const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; x.drawImage(i, 0, 0, w, h);
      const im = x.getImageData(0, 0, w, h), D = im.data, kose = [0, w - 1, (h - 1) * w, h * w - 1].map((q) => q * 4), beyaz = kose.every((q) => D[q + 3] > 250 && Math.min(D[q], D[q + 1], D[q + 2]) > 238);
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let q = 0; q < D.length; q += 4) {
        if (beyaz) { const a = Math.min(D[q], D[q + 1], D[q + 2]); if (a > 205) D[q + 3] = Math.round((D[q + 3] * Math.max(0, 245 - a)) / 40); }
        if (D[q + 3] > 12) { const n = q / 4, px = n % w, py = (n / w) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
      }
      if (x1 < 0) { red(new Error('Logoda görünen bir şey bulunamadı.')); return; }
      x.putImageData(im, 0, 0);
      const kw = x1 - x0 + 1, kh = y1 - y0 + 1;
      for (let en = 420; en >= 90; en *= 0.8) {
        const s = Math.min(1, en / Math.max(kw, kh)), k = document.createElement('canvas'); k.width = Math.max(1, Math.round(kw * s)); k.height = Math.max(1, Math.round(kh * s));
        k.getContext('2d').drawImage(c, x0, y0, kw, kh, 0, 0, k.width, k.height);
        const webp = k.toDataURL('image/webp', 0.85), png = k.toDataURL('image/png'), img = webp.startsWith('data:image/webp') && webp.length < png.length ? webp : png;
        if (img.length < 42000) { coz({ img, oran: Math.round((kh / kw) * 1000) / 1000 }); return; }
      }
      red(new Error('Logo çok ayrıntılı, daha sade bir dosya seçin.'));
    };
    i.src = u;
  });
}
function logoSec() {
  const g = document.createElement('input'); g.type = 'file'; g.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
  g.onchange = async () => { const f = g.files?.[0]; if (!f) return;
    try { const l = await logoOku(f); degisti(() => { spec.zipLogo = { en: 0.5, y: 0.5, yuz: 'on', renk: 'renkli', ...(spec.zipLogo || {}), ...l }; }); hedef.zip = 0; bildir('Logo zip perdeye basıldı. Perdeyi indirip kaldırarak bakın.'); }
    catch (e) { bildir(e.message, 5000); } };
  g.click();
}

function kur() {
  paraKur();
  if (model) {
    sahne.remove(model.root);
    model.root.traverse((o) => { o.geometry?.dispose(); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } else if (o.isLine) o.material.dispose(); });
  }
  const dk = DOKULAR[spec.doku] || DOKULAR.ince;
  M.frame.color.set(spec.renk); M.frame.roughness = dk.r; M.frame.metalness = dk.m;
  M.lamel.color.set(spec.renk).lerp(new THREE.Color('#fff'), 0.12); M.lamel.roughness = dk.r + 0.05; M.lamel.metalness = dk.m;
  M.kompozit.color.set(spec.renk).lerp(new THREE.Color('#fff'), 0.05);
  camUygula(M.glass, CAMLAR[spec.camTip] || CAMLAR.seffaf); camUygula(M.tavanCam, CAMLAR[spec.tavanCam] || CAMLAR.seffaf);
  dokulariKur(); yerKur();
  M.camKenar.color.set((CAMLAR[spec.camTip] || CAMLAR.seffaf).hex).lerp(new THREE.Color('#3f7a68'), 0.55);
  M.zip.color.set((ZIP_RENK[spec.zipRenk] || ZIP_RENK.antrasit).hex);
  for (const mt of [M.ledSerit, M.ledSpot, M.led]) mt.emissive.set(ISIK_RENK[spec.isikRenk].hex);
  logoHazirla();
  model = olustur(spec, M);
  spec = model.spec;
  sahne.add(model.root);
  animUygula();
  isikUygula();
  model.olcu.visible = olcuAcik && !foto;
  model.root.traverse((o) => { if (o.name === 'cevre') o.visible = !foto; });
  gunesKur();
  if (maket) maketUygula();
  isaretCiz();
  if (kesit) kesitUygula();
  if (DENE) deneKaydet(); else if (!spec.bos) try { localStorage.setItem('tasarim3d_son', JSON.stringify({ ...spec, musteri: '' })); } catch {}
  arayuz();
  if (foto) fotoCoz();
  if (kart) kartCiz();
  editor?.ciz();
  if (!$('#surumPanel').hidden) { clearTimeout(surumCizT); surumCizT = setTimeout(surumCiz, 200); }
  if (!$('#filmPanel').hidden) { clearTimeout(filmCizT); filmCizT = setTimeout(filmCiz, 400); }
  kirli = true;
}

// LED'ler: yanınca stüdyo akşama döner (fotoğrafta gün ışığı kalır, yalnız lambalar yanar)
const sisRenk = sis.color.clone();
let dimKat = 1;
function dimmerDenetim() {
  const r = et('input'); Object.assign(r, { type: 'range', min: 10, max: 100, step: 5, value: Math.round((spec.dimmer ?? 1) * 100) }); r.setAttribute('aria-label', 'Dimmer');
  r.oninput = () => { spec.dimmer = +r.value / 100; isikUygula(); kirli = true; }; r.onchange = () => { if (!MISAFIR && !spec.bos) try { localStorage.setItem('tasarim3d_son', JSON.stringify({ ...spec, musteri: '' })); } catch {} };
  return et('label', 'dimmer', et('span', '', '🔆 Dimmer'), r);
}
function isikUygula() {
  const var_ = spec.isik !== 'yok', on = isikAcik && var_;
  if (!var_) isikAcik = false;
  const serit = on && spec.isik.includes('serit'), spot = on && spec.isik.includes('spot');
  const dm = (spec.dimmer ?? 1) * dimKat; // dimmer: 0,1–1 (videoda yumuşak yanma için dimKat)
  M.ledSerit.emissiveIntensity = serit ? 0.1 + 6.9 * dm : 0.1; M.ledSpot.emissiveIntensity = spot ? 0.1 + 8.9 * dm : 0.1;
  M.led.emissiveIntensity = serit ? 0.25 + 6.75 * dm : 0.25;
  for (const l of model?.lambalar || []) l.intensity = on ? (foto ? 1.2 : 2.6) * Math.sqrt(l.userData.alan) * (spot && serit ? 1.25 : 1) * dm : 0;
  model?.root.traverse((o) => { const k = o.material?.userData?.kaynak; if (k?.emissive) { o.material.emissive.copy(k.emissive); o.material.emissiveIntensity = k.emissiveIntensity; } });
  const gece = geceMod && !foto;
  sis.color.copy(sisRenk).multiplyScalar(gece ? 0.4 : 1); if (sahne.background?.isColor) sahne.background.copy(sis.color);
  if (!maket) zemin.material.color.copy(yerTon()).multiplyScalar(gece ? 0.55 : 1);
  gunesKur(); kirli = true;
}
function gunesKur() {
  const kp = kapsam(spec), r = Math.hypot(kp.W, kp.D, kp.H) / 2 + 1.2, der = THREE.MathUtils.degToRad;
  const ro = !foto && renderOrtam ? RENDER_ORTAM[renderOrtam] : null;
  const an = foto?.an || { gunesRenk: ro?.gunesRenk || [1, 0.95, 0.86], gokRenk: ro?.gokRenk || [0.8, 0.9, 1], zem: ro?.zem || STUDYO.zem, pay: ro?.pay ?? 0.3, poz: ro?.poz ?? 0.95 };
  const gk = !foto && spec.gunes?.acik && !ro?.gece ? gunesKonumu(spec.gunes) : null; // gerçek güneş: şehir + tarih + saat + cephe yönü
  const a = foto ? foto.kam[3] + der(+$('#gunes').value) : gk ? gk.a : der(ro?.a ?? 215), y = foto ? der(+$('#gunesY').value) : gk ? gk.y : der(ro?.y ?? 46);
  const gece = geceMod && !foto;
  const ton = foto ? +$('#ton').value / 100 : 0, g = (foto ? +$('#isik').value / 100 : 1) * (gece ? 0.06 : 1), E = Math.PI * an.poz * g, k = an.pay;
  hat.hedef.set((kp.x0 + kp.x1) / 2, kp.H / 2, (kp.z0 + kp.z1) / 2); hat.yon.set(Math.sin(a) * Math.cos(y), Math.sin(y), Math.cos(a) * Math.cos(y)); hat.uzak = r * 2.5;
  for (const l of [gunes, gok]) {
    l.target.position.copy(hat.hedef);
    const s = l.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = 0.1; s.far = r * 12; s.updateProjectionMatrix();
  }
  const renk = (l, c) => l.color.setRGB(c[0] * (1 + ton * 0.3), c[1], c[2] * (1 - ton * 0.45));
  renk(gunes, an.gunesRenk); gunes.intensity = ((1 - k) * E) / Math.sin(y);
  renk(gok, an.gokRenk); gok.intensity = (k * E) / 0.55;
  yerIsik.groundColor.setRGB(...an.zem); yerIsik.intensity = Math.PI * 0.6 * g;
  sahne.environmentIntensity = gece ? 0.08 : Math.sqrt(g);
  binaGece(gece || ro?.gece);
  hat.isikKur(new THREE.Color().copy(gunes.color).multiplyScalar(1 - k), new THREE.Color().copy(gok.color).multiplyScalar(k));
  kuzeyOkuKur(kp);
}
// fotoğraf ortamı kameranın yönüne ve ufka bağlıdır; yalnız bunlar değişince yeniden kurulur
function fotoOrtam() {
  const [, , , yaw, pit, fov] = foto.kam, uf = 0.5 + Math.tan(pit) / (2 * Math.tan(fov / 2)), o = foto.ortam;
  if (o && Math.abs(o.yaw - yaw) < 0.04 && Math.abs(o.uf - uf) < 0.02) return;
  const t = ortamYap(foto.an, foto.c, yaw, uf), rt = pm.fromEquirectangular(t); t.dispose(); o?.rt.dispose();
  foto.ortam = { yaw, uf, rt }; sahne.environment = rt.texture;
}

// ---------- kamera ----------
function bakis(ad, oran = kam.aspect) {
  const kp = kapsam(spec), W = kp.W, D = kp.D, H = kp.H;
  const fov = ad === 'ic' ? (oran < 1 ? 82 : 66) : 38;
  const tv = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const uz = (w, h) => Math.max(h / 2 / tv, w / 2 / (tv * oran)) * 1.18;
  const Y0 = spec.zeminY || 0, c = new THREE.Vector3(kp.x0 + W / 2, Y0 + H * 0.45, kp.z0 + D / 2);
  const y = (dx, dy, dz, d) => ({ fov, hedef: c.clone(), poz: c.clone().add(new THREE.Vector3(dx, dy, dz).normalize().multiplyScalar(d)) });
  if (ad === 'on') return y(0, 0.06, -1, uz(W + 2.4, H + 1.2) + D / 2);
  if (ad === 'arka') return y(0, 0.06, 1, uz(W + 2.4, H + 1.2) + D / 2);
  if (ad === 'yan') return y(-1, 0.06, 0, uz(D + 2.4, H + 1.2) + W / 2);
  if (ad === 'ust') return y(0, 1, -0.001, uz(W + 2.6, D + 2.6) + H / 2);
  if (ad === 'ic' && yalnizMi(spec)) { // oda ise içinden, tek sıra duvarsa arkasından bakılır
    const x = kp.x0 + W / 2, oda = D > 2, z = oda ? kp.z0 + D * 0.9 : kp.z1 + 3.2; return { fov, poz: new THREE.Vector3(x, 1.62, z), hedef: new THREE.Vector3(x, 1.5, z - 0.8) };
  }
  if (ad === 'ic') { const w = spec.en, d = spec.derinlik, p = new THREE.Vector3(w * 0.5, 1.62, d * 0.9); return { fov, poz: p, hedef: new THREE.Vector3(w * 0.46, 1.6, d * 0.9 - 0.8) }; }
  return y(0.62, 0.34, -1, uz((W + D * 0.6) * 0.98 + 1, H + D * 0.45 + 1) + D * 0.35);
}
function uygula(b) { kam.fov = b.fov; kam.position.copy(b.poz); orb.target.copy(b.hedef); kam.lookAt(b.hedef); kam.updateProjectionMatrix(); }
// ---------- plan editörü ----------
const planGorunur = () => planAcik && adim === 1 && !foto;
let ilk3B = true;
function planGoster(v) { planAcik = v; editor?.goster(planGorunur()); if (!v) { kirli = true; boyut(); if (ilk3B) { ilk3B = false; vitrin(); } } arayuz(); }
function planSecildi(sc) {
  planSec = sc;
  if (sc?.tur === 'modul') mi = sc.i;
  if (sc && (sc.tur !== 'modul' || bolum === 'sistem')) bolum = 'yerlesim';
  cizimKur();
}
function git(ad, aninda) {
  gorunum = ad;
  orb.maxPolarAngle = ad === 'ic' ? Math.PI * 0.9 : Math.PI / 2 - 0.02;
  const b = bakis(ad);
  if (aninda || matchMedia('(prefers-reduced-motion:reduce)').matches) { tween = null; uygula(b); }
  else tween = { t: 0, a: { fov: kam.fov, poz: kam.position.clone(), hedef: orb.target.clone() }, b };
  arayuz(); kirli = true;
}
orb.addEventListener('start', () => { tween = null; orb.autoRotate = false; });
// vitrin: 3B'ye ilk geçişte model birkaç saniye kendi etrafında yavaşça döner (Warema / Renson tanıtım tarzı)
let vitrinT = 0;
function vitrin() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches || foto) return;
  orb.autoRotate = true; orb.autoRotateSpeed = 0.9; clearTimeout(vitrinT);
  vitrinT = setTimeout(() => { orb.autoRotate = false; kirli = true; }, 6500);
}
orb.addEventListener('change', () => { kirli = true; });

function boyut() {
  const w = sahneEl.clientWidth, h = sahneEl.clientHeight;
  if (!w || !h || kayitta) return;
  let cw = w, ch = h;
  if (foto) { if (w / h > foto.oran) cw = h * foto.oran; else ch = w / foto.oran; }
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.setSize(cw, ch);
  const onceki = kam.aspect;
  kam.aspect = cw / ch; kam.updateProjectionMatrix();
  if (foto) { const f = $('#onplan'); f.style.width = cw + 'px'; f.style.height = ch + 'px'; koseCiz(); ufukCiz(); }
  else if (Math.abs(onceki - kam.aspect) > 0.02 && !tween) git(gorunum, true);
  kirli = true;
}
new ResizeObserver(boyut).observe(sahneEl);

// tek sistem hareketi: 'zip|m1:on' → { a: şimdiki, h: hedef }. Kaydı olmayan parça toplu değere (acik) uyar.
let tekil = {};
function animUygula(yalniz) { for (const k in acik) if (!yalniz || k === yalniz) model.anim[k].forEach((f) => f(yumusak(tekil[`${k}|${f.yer}`]?.a ?? acik[k]))); }
function topluHedef(k, v) { hedef[k] = v; for (const y in tekil) if (y.startsWith(k + '|')) tekil[y].h = v; }
function hepsiKapali() { tekil = {}; for (const k in acik) acik[k] = hedef[k] = 0; }
const yumusak = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
let son = performance.now(), say = 0, durus = 0;
function dongu(z) {
  requestAnimationFrame(dongu);
  const dt = Math.min(0.05, (z - son) / 1000); son = z;
  if (kayitta || planGorunur()) return;
  if (sunum) sunumAdim(z); else {
  for (const k in acik) if (acik[k] !== hedef[k]) {
    const d = (dt / 1.3) * hiz;
    acik[k] = hedef[k] > acik[k] ? Math.min(hedef[k], acik[k] + d) : Math.max(hedef[k], acik[k] - d);
    animUygula(k); kirli = true;
  }
  for (const y in tekil) { const t = tekil[y]; if (t.a !== t.h) { const d = (dt / 1.3) * hiz; t.a = t.h > t.a ? Math.min(t.h, t.a + d) : Math.max(t.h, t.a - d); animUygula(y.split('|')[0]); kirli = true; } }
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 0.9);
    const e = yumusak(tween.t);
    uygula({ fov: THREE.MathUtils.lerp(tween.a.fov, tween.b.fov, e), poz: tween.a.poz.clone().lerp(tween.b.poz, e), hedef: tween.a.hedef.clone().lerp(tween.b.hedef, e) });
    if (tween.t === 1) tween = null;
    kirli = true;
  } else if (canliKam) canliAdim(dt);
  else if (!foto) orb.update();
  }
  kupGuncelle();
  // hareket varken tek kare; durunca örnekler birikir ve görüntü render kalitesine oturur
  if (kirli) { kirli = false; say = 0; durus = z; hat.hizli(); }
  else if (z - durus > 140 && say < ORNEK) { if (!say && foto) fotoOrtam(); hat.ornek(say++); if (say > 11) hat.goster(); }
}




// ---------- elle ölçü ve 3B notlar: spec.olcumler [{a,b}], spec.notlar [{p,yazi}] — teklif görsellerinde ve PDF'te de görünür ----------
let isaretArac = null, olcBas = null;
const isaretGrup = new THREE.Group(); isaretGrup.name = 'isaret'; sahne.add(isaretGrup);
const ISARET_RENK = '#e8792b';
function yaziEtiketi(metin, tur) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), F = '600 40px -apple-system, Segoe UI, Roboto, sans-serif';
  x.cevirme = tur === 'not'; x.font = F; const sat = []; let s = '';
  for (const k of metin.split(/\s+/)) { if (x.measureText(`${s} ${k}`.trim()).width > 560 && s) { sat.push(s); s = k; } else s = `${s} ${k}`.trim(); } if (s) sat.push(s);
  const L = sat.slice(0, 3), w = Math.min(620, Math.max(...L.map((t) => x.measureText(t).width)) + 56), h = 26 + L.length * 50;
  c.width = w; c.height = h;
  x.fillStyle = tur === 'not' ? 'rgba(32,22,14,.92)' : 'rgba(255,255,255,.95)'; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 18); x.fill();
  if (tur === 'not') { x.strokeStyle = ISARET_RENK; x.lineWidth = 4; x.stroke(); }
  x.fillStyle = tur === 'not' ? '#f3e3c7' : '#b4531a'; x.font = F; x.textAlign = 'center'; x.textBaseline = 'middle';
  L.forEach((t, i) => x.fillText(t, w / 2, 13 + 25 + i * 50));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false })); const o = 0.0048;
  sp.scale.set(w * o, h * o, 1); sp.renderOrder = 12; return sp;
}
function isaretCiz() {
  for (const o of [...isaretGrup.children]) { isaretGrup.remove(o); o.traverse((k) => { k.geometry?.dispose(); k.material?.map?.dispose(); k.material?.dispose(); }); }
  isaretGrup.visible = !foto;
  const cizgi = new THREE.LineBasicMaterial({ color: ISARET_RENK, depthTest: false }), top = new THREE.SphereGeometry(0.045, 12, 8);
  const nokta = (p) => { const m = new THREE.Mesh(top, new THREE.MeshBasicMaterial({ color: ISARET_RENK, depthTest: false })); m.position.copy(p); m.renderOrder = 11; return m; };
  for (const o of spec.olcumler || []) {
    const a = new THREE.Vector3(...o.a), b = new THREE.Vector3(...o.b), g = new THREE.Group();
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), cizgi); l.renderOrder = 11;
    const e = yaziEtiketi(`${a.distanceTo(b).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`, 'olcu');
    e.position.copy(a).lerp(b, 0.5).add(new THREE.Vector3(0, 0.12, 0));
    g.add(l, nokta(a), nokta(b), e); g.userData.olcum = true; isaretGrup.add(g);
  }
  for (const n of spec.notlar || []) {
    const p = new THREE.Vector3(...n.p), u = p.clone().add(new THREE.Vector3(0, 0.55, 0)), g = new THREE.Group();
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p, u]), cizgi); l.renderOrder = 11;
    const e = yaziEtiketi(n.yazi, 'not'); e.center.set(0.5, 0); e.position.copy(u);
    g.add(l, nokta(p), e); isaretGrup.add(g);
  }
  if (olcBas) isaretGrup.add(nokta(olcBas));
  isaretGorunur();
}
function isaretGorunur() { for (const g of isaretGrup.children) if (g.userData.olcum) g.visible = olcuAcik || !!isaretArac; kirli = true; }
const isaretIsin = new THREE.Raycaster();
function noktaBul(e) {
  const r = tuval.getBoundingClientRect();
  isaretIsin.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), kam);
  const h = isaretIsin.intersectObjects([model.root, zemin], true).find((x) => x.object.visible && !x.object.isSprite && !x.object.isLine && x.object !== golge && !(x.object.material?.transparent && x.object.material.opacity < 0.2));
  if (!h) return null;
  const p = h.point.clone();
  if (h.object !== zemin) { // köşeye 10 cm içinde yapış
    const k = new THREE.Box3().setFromObject(h.object); let en = null, ed = 0.1;
    for (const x of [k.min.x, k.max.x]) for (const y of [k.min.y, k.max.y]) for (const z of [k.min.z, k.max.z]) { const c = new THREE.Vector3(x, y, z), d = c.distanceTo(p); if (d < ed) { ed = d; en = c; } }
    if (en) p.copy(en);
  } else p.y = 0;
  return p.toArray().map((v) => Math.round(v * 1000) / 1000);
}
function notSor(fn) {
  const d = document.createElement('dialog'); d.className = 'arDialog linkDialog';
  const i = document.createElement('textarea'); i.rows = 2; i.maxLength = 80; i.placeholder = 'ör. Buraya LED spot · Su tahliyesi bu köşeden'; i.setAttribute('aria-label', 'Not');
  const ok = dugme('Notu ekle', false, () => { const t = i.value.trim(); d.close(); if (t) fn(t); }); ok.className = 'ana';
  d.append(et('h3', '', '3B not'), i, ok, dugme('Vazgeç', false, () => d.close()));
  d.onclose = () => d.remove(); document.body.append(d); d.showModal(); i.focus();
}
function isaretTik(e) {
  if (!isaretArac || !model) return;
  const p = noktaBul(e); if (!p) { bildir('Tasarıma ya da zemine dokunun.', 1500); return; }
  if (isaretArac === 'olc') {
    if (!olcBas) { olcBas = new THREE.Vector3(...p); isaretCiz(); isaretBarCiz('İkinci noktaya dokunun.'); return; }
    const a = olcBas.toArray(); olcBas = null;
    if (Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]) < 0.02) { isaretCiz(); isaretBarCiz(); return; }
    degisti(() => { spec.olcumler = [...(spec.olcumler || []), { a, b: p }]; }); isaretBarCiz();
  } else notSor((yazi) => { degisti(() => { spec.notlar = [...(spec.notlar || []), { p, yazi }]; }); isaretBarCiz(); });
}
{ let b0 = null;
  tuval.addEventListener('pointerdown', (e) => { b0 = [e.clientX, e.clientY]; });
  tuval.addEventListener('pointerup', (e) => { if (isaretArac && b0 && Math.hypot(e.clientX - b0[0], e.clientY - b0[1]) <= 6) isaretTik(e); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && isaretArac) isaretKapat(); });
  addEventListener('keydown', (e) => { // 3B görünümde de Ctrl+Z / Ctrl+Y ve Delete (plan açıkken planın kendi tuşları çalışır)
    if (!$('#plan')?.hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return;
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? yinele() : geriAl(); return; }
    if (ctrl && k === 'y') { e.preventDefault(); yinele(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && kart) { e.preventDefault(); ogeSil(kart); }
  });
}
function isaretAc(arac) {
  if (isaretArac === arac) { isaretKapat(); return; }
  isaretArac = arac; olcBas = null; tuval.style.cursor = 'crosshair'; isaretCiz(); isaretBarCiz(); arayuz();
}
function isaretKapat() { isaretArac = null; olcBas = null; tuval.style.cursor = ''; $('#isaretBar').hidden = true; isaretCiz(); arayuz(); }
function isaretBarCiz(ipucu) {
  const b = $('#isaretBar'), olc = isaretArac === 'olc', n = (olc ? spec.olcumler : spec.notlar)?.length || 0;
  const sil = dugme('Son ekleneni sil', false, () => { degisti(() => { if (olc) spec.olcumler = spec.olcumler.slice(0, -1); else spec.notlar = spec.notlar.slice(0, -1); }); isaretBarCiz(); });
  const hepsi = dugme('Tümünü sil', false, () => { degisti(() => { if (olc) spec.olcumler = []; else spec.notlar = []; }); isaretBarCiz(); });
  sil.disabled = hepsi.disabled = !n;
  const bitti = dugme('Bitti', true, isaretKapat);
  b.replaceChildren(et('span', '', ipucu || (olc ? `Ölçmek için iki noktaya dokunun. Köşelere yapışır. (${n} ölçü)` : `Not eklemek istediğiniz yere dokunun. (${n} not)`)), sil, hepsi, bitti);
  b.hidden = false;
}

// ---------- güneş ve gölge: şehir, tarih, saat, cephe yönü (NOAA yaklaşık formülleri) ----------
const SEHIRLER = { istanbul: ['İstanbul', 41.01, 28.98], ankara: ['Ankara', 39.93, 32.86], izmir: ['İzmir', 38.42, 27.14], antalya: ['Antalya', 36.9, 30.7], bursa: ['Bursa', 40.18, 29.06], kocaeli: ['Kocaeli', 40.77, 29.92], yalova: ['Yalova', 40.65, 29.27], sakarya: ['Sakarya', 40.78, 30.4], tekirdag: ['Tekirdağ', 40.98, 27.51], canakkale: ['Çanakkale', 40.15, 26.41], bodrum: ['Muğla / Bodrum', 37.03, 27.43], aydin: ['Aydın', 37.85, 27.85], denizli: ['Denizli', 37.78, 29.09], eskisehir: ['Eskişehir', 39.78, 30.52], konya: ['Konya', 37.87, 32.48], kayseri: ['Kayseri', 38.73, 35.48], adana: ['Adana', 37, 35.32], mersin: ['Mersin', 36.8, 34.63], gaziantep: ['Gaziantep', 37.07, 37.38], diyarbakir: ['Diyarbakır', 37.91, 40.24], samsun: ['Samsun', 41.29, 36.33], trabzon: ['Trabzon', 41, 39.72], erzurum: ['Erzurum', 39.9, 41.27], lefkosa: ['Lefkoşa', 35.18, 33.36] };
// başka dillerde listelenen şehirler: 4. değer saat dilimi boylamı (yaz saati nisan-ekim +1), 5. değer hangi dillerde göründüğü
const SEHIR_DIS = { roma: ['Roma', 41.9, 12.5, 15, 'it'], milano: ['Milano', 45.46, 9.19, 15, 'it'], napoli: ['Napoli', 40.85, 14.27, 15, 'it'], torino: ['Torino', 45.07, 7.69, 15, 'it'], bologna: ['Bologna', 44.49, 11.34, 15, 'it'], bari: ['Bari', 41.12, 16.87, 15, 'it'], berlin: ['Berlin', 52.52, 13.4, 15, 'de'], hamburg: ['Hamburg', 53.55, 9.99, 15, 'de'], munih: [DIL.kod === 'de' ? 'München' : 'Munich', 48.14, 11.58, 15, 'de en'], koln: ['Köln', 50.94, 6.96, 15, 'de'], frankfurt: ['Frankfurt', 50.11, 8.68, 15, 'de'], stuttgart: ['Stuttgart', 48.78, 9.18, 15, 'de'], leipzig: ['Leipzig', 51.34, 12.37, 15, 'de'], nurnberg: ['Nürnberg', 49.45, 11.08, 15, 'de'], viyana: [DIL.kod === 'de' ? 'Wien' : 'Vienna', 48.21, 16.37, 15, 'de en'], graz: ['Graz', 47.07, 15.44, 15, 'de'], salzburg: ['Salzburg', 47.81, 13.05, 15, 'de'], innsbruck: ['Innsbruck', 47.27, 11.4, 15, 'de'], zurih: [DIL.kod === 'de' ? 'Zürich' : 'Zurich', 47.38, 8.54, 15, 'de en'], bern: ['Bern', 46.95, 7.45, 15, 'de'], basel: ['Basel', 47.56, 7.59, 15, 'de'],
  londra: ['London', 51.51, -0.13, 0, 'en'], birmingham: ['Birmingham', 52.48, -1.9, 0, 'en'], manchester: ['Manchester', 53.48, -2.24, 0, 'en'], bristol: ['Bristol', 51.45, -2.59, 0, 'en'], edinburgh: ['Edinburgh', 55.95, -3.19, 0, 'en'], dublin: ['Dublin', 53.35, -6.26, 0, 'en'], newyork: ['New York', 40.71, -74.01, -75, 'en'], atlanta: ['Atlanta', 33.75, -84.39, -75, 'en'], miami: ['Miami', 25.76, -80.19, -75, 'en'], chicago: ['Chicago', 41.88, -87.63, -90, 'en'], dallas: ['Dallas', 32.78, -96.8, -90, 'en'], losangeles: ['Los Angeles', 34.05, -118.24, -120, 'en'] };
const SEHIR_HEP = { ...SEHIRLER, ...SEHIR_DIS };
const sehirListe = (sec) => Object.entries(SEHIR_HEP).filter(([k, v]) => k === sec || (DIL.tr ? !v[4] : v[4]?.includes(DIL.kod)));
const YONLER = [['K', 'Kuzey', 0], ['KD', 'Kuzeydoğu', 45], ['D', 'Doğu', 90], ['GD', 'Güneydoğu', 135], ['G', 'Güney', 180], ['GB', 'Güneybatı', 225], ['B', 'Batı', 270], ['KB', 'Kuzeybatı', 315]];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const gunesVarsayilan = () => ({ acik: false, sehir: { tr: 'istanbul', de: 'berlin', en: 'londra', it: 'roma' }[DIL.kod], ay: new Date().getMonth() + 1, saat: 15, on: 180 });
function gunesHesap(g) { // pusula azimutu (kuzeyden saat yönünde) ve yükseklik, derece
  const [, lat, lon, dilim = 45] = SEHIR_HEP[g.sehir] || SEHIRLER.istanbul, r = Math.PI / 180, yaz = dilim !== 45 && g.ay > 3 && g.ay < 11 ? 1 : 0;
  const N = Math.round(30.42 * (g.ay - 1) + 15), B = (360 / 365) * (N - 81) * r;
  const dek = 23.44 * Math.sin(B) * r, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const lst = g.saat - yaz + (4 * (lon - dilim) + eot) / 60, H = 15 * (lst - 12) * r, f = lat * r; // Türkiye UTC+3 (45° boylam)
  const yuk = Math.asin(Math.sin(f) * Math.sin(dek) + Math.cos(f) * Math.cos(dek) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dek) * Math.cos(f)) / r + 180;
  return { az: (az + 360) % 360, yuk: yuk / r };
}
function gunesKonumu(g) { // sahne açısına çevir: tasarımın önü -z yönüne bakar ve pusulada g.on derecesindedir
  const h = gunesHesap(g), phi = THREE.MathUtils.degToRad(h.az - g.on);
  return { a: Math.PI - phi, y: THREE.MathUtils.degToRad(Math.max(3, h.yuk)), ...h };
}
const yonAdi = (d) => YONLER[Math.round((((d % 360) + 360) % 360) / 45) % 8][1];
let kuzeyOku = null;
function kuzeyOkuKur(kp) {
  const ac = !foto && !!spec.gunes?.acik;
  if (!kuzeyOku && ac) {
    const n = 256, c = kopyaTuval(n, n), x = c.getContext('2d');
    x.fillStyle = 'rgba(20,12,6,.72)'; x.beginPath(); x.arc(n / 2, n / 2, n / 2 - 4, 0, 7); x.fill();
    x.fillStyle = '#f3e3c7'; x.beginPath(); x.moveTo(n / 2, 30); x.lineTo(n / 2 + 38, n / 2 + 40); x.lineTo(n / 2, n / 2 + 14); x.lineTo(n / 2 - 38, n / 2 + 40); x.closePath(); x.fill();
    x.font = '700 54px -apple-system,system-ui,sans-serif'; x.textAlign = 'center'; x.fillText(DIL.tr ? 'K' : 'N', n / 2, n - 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    kuzeyOku = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    kuzeyOku.renderOrder = 2; sahne.add(kuzeyOku);
  }
  if (!kuzeyOku) return;
  kuzeyOku.visible = ac;
  if (!ac) return;
  // ok kuzeyi gösterir: kuzeyin göreli açısı -g.on; doku yukarısı -z (ön) yönündedir
  kuzeyOku.position.set(kp.x0 - 1.4, 0.015, kp.z0 - 1.4);
  kuzeyOku.rotation.y = THREE.MathUtils.degToRad(spec.gunes.on);
}
let gunOyun = 0;
function gunesPaneli() {
  const p = $('#gunesPanel'); if (!p.hidden) { p.hidden = true; clearInterval(gunOyun); return; }
  spec.gunes = { ...gunesVarsayilan(), ...(spec.gunes || {}) };
  const g = spec.gunes, deg = () => { gunesKur(); kirli = true; bilgiYaz(); if (!MISAFIR) try { localStorage.setItem('tasarim3d_son', JSON.stringify({ ...spec, musteri: '' })); } catch {} };
  const acKutu = document.createElement('input'); acKutu.type = 'checkbox'; acKutu.checked = g.acik;
  acKutu.onchange = () => { g.acik = acKutu.checked; govde.hidden = !g.acik; deg(); arayuz(); };
  const sel = (ops, v, fn, ad) => { const s = document.createElement('select'); s.setAttribute('aria-label', ad); for (const [k, y] of ops) { const o = document.createElement('option'); o.value = k; o.textContent = y; o.selected = String(k) === String(v); s.append(o); } s.onchange = () => fn(s.value); return s; };
  const aralik = (min, max, adim, v, fn, ad) => { const i = document.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.step = adim; i.value = v; i.setAttribute('aria-label', ad); i.oninput = () => fn(+i.value); return i; };
  const saatYazi = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  const ayY = et('b', '', AYLAR[g.ay - 1]), saatY = et('b', '', saatYazi(g.saat)), bilgi = et('p', 'gunesBilgi', '');
  const saatI = aralik(5, 21, 0.25, g.saat, (v) => { g.saat = v; saatY.textContent = saatYazi(v); deg(); }, 'Saat');
  function bilgiYaz() {
    if (!g.acik) { bilgi.textContent = ''; return; }
    const h = gunesHesap(g);
    bilgi.textContent = h.yuk <= 0 ? 'Bu saatte güneş batmış; gölge en uzun hâliyle gösteriliyor.' : `Güneş ${yonAdi(h.az).toLocaleLowerCase('tr')} yönünde, ufkun ${Math.round(h.yuk)}° üstünde.`;
  }
  const oyna = dugme('▶ Günü oynat', false, () => {
    if (gunOyun) { clearInterval(gunOyun); gunOyun = 0; oyna.textContent = '▶ Günü oynat'; return; }
    oyna.textContent = '■ Durdur'; g.saat = 6;
    gunOyun = setInterval(() => { g.saat = Math.min(20, g.saat + 0.25); saatI.value = g.saat; saatY.textContent = saatYazi(g.saat); deg(); if (g.saat >= 20) { clearInterval(gunOyun); gunOyun = 0; oyna.textContent = '▶ Günü oynat'; } }, 160);
  });
  const govde = et('div', 'gunesGovde',
    et('label', 'gunesSat', et('span', '', 'Şehir'), sel(sehirListe(g.sehir).map(([k, v]) => [k, v[0]]), g.sehir, (v) => { g.sehir = v; deg(); }, 'Şehir')),
    et('label', 'gunesSat', et('span', '', 'Tasarımın önü'), sel(YONLER.map(([, ad, d]) => [d, `${ad} yönüne bakıyor`]), g.on, (v) => { g.on = +v; deg(); }, 'Tasarımın önü hangi yöne bakıyor')),
    et('label', 'gunesSat', et('span', '', 'Ay'), ayY), aralik(1, 12, 1, g.ay, (v) => { g.ay = v; ayY.textContent = AYLAR[v - 1]; deg(); }, 'Ay'),
    et('label', 'gunesSat', et('span', '', 'Saat'), saatY), saatI, oyna, bilgi);
  govde.hidden = !g.acik;
  const kapat = dugme('✕', false, () => { p.hidden = true; clearInterval(gunOyun); gunOyun = 0; }, 'Kapat'); kapat.className = 'gunesKapat';
  p.replaceChildren(et('div', 'gunesUst', et('label', 'gunesAc', acKutu, et('b', '', 'Gerçek güneş ve gölge')), kapat), govde);
  p.hidden = false; bilgiYaz();
}



// ---------- Anlat, biz çizelim: sesle ya da yazıyla tarif → tasarım ----------
let SesTanima = !RN && (window.SpeechRecognition || window.webkitSpeechRecognition);
// Telefon uygulamasında (1.2.0+) mikrofonu uygulama dinler, yazıyı buraya yollar; arayüzü tarayıcınınkiyle aynıdır.
// Daha eski uygulamada 'ses' özelliği gelmez, klavyenin mikrofonu kullanılır.
let uygSes = null, uygSesNo = 0;
class UygulamaSesi {
  start() { uygSes = this; this.no = ++uygSesNo; gonder({ type: 'ses', is: 'basla', no: this.no, dil: this.lang }); }
  stop() { gonder({ type: 'ses', is: 'dur', no: this.no }); }
  abort() { if (uygSes !== this) return; uygSes = null; gonder({ type: 'ses', is: 'kes', no: this.no }); }
}
window.tasarimSes = (v) => {
  const s = uygSes; if (!s || v?.no !== s.no) return;
  if (v.metin) s.onresult?.({ results: [[{ transcript: String(v.metin) }]] });
  if (v.hata) s.onerror?.({ error: v.hata });
  if (v.bitti) { uygSes = null; s.onend?.(); }
};
function anlatUygulaHepsi(r, yeni) { // yeni: açık çizim silinir, boş sayfadan çizilir (Geri al ile döner)
  const giris = !hub.hidden; if (!giris) surumAl('Anlatmadan önce');
  degisti(() => { spec = anlatUygula(r, spec, hazirSpec, yeni); if (yeni) { mi = 0; planSec = null; hepsiKapali(); } if (r.cevre) { spec = normalize(spec); cevreKur(r.cevre); } });
  if (giris) { surumYaz([]); surumSon = Date.now(); gecmis.length = 0; ileri.length = 0; hubKapat(); }
  hazirAcik = false; if (adim !== 1) adimGit(1);
  planGoster(false); git('3d', true); editor?.sigdir(); cizimKur();
}
// telefonun birkaç tahmininden en çok şey anlaşılanı seçilir, yanlış yazılan ürün adları düzeltilir
function sesSec(s) {
  if (!DIL.tr) return s[0].transcript;
  const L = Array.from({ length: s.length || 1 }, (_, i) => duzelt(s[i].transcript));
  return L.length < 2 ? L[0] : L.map((m, i) => [m, anlat(m, null).ozet.length - i * 0.1]).sort((a, b) => b[1] - a[1])[0][0];
}
function mikrofon(i, durum, degis, bitti) { // i: yazının düştüğü alan
  let tan = null;
  const mik = dugme('🎤 Konuş', false, () => {
    if (tan) { tan.stop(); return; }
    tan = new SesTanima(); tan.lang = YEREL; tan.interimResults = true; tan.continuous = false; tan.maxAlternatives = 5;
    const bas = i.value ? i.value.trim() + ' ' : ''; let hatali = false; // uyarı, ardından gelen 'bitti' yazısıyla silinmesin
    tan.onresult = (e) => { i.value = bas + [...e.results].map(sesSec).join(' '); degis(); };
    tan.onerror = (e) => { hatali = true; durum.textContent = e.error === 'not-allowed' ? RN ? 'Mikrofon izni kapalı. Telefon ayarlarından Anında Teklif için açın ya da yazın.' : 'Mikrofon izni verilmedi. Tarayıcı ayarından izin verin ya da yazın.' : 'Ses anlaşılamadı, tekrar deneyin ya da yazın.'; };
    tan.onend = () => { tan = null; mik.textContent = '🎤 Konuş'; mik.classList.remove('dinliyor'); if (!hatali) bitti?.(); };
    tan.start(); mik.textContent = '■ Durdur'; mik.classList.add('dinliyor'); durum.textContent = 'Dinliyorum…';
  });
  mik.className = 'mikDugme'; if (!SesTanima) mik.hidden = true;
  mik.birak = () => tan?.abort?.();
  return mik;
}
// Anlatım penceresinin üstündeki parçacık figür (sitedeki asistanla aynı motor):
// konuşurken dinler, tarif anlaşıldıkça beyinden kalbe veri akar. Açılmazsa pencere onsuz çalışır.
function figurKur() {
  const tuval = document.createElement('canvas'); tuval.className = 'anlFigur'; tuval.setAttribute('aria-hidden', 'true');
  let f = null, durum = 'idle', kapandi = false, izle = null;
  const ayarla = (y) => { if (y === durum) return; durum = y; f?.setState(y); if (y !== 'idle') f?.ripple(1); };
  const birak = () => { kapandi = true; izle?.disconnect(); f?.destroy(); if (f) tuval.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext(); };
  import('/asistan-figur/motor.js').then(({ createFigure, fitFigure }) => {
    if (kapandi) return;
    f = createFigure(tuval, { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, pointer: { current: { x: 0, y: 0, on: false } }, level: { current: 0 } });
    if (!f) { tuval.remove(); return; }
    f.setState(durum); izle = new ResizeObserver(() => fitFigure(f, tuval)); izle.observe(tuval); fitFigure(f, tuval);
  }).catch(() => tuval.remove());
  return { tuval, ayarla, birak };
}
function anlatAc() {
  const d = document.createElement('dialog'); d.className = 'arDialog linkDialog anlatDialog';
  const i = document.createElement('textarea'); i.rows = 3; i.maxLength = 400; i.setAttribute('aria-label', 'Tasarımı anlatın');
  i.placeholder = !SesTanima && RN ? 'Yazın ya da klavyedeki 🎤 tuşuna basıp konuşun…' : 'Yazın ya da mikrofona basıp konuşun…';
  const anladim = et('div', 'anladim'), durum = et('p', 'not', SesTanima ? 'Mikrofona basın ve tasarımı tarif edin.' : RN ? 'Klavyedeki 🎤 tuşuyla konuşarak yazdırabilirsiniz.' : 'Bu tarayıcı sesi tanımıyor; yazarak anlatın.');
  const figur = figurKur();
  // Yeni çizim mi, açık çizimin değişmesi mi? Seçilmezse cümleden anlaşılır: sistem ya da tam ölçü söylendiyse yeni.
  const acikVar = hub.hidden && !spec.bos; let kip = null;
  const kipBar = et('div', 'kipBar'); kipBar.hidden = !acikVar; kipBar.setAttribute('role', 'group'); kipBar.setAttribute('aria-label', 'Nereye çizilsin?');
  const coz = () => { const r = anlat(i.value, null), yeni = !acikVar || (kip ? kip === 'yeni' : r.bos || !!r.sistem || !!(r.olcu.en && r.olcu.derinlik)); return { r: yeni ? r : anlat(i.value, spec.sistem), yeni }; };
  const goster = () => { const { r, yeni } = coz(); kipBar.replaceChildren(...[['yeni', 'Yeni çizim'], ['degis', 'Açık çizimi değiştir']].map(([k, y]) => dugme(y, (k === 'yeni') === yeni, () => { kip = k; goster(); }))); r.yeni = yeni; figur.ayarla(r.bos ? (i.value.trim() || mik.classList.contains('dinliyor') ? 'listening' : 'idle') : 'flow'); anladim.replaceChildren(...(r.bos ? (i.value.trim() ? [et('span', 'anlBos', 'Henüz bir şey anlayamadım. Sistem, ölçü, cephe ya da renk söyleyin.')] : []) : [et('b', '', 'Anladığım:'), ...r.ozet.map((o) => et('span', 'anlCip', o))])); ciz.disabled = r.bos; ciz.textContent = r.teklif && gomulu ? (r.cizim ? 'Çiz ve teklif hazırla' : 'Teklif hazırla') : 'Çiz'; return r; };
  i.oninput = goster;
  i.onchange = () => { if (DIL.tr) { i.value = duzelt(i.value); goster(); } }; // klavyeden konuşulan yanlış kelimeler yazıda da düzelir
  const mik = mikrofon(i, durum, goster, () => { if (/[a-zçğıöşü]/i.test(i.value) && !coz().r.bos) durum.textContent = `Anladıklarımı kontrol edip “${ciz.textContent}”e basın.`; });
  mik.addEventListener('click', () => goster());
  const ciz = dugme('Çiz', false, () => { const r = goster(); if (r.bos) return; d.close(); if (r.cizim) anlatUygulaHepsi(r, r.yeni); if (r.teklif && gomulu) { teklifAc(r); return; } if (!r.cizim) { bildir('Fiyat ve teklif için Anında Teklif’e giriş yapın.'); return; } bildir('Çizildi: ' + r.ozet.slice(0, 3).join(' · ') + ' — beğenmezseniz “Geri al”.', 4500); }); ciz.className = 'ana'; ciz.disabled = true;
  const ornek = et('div', 'anlOrnek', et('span', 'not', 'Örnekler (dokunun):'), ...ORNEKLER.map((o) => { const b = dugme(o, false, () => { i.value = cevir(o); goster(); }); b.className = 'anlOrn'; return b; }));
  d.append(figur.tuval, et('h3', '', '🎙 Anlatın, biz çizelim'), durum, et('div', 'anlSatir', i, mik), kipBar, anladim, ciz, ornek, dugme('Kapat', false, () => d.close()));
  d.onclose = () => { mik.birak(); figur.birak(); d.remove(); }; document.body.append(d); goster(); d.showModal(); if (!SesTanima) i.focus();
}

// ölçü artır/azalt satırı (Kolay çizim ve üyeliksiz deneme)
function olcuSayaci(s, ad, k, min, max) {
  const v = et('b', '', ''), yaz = () => { v.textContent = s[k].toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' m'; };
  const art = (x) => () => { s[k] = Math.round(Math.min(max, Math.max(min, s[k] + x)) * 100) / 100; if (k === 'h1') s.h2 = Math.max(s.h2, s.h1); yaz(); };
  yaz(); return et('div', 'kSayac', et('span', '', ad), dugme('−', false, art(-0.5), ad + ' azalt'), dugme('−10', false, art(-0.1), ad + ' 10 cm azalt'), v, dugme('+10', false, art(0.1), ad + ' 10 cm artır'), dugme('+', false, art(0.5), ad + ' artır'));
}

// ---------- Kolay çizim: 4 soruda hazır tasarım ----------
function kolayAc() {
  const d = document.createElement('dialog'); d.className = 'arDialog linkDialog kolayDialog';
  const giris = !hub.hidden, eski = giris ? { binalar: [], duvarlar: [], objeler: [] } : spec;
  let n = 0, sistem = giris || spec.bos ? 'bioklimatik' : spec.sistem, s = hazirSpec(sistem, { musteri: spec.musteri, ekler: [] });
  const kur_ = (k) => { const c = { en: s.en, derinlik: s.derinlik, h1: s.h1 }; sistem = k; s = hazirSpec(k, { musteri: spec.musteri, en: c.en, derinlik: c.derinlik, ekler: [] }); };
  const SECENEK = [['bos', 'Açık'], ['sabit', 'Sabit cam'], ['surme', 'Sürme cam'], ['katlanir', 'Katlanır'], ['giyotin', 'Giyotin'], ['zip', 'Zip perde']];
  const sayac = (...a) => olcuSayaci(s, ...a);
  let urun = 'c60kapi'; const yalniz = () => sistem === 'duvar';
  const ADIMLAR = [
    ['Ne yapıyoruz?', () => et('div', 'kIzgara', ...Object.entries(SISTEMLER).map(([k, v]) => { const b = dugme('', sistem === k, () => { kur_(k); n = 1; ciz(); }); b.innerHTML = simge(v.p) + `<span>${v.ad}</span>`; b.className = 'kSistem' + (sistem === k ? ' secili' : ''); return b; }))],
    ['Ölçüler', () => yalniz() ? et('div', 'kGovde', sayac('Duvar uzunluğu', 'en', 1, 40), sayac('Yükseklik', 'h1', 1.8, 8)) : et('div', 'kGovde', sayac('Genişlik (en)', 'en', 1, 40), sayac('Derinlik (çıkma)', 'derinlik', 1, 20), sayac('Yükseklik', 'h1', 1.8, 8),
      et('div', 'kHazir', et('span', 'not', 'Hızlı seç:'), ...[[3, 3], [4, 3], [5, 4], [6, 4], [8, 5]].map(([a, b]) => dugme(`${a} × ${b}`, s.en === a && s.derinlik === b, () => { s.en = a; s.derinlik = b; ciz(); }))))],
    ['Kenarlar neyle kapansın?', () => yalniz() ? et('div', 'kGovde', et('div', 'kSec', ...['yok', 'c60kapi', 'alupencere', 'surme', 'giyotin', 'katlanir', 'sabit', 'zip'].map((k) => dugme(k === 'yok' ? 'Boş duvar' : DOLGULAR[k], urun === k, () => { urun = k; ciz(); })))) : et('div', 'kGovde',
      et('div', 'kMontaj', ...[['duvar', 'Duvara bitişik'], ['serbest', 'Serbest duran']].map(([k, y]) => dugme(y, s.montaj === k, () => { s.montaj = k; if (k === 'duvar') s.cephe.arka = 'bos'; ciz(); }))),
      ...['on', 'sol', 'sag', ...(s.montaj === 'serbest' ? ['arka'] : [])].map((y) => et('div', 'kYan', et('span', '', { on: 'Ön', sol: 'Sol', sag: 'Sağ', arka: 'Arka' }[y]), et('div', 'kSec', ...SECENEK.map(([k, a]) => dugme(a, s.cephe[y] === k, () => { s.cephe[y] = k; ciz(); }))))),
      dugme('Tümünü öne eşitle', false, () => { for (const y of ['sol', 'sag', ...(s.montaj === 'serbest' ? ['arka'] : [])]) s.cephe[y] = s.cephe.on; ciz(); }))],
    ['Renk', () => et('div', 'kRenk', ...RAL_POPULER.slice(0, 10).map((r) => { const b = dugme('', s.renk === r.hex, () => { s.renk = r.hex; s.renkAd = r.ad; ciz(); }); b.className = 'kRenkB' + (s.renk === r.hex ? ' secili' : ''); b.innerHTML = `<i style="background:${r.hex}"></i><span>${r.ad.replace(/^RAL /, '')}</span>`; return b; }))],
  ];
  const ciz = () => {
    const [baslik, govde] = ADIMLAR[n];
    const geri = dugme('← Geri', false, () => { n--; ciz(); }); geri.disabled = !n;
    const ileri = dugme(n === 3 ? 'Bitir ve çiz' : 'İleri →', false, () => { if (n < 3) { n++; ciz(); return; } d.close(); bitir(); }); ileri.className = 'ana';
    d.replaceChildren(et('div', 'kUst', et('span', 'not', `Adım ${n + 1} / 4`), et('div', 'kNokta', ...[0, 1, 2, 3].map((j) => et('i', j <= n ? 'dolu' : ''))), dugme('✕', false, () => d.close(), 'Kapat')), et('h3', '', n === 2 && yalniz() ? 'Duvara ne konsun?' : baslik), govde(), et('div', 'kAlt', geri, ileri));
  };
  const bitir = () => {
    if (sistem === 'lkose') { const { ekler, ...a } = s; s = hazirSpec('lkose', a); }
    degisti(() => { spec = normalize({ ...s, binalar: eski.binalar, duvarlar: yalniz() ? [duvarKur(s.en, s.h1, urun)] : yalnizMi(eski) ? [] : eski.duvarlar, objeler: eski.objeler }); if (yalniz()) bolum = 'yerlesim'; });
    if (giris) { surumYaz([]); gecmis.length = 0; ileri.length = 0; hubKapat(); } hazirAcik = false; if (adim !== 1) adimGit(1); planGoster(false); git('3d', true); editor?.sigdir(); cizimKur(); if (yalniz()) bolumeGit('yerlesim');
    bildir('Hazır. Değiştirmek için sekmeleri ya da “🎙 Anlat”ı kullanın.', 4500);
  };
  ciz(); d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}

// ---------- kesit düzlemi: modeli yatay ya da dikey keser (yalnız model malzemeleri; zemin ve çevre kesilmez) ----------
let kesit = null; // { yon: 'yatay'|'on'|'yan', oran: 0..1, ters }
const kesitPlan = new THREE.Plane(), kesitCizgi = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#e8792b', depthTest: false }));
kesitCizgi.renderOrder = 13; kesitCizgi.visible = false; sahne.add(kesitCizgi);
const kesitMalz = new Set();
function kesitUygula() {
  for (const m of kesitMalz) { m.clippingPlanes = m.userData.kesitAsil ?? null; m.needsUpdate = true; } kesitMalz.clear();
  kesitCizgi.visible = false;
  if (!kesit || !model || foto) { kirli = true; return; }
  const k = kapsam(spec), H = Math.max(...moduller(spec).map((m) => Math.max(m.h1, m.h2))) + 0.4, p = 0.25;
  const x0 = k.x0 - p, x1 = k.x1 + p, z0 = k.z0 - p, z1 = k.z1 + p, o = kesit.oran, t = kesit.ters ? -1 : 1;
  let L;
  const Y0 = spec.zeminY || 0;
  if (kesit.yon === 'yatay') { const y = Y0 + 0.05 + o * H; kesitPlan.set(new THREE.Vector3(0, -t, 0), t * y); L = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]; }
  else if (kesit.yon === 'on') { const z = z0 + o * (z1 - z0); kesitPlan.set(new THREE.Vector3(0, 0, t), -t * z); L = [[x0, Y0, z], [x1, Y0, z], [x1, Y0 + H, z], [x0, Y0 + H, z]]; }
  else { const x = x0 + o * (x1 - x0); kesitPlan.set(new THREE.Vector3(-t, 0, 0), t * x); L = [[x, Y0, z0], [x, Y0, z1], [x, Y0 + H, z1], [x, Y0 + H, z0]]; }
  kesitCizgi.geometry.setFromPoints(L.map((v) => new THREE.Vector3(...v))); kesitCizgi.visible = true;
  model.root.traverse((n) => {
    if (!n.isMesh || n.isSprite) return;
    for (const m of Array.isArray(n.material) ? n.material : [n.material]) {
      if (!m || kesitMalz.has(m)) continue;
      m.userData.kesitAsil = m.clippingPlanes; m.clippingPlanes = [...(m.clippingPlanes || []), kesitPlan]; m.clipShadows = true; m.needsUpdate = true; kesitMalz.add(m);
    }
  });
  kirli = true;
}
function kesitPaneli() {
  const p = $('#kesitPanel'); if (!p.hidden) { p.hidden = true; return; }
  const ac = document.createElement('input'); ac.type = 'checkbox'; ac.checked = !!kesit;
  const yonler = et('div', 'kesitYon'), aralik = document.createElement('input'), ters = document.createElement('input');
  aralik.type = 'range'; aralik.min = 0; aralik.max = 100; aralik.value = Math.round((kesit?.oran ?? 0.5) * 100); aralik.setAttribute('aria-label', 'Kesit konumu');
  ters.type = 'checkbox'; ters.checked = !!kesit?.ters;
  let yon = kesit?.yon || 'yatay';
  const ciz = () => yonler.replaceChildren(...[['yatay', 'Yatay (üstten)'], ['on', 'Önden'], ['yan', 'Yandan']].map(([k, y]) => dugme(y, yon === k, () => { yon = k; ciz(); guncelle(); })));
  const govde = et('div', 'gunesGovde', et('span', 'etiket', 'Kesit yönü'), yonler, et('label', 'gunesSat', et('span', '', 'Konum'), aralik), et('label', 'gunesAc', ters, et('span', '', 'Diğer tarafı göster')));
  const guncelle = () => { kesit = ac.checked ? { yon, oran: +aralik.value / 100, ters: ters.checked } : null; govde.hidden = !kesit; kesitUygula(); arayuz(); };
  ac.onchange = guncelle; aralik.oninput = guncelle; ters.onchange = guncelle; ciz(); govde.hidden = !kesit;
  const kapat = dugme('✕', false, () => { p.hidden = true; }, 'Kapat'); kapat.className = 'gunesKapat';
  p.replaceChildren(et('div', 'gunesUst', et('label', 'gunesAc', ac, et('b', '', 'Kesit düzlemi')), kapat), govde); p.hidden = false;
}

// ---------- görsel galerisi: tasarım, teknik çizimler, açılar ve render tek ZIP ----------
async function galeriZip() {
  bildir('Görseller hazırlanıyor…', 20000);
  await new Promise((r) => setTimeout(r, 50));
  const { zipSync, strToU8 } = await import('./vendor/fflate.module.js');
  const b64u8 = (d) => { const s = atob(d.split(',')[1]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const ad = (t) => T(t).toLocaleLowerCase(DIL.kod).replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/ä/g, 'a').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const D = {};
  D[`01-${T('tasarim-3b')}.jpg`] = [b64u8(modelGorseli(2000, 1300, 0.9)), { level: 0 }];
  const svg = paket().svg;
  for (const [k, v] of Object.entries(svg)) D[`02-${T(`teknik-cizim-${k}`)}.svg`] = strToU8(cevirHtml(v));
  if (gecerli() && (sonRender?.sonra || sonRender?.kucuk)) D[`03-${T('fotograf-uzerinde')}.jpg`] = [b64u8(sonRender.sonra ? kucult(sonRender.sonra, 2400, 0.9) : sonRender.kucuk), { level: 0 }];
  acilar.forEach((a, i) => { D[`04-${T('aci')}-${String(i + 1).padStart(2, '0')}-${ad(a.ad) || 'gorunum'}.jpg`] = [b64u8(a.src), { level: 0 }]; });
  D[`02-${T('teknik-cizim')}.dxf`] = strToU8(dxfMetni());
  D[`${T('bilgi')}.txt`] = strToU8(`${T(`${baslikYazi()} ${olcuYazi()}`)}\n${T(spec.renkAd || '')}\n${firma}\n${new Date().toLocaleString(DIL.loc)}\n`);
  const z = zipSync(D), dosya = `${ad(`${baslikYazi()} ${olcuYazi()}`)}-${T('gorseller')}.zip`;
  $('#bildirim').hidden = true;
  if (RN) { let s = ''; for (let i = 0; i < z.length; i += 0x8000) s += String.fromCharCode(...z.subarray(i, i + 0x8000)); gonder({ type: 'dosya', ad: dosya, mime: 'application/zip', b64: btoa(s) }); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([z], { type: 'application/zip' })); a.download = dosya; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  bildir(`${Object.keys(D).length} dosya indirildi`, 2000);
}

// ---------- beyaz maket: tüm yüzeyler beyaz, kenarlar ince çizgi (mimar sunumu) ----------
let maket = false;
const MAKET_MALZ = new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.85, metalness: 0 });
const MAKET_CAM = new THREE.MeshStandardMaterial({ color: '#dfe7ea', roughness: 0.3, transparent: true, opacity: 0.35, depthWrite: false });
const MAKET_CIZGI = new THREE.LineBasicMaterial({ color: '#3a3530' });
function maketUygula() {
  if (!model) return;
  dokulariKur();
  const L = [];
  model.root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.name !== 'cevre' && !o.userData.maketCizgi) L.push(o); });
  for (const o of L) {
    let ic = false; for (let p = o; p; p = p.parent) if (p === model.olcu || p.name === 'cevre') ic = true;
    if (ic) continue;
    if (maket) {
      if (!o.userData.asil) o.userData.asil = o.material;
      const asil = o.userData.asil, cam = (Array.isArray(asil) ? asil[0] : asil)?.transparent;
      o.material = cam ? MAKET_CAM : MAKET_MALZ;
      if (!o.userData.kenar && o.geometry.attributes.position.count < 20000) {
        const c = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), MAKET_CIZGI); c.userData.maketCizgi = true; c.raycast = () => {};
        o.add(c); o.userData.kenar = c;
      }
      if (o.userData.kenar) o.userData.kenar.visible = true;
    } else if (o.userData.asil) {
      o.material = o.userData.asil;
      if (o.userData.kenar) o.userData.kenar.visible = false;
    }
  }
  model.root.traverse((o) => { if (o.isInstancedMesh) { if (maket) { o.userData.asil ??= o.material; o.material = MAKET_MALZ; } else if (o.userData.asil) o.material = o.userData.asil; } });
  sahne.background = maket ? new THREE.Color('#e9e6e0') : foto ? sahne.background : KARANLIK.clone();
  if (!foto) { sis.color.copy(maket ? new THREE.Color('#e9e6e0') : KARANLIK); zemin.material.color.copy(maket ? new THREE.Color('#d9d5cd') : yerTon()); zemin.material.map = maket ? null : yerDokusu(spec.yerD, 360) || zeminDokusu; zemin.material.needsUpdate = true; }
  kirli = true;
}
function maketDegis() { maket = !maket; maketUygula(); if (kesit) kesitUygula(); arayuz(); }

// ---------- görünüm küpü + sığdır + çift tıkla odaklan ----------
const KUP_YUZ = [['on', 'ÖN', 0, 0.06, -1], ['arka', 'ARKA', 0, 0.06, 1], ['sol', 'SOL', 1, 0.06, 0], ['sag', 'SAĞ', -1, 0.06, 0], ['ust', 'ÜST', 0, 1, -0.001]];
function kupYap() {
  const el = $('#kup'); if (!el || el.dataset.hazir) return; el.dataset.hazir = 1;
  const ic = et('div', 'kupIc');
  for (const [ad, yazi, x, y, z] of KUP_YUZ) { const b = document.createElement('button'); b.className = `kupYuz ${ad}`; b.textContent = yazi; b.setAttribute('aria-label', `${yazi.toLocaleLowerCase('tr')} taraftan bak`); b.onclick = () => yoneBak(new THREE.Vector3(x, y, z)); ic.append(b); }
  const alt = et('div', 'kupYuz alt', '');
  const sig = document.createElement('button'); sig.className = 'kupSigdir'; sig.textContent = 'Sığdır'; sig.title = 'Tasarımın tamamını ekrana sığdır'; sig.onclick = sigdir;
  ic.append(alt); el.append(ic, sig);
}
function kupGuncelle() {
  const ic = $('#kup .kupIc'); if (!ic) return;
  const v = kam.position.clone().sub(orb.target), az = Math.atan2(v.x, -v.z), el = Math.atan2(v.y, Math.hypot(v.x, v.z));
  ic.style.transform = `translateZ(-40px) rotateX(${(-el * 180) / Math.PI}deg) rotateY(${(az * 180) / Math.PI}deg)`;
}
function uzaklikSigdir(yon) { // kutunun bu yönden ekrana sığdığı uzaklık
  const kp = kapsam(spec), c = new THREE.Vector3(kp.x0 + kp.W / 2, (spec.zeminY || 0) + kp.H * 0.45, kp.z0 + kp.D / 2), r = Math.hypot(kp.W, kp.D, kp.H) / 2 + 0.6;
  const tv = Math.tan(THREE.MathUtils.degToRad(kam.fov / 2)), d = r / Math.min(tv, tv * kam.aspect);
  return { c, poz: c.clone().add(yon.clone().normalize().multiplyScalar(d)) };
}
function kameraGit(poz, hedef) {
  orb.autoRotate = false; gorunum = 'serbest';
  const b = { fov: kam.fov, poz, hedef };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) { tween = null; uygula(b); } else tween = { t: 0, a: { fov: kam.fov, poz: kam.position.clone(), hedef: orb.target.clone() }, b };
  orb.maxPolarAngle = Math.PI / 2 - 0.02; arayuz(); kirli = true;
}
function yoneBak(yon) { const { c, poz } = uzaklikSigdir(yon); kameraGit(poz, c); }
function sigdir() { yoneBak(kam.position.clone().sub(orb.target)); }
const isin = new THREE.Raycaster();
tuval.addEventListener('dblclick', (e) => {
  if (!model || foto || planGorunur() || sunum) return;
  const r = tuval.getBoundingClientRect(), p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  isin.setFromCamera(p, kam);
  const h = isin.intersectObject(model.root, true).find((x) => x.object.visible && x.face && !x.object.isSprite && x.object.name !== 'cevre');
  if (!h) { sigdir(); return; }
  const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
  if (n.dot(kam.position.clone().sub(h.point)) < 0) n.negate();
  n.y = Math.max(n.y, 0.12);
  const d = Math.max(3, Math.min(kam.position.distanceTo(orb.target), 14));
  kameraGit(h.point.clone().add(n.normalize().multiplyScalar(d)), h.point.clone());
});

// ---------- arayüz ----------
const AC = { kapi: ['Kapıları aç', 'Kapıları kapat'], tavan: ['Tavanı aç', 'Tavanı kapat'], surme: ['Sürmeleri aç', 'Sürmeleri kapat'], giyotin: ['Giyotinleri aç', 'Giyotinleri kapat'], katlanir: ['Katlanırları aç', 'Katlanırları kapat'], zip: ['Zip perdeleri topla', 'Zip perdeleri indir'], tavanZip: ['Tavan zipi topla', 'Tavan zipi kapat'] };
const GOR = [['3d', '3D'], ['on', 'Ön'], ['arka', 'Arka'], ['yan', 'Yan'], ['ust', 'Üst'], ['ic', 'İçeri']];
const dugme = (yazi, basili, fn, ad) => {
  const b = document.createElement('button');
  b.innerHTML = yazi; b.setAttribute('aria-pressed', !!basili); if (ad) { b.title = ad; b.setAttribute('aria-label', ad); }
  b.onclick = fn; return b;
};
const sec = () => hesapla(spec, model.bilgi);
const baslikYazi = () => (spec.bos ? 'Boş plan' : bostaMi(spec) ? [...new Set(spec.duvarlar.map((d) => DOLGULAR[d.bosluk[0].dolgu]))].join(' + ') : SISTEMLER[spec.sistem].ad);
let aracAcik = false; // 3B çubuğunda az kullanılan araçlar
const sy = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
const olcuYazi = () => { if (spec.bos) return ''; if (yalnizMi(spec)) return `${spec.duvarlar.length > 1 ? `${spec.duvarlar.length} duvar · ` : ''}${duvarOlcu(spec)}`; const k = kapsam(spec); return k.n > 1 ? `${k.n} modül · ${sy(k.W)} × ${sy(k.D)} m` : `${sy(spec.en)} × ${sy(spec.derinlik)} m`; };

const HIZLAR = [[0.5, 'Yavaş'], [1, 'Normal'], [2, 'Hızlı'], [4, 'Çok hızlı']];
function hizDenetim() {
  const l = document.createElement('label'); l.className = 'hiz';
  const i = document.createElement('input'); i.type = 'range'; i.min = 0; i.max = HIZLAR.length - 1; i.step = 1; i.value = HIZLAR.findIndex(([v]) => v === hiz);
  const y = document.createElement('span'); y.textContent = HIZLAR[+i.value][1];
  i.setAttribute('aria-label', 'Hareket hızı'); i.oninput = () => { hiz = HIZLAR[+i.value][0]; y.textContent = HIZLAR[+i.value][1]; };
  l.append('Hız', i, y); return l;
}
// ara konum: son kullanılan hareketi (tavan, sürme, zip…) yüzde olarak ayarlar
let konumAnim = null;
const KONUM_AD = { tavan: 'Tavan', surme: 'Sürme', giyotin: 'Giyotin', katlanir: 'Katlanır', kapi: 'Kapı', zip: 'Zip', tavanZip: 'Tavan zip' };
function konumDenetim() {
  const var_ = Object.keys(AC).filter((k) => model.anim[k].length);
  if (!var_.includes(konumAnim)) konumAnim = var_[0];
  const k = konumAnim, l = document.createElement('label'); l.className = 'hiz konum';
  const i = document.createElement('input'); i.type = 'range'; i.min = 0; i.max = 100; i.step = 5; i.value = Math.round(hedef[k] * 100);
  const y = document.createElement('span'); y.textContent = `%${i.value}`;
  i.setAttribute('aria-label', `${KONUM_AD[k]} açıklığı, yüzde`);
  i.oninput = () => { topluHedef(k, +i.value / 100); y.textContent = `%${i.value}`; kirli = true; };
  i.onchange = () => arayuz();
  l.append(KONUM_AD[k], i, y); return l;
}
const urunYazi = () => [[...new Set(yalnizMi(spec) ? model.bilgi.bosluklar.filter((x) => x.dolgu !== 'bos').map((x) => DOLGULAR[x.dolgu]) : moduller(spec).map((x) => ORTULER[x.ortu]))].join(' + '), spec.renkAd].filter(Boolean).join(' · ');
function arayuz() {
  if (!model) return;
  $('#baslik strong').textContent = `${baslikYazi()} ${olcuYazi()}`;
  $('#baslik span').textContent = urunYazi();
  $('#gorunumler').replaceChildren(...(adim === 1 && !MISAFIR ? [dugme('Plan', planAcik, () => planGoster(true))] : []), ...GOR.filter(([k]) => (k !== 'arka' || spec.montaj !== 'duvar') && (innerWidth >= 700 || k === '3d' || k === 'ic')).map(([k, y]) => dugme(y, !planGorunur() && gorunum === k, () => { planGoster(false); git(k); })));
  if (kart && (planGorunur() || foto || sunum || adim !== 1)) kartKapat();
  document.getElementById('uyg').classList.toggle('planda', planGorunur());
  $('#ackapa').hidden = planGorunur() || !!spec.bos; $('#baslik').hidden = planGorunur();
  kupYap(); $('#kup').hidden = planGorunur() || !!foto;
  $('#ackapa').replaceChildren(
    dugme('⋯ Araçlar', aracAcik, () => { aracAcik = !aracAcik; arayuz(); }, 'Ölçme, not, güneş, kesit, film ve render'),
    dugme('Ölçüler', olcuAcik, () => { olcuAcik = !olcuAcik; model.olcu.visible = olcuAcik; isaretGorunur(); arayuz(); kirli = true; }),
    ...Object.keys(AC).filter((k) => model.anim[k].length).map((k) => dugme((k === 'tavan' && spec.ortu === 'tente' ? ['Tenteyi topla', 'Tenteyi aç'] : AC[k])[hedef[k] >= 0.5 ? 1 : 0], hedef[k] >= 0.5, () => { topluHedef(k, hedef[k] >= 0.5 ? 0 : 1); konumAnim = k; arayuz(); })),
    dugme(geceMod ? '☀️ Gündüz' : '🌙 Gece', geceMod, () => { geceMod = !geceMod; if (geceMod && spec.isik !== 'yok') isikAcik = true; isikUygula(); arayuz(); }, geceMod ? 'Gündüz görünümüne dön' : 'Gece görünümü: binaların pencereleri yanar'),
    ...(MISAFIR && spec.isik === 'yok' ? [] : [dugme(isikAcik ? '💡 Işıkları söndür' : '💡 Işıkları yak', isikAcik, () => { if (spec.isik === 'yok') { degisti(() => { spec.isik = ['panel', 'kompozit'].includes(spec.ortu) ? 'spot' : 'serit'; }); isikAcik = true; } else isikAcik = !isikAcik; isikUygula(); arayuz(); })]),
    ...(isikAcik && spec.isik !== 'yok' ? [dimmerDenetim()] : []),
    dugme(sunum ? '■ Durdur' : '▶ Sunum', !!sunum, () => (sunum ? sunumBitir() : sunumOyna())));
  $('#aracMenu').hidden = !aracAcik || planGorunur() || !!sunum;
  const kapan = (fn) => () => { aracAcik = false; fn(); arayuz(); };
  if (aracAcik) $('#aracMenu').replaceChildren(
    ...(Object.keys(AC).some((k) => model.anim[k].length) ? [konumDenetim(), hizDenetim()] : []),
    ...(foto || MISAFIR ? [] : [dugme('📏 Ölç', isaretArac === 'olc', kapan(() => isaretAc('olc')), 'İki nokta arasını ölç'), dugme('📝 Not', isaretArac === 'not', kapan(() => isaretAc('not')), '3B üzerine not ekle')]),
    ...(foto ? [] : [dugme('☀ Güneş', !!spec.gunes?.acik, kapan(gunesPaneli), 'Şehir, tarih ve saate göre gerçek güneş ve gölge')]),
    ...(foto ? [] : [dugme('✂ Kesit', !!kesit, kapan(kesitPaneli), 'Modeli yatay ya da dikey kes')]),
    ...(foto ? [] : [dugme('Beyaz maket', maket, kapan(maketDegis), 'Beyaz maket görünümü: renksiz, kenar çizgili')]),
    ...(foto || IZLE ? [] : [dugme('🎬 Filmim', !!spec.film, kapan(() => filmPaneli()), 'Kendi sahnelerinden tanıtım filmi')]),
    ...(foto || MISAFIR ? [] : [dugme('🕘 Geçmiş', false, kapan(surumPaneli), 'Tasarımın eski halleri')]),
    ...(MISAFIR ? [] : [dugme('📷 Fotoğraf', false, kapan(aciEkleSimdi), 'Bu görünümü teklife fotoğraf olarak ekle'), dugme('✨ Gerçekçi render', false, kapan(renderPenceresi), 'Bu açıdan gerçekçi render al')]));
  $('#ozet').replaceChildren(...sec().satir.flatMap(([k, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; return [a, b]; }));
  $('#btnEkle').hidden = !gomulu; $('#btnTeklif').hidden = !gomulu; $('#btnLink').hidden = !gomulu || !ozellik.includes('paylas'); $('#btnAr').hidden = !gomulu || !ozellik.includes('ar');
  for (let i = 1; i < 4; i++) { const b = $(`#adimlar [data-is=adim${i}]`); b.toggleAttribute('aria-current', i === adim); b.classList.toggle('tamam', i < adim && (i !== 2 || !!gecerli())); }
}

// ---------- adımlar: 1 çizim, 2 fotoğraf, 3 teklif ----------
let adim = 1, bolum = 'sistem', yuz = 'on';
const gecmis = [], ileri = []; // geri al / yinele
const imza = () => JSON.stringify({ ...spec, ad: '', musteri: '', cam: '', film: 0 });
const gecerli = () => (sonRender?.imza === imza() ? sonRender : null); // tasarım değiştiyse eski render kullanılmaz
function adimGit(n) {
  if (kayitta) return;
  if (n !== 1 && spec.bos) { bildir('Önce bir şey çizin.'); return; }
  if (n !== 1 && planGorunur()) git('3d', true); // planda değişen ölçüye göre kamera yeniden sığar
  if (n !== 1) $('#filmPanel').hidden = $('#surumPanel').hidden = true;
  if (foto && n !== 2) fotoCik();
  vurgula(null);
  adim = n;
  if (n === 2 && !foto && sonFoto) fotoMod(sonFoto.c, sonFoto);
  $('#cizimPanel').hidden = n !== 1; $('#fotoBos').hidden = n !== 2 || !!foto; $('#fotoPanel').hidden = n !== 2 || !foto; $('#teklifPanel').hidden = n !== 3;
  $('#cubuk').hidden = !!foto; $('#dock').scrollTop = 0;
  if (n === 1) cizimKur();
  if (n === 3) { onizle(); acilarCiz(); fiyatCiz(); }
  editor?.goster(planGorunur());
  arayuz();
}
const esc_ = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function onizle() {
  const r = gecerli(), k = (ad, ic) => `<figure><figcaption>${ad}</figcaption>${ic}</figure>`, svg = teknikCizimler(spec, model.bilgi);
  $('#onizleme').innerHTML = k('Tasarım', `<img alt="3B tasarım" src="${modelGorseli(900, 590, 0.8)}">`)
    + k('Teknik çizim', `<img class="kagit" alt="Ölçülü ön görünüş" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(cevirHtml(svg.on))}">${(() => { const d = teknikDetay(spec, model.bilgi); return d.length ? `<table class="detayT">${d.map(([a, b]) => `<tr><th>${esc_(cevir(a))}</th><td>${esc_(cevir(b))}</td></tr>`).join('')}</table>` : ''; })()}`)
    + k('Yerinde görünüm', r ? `<button class="resim" data-is="renderAc" aria-label="Büyüt, indir ya da paylaş"><img alt="Fotoğraf üzerinde tasarım" src="${r.kucuk}"></button>`
      : `<button class="bos" data-is="adim2">${sonRender ? 'Tasarım değişti. Renderı yenileyin.' : 'Fotoğraf ekleyin'}</button>`);
}

// ---------- çizim paneli ----------
const BOLUM = [['sistem', 'Sistem'], ['yerlesim', 'Yerleşim'], ['olcu', 'Ölçü'], ['cephe', 'Cephe'], ['renk', 'Renk'], ['doku', 'Doku']];
const dokuOrnek = {}; // küçük örnekler bir kez çizilir
const YUZ = { on: 'Ön', sol: 'Sol', sag: 'Sağ', arka: 'Arka' };
let mi = 0; // seçili modül (0 = ana)
const modul = () => (mi === 0 ? spec : spec.ekler[mi - 1]);
const et = (ad, sinif, ...c) => { const e = document.createElement(ad); if (sinif) e.className = sinif; e.append(...c); return e; };
const KAPI_DOLGU = ['c60kapi', 'alukapi'];
/** Kapı ayarı: kanat, menteşe, açılış yönü, kapı yüksekliği. yaz(yeni) değişikliği uygular. H = boşluk / cephe yüksekliği. */
function kapiAyar(k0, H, yaz) {
  const k = { kanat: 'oto', yon: 'sol', acilis: 'ic', h: 2.2, ...(k0 || {}) }, sec_ = (ad, L, alan) => et('div', 'kIs kapiSatir', et('span', 'kapiAd', ad), ...L.map(([v, y]) => dugme(y, k[alan] === v, () => yaz({ ...k, [alan]: v }))));
  const i = et('input'); Object.assign(i, { type: 'number', min: 180, max: 320, step: 1, value: Math.round(k.h * 100), inputMode: 'numeric' }); i.setAttribute('aria-label', 'Kapı yüksekliği, santim');
  i.onchange = () => yaz({ ...k, h: Math.min(3.2, Math.max(1.8, (+i.value || 220) / 100)) });
  const ust = H > k.h + 0.12;
  return et('div', 'kapiAyar', sec_('Kanat', [['oto', 'Otomatik'], ['tek', 'Tek kanat'], ['cift', 'Çift kanat']], 'kanat'), sec_('Menteşe', [['sol', 'Solda'], ['sag', 'Sağda']], 'yon'), sec_('Açılış', [['ic', 'İçe açılır'], ['dis', 'Dışa açılır']], 'acilis'),
    et('label', 'kapiBoy', et('span', 'kapiAd', 'Kapı yüksekliği (cm)'), i), et('p', 'kucuk', ust ? `Üstte ${Math.round((H - k.h) * 100)} cm sabit doğrama otomatik eklenir.` : 'Kapı boşluk yüksekliğinde: üstte sabit doğrama yok.'));
}
function simge(p) { // sistemin küçük ön/çapraz çizimi; çatı ve cephe tipinden üretilir
  if (p.simge === 'lkose') return '<svg viewBox="0 0 56 38" aria-hidden="true"><path d="M4 22 12 8H32L44 3 52 9 38 22ZM32 8 38 22M32 8 47 13.5M11 22 17 8M20 22 22 8M29 22 27 8M4 22V35M38 22V35M52 9V22M4 35H38L52 22"/></svg>';
  if (p.simge === 'tente') return '<svg viewBox="0 0 56 38" aria-hidden="true"><path d="M8 4H48V35H8ZM10 9H46L50 22H6ZM6 22V25H50V22M14 9 20 21M42 9 36 21"/></svg>';
  if (p.simge === 'duvar') return '<svg viewBox="0 0 56 38" aria-hidden="true"><path d="M5 6H51V34H5ZM12 34V14H22V34M19.5 24V25.5M30 13H44V24H30ZM37 13V24"/></svg>';
  const on = p.cephe?.on, cati = p.cati || 'tek', y = 15;
  const g = [];
  if (cati === 'besik') g.push('M6 15 28 4 50 15Z', 'M17 15V9.5M28 15V4M39 15V9.5');
  else if (cati === 'tek') g.push('M6 15 14 5H42L50 15Z', 'M17 15 21 5M28 15V5M39 15 35 5');
  else if (p.ortu === 'camSabit') g.push('M6 15 14 7H42L50 15Z', 'M17 15 21 7M28 15V7M39 15 35 7');
  else if (p.ortu === 'lamel') g.push('M6 15 14 7H42L50 15Z', 'M11 10H45M8.5 12.5H47.5');
  else g.push('M6 15 14 7H42L50 15Z', 'M18 15Q20 10 20 7M28 15V7M38 15Q36 10 36 7');
  g.push(`M6 ${y}V34M50 ${y}V34M4 34H52`);
  if (p.ortu === 'camSurme') g.push('M28 12.5V6.5M25.5 9 28 6.5 30.5 9M14 5V1.5H42V5');
  if (on === 'surme' || on === 'sabit') g.push('M17 15V34M28 15V34M39 15V34');
  if (on === 'katlanir') g.push('M6 17 13 19V34M20 17 13 19M20 17V34M20 17 27 19V34M34 17 27 19M34 17V34');
  if (on === 'giyotin') g.push('M6 21H50M6 27H50');
  if (on === 'zip') g.push('M6 17H50M6 20H50M6 23H50M6 26H50M6 29H50');
  return `<svg viewBox="0 0 56 38" aria-hidden="true">${p.ortu === 'kompozit' ? '<path d="M6 15 14 7H42L50 15Z" fill="currentColor" stroke="none" opacity=".45"/>' : ''}${p.ortu === 'panel' ? '<path d="M6 15 14 5H42L50 15Z" fill="currentColor" stroke="none" opacity=".45"/>' : ''}<path d="${g.join('')}"/></svg>`;
}
// yerleşim şablonlarının üstten küçük çizimi
const YER_SIMGE = {
  tek: '<rect x="14" y="8" width="28" height="18"/>',
  yan: '<rect x="4" y="8" width="24" height="18"/><rect x="28" y="8" width="24" height="18"/>',
  L: '<rect class="d" x="6" y="4" width="31" height="14"/><rect x="6" y="18" width="44" height="14"/><rect x="37" y="4" width="13" height="14"/>',
  kose: '<rect class="d" x="26" y="4" width="26" height="16"/><rect x="26" y="20" width="26" height="14"/><path d="M10 4H26V20H10ZM10 20H26V34H10ZM26 20 10 34M26 20 18 34M26 20 10 27"/>',
  U: '<rect class="d" x="17" y="4" width="22" height="16"/><rect x="4" y="20" width="48" height="14"/><rect x="4" y="4" width="13" height="16"/><rect x="39" y="4" width="13" height="16"/>',
  Uon: '<path class="d" d="M4 3H52"/><rect x="4" y="5" width="48" height="13"/><rect x="4" y="18" width="13" height="15"/><rect x="39" y="18" width="13" height="15"/>',
};
const ust = (v) => Math.round(v * 100) / 100;
function sablon(ad) {
  const s = spec, kol = Math.min(s.derinlik, 3);
  const mod = (o) => ({ cati: 'duz', cephe: { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos' }, hiza: 'bas', ana: 0, ...o });
  if (ad === 'tek') { s.ekler = []; return; }
  if (ad === 'kose') { s.ekler = []; normalize(s); koseDon(s, 0, 'sol'); return; }
  if (ad === 'yan') { s.ekler = [mod({ bag: 'sol', en: s.en, derinlik: s.derinlik, h1: s.h1, h2: s.h2, cati: s.cati, cephe: { ...s.cephe, sag: 'bos' } })]; return; }
  if (ad === 'L' || ad === 'U') { // ana modül evin önünde; kollar evin yanlarından arkaya döner, iç tarafları duvar
    s.cephe.arka = 'duvar'; s.montaj = 'duvar';
    const ihtiyac = (ad === 'U' ? 2 : 1) * kol + 5; // arada en az 5 m ev cephesi
    if (s.en < ihtiyac) s.en = ihtiyac;
    const h = Math.max(s.h1, s.h2);
    s.ekler = [mod({ bag: 'arka', hiza: 'son', en: kol, derinlik: 5, h1: h, h2: h, cephe: { on: 'bos', arka: 'bos', sol: s.cephe.sol === 'duvar' ? 'bos' : s.cephe.sol, sag: 'duvar' } })];
    if (ad === 'U') s.ekler.push(mod({ bag: 'arka', hiza: 'bas', en: kol, derinlik: 5, h1: h, h2: h, cephe: { on: 'bos', arka: 'bos', sol: 'duvar', sag: s.cephe.sag === 'duvar' ? 'bos' : s.cephe.sag } }));
    return;
  }
  if (ad === 'Uon') { // duvara bağlı ana modül, önüne iki kol
    s.cephe.arka = 'duvar'; s.montaj = 'duvar';
    const kE = Math.min(3, Math.max(2, s.en / 4));
    s.ekler = ['bas', 'son'].map((hiza) => mod({ bag: 'on', hiza, en: kE, derinlik: 3, h1: s.h1, h2: s.h1, cephe: { on: s.cephe.on, arka: 'bos', sol: s.cephe.sol, sag: s.cephe.sag } }));
  }
}
const cakisir = ustUste;
function koseEkle(yan) { // seçili modülden evin köşesini döner
  if (modul().cati === 'kose') { bildir('Köşe parçasından dönülmez. Kanatlardan birini seçin.'); return; }
  if (spec.ekler.length > 13) { bildir('En çok 16 modül olabilir.'); return; }
  const dene = structuredClone(spec); koseDon(dene, mi, yan);
  if (cakisir(normalize(dene))) { bildir('Bu tarafta başka modül var. Öbür tarafı deneyin.'); return; }
  degisti(() => { koseDon(spec, mi, yan); });
}
function modulEkle(bag) {
  const p = modul(), yan = bag === 'sol' || bag === 'sag', h = bag === 'arka' ? Math.max(p.h1, p.h2) : p.h1;
  const yeni = { bag, ana: mi, hiza: 'bas', en: yan ? p.en : Math.min(p.en, 3), derinlik: yan ? p.derinlik : 3, h1: yan ? p.h1 : h, h2: yan ? p.h2 : h, cati: yan ? p.cati : 'duz', ortu: p.ortu || spec.ortu, yon: p.yon, cephe: { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos' } };
  const pm = moduller(spec)[mi];
  if (pm.aci) { // dönmüş modülün yanına aynı açıda, onun ekseninde
    Object.assign(yeni, cerceveKose(pm, bag === 'sol' ? pm.x + pm.en : bag === 'sag' ? pm.x - yeni.en : pm.x, bag === 'arka' ? pm.z + pm.derinlik : bag === 'on' ? pm.z - yeni.derinlik : pm.z, yeni.en, yeni.derinlik), { aci: pm.aci });
  }
  const dene = structuredClone(spec); dene.ekler.push(yeni);
  if (cakisir(normalize(dene))) { bildir('Bu kenarda başka modül var. Başka kenar seçin.'); return; }
  degisti(() => { spec.ekler.push(yeni); mi = spec.ekler.length; });
}
function degisti(fn) {
  if (Date.now() - surumSon > 3e5) surumAl('Otomatik');
  const once = structuredClone(spec); fn(); spec = normalize(spec);
  const kk = koseEsle(spec, once); spec = normalize(spec); if (kk[0] || kk[1]) editor?.kay(kk); // L köşede öbür kanat ve köşe uyar
  if (cakisir(spec)) { spec = once; bildir('Modüller üst üste biniyor. Ölçüyü küçültün ya da hizayı değiştirin.'); cizimKur(); return; }
  if (JSON.stringify(once) !== JSON.stringify(spec)) { gecmis.push(once); ileri.length = 0; if (gecmis.length > 40) gecmis.shift(); }
  if (mi > spec.ekler.length) mi = 0;
  const boyutlu = JSON.stringify(kapsam(once)) !== JSON.stringify(kapsam(spec)) || once.montaj !== spec.montaj;
  kur(); if (boyutlu) git(gorunum === 'arka' && spec.montaj === 'duvar' ? '3d' : gorunum); cizimKur();
}
function yinele() { const s = ileri.pop(); if (!s) return; gecmis.push(spec); spec = filmTasi(s); if (mi > spec.ekler.length) mi = 0; kur(); git(gorunum === 'arka' && spec.montaj === 'duvar' ? '3d' : gorunum); cizimKur(); }
const filmTasi = (s) => { s = { ...s }; if (spec.film) s.film = spec.film; else delete s.film; return s; }; // geri al film sahnelerine dokunmaz
function geriAl() { $('#bildirim').hidden = true; const s = gecmis.pop(); if (!s) return; ileri.push(spec); spec = filmTasi(s); if (mi > spec.ekler.length) mi = 0; kur(); git(gorunum === 'arka' && spec.montaj === 'duvar' ? '3d' : gorunum); cizimKur(); }
// ---------- sürüm geçmişi: tasarımın eski halleri; teklife eklenince kalemle birlikte saklanır ----------
// Önemli anlarda (teklif, müşteri linki, sistem değişimi) ve 5 dakikada bir kendiliğinden, istenince elle alınır.
const SURUM_KAYIT = 'tasarim3d_surumler', SURUM_EN = 20;
const surumOku = (L) => (Array.isArray(L) ? L : []).filter((x) => x?.spec?.sistem && Number.isFinite(x.t)).slice(-SURUM_EN).map((x) => ({
  t: x.t, neden: String(x.neden || '').slice(0, 60), ad: String(x.ad || '').slice(0, 60), spec: x.spec, satir: (Array.isArray(x.satir) ? x.satir : []).slice(0, 40).map(([a, b]) => [String(a), String(b)]),
  img: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.img || '') ? x.img : '' }));
let surumler = (() => { try { return surumOku(JSON.parse(localStorage.getItem(SURUM_KAYIT))); } catch { return []; } })(), surumSon = Date.now();
const surumImza = (s) => JSON.stringify({ ...s, musteri: '' });
function surumYaz(L) {
  surumler = L; if (MISAFIR) return;
  try { localStorage.setItem(SURUM_KAYIT, JSON.stringify(L)); } catch { try { localStorage.setItem(SURUM_KAYIT, JSON.stringify(L.slice(-5))); } catch {} }
  if (!$('#surumPanel').hidden) surumCiz();
}
function surumAl(neden, ad = '') { // aynı hal ikinci kez saklanmaz
  if (MISAFIR || !model || kayitta) return false;
  surumSon = Date.now();
  const im = surumImza(spec), son = surumler[surumler.length - 1];
  if (son && surumImza(son.spec) === im) { if (ad || son.neden === 'Otomatik') surumYaz([...surumler.slice(0, -1), { ...son, neden, ad: ad || son.ad }]); return !!ad; }
  let img = ''; if (!foto) try { img = modelGorseli(220, 144, 0.6); } catch {}
  const L = [...surumler, { t: Date.now(), neden, ad, spec: { ...structuredClone(spec), musteri: '', zipLogo: undefined }, satir: sec().satir, img }];
  while (L.length > SURUM_EN) { const i = L.findIndex((x) => x.neden === 'Otomatik' && !x.ad); L.splice(i < 0 ? 0 : i, 1); }
  surumYaz(L); return true;
}
function surumDon(x) {
  surumAl('Geri dönmeden önce');
  degisti(() => { const { musteri, zipLogo } = spec; spec = hazirSpec(x.spec.sistem, { ...structuredClone(x.spec), musteri, zipLogo }); if (!x.spec.film) delete spec.film; mi = 0; planSec = null; hepsiKapali(); });
  editor?.sigdir(); git('3d'); bildir('Tasarım o haline döndü. Önceki hali de geçmişte duruyor.'); surumCiz();
}
function surumFark(x) { // o halden bugüne değişen satırlar
  const a = new Map(x.satir), b = new Map(sec().satir), L = [];
  for (const [k, v] of a) if (b.get(k) !== v) L.push([k, v, b.get(k) ?? 'yok']);
  for (const [k, v] of b) if (!a.has(k)) L.push([k, 'yok', v]);
  return L;
}
function surumPaneli() {
  const p = $('#surumPanel'); if (!p.hidden) { p.hidden = true; return; }
  if (adim !== 1) adimGit(1); if (planGorunur()) planGoster(false);
  for (const k of ['#kesitPanel', '#gunesPanel', '#filmPanel']) $(k).hidden = true;
  p.hidden = false; surumCiz();
}
function surumCiz() {
  const p = $('#surumPanel'); if (p.hidden) return;
  const simdi = surumImza(spec), gun = new Date().toDateString();
  const zaman = (t) => { const d = new Date(t), s = d.toLocaleTimeString(DIL.loc, { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === gun ? `Bugün ${s}` : `${d.toLocaleDateString(DIL.loc, { day: 'numeric', month: 'long' })} ${s}`; };
  const kisa = (v, o) => { const O = o.split(' · '), L = v.split(' · ').filter((p) => !O.includes(p)); return (L.length ? L : [v]).slice(0, 2).join(' · '); }; // yalnız değişen kısım
  const kart = (x) => {
    const ayni = surumImza(x.spec) === simdi, F = ayni ? [] : surumFark(x), im = et(x.img ? 'img' : 'span'); if (x.img) { im.src = x.img; im.alt = ''; }
    const fark = et('ul', 'surumFark'); for (const [k, e, y] of F.slice(0, 4)) { const li = et('li', '', et('b', '', k)); li.append(` ${kisa(e, y)} → ${kisa(y, e)}`); fark.append(li); }
    if (F.length > 4) fark.append(et('li', '', `ve ${F.length - 4} fark daha`)); if (!ayni && !F.length) fark.append(et('li', '', 'Küçük yerleşim ya da görünüm farkı'));
    const don = dugme(ayni ? 'Şu anki hal' : 'Bu hale dön', false, () => surumDon(x)); don.disabled = ayni;
    const sil = dugme('✕', false, () => surumYaz(surumler.filter((y) => y !== x)), 'Bu sürümü sil'); sil.className = 'surumSil';
    return et('li', 'surumKart', et('div', 'surumResim', im), et('div', 'filmOrta', x.ad ? ozgun(et('b', '', x.ad)) : et('b', '', x.neden), et('span', 'kucuk', x.ad ? `${zaman(x.t)} · ${x.neden}` : zaman(x.t)), ...(ayni ? [] : [fark]), don), sil);
  };
  const kapat = dugme('✕', false, () => { p.hidden = true; }, 'Kapat'); kapat.className = 'gunesKapat';
  const ad = et('input'); ad.placeholder = 'İsim (ör. müşterinin ilk seçimi)'; ad.maxLength = 60; ad.setAttribute('aria-label', 'Sürüm adı');
  const al = dugme('Bu hali sakla', false, () => { if (!surumAl('Elle saklandı', ad.value.trim())) bildir('Bu hal zaten saklı.'); });
  p.replaceChildren(et('div', 'gunesUst', et('b', '', `Sürüm geçmişi${surumler.length ? ` · ${surumler.length}` : ''}`), kapat), et('div', 'surumYeni', ad, al),
    ...(surumler.length ? [et('ol', 'filmListe', ...[...surumler].reverse().map(kart))] : [et('p', 'kucuk', 'Tasarım teklife eklenince, müşteri linki çıkınca, sistem değişince ve çalışırken 5 dakikada bir kendiliğinden saklanır.')]),
    et('p', 'kucuk', 'Eski hale dönmek teklifteki fiyatı değiştirmez; fiyatı yeniden hesaplayın.'));
}

// ---------- aynala: yerleşimi sol ↔ sağ çevirir (modüller, cepheler, bina, duvar, obje) ----------
function aynala() {
  const kp = kapsam(spec), W0 = yalnizMi(spec) ? kp.x0 + kp.x1 : spec.en, L = moduller(spec), ters = { sol: 'sag', sag: 'sol' };
  const cepheCevir = (c) => ({ ...c, sol: c.sag, sag: c.sol });
  const pahCevir = (p) => p && { ...p, kose: p.kose.replace(/Sol$|Sag$/, (k) => (k === 'Sol' ? 'Sag' : 'Sol')) };
  const boslukCevir = (o, en, der) => { // her cephede yerel yön tersine döner
    if (!o) return undefined;
    const c = (k, hedefK) => { const bo = k === 'on' || k === 'arka' ? en : der, A = o[k]; return A ? { [hedefK]: A.map((b) => ({ ...b, u: bo - b.u - b.en, ...(b.h2 != null ? { h: b.h2, h2: b.h } : {}) })) } : {}; };
    return { ...c('on', 'on'), ...c('arka', 'arka'), ...c('sol', 'sag'), ...c('sag', 'sol') };
  };
  if (spec.bosluk) spec.bosluk = boslukCevir(spec.bosluk, spec.en, spec.derinlik);
  spec.aci = -(spec.aci || 0); if (spec.kk) spec.kk = pahCevir({ kose: spec.kk }).kose;
  spec.cephe = cepheCevir(spec.cephe); if (spec.pah) spec.pah = pahCevir(spec.pah);
  spec.ekler = spec.ekler.map((e, j) => {
    const m = L[j + 1], y = { ...e, ...(e.kk ? { kk: pahCevir({ kose: e.kk }).kose } : {}), x: W0 - m.x - m.en, z: m.z, aci: -(e.aci || 0), cephe: cepheCevir(e.cephe) };
    if (ters[e.bag]) y.bag = ters[e.bag];
    if (y.pah) y.pah = pahCevir(y.pah);
    if (y.bosluk) y.bosluk = boslukCevir(y.bosluk, m.en, m.derinlik);
    return y;
  });
  spec.binalar = spec.binalar.map((b) => ({ ...b, x: W0 - b.x - b.en, bosluk: boslukCevir(b.bosluk, b.en, b.derinlik) }));
  spec.duvarlar = spec.duvarlar.map((d) => ({ ...d, x1: W0 - d.x1, x2: W0 - d.x2 }));
  spec.objeler = spec.objeler.map((o) => ({ ...o, x: W0 - o.x, aci: -o.aci }));
  spec.olcumler = (spec.olcumler || []).map((o) => ({ a: [W0 - o.a[0], o.a[1], o.a[2]], b: [W0 - o.b[0], o.b[1], o.b[2]] }));
  spec.notlar = (spec.notlar || []).map((n) => ({ ...n, p: [W0 - n.p[0], n.p[1], n.p[2]] }));
}

// ---------- hazır çevre: tek dokunuşla bina, havuz, bahçe, otopark ----------
const CEVRELER = [['villa', 'Villa önü'], ['modern', 'Modern villa'], ['tugla', 'Tuğla ev'], ['havuz', 'Havuz başı'], ['bahce', 'Bahçe duvarlı'], ['otopark', 'Otopark'], ['apartman', 'Apartman önü'], ['balkon', 'Apartman balkonu'], ['teras', 'Çatı terası'], ['temiz', 'Çevreyi temizle']];
const CEVRE_SIMGE = {
  modern: '<rect x="6" y="3" width="44" height="12"/><path d="M6 9H50"/><rect class="d" x="16" y="17" width="24" height="15"/>',
  tugla: '<path d="M8 15V6L28 1L48 6V15Z"/><path d="M12 9H44M12 12H44M20 6V9M36 6V9M28 9V12"/><rect class="d" x="16" y="17" width="24" height="15"/>',
  villa: '<rect x="8" y="3" width="40" height="12"/><rect class="d" x="16" y="17" width="24" height="15"/>',
  havuz: '<rect x="8" y="3" width="40" height="9"/><rect class="d" x="18" y="13" width="20" height="9"/><rect x="14" y="25" width="28" height="9"/>',
  bahce: '<rect class="d" x="16" y="12" width="24" height="14"/><path d="M5 4H51V35H34M22 35H5Z"/>',
  otopark: '<rect x="4" y="5" width="22" height="28"/><rect class="d" x="28" y="5" width="22" height="28"/><rect x="33" y="11" width="12" height="17" rx="3"/>',
  apartman: '<rect x="8" y="1" width="40" height="22"/><path d="M8 8H48M8 15H48"/><rect class="d" x="16" y="25" width="24" height="11"/>',
  balkon: '<rect x="8" y="1" width="40" height="34"/><path d="M8 12H48M8 24H48"/><rect class="d" x="18" y="13" width="20" height="10"/>',
  teras: '<rect x="6" y="18" width="44" height="18"/><path d="M6 27H50"/><rect class="d" x="16" y="6" width="24" height="11"/>',
  temiz: '<rect class="d" x="16" y="10" width="24" height="18"/>',
};
function cevreKur(ad) { // yalnız duvarda duvarlar tasarımın kendisidir, çevre değişince korunur
  const kendi = yalnizMi(spec) ? spec.duvarlar : null;
  cevreYap(kendi && !duvarCevre(ad) ? 'villa' : ad);
  if (kendi) { spec.duvarlar = kendi; delete spec.zeminY; spec.objeler = duvarDisi(spec.objeler); }
}
// tek sıra duvarda duvarın içine denk gelen hazır objeler konmaz
const duvarDisi = (L) => { const k = kapsam(spec); return !yalnizMi(spec) || k.D > 2 ? L : L.filter((o) => Math.abs(o.z - (k.z0 + k.z1) / 2) > 0.95 || o.x < k.x0 || o.x > k.x1); };
const duvarCevre = (k) => !['balkon', 'teras', 'bahce'].includes(k);
function cevreYap(ad) {
  const k = kapsam(spec), cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2, duvarda = spec.montaj === 'duvar';
  const O = (tip, x, z, aci = 0) => ({ tip, x, z, aci });
  const ev = (pay = 3) => ({ x: k.x0 - pay, z: duvarda ? k.z1 : k.z1 + 2, en: k.W + 2 * pay, derinlik: 10, h: 6, katH: 3, cati: 'kirma', kaplama: 'siva', renk: 'krem' });
  spec.binalar = []; spec.duvarlar = []; spec.objeler = []; delete spec.zeminY;
  if (ad === 'temiz') return;
  const apt = (kat, ek = {}) => ({ x: k.x0 - 4, z: k.z1, en: k.W + 8, derinlik: 12, katH: 3, h: kat * 3, balkon: 'on', renk: 'bej', ...ek });
  if (ad === 'apartman') { // zemin kat dükkânlı apartman, tasarım kaldırım önünde (kafe / dükkân önü)
    spec.binalar.push(apt(5, { zemin: 'dukkan' }));
    spec.objeler.push(O('masa', cx, cz), O('insan', k.x1 + 1.2, k.z0 - 1.4), O('agac', k.x0 - 2.5, k.z0 - 1.5));
  }
  if (ad === 'balkon') { // tasarım 2. kat balkonunda (balkon kapatma)
    spec.binalar.push(apt(6)); spec.zeminY = 6;
    spec.objeler.push(O('masa', cx, cz), O('agac', k.x1 + 5, k.z0 - 2));
  }
  if (ad === 'teras') { // tasarım 4 katlı binanın çatı terasında
    spec.binalar.push({ x: k.x0 - 3, z: k.z0 - 2, en: k.W + 6, derinlik: k.D + 8, katH: 3, h: 12, teras: true }); spec.zeminY = 12;
    spec.objeler.push(O('kanepe', cx, cz), O('saksi', k.x0 - 1.2, k.z0 - 1), O('saksi', k.x1 + 1.2, k.z0 - 1));
  }
  if (ad === 'villa') {
    spec.binalar.push(ev());
    spec.objeler.push(O('masa', cx, cz), O('saksi', k.x0 - 0.7, k.z0 - 0.6), O('saksi', k.x1 + 0.7, k.z0 - 0.6), O('agac', k.x1 + 4, k.z0 + 1), O('insan', cx + 1.2, k.z0 - 1.2));
  }
  if (ad === 'modern') { // düz çatılı, antrasit doğramalı iki katlı modern villa
    spec.binalar.push({ ...ev(4), cati: undefined, renk: 'beyaz', dograma: 'antrasit' });
    spec.objeler.push(O('kanepe', cx, cz), O('saksi', k.x0 - 0.7, k.z0 - 0.6), O('saksi', k.x1 + 0.7, k.z0 - 0.6), O('agac', k.x0 - 4, k.z0 + 1));
  }
  if (ad === 'tugla') { // tuğla cepheli, beşik çatılı müstakil ev
    spec.binalar.push({ ...ev(), cati: 'besik', kaplama: 'tugla', kiremit: 'antrasit', dograma: 'antrasit', renk: undefined });
    spec.objeler.push(O('masa', cx, cz), O('saksi', k.x0 - 0.7, k.z0 - 0.6), O('agac', k.x1 + 4, k.z0 + 1));
  }
  if (ad === 'havuz') {
    spec.binalar.push(ev());
    const hz = k.z0 - 6.5;
    spec.objeler.push(O('kanepe', cx, cz), O('havuz', cx, hz, 90), O('sezlong', cx - 2.2, hz + 3.6), O('sezlong', cx + 2.2, hz + 3.6), O('semsiye', cx - 6.4, hz), O('agac', k.x1 + 4, k.z1 - 1));
  }
  if (ad === 'bahce') {
    const p = 4, x0 = k.x0 - p, x1 = k.x1 + p, z0 = k.z0 - p - 2, z1 = k.z1 + p, h = 1.6, kal = 0.2, kapi = 1.4;
    const D = (a, b, c, d) => spec.duvarlar.push({ x1: a, z1: b, x2: c, z2: d, h, k: kal });
    D(x0, z1, x1, z1); D(x0, z0, x0, z1); D(x1, z0, x1, z1); D(x0, z0, cx - kapi / 2, z0); D(cx + kapi / 2, z0, x1, z0);
    spec.objeler.push(O('kanepe', cx, cz), O('agac', x0 + 2, z1 - 2), O('agac', x1 - 2, z1 - 2), O('saksi', cx - kapi, z0 + 0.6), O('saksi', cx + kapi, z0 + 0.6));
  }
  if (ad === 'otopark') {
    spec.binalar.push({ x: k.x1 + 0.4, z: k.z0 - 1, en: 10, derinlik: Math.max(k.D + 6, 12), h: 7 });
    const n = Math.max(1, Math.min(4, Math.floor(k.W / 2.8)));
    for (let i = 0; i < n; i++) spec.objeler.push(O('araba', k.x0 + (k.W * (i + 0.5)) / n, cz, 0));
    spec.objeler.push(O('insan', k.x0 - 1, k.z0 - 1.2));
  }
}

// ---------- kendi 3B modelleri: firma GLB yükler, plana obje olarak koyar ----------
let modeller = null, modelBekler = null; // modelBekler: yanıtı beklenen yükleme
modelAyar((id) => `${API_KOK}/tasarim3d/model/${id}.glb`, (id) => { if (spec.objeler.some((o) => o.m === id)) kur(); });
const modelVar = () => gomulu && ozellik.includes('model');
function modelleriAl() { if (modelVar() && !modelBekler) gonder({ type: 'modeller' }); }
window.tasarimModeller = (v) => {
  const y = modelBekler; modelBekler = null;
  if (v?.hata) { modeller = modeller || []; bildir(v.hata, 6000); cizimKur(); return; }
  modeller = v?.liste || [];
  if (v?.yuklendi && y) { bellegeKoy(v.yuklendi, y.nesne); modelKoy({ id: v.yuklendi, ad: y.ad, en: y.en, derinlik: y.derinlik, h: y.h }); bildir('Model plana kondu. Yerini planda sürükleyin, ölçüsünü soldan değiştirin.'); return; }
  cizimKur();
};
function modelKoy(x) {
  degisti(() => { const k = kapsam(spec); spec.objeler.push({ tip: 'model', m: x.id, ad: x.ad, en: x.en, derinlik: x.derinlik, h: x.h, x: (k.x0 + k.x1) / 2, z: k.z0 - x.derinlik / 2 - 0.6, aci: 0 }); planSec = { tur: 'obje', i: spec.objeler.length - 1 }; });
  editor?.sec(planSec); editor?.sigdir(); cizimKur();
}
function modelSecDosya() {
  const g = document.createElement('input'); g.type = 'file';
  if (!/Android/i.test(navigator.userAgent)) g.accept = '.glb,model/gltf-binary'; // Android .glb türünü tanımayıp dosyayı soluk gösteriyor
  g.onchange = async () => {
    const f = g.files?.[0]; if (!f) return;
    bildir('Model okunuyor…', 20000);
    try {
      const d = await dosyaHazirla(f), { b64 } = await import('./ar.js');
      modelBekler = { ...d, ad: f.name.replace(/\.glb$/i, '').slice(0, 60) || 'Modelim' };
      bildir('Model yükleniyor…', 60000);
      gonder({ type: 'modelYukle', ad: modelBekler.ad, en: d.en, derinlik: d.derinlik, h: d.h, glb: b64(d.u8) });
    } catch (h) { modelBekler = null; bildir(h?.message || 'Model okunamadı', 7000); }
  };
  g.click();
}
function modelAlan() {
  if (!modelVar()) return null;
  if (modeller === null) { modeller = []; modelleriAl(); }
  const kart = (x) => {
    const b = dugme('', false, () => modelKoy(x), `${x.ad} modelini ekle`); b.append(et('span', '', x.ad), et('small', '', [x.en, x.derinlik, x.h].map((n) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })).join(' × ') + ' m'));
    const s = dugme('✕', false, () => { if (s.dataset.emin) { gonder({ type: 'modelSil', id: x.id }); return; } s.dataset.emin = '1'; s.textContent = 'Sil?'; bildir('Silerseniz bu modeli kullanan tasarımlarda yerinde boş kutu görünür. Emin değilseniz bırakın.', 6000); }, 'Modeli sil'); s.className = 'modelSil';
    return et('div', 'modelKart', b, s);
  };
  const yuk = dugme('+ Kendi 3B modelini yükle (GLB)', false, modelSecDosya); yuk.className = 'ince';
  return et('div', 'alan', et('span', 'etiket', 'Kendi modellerim'), ...(modeller.length ? [et('div', 'modeller', ...modeller.map(kart))] : []), yuk, et('p', 'kucuk', 'Masa, lamba, heykel… elinizdeki GLB dosyası tasarıma gerçek ölçüsünde konur.'));
}

// ---------- şablonlarım: firmanın kayıtlı tasarımları (uygulamada sunucuda, yoksa bu cihazda) ----------
let sablonlar = null, sablonAd = '', sablonBekle = false;
const sunucuSablon = () => gomulu && ozellik.includes('sablon');
const yerelSablonlar = () => { try { return JSON.parse(localStorage.getItem('tasarim3d_sablonlar')) || []; } catch { return []; } };
function sablonlariAl() {
  if (sunucuSablon()) { if (!sablonBekle) { sablonBekle = true; gonder({ type: 'sablonlar' }); } return; }
  sablonlar = yerelSablonlar();
}
window.tasarimSablonlar = (v) => {
  sablonBekle = false;
  if (v?.hata) { bildir(v.hata); sablonlar = sablonlar || []; } else { sablonlar = v?.liste || []; if (v?.kaydedildi) { sablonAd = ''; bildir('Şablon kaydedildi'); } }
  cizimKur(); hubListe();
};
function sablonKaydet() {
  const ad = sablonAd.trim() || `${spec.ad || baslikYazi()} ${olcuYazi()}`;
  const veri = { ad: ad.slice(0, 80), spec: { ...spec, musteri: '', zipLogo: undefined }, gorsel: modelGorseli(320, 210, 0.7) };
  if (sunucuSablon()) { sablonBekle = true; bildir('Kaydediliyor…', 6000); gonder({ type: 'sablonKaydet', ...veri }); return; }
  const L = yerelSablonlar(); if (L.length >= 30) { bildir('Bu cihazda en çok 30 şablon saklanır. Önce eskileri silin.'); return; }
  L.unshift({ id: String(Date.now()), createdAt: new Date().toISOString(), ...veri });
  try { localStorage.setItem('tasarim3d_sablonlar', JSON.stringify(L)); } catch { bildir('Cihazda yer yok. Eski şablonları silin.'); return; }
  sablonlar = L; sablonAd = ''; bildir('Şablon kaydedildi'); cizimKur();
}
function sablonSil(id) {
  if (sunucuSablon()) { sablonBekle = true; gonder({ type: 'sablonSil', id }); return; }
  const L = yerelSablonlar().filter((x) => x.id !== id); localStorage.setItem('tasarim3d_sablonlar', JSON.stringify(L)); sablonlar = L; cizimKur();
}
function sablonAc(x) {
  if (hub.hidden) surumAl('Şablon açılmadan önce');
  degisti(() => { const { musteri, ad } = spec; spec = hazirSpec(x.spec.sistem || 'camTavan', { ...x.spec, musteri, ad: ad || x.spec.ad }); mi = 0; planSec = null; hepsiKapali(); });
  editor?.sigdir(); bildir(`“${x.ad}” açıldı. Geri al ile önceki tasarıma dönebilirsiniz.`);
}

// ---------- hazır yerleşim ve çevreler: seçince ya da çizime başlayınca kapanır, "+ Ekle" ile açılır ----------
let hazirAcik = true;
const YERLESIM = [['tek', 'Tek modül'], ['yan', 'Yan yana'], ['kose', 'Evin köşesini dön'], ['L', 'L köşe'], ['U', 'U (evi saran)'], ['Uon', 'U (öne kollu)']];
function hazirKartlar(bitir = () => {}) {
  const yap = (fn, not) => () => { hazirAcik = false; degisti(() => { modulSabitle(spec); fn(); }); editor?.sec(planSec); editor?.sigdir(); if (not) bildir(not); bitir(); };
  const kart = (svg, ad, fn) => { const b = dugme(`<svg viewBox="0 0 56 38" aria-hidden="true">${svg}</svg><span>${ad}</span>`, false, fn); b.removeAttribute('aria-pressed'); return b; };
  const ekle_ = (yazi, tur, fn) => dugme(yazi, false, yap(() => { fn(kapsam(spec)); const L = spec[{ bina: 'binalar', duvar: 'duvarlar', obje: 'objeler' }[tur]]; planSec = { tur, i: L.length - 1 }; }));
  const kose = dugme('◣ Köşe çalışması: bina köşesini dönen çok modüllü sistem', false, () => { bitir(); koseAc(); }); kose.className = 'koseDugme';
  const ma = modelAlan();
  return [et('div', 'sar', ekle_('+ Bina', 'bina', (k) => spec.binalar.push({ x: k.x0, z: k.z1, en: Math.max(6, k.W), derinlik: 8, h: 6 })),
    ekle_('+ Duvar', 'duvar', (k) => spec.duvarlar.push({ x1: k.x0 - 0.5, z1: k.z0 - 1, x2: k.x1 + 0.5, z2: k.z0 - 1, h: 1.2, k: 0.2 })),
    ekle_('+ Masa takımı', 'obje', () => { const m = moduller(spec)[mi] || moduller(spec)[0]; spec.objeler.push({ tip: 'masa', x: m.x + m.en / 2, z: m.z + m.derinlik / 2, aci: 0 }); })), kose,
  ...(yalnizMi(spec) ? [] : [et('div', 'alan', et('span', 'etiket', 'Hazır yerleşim'), et('div', 'kartlar yer', ...YERLESIM.map(([k, y]) => kart(YER_SIMGE[k], y, yap(() => { sablon(k); mi = 0; planSec = null; })))))]),
  et('div', 'alan', et('span', 'etiket', 'Hazır çevre'), et('div', 'kartlar yer', ...CEVRELER.filter(([k]) => !yalnizMi(spec) || duvarCevre(k)).map(([k, y]) => kart(CEVRE_SIMGE[k], y, yap(() => { cevreKur(k); planSec = null; }, k !== 'temiz' && 'Çevre eklendi. Planda sürükleyip yerini değiştirebilirsiniz.'))))),
  ...(ma ? [ma] : [])];
}
function pencere(baslik, sinif, ...ic) { // ortak pencere: başlık, kapat, içerik
  const d = document.createElement('dialog'); d.className = `arDialog linkDialog ${sinif}`; d.setAttribute('aria-label', baslik);
  d.append(et('div', 'pencereUst', et('h3', '', baslik), dugme('✕', false, () => d.close(), 'Kapat')), ...ic);
  d.onclose = () => d.remove(); d.onclick = (e) => { if (e.target === d) d.close(); }; document.body.append(d); d.showModal(); return d;
}
function ekleAc() { const d = pencere('Ekle', 'eklePencere'); d.append(...hazirKartlar(() => d.close())); }
/** Her şeyi siler, boş plan açar. Geri al ile döner. */
const bosSpec = () => { const { musteri, ad, renk, renkAd, cam, camTip, tavanCam, doku, zipRenk } = spec; return hazirSpec('duvar', { bos: true, musteri, ad, renk, renkAd, cam, camTip, tavanCam, doku, zipRenk, duvarlar: [], binalar: [], objeler: [] }); };
function temizle() {
  if (spec.bos && !spec.binalar.length && !spec.objeler.length) { bildir('Plan zaten boş.', 1800); return; }
  surumAl('Temizlemeden önce'); kartKapat(); planSec = null; mi = 0; tekil = {}; hazirAcik = true; editor?.sec(null);
  degisti(() => { spec = bosSpec(); }); planGoster(true); editor?.sigdir(); editor?.seciliArac('modul'); bildir('Çizim temizlendi.', 6000, true);
}
// ---------- köşe çalışması: bina köşesini dönen çok modüllü sistem ----------
let koseAyar = null;
function koseAc() {
  const a = koseAyar = { ...KOSE_ILK, ...koseAyar }, giris = !hub.hidden, oniz = et('div', 'koseOniz'), govde = et('div', 'kGovde');
  const say = (k, ad, min, max, adimi, birim) => {
    const i = et('input'); i.type = 'number'; i.inputMode = 'numeric'; i.value = a[k]; i.setAttribute('aria-label', ad);
    const koy = (v) => { a[k] = Math.min(max, Math.max(min, Math.round(v) || min)); i.value = a[k]; ciz(); }; i.onchange = () => koy(+i.value);
    return et('div', 'koseSat', et('span', '', ad), et('div', 'sayac', dugme('−', false, () => koy(a[k] - adimi), ad + ' azalt'), i, et('span', 'birim', birim), dugme('+', false, () => koy(a[k] + adimi), ad + ' artır')));
  };
  const sec_ = (k, ad, L) => { const g = et('div', 'kSec'); const yaz = () => g.replaceChildren(...L.map(([v, y]) => dugme(y, a[k] === v, () => { a[k] = v; yaz(); ciz(); }))); yaz(); return et('div', 'kYan', et('span', '', ad), g); };
  const ciz = () => { oniz.innerHTML = koseOnizle(a); };
  govde.append(oniz, sec_('sistem', 'Sistem', [['bioklimatik', 'Bioklimatik'], ['pergolaCam', 'Cam tavan'], ['pergolaKompozit', 'Kompozit']]),
    sec_('taraf', 'Köşe hangi tarafta?', [['sol', '◣ Solda'], ['sag', 'Sağda ◢']]),
    sec_('parca', 'Köşe parçası', [['acili', 'Açılı cam'], ['kare', 'Kare cam'], ['ayni', 'Aynı sistem'], ['bos', 'Boş']]),
    et('h4', '', 'Ön taraf'), say('onAdet', 'Modül sayısı', 1, 8, 1, ''), say('onEn', 'Bir modülün eni', 100, 1000, 10, 'cm'), say('onCik', 'Çıkma (derinlik)', 100, 1000, 10, 'cm'),
    et('h4', '', 'Yan taraf'), say('yanAdet', 'Modül sayısı', 1, 7, 1, ''), say('yanBoy', 'Bir modülün boyu', 100, 1000, 10, 'cm'), say('yanCik', 'Çıkma (derinlik)', 100, 1000, 10, 'cm'),
    say('h', 'Yükseklik', 180, 600, 10, 'cm'), sec_('dolgu', 'Dış cepheler', [['bos', 'Açık'], ['sabit', 'Sabit cam'], ['surme', 'Sürme cam'], ['giyotin', 'Giyotin'], ['zip', 'Zip perde']]));
  const tamam = dugme('Çiz', false, () => {
    d.close(); if (!giris) surumAl('Köşe çalışmasından önce');
    degisti(() => { const { musteri, ad, renk, renkAd, cam, camTip, tavanCam, doku, zipRenk } = spec; spec = koseKur(a, giris ? { musteri } : { musteri, ad, renk, renkAd, cam, camTip, tavanCam, doku, zipRenk }); mi = 0; planSec = null; hepsiKapali(); });
    if (giris) { surumYaz([]); gecmis.length = 0; ileri.length = 0; hubKapat(); }
    hazirAcik = false; if (adim !== 1) adimGit(1); bolum = 'olcu'; editor?.seciliArac('sec'); planGoster(true); editor?.sigdir(); cizimKur();
    bildir('Hazır. Yeşil ölçüye dokunup santimini yazın; yanındakiler birlikte kayar.', 6000);
  }); tamam.className = 'ana';
  const d = pencere('Köşe çalışması', 'kosePencere', govde, et('div', 'koseAlt', tamam)); ciz();
}

const citaYaz = (k, c) => { const o = modul(); o.cita = { ...(o.cita || {}) }; if (c && (c.y || c.d)) o.cita[k] = { ...c }; else delete o.cita[k]; };
let ralAra = '', acikSec = null; // acikSec: açık duran seçim listesi
let bosSec = {}, bosYuz = 'on'; // duvar başına seçili boşluk, binada seçili cephe
const BOS_HAZIR = [['kapi', '+ Kapı', 1, 2.2, 0, 'c60kapi'], ['pencere', '+ Pencere', 1.5, 1.3, 0.9, 'alupencere'], ['genis', '+ Geniş açıklık', 3, 2.2, 0, 'surme']];
/** h: { k, al() → liste, koy(liste), boy, H, solda0, yukselt?(H) } */
function boslukAlan(h, { d, secim, sayac }) {
  const L = h.al() || [], i = Math.min(bosSec[h.k] ?? 0, L.length - 1), b = L[i], yaz_ = (fn) => degisti(() => fn(h.al()[i]));
  const ekle_ = ([, , en, yuk, alt, dolgu]) => {
    if (!h.yukselt && h.H < 0.6) return;
    const e = Math.min(en, h.boy - 0.1), u = e < 0.4 ? null : yerBul(L, h.boy, e, alt, yuk);
    if (u == null) { bildir('Bu duvarda o genişlikte boş yer yok. Duvarı uzatın ya da bir boşluğu daraltın.', 4500); return; }
    const gerek = alt + yuk + 0.2;
    degisti(() => { if (h.H < gerek && h.yukselt) h.yukselt(gerek); h.koy([...(h.al() || []), { u, en: e, alt: Math.min(alt, Math.max(0, (h.yukselt ? Math.max(h.H, gerek) : h.H) - 0.6)), h: yuk, dolgu }]); bosSec[h.k] = L.length; });
    if (h.H < gerek && h.yukselt) bildir('Boşluk sığsın diye duvar yükseltildi.');
  };
  const c = [et('span', 'etiket kalin', 'Duvar boşluğu: kapı, pencere, açıklık'), et('div', 'sar', ...BOS_HAZIR.map((x) => d('bo' + h.k + x[0], x[1], false, () => ekle_(x))))];
  if (!b) return et('div', 'alan boslukAlan', ...c, et('p', 'kucuk', 'Duvarda boşluk açılır, içine seçtiğiniz kapı, pencere ya da cam sistemi oturur.'));
  if (L.length > 1) c.push(et('div', 'sar', ...L.map((x, j) => d('bs' + h.k + j, `${j + 1}. boşluk`, j === i, () => { bosSec[h.k] = j; cizimKur(); }))));
  const egik = b.h2 != null, solH = h.solda0 ? 'h' : 'h2', sagH = h.solda0 ? 'h2' : 'h', bas = (k) => h.k + k, ust = () => Math.max(b.h, b.h2 ?? b.h), solU = h.solda0 ? b.u : h.boy - b.u - b.en;
  c.push(secim(bas('dolgu'), `${i + 1}. boşluğa ne konsun?`, BOSLUK_DOLGU.map((k) => [k, k === 'bos' ? 'Boş bırak' : DOLGULAR[k]]), b.dolgu, (v) => { h.al()[i].dolgu = v; }),
    et('div', 'ikili', sayac(bas('en'), 'Genişlik', b.en, (v) => { const o = h.al()[i]; if (!h.solda0) o.u += o.en - v; o.en = v; }), sayac(bas('sol'), 'Soldan uzaklık', solU, (v) => { const o = h.al()[i]; o.u = h.solda0 ? v : h.boy - v - o.en; })),
    ...(KAPI_DOLGU.includes(b.dolgu) ? [kapiAyar(b.kapi, b.h, (v) => degisti(() => { h.al()[i].kapi = v; h.koy([...h.al()]); }))] : []),
    et('div', 'ikili', ...(egik ? [] : [sayac(bas('h'), 'Yükseklik', b.h, (v) => { h.al()[i].h = v; })]), sayac(bas('alt'), 'Yerden yükseklik', b.alt, (v) => { h.al()[i].alt = v; })),
    secim(bas('ust'), 'Üst kenar', [['duz', 'Düz'], ['egik', 'Eğimli'], ['ucgen', 'Üçgen'], ['kemer', 'Kemerli']], b.kemer ? 'kemer' : !egik ? 'duz' : Math.min(b.h, b.h2) < 0.01 ? 'ucgen' : 'egik', (v) => {
      const o = h.al()[i], t = ust(); delete o.kemer;
      if (v === 'kemer') { o.h = t; delete o.h2; o.kemer = Math.min(o.en / 2, Math.round(o.en * 25) / 100, t - 0.4); if (o.dolgu === 'kavis') o.dolgu = 'sabit'; }
      else if (v === 'duz') { o.h = t; delete o.h2; } else { o[solH] = v === 'ucgen' ? 0 : Math.max(0.4, Math.round(t * 60) / 100); o[sagH] = t; if (v === 'ucgen' && !['bos', 'sabit'].includes(o.dolgu)) o.dolgu = 'sabit'; }
    }));
  if (egik) c.push(et('div', 'ikili', sayac(bas('hs'), 'Sol yükseklik', b[solH], (v) => { h.al()[i][solH] = v; }), sayac(bas('hg'), 'Sağ yükseklik', b[sagH], (v) => { h.al()[i][sagH] = v; })),
    et('p', 'kucuk', b.dolgu === 'sabit' ? 'Cam eğimi izler. Bir ucu 0 yaparsanız üçgen olur.' : b.dolgu === 'bos' ? '' : 'Ürün düz kısma oturur, üstteki eğimli kısım sabit cam olur.'));
  if (b.kemer) c.push(sayac(bas('kem'), 'Kemer yüksekliği', b.kemer, (v) => { h.al()[i].kemer = v; }), et('p', 'kucuk', b.dolgu === 'sabit' ? 'Cam kemeri izler. Genişliğin yarısı tam yarım daire olur.' : b.dolgu === 'bos' ? 'Genişliğin yarısı tam yarım daire olur.' : 'Ürün düz kısma oturur, üstteki kemer sabit cam olur.'));
  if (b.dolgu === 'kavis') c.push(...kavisAlan(secim));
  if (cakisma(L)) c.push(et('p', 'uyari', 'İki boşluk üst üste geliyor. Birini kaydırın.'));
  const cog = d(bas('cog'), 'Yanına çoğalt', false, () => { const u = yerBul(L, h.boy, b.en, b.alt, ust()); if (u == null) { bildir('Bu duvarda aynı boşluk için yer kalmadı.'); return; } degisti(() => { h.koy([...h.al(), { ...structuredClone(b), u }]); bosSec[h.k] = L.length; }); });
  const sil = d(bas('sil'), 'Boşluğu sil', false, () => degisti(() => { h.koy(h.al().filter((_, j) => j !== i)); bosSec[h.k] = 0; })); sil.className = 'sil';
  c.push(et('div', 'ikili', cog, sil));
  return et('div', 'alan boslukAlan', ...c);
}
// kavisli cam ayarı bütün tasarımda ortaktır
const kavisAlan = (secim) => { const v = spec.kavis || { oran: 0.2 }; return [
  secim('kvOran', 'Kavis derinliği', [[0.1, 'Hafif'], [0.2, 'Orta'], [0.35, 'Derin'], [0.5, 'Yarım daire']], v.oran, (o) => { spec.kavis = { ...v, oran: o }; }),
  secim('kvYon', 'Kavis yönü', [['dis', 'Dışa'], ['ic', 'İçe']], v.ic ? 'ic' : 'dis', (y) => { spec.kavis = { oran: v.oran, ...(y === 'ic' ? { ic: true } : {}) }; }),
  et('p', 'kucuk', 'Kavis bütün kavisli camlarda aynıdır. Bükme cam ölçüsü listede yay boyu ve yarıçapla yazılır; fiyatı teklifte elle girilir.')]; };
const bolumeGit = (k) => document.querySelector(`[data-bolum=${k}]`)?.scrollIntoView({ block: 'start' });
const yuzBosluk = (al, k) => ({ al: () => al().bosluk?.[k], koy: (L) => { const o = al(); o.bosluk = { ...(o.bosluk || {}), [k]: L }; } });
// yalnız duvar: hazır biçimler; duvarların yüksekliği, kalınlığı ve boşlukları sırayla korunur
const DUVAR_BICIM = [['duz', 'Düz duvar', 'M6 19H50'], ['L', 'L köşe', 'M10 30H46V8'], ['U', 'U biçimi', 'M10 8V30H46V8'], ['oda', 'Oda (4 duvar)', 'M10 8V30H46V8Z']];
function duvarBicim(b) {
  const E = spec.duvarlar.length ? spec.duvarlar : [{ x1: 0, z1: 0, x2: 4, z2: 0, h: 2.7, k: 0.2 }], a = duvarBoy(E[0]), y = E[1] ? duvarBoy(E[1]) : 3;
  const D = { duz: [[0, 0, a, 0]], L: [[0, 0, a, 0], [a, 0, a, y]], U: [[0, 0, a, 0], [a, 0, a, y], [0, y, 0, 0]], oda: [[0, 0, a, 0], [a, 0, a, y], [a, y, 0, y], [0, y, 0, 0]] }[b];
  spec.duvarlar = D.map(([x1, z1, x2, z2], i) => ({ h: E[0].h, k: E[0].k, ...(E[i] || {}), x1, z1, x2, z2 }));
}
function duvarUzat() { // son duvarın ucundan köşe yaparak devam eder
  if (!spec.duvarlar.length) { duvarBicim('duz'); return; }
  const s = spec.duvarlar[spec.duvarlar.length - 1], L = duvarBoy(s) || 1, ux = (s.x2 - s.x1) / L, uz = (s.z2 - s.z1) / L;
  spec.duvarlar.push({ x1: s.x2, z1: s.z2, x2: s.x2 - uz * 3, z2: s.z2 + ux * 3, h: s.h, k: s.k });
}
function cizimKur() {
  const yd = yalnizMi(spec); if (yd && ['olcu', 'cephe'].includes(bolum)) bolum = 'yerlesim';
  const odak = document.activeElement?.dataset?.k;
  const bol = (k, baslik, ...c) => { const s = et('section', 'bolum' + (bolum === k ? ' acik' : ''), et('h3', '', baslik), ...c); s.dataset.bolum = k; return s; };
  const d = (k, yazi, basili, fn, ad) => { const b = dugme(yazi, basili, fn, ad); b.dataset.k = k; if (basili && sonTik === k) { b.classList.add('tik'); sonTik = null; } return b; };
  // uzun seçimler tek satır: yalnız seçili olan görünür, dokununca liste açılır, seçince kapanır
  const acilir = (k, ad, deger, ...ic) => {
    const acik_ = acikSec === k, b = d('ac' + k, `<span class="etiket">${ad}</span><b>${deger}</b><i aria-hidden="true">▾</i>`, false, () => { acikSec = acik_ ? null : k; cizimKur(); });
    b.className = 'acSatir'; b.removeAttribute('aria-pressed'); b.setAttribute('aria-expanded', acik_);
    const g = et('div', 'acListe', ...ic); g.addEventListener('click', (e) => { if (e.target.closest('button')) acikSec = null; }, true);
    return et('div', 'alan acilir' + (acik_ ? ' acik' : ''), b, ...(acik_ ? [g] : []));
  };
  const secim = (k, ad, ops, v, fn) => { if (ops.length > 3) return acilir(k, ad, ops.find(([o]) => o === v)?.[1] ?? '', et('div', 'sar tekSira', ...ops.map(([o, y]) => d(k + o, y, o === v, () => degisti(() => fn(o))))));
    const g = et('div', 'sar', ...ops.map(([o, y]) => d(k + o, y, o === v, () => degisti(() => fn(o))))); g.setAttribute('role', 'group'); g.setAttribute('aria-label', ad); return et('div', 'alan', et('span', 'etiket', ad), g); };
  const md = modul();
  const sayi = (k, ad, adimi = 10) => {
    const i = et('input'); i.type = 'number'; i.inputMode = 'numeric'; i.value = Math.round(md[k] * 100); i.dataset.k = k; i.setAttribute('aria-label', ad + ', santimetre');
    i.onchange = () => degisti(() => { modul()[k] = +i.value / 100; });
    const art = (y) => degisti(() => { const o = modul(); o[k] = Math.round((o[k] * 100 + y) / 5) * 5 / 100; });
    return et('div', 'alan', et('span', 'etiket', ad), et('div', 'sayac', d(k + '-', '−', false, () => art(-adimi), ad + ' azalt'), i, et('span', 'birim', 'cm'), d(k + '+', '+', false, () => art(adimi), ad + ' artır')));
  };
  const yazi = (k, ad, ph) => { const i = et('input'); i.value = k === 'cam' ? T(spec.cam || '') : spec[k] || ''; i.placeholder = ph; i.maxLength = 80; i.dataset.k = k; i.onchange = () => degisti(() => { spec[k] = i.value.trim(); }); return et('label', 'alan', et('span', 'etiket', ad), i); };
  const cok = spec.ekler.length > 0;
  const modSec = () => (cok ? et('div', 'alan', et('span', 'etiket', 'Modül'), et('div', 'sar', ...[0, ...spec.ekler.map((_, j) => j + 1)].map((k) => d('m' + k, k ? `Modül ${k + 1}` : 'Ana modül', mi === k, () => { mi = k; planSec = { tur: 'modul', i: k }; editor.sec(planSec); cizimKur(); vurgula(null, true); })))) : '');

  $('#bolumSec').replaceChildren(...BOLUM.filter(([k]) => !yd || !['olcu', 'cephe'].includes(k)).map(([k, y]) => dugme(yd && !spec.bos && k === 'yerlesim' ? 'Duvarlar' : y, bolum === k, () => { bolum = k; acikSec = null; cizimKur(); $('#dock').scrollTop = 0; if (k === 'cephe') vurgula(yuz); if (k === 'yerlesim' || k === 'olcu') vurgula(null, true); })));
  const sistemler = et('div', 'kartlar', ...Object.entries(SISTEMLER).map(([k, v]) => d('s' + k, simge(v.p) + `<span>${v.ad}</span>`, !spec.bos && spec.sistem === k, () => { if (k !== spec.sistem) surumAl('Sistem değişmeden önce'); hazirAcik = false; degisti(() => {
    const { renk, renkAd, cam, ad, musteri, doku, camTip, tavanCam, zipRenk, zipLogo, zeminD, duvarD, yerD } = spec;
    const duvarlar = k === 'duvar' ? spec.duvarlar.length ? spec.duvarlar : [duvarKur(5, 2.7, 'yok')] : [];
    spec = hazirSpec(k, { duvarlar, renk, renkAd, cam, ad, musteri, doku, camTip, tavanCam, zipRenk, zipLogo, zeminD, duvarD, yerD }); mi = 0; hepsiKapali();
  }); if (k === 'duvar') { bolum = 'yerlesim'; cizimKur(); bolumeGit('yerlesim'); } })));

  // şablonlarım
  if (sablonlar === null) sablonlariAl();
  const sAd = et('input'); sAd.value = sablonAd; sAd.placeholder = 'Şablon adı (ör. 4×3 bioklimatik antrasit)'; sAd.maxLength = 80; sAd.dataset.k = 'sablonAd'; sAd.setAttribute('aria-label', 'Şablon adı');
  sAd.oninput = () => { sablonAd = sAd.value; };
  const sKart = (x) => {
    const ac = d('sb' + x.id, `${x.gorsel ? `<img alt="" src="${x.gorsel}">` : simge(SISTEMLER[x.spec?.sistem]?.p || {})}<span translate="no">${x.ad.replace(/</g, '&lt;')}</span>`, false, () => sablonAc(x), `${x.ad} şablonunu aç`);
    const sil = dugme('✕', false, () => sablonSil(x.id), `${x.ad} şablonunu sil`); sil.className = 'sablonSil';
    return et('div', 'sablonKart', ac, sil);
  };
  const sablonAlan = et('div', 'alan', et('span', 'etiket', 'Şablonlarım'),
    et('div', 'sablonYeni', sAd, d('sKaydet', 'Kaydet', false, sablonKaydet, 'Bu tasarımı şablon olarak kaydet')),
    sablonlar === null ? et('p', 'kucuk', 'Yükleniyor…')
      : sablonlar.length ? et('div', 'kartlar sablonlar', ...sablonlar.map(sKart))
        : et('p', 'kucuk', sunucuSablon() ? 'Sık yaptığınız tasarımı kaydedin, sonra tek dokunuşla açın. Ekibiniz de görür.' : 'Sık yaptığınız tasarımı kaydedin, sonra tek dokunuşla açın.'));

  // yerleşim
  const ekleD = et('div', 'sar', ...[['sol', 'Sola'], ['sag', 'Sağa'], ['arka', 'Arkaya'], ['on', 'Öne']].map(([k, y]) => d('e' + k, '+ ' + y, false, () => modulEkle(k), `Seçili modülün ${y.toLowerCase()} modül ekle`)));
  const donD = et('div', 'sar', ...[['sol', 'Sola'], ['sag', 'Sağa']].map(([k, y]) => d('kd' + k, '◣ ' + y, false, () => koseEkle(k), 'Evin köşesini dön: sabit köşe parçası ve yan kanat eklenir')));
  // genel sayaç (cm): değer ve atama verilir
  const sayac = (k, ad, v, ata, adimi = 10) => {
    const i = et('input'); i.type = 'number'; i.inputMode = 'numeric'; i.value = Math.round(v * 100); i.dataset.k = k; i.setAttribute('aria-label', ad + ', santimetre');
    i.onchange = () => degisti(() => ata(+i.value / 100));
    const art = (y) => degisti(() => ata(Math.round((v * 100 + y) / 5) * 5 / 100));
    return et('div', 'alan', et('span', 'etiket', ad), et('div', 'sayac', d(k + '-', '−', false, () => art(-adimi), ad + ' azalt'), i, et('span', 'birim', 'cm'), d(k + '+', '+', false, () => art(adimi), ad + ' artır')));
  };
  const planYeni = (fn) => () => degisti(() => { const L = moduller(spec); spec.ekler.forEach((e, j) => { e.x = L[j + 1].x; e.z = L[j + 1].z; }); fn(); });
  const silD = (ad, fn) => { const b = d('psil', ad, false, () => { degisti(fn); planSec = null; editor.sec(null); cizimKur(); }); b.className = 'ince sil'; return b; };
  const yerlesim = [];
  if (!planGorunur()) yerlesim.push(d('planAc', yd ? 'Planda çiz: duvar, bina, obje' : 'Planda çiz: modül, bina, duvar, obje', false, () => planGoster(true)));
  const ps = yd && !(planSec && { bina: spec.binalar, duvar: spec.duvarlar, obje: spec.objeler }[planSec.tur]?.[planSec.i]) ? { tur: 'duvar', i: 0 } : planSec, bina = ps?.tur === 'bina' && spec.binalar[ps.i], duvar = ps?.tur === 'duvar' && spec.duvarlar[ps.i], obje = ps?.tur === 'obje' && spec.objeler[ps.i];
  if (yd) {
    const sec_ = (i) => { planSec = { tur: 'duvar', i }; editor?.sec(planSec); cizimKur(); vurgula('duvar', i); };
    yerlesim.push(et('div', 'alan', et('span', 'etiket', 'Duvar biçimi'), et('div', 'kartlar yer', ...DUVAR_BICIM.map(([k, y, p]) => d('db' + k, `<svg viewBox="0 0 56 38" aria-hidden="true"><path d="${p}" stroke-width="3" style="fill:none"/></svg><span>${y}</span>`, false, () => { planSec = { tur: 'duvar', i: 0 }; degisti(() => duvarBicim(k)); editor?.sec(planSec); editor?.sigdir(); })))),
      et('div', 'alan', et('span', 'etiket', 'Duvarlar'), et('div', 'sar', ...spec.duvarlar.map((w, i) => d('dw' + i, `Duvar ${i + 1}`, !!duvar && ps.i === i, () => sec_(i), `Duvar ${i + 1}: ${sy(duvarBoy(w))} m`)),
        d('yDuvar', '+ Duvar', false, () => { degisti(duvarUzat); sec_(spec.duvarlar.length - 1); editor?.sigdir(); }, 'Son duvarın ucundan yeni duvar ekle'))));
  }
  if (bina) yerlesim.push(et('div', 'alan', et('span', 'etiket kalin', 'Seçili: Bina')),
    sayac('bEn', 'Genişlik', bina.en, (v) => { spec.binalar[ps.i].en = v; }), sayac('bDer', 'Derinlik', bina.derinlik, (v) => { spec.binalar[ps.i].derinlik = v; }),
    et('div', 'alan', et('span', 'etiket', 'Kat sayısı'), et('div', 'sayac', d('bK-', '−', false, () => degisti(() => { const b = spec.binalar[ps.i], n = Math.max(1, Math.round(b.h / (b.katH || 3)) - 1); b.h = n * (b.katH || 3); }), 'Kat azalt'),
      et('b', 'katSay', String(Math.max(1, Math.round(bina.h / (bina.katH || 3))))), et('span', 'birim', 'kat'), d('bK+', '+', false, () => degisti(() => { const b = spec.binalar[ps.i], n = Math.min(20, Math.round(b.h / (b.katH || 3)) + 1); b.h = n * (b.katH || 3); }), 'Kat ekle'))),
    sayac('bKH', 'Kat yüksekliği', bina.katH || 3, (v) => { const b = spec.binalar[ps.i], n = Math.max(1, Math.round(b.h / (b.katH || 3))); b.katH = v; b.h = n * v; }),
    secim('bBalkon', 'Balkon', [['yok', 'Yok'], ['on', 'Ön cephede'], ['cevre', 'Dört cephede']], bina.balkon || 'yok', (v) => { const b = spec.binalar[ps.i]; if (v === 'yok') delete b.balkon; else b.balkon = v; }),
    secim('bZemin', 'Zemin kat', [['konut', 'Konut'], ['dukkan', 'Dükkân vitrini']], bina.zemin || 'konut', (v) => { const b = spec.binalar[ps.i]; if (v === 'konut') delete b.zemin; else b.zemin = v; }),
    secim('bTeras', 'Çatı', Object.entries(BINA_CATI), bina.teras ? 'teras' : bina.cati || 'duz', (v) => { const b = spec.binalar[ps.i]; delete b.teras; delete b.cati; if (v === 'teras') b.teras = true; else if (v !== 'duz') b.cati = v; }),
    ...(bina.cati ? [secim('bKiremit', 'Kiremit', Object.entries(BINA_KIREMIT), bina.kiremit || 'kirmizi', (v) => { spec.binalar[ps.i].kiremit = v; })] : []),
    secim('bKaplama', 'Cephe kaplaması', Object.entries(BINA_KAPLAMA), bina.kaplama || 'siva', (v) => { spec.binalar[ps.i].kaplama = v; }),
    ...(!bina.kaplama || ['siva', 'beton'].includes(bina.kaplama) ? [secim('bRenk', 'Cephe rengi', Object.entries(BINA_RENK).map(([k, [a]]) => [k, a]), bina.renk || 'krem', (v) => { spec.binalar[ps.i].renk = v; })] : []),
    secim('bDograma', 'Pencere doğraması', Object.entries(BINA_DOGRAMA).map(([k, [a]]) => [k, a]), bina.dograma || 'beyaz', (v) => { spec.binalar[ps.i].dograma = v; }),
    sayac('bH', 'Toplam yükseklik', bina.h, (v) => { spec.binalar[ps.i].h = v; }, 50), secim('bYuz', 'Boşluk açılacak cephe', [['on', 'Ön'], ['sol', 'Sol'], ['sag', 'Sağ'], ['arka', 'Arka']], bosYuz, (v) => { bosYuz = v; }),
    boslukAlan({ k: `b${ps.i}${bosYuz}`, ...yuzBosluk(() => spec.binalar[ps.i], bosYuz), boy: bosYuz === 'on' || bosYuz === 'arka' ? bina.en : bina.derinlik, H: bina.h, solda0: false }, { d, secim, sayac }),
    silD('Binayı sil', () => spec.binalar.splice(ps.i, 1)));
  if (duvar) {
    const L = Math.hypot(duvar.x2 - duvar.x1, duvar.z2 - duvar.z1);
    yerlesim.push(et('div', 'alan', et('span', 'etiket kalin', yd ? `Duvar ${ps.i + 1}` : 'Seçili: Duvar')),
      sayac('dL', 'Uzunluk', L, (v) => { const w = spec.duvarlar[ps.i]; w.x2 = w.x1 + ((w.x2 - w.x1) * v) / L; w.z2 = w.z1 + ((w.z2 - w.z1) * v) / L; }),
      sayac('dH', 'Yükseklik', duvar.h, (v) => { spec.duvarlar[ps.i].h = v; }), sayac('dK', 'Kalınlık', duvar.k, (v) => { spec.duvarlar[ps.i].k = v; }, 5), boslukAlan({ k: `d${ps.i}`, al: () => spec.duvarlar[ps.i].bosluk, koy: (L_) => { spec.duvarlar[ps.i].bosluk = L_; }, boy: L, H: duvar.h, solda0: duvarSolda0(spec, duvar), yukselt: (v) => { spec.duvarlar[ps.i].h = v; } }, { d, secim, sayac }),
      silD('Duvarı sil', () => { spec.duvarlar.splice(ps.i, 1); if (yd && !spec.duvarlar.length) spec.bos = true; }));
  }
  if (obje?.tip === 'model') {
    const olc = (k, ad) => sayac('mo' + k, ad, obje[k], (v) => { const o = spec.objeler[ps.i], r = v / o[k]; for (const j of ['en', 'derinlik', 'h']) o[j] = Math.max(0.01, Math.round(o[j] * r * 1000) / 1000); }, 5);
    yerlesim.push(et('div', 'alan', et('span', 'etiket kalin', `Seçili: ${obje.ad || 'Kendi modelim'}`)), olc('en', 'Genişlik'), olc('h', 'Yükseklik'), et('p', 'kucuk', 'Bir ölçüyü değiştirince model oranı bozulmadan büyür ya da küçülür.'));
  } else if (obje) yerlesim.push(secim('oTip', `Seçili: ${OBJELER[obje.tip].ad}`, Object.entries(OBJELER).map(([k, v]) => [k, v.ad]), obje.tip, (v) => { spec.objeler[ps.i].tip = v; }));
  if (obje) yerlesim.push(et('div', 'sar', d('oSol', '↺ 45°', false, () => degisti(() => { spec.objeler[ps.i].aci += 45; })), d('oSag', '↻ 45°', false, () => degisti(() => { spec.objeler[ps.i].aci -= 45; }))), silD('Objeyi sil', () => spec.objeler.splice(ps.i, 1)));
  if (yd && duvar) {
    yerlesim.push(et('div', 'alan', et('span', 'etiket', 'Çevreye ekle'), et('div', 'sar',
      d('yBina', '+ Bina', false, () => { degisti(() => { const k = kapsam(spec); spec.binalar.push({ x: k.x0, z: k.z1 + 2, en: Math.max(6, k.W), derinlik: 8, h: 6 }); planSec = { tur: 'bina', i: spec.binalar.length - 1 }; }); editor?.sec(planSec); }),
      d('yObje', '+ Masa takımı', false, () => { degisti(() => { const k = kapsam(spec); spec.objeler.push({ tip: 'masa', x: k.x0 + k.W / 2, z: k.D > 2 ? k.z0 + k.D / 2 : k.z1 + 1.6, aci: 0 }); planSec = { tur: 'obje', i: spec.objeler.length - 1 }; }); editor?.sec(planSec); }))),
      et('div', 'alan', et('span', 'etiket', 'Hazır çevre'), et('div', 'kartlar yer', ...CEVRELER.filter(([k]) => duvarCevre(k)).map(([k, y]) => d('c' + k, `<svg viewBox="0 0 56 38" aria-hidden="true">${CEVRE_SIMGE[k]}</svg><span>${y}</span>`, false, () => degisti(() => cevreKur(k)))))));
    { const ma = modelAlan(); if (ma) yerlesim.push(ma); }
    const ayna = d('aynala', '⇆ Yerleşimi aynala (sol ↔ sağ)', false, () => degisti(aynala)); ayna.className = 'ince'; yerlesim.push(ayna);
  }
  if (!bina && !duvar && !obje) {
    const ac = d('hazirAc', hazirAcik ? '− Kapat' : '+ Ekle', false, () => { hazirAcik = !hazirAcik; cizimKur(); }, 'Bina, duvar, hazır yerleşim ve hazır çevre'); ac.className = 'ekleAc';
    yerlesim.push(ac, ...(hazirAcik ? [et('div', 'hazirKutu', ...hazirKartlar())] : []));
    if (!spec.bos) yerlesim.push(modSec());
    { const B = spec.binalar, kh = B[0]?.katH || 3, nmax = B.length ? Math.max(...B.map((b) => Math.round(b.h / (b.katH || 3)))) : 0, Y = spec.zeminY || 0;
      const ops = [['0', 'Zemin'], ...Array.from({ length: Math.min(nmax, 10) }, (_, f) => f + 1).filter((f) => f < nmax).map((f) => [String(f * kh), `${f}. kat balkonu`]), ...(nmax ? [[String(Math.max(...B.map((b) => b.h))), 'Çatı terası']] : [])];
      if (!ops.some(([v]) => Math.abs(+v - Y) < 0.01)) ops.push([String(Y), `${Y.toLocaleString('tr-TR')} m kotu`]);
      if (nmax || Y) yerlesim.push(secim('kot', 'Tasarım nerede?', ops, ops.find(([v]) => Math.abs(+v - Y) < 0.01)[0], (v) => { spec.zeminY = +v; }), et('p', 'kucuk', 'Balkon kapatma ya da çatı terası için tasarımı kata çıkarın. Altına balkon döşemesi kendiliğinden konur.')); }
    if (!spec.bos) { const ayna = d('aynala', '⇆ Yerleşimi aynala (sol ↔ sağ)', false, () => degisti(aynala), 'Modülleri, cepheleri ve çevreyi sol ile sağ arasında çevir'); ayna.className = 'ince'; yerlesim.push(ayna); }
    if (!spec.bos && modul() && md.cati !== 'kose' && (md.ortu || spec.ortu) !== 'lamel') {
      const p = md.pah;
      yerlesim.push(secim('pah', 'Açılı köşe', [['yok', 'Yok'], ...Object.entries(PAH_KOSE)], p?.kose || 'yok', (v) => { const o = modul(); if (v === 'yok') delete o.pah; else o.pah = { kose: v, a: p?.a || Math.min(1.5, o.en / 2), b: p?.b || Math.min(1.5, o.derinlik / 2) }; }));
      if (p) yerlesim.push(et('div', 'ikili', sayac('pA', 'Kesik (genişlik)', p.a, (v) => { modul().pah.a = v; }), sayac('pB', 'Kesik (derinlik)', p.b, (v) => { modul().pah.b = v; })));
    }
    if (!spec.bos) yerlesim.push(et('div', 'alan', et('span', 'etiket', `${mi ? `Modül ${mi + 1}` : 'Ana modül'} kenarına modül ekle`), ekleD));
    if (!spec.bos) yerlesim.push(et('div', 'alan', et('span', 'etiket', 'Evin köşesini dön (L)'), donD, et('p', 'kucuk', 'Köşeye üçgen parçalı sabit tavan, yan duvara dönen kanat eklenir. Ölçüler birbirine uyar.')));
  }
  if (!bina && !duvar && !obje && mi > 0 && !Number.isFinite(spec.ekler[mi - 1]?.x)) {
    const e = spec.ekler[mi - 1], yan = e.bag === 'sol' || e.bag === 'sag';
    yerlesim.push(secim('hiza', 'Hizalama', yan ? [['bas', 'Önden hizalı'], ['orta', 'Ortalı'], ['son', 'Arkadan hizalı']] : [['bas', 'Sağ uca hizalı'], ['orta', 'Ortalı'], ['son', 'Sol uca hizalı']], e.hiza, (v) => { spec.ekler[mi - 1].hiza = v; }));
    yerlesim.push(sayi('kay', yan ? 'Kaydır (öne − / arkaya +)' : 'Kaydır (sağa − / sola +)'));
  }
  if (!yd && !bina && !duvar && !obje) { const sl = d('sil', spec.ekler.length ? `Modül ${mi + 1}'i sil` : 'Sistemi sil', false, () => ogeSil({ tur: 'modul', i: mi })); sl.className = 'ince sil'; yerlesim.push(sl); }
  if (!spec.bos) yerlesim.push(et('p', 'kucuk', yd ? 'Modelde duvara ya da boşluğa dokunarak da seçebilirsiniz.' : 'Modüle dokunarak da seçebilirsiniz. Bitişik kenarlara cephe konmaz, köşe dikmeleri ortak kullanılır.'));

  // ölçü
  const mOrtu = md.ortu || spec.ortu, perg = mOrtu === 'lamel' || mOrtu === 'kumas';
  const olcu = [modSec(), sayi('en', 'Genişlik'), sayi('derinlik', 'Derinlik'), sayi('h1', md.cati === 'kose' ? 'Dış kenar yüksekliği' : md.cati === 'duz' ? 'Yükseklik' : 'Ön yükseklik', 5)];
  if (md.cati !== 'duz') olcu.push(sayi('h2', md.cati === 'kose' ? 'Ev köşesi yüksekliği' : md.cati === 'besik' ? 'Mahya yüksekliği' : 'Arka yükseklik', 5));
  if (md.cati !== 'kose' && !['panel', 'kompozit', 'tente'].includes(mOrtu)) olcu.push(secim('tavanZip', 'Tavan zip perde', [['yok', 'Yok'], ['var', 'Çatı üstüne ekle']], md.tavanZip ? 'var' : 'yok', (v) => { const o = modul(); if (v === 'var') o.tavanZip = true; else delete o.tavanZip; if (v === 'var') { hedef.tavanZip = 0; bildir('Tavan zip eklendi. 3B görünümde alttan açıp kapatın.'); } }));
  if (mOrtu === 'lamel') olcu.push(secim('yon', 'Lamel yönü', [['z', 'Genişlik boyunca'], ['x', 'Derinlik boyunca']], md.yon, (v) => { modul().yon = v; }));
  if (md.cati === 'kose') olcu.push(et('p', 'kucuk', 'Köşe parçası sabittir; ölçüsü ve eğimi yandaki kanatlarla birlikte değişir.'));
  else if (mOrtu !== 'lamel' && mOrtu !== 'tente') olcu.push(secim('cati', 'Çatı biçimi', [['tek', 'Tek eğim'], ...(perg ? [] : [['besik', 'Beşik']]), ['duz', 'Düz']], md.cati, (v) => { const o = modul(); if (v !== 'duz' && o.h2 <= o.h1) o.h2 = o.h1 + 0.5; o.cati = v; }));
  if (mi === 0 && mOrtu !== 'tente') {
    olcu.push(sayi('maxAks', mOrtu === 'lamel' ? 'Cam bölmesi en çok' : 'Dikmeler arası en çok'));
    olcu.push(secim('montaj', 'Montaj', [['duvar', 'Duvara bağlı'], ['serbest', 'Bağımsız']], spec.montaj, (v) => { spec.montaj = v; if (v === 'serbest' && spec.cephe.arka === 'duvar') spec.cephe.arka = 'bos'; }));
  }
  olcu.push(secim('ortu', cok ? `${mi ? `Modül ${mi + 1}` : 'Ana modül'} tavanı` : 'Tavan', Object.entries(ORTULER).filter(([k]) => (md.cati !== 'kose' || ['camSabit', 'panel', 'kompozit'].includes(k)) && (k !== 'tente' || (mOrtu === 'tente' && !cok))), mOrtu, (v) => { modul().ortu = v; }));
  if (cok) { const t = d('ortuHepsi', 'Bu tavanı tüm modüllere uygula', false, () => degisti(() => { const v = modul().ortu || spec.ortu; spec.ortu = v; spec.ekler.forEach((e) => { e.ortu = v; }); })); t.className = 'ince'; olcu.push(t); }

  // cephe
  const mods = moduller(spec), mm = mods[mi];
  const tamOrtak = (k) => { const L = k === 'on' || k === 'arka' ? mm.en : mm.derinlik; return ortaklar(mods, mm, k).reduce((t, [a, b]) => t + b - a, 0) > L - 0.05; };
  if (tamOrtak(yuz)) yuz = ['on', 'sol', 'sag', 'arka'].find((k) => !tamOrtak(k)) || 'on';
  const yuzD = (k) => {
    const o = tamOrtak(k), kis = !o && ortaklar(mods, mm, k).length;
    const b = d('y' + k, `<b>${YUZ[k]}</b><span>${o ? 'Bitişik modül' : DOLGULAR[md.cephe[k]] + (kis ? ' (kısmen bitişik)' : '')}</span>`, yuz === k, () => { yuz = k; cizimKur(); vurgula(k); });
    b.classList.add('y-' + k); b.disabled = o; return b;
  };
  const plan = et('div', 'plan', yuzD('arka'), yuzD('sol'), et('div', 'orta', cok ? `Modül ${mi + 1}` : olcuYazi()), yuzD('sag'), yuzD('on')); plan.setAttribute('role', 'group'); plan.setAttribute('aria-label', 'Üstten plan, cephe seçin');
  const dolguSec = (v) => { modul().cephe[yuz] = v; if (mi === 0 && yuz === 'arka') spec.montaj = v === 'duvar' ? 'duvar' : 'serbest'; };
  const hepsi = d('hepsi', 'Tüm açık cephelere uygula', false, () => degisti(() => { const v = modul().cephe[yuz]; for (const k in YUZ) if (!tamOrtak(k) && modul().cephe[k] !== 'duvar') { modul().cephe[k] = v; citaYaz(k, modul().cita?.[yuz]); } })); hepsi.className = 'ince';
  // cam çıtası (bölme kaydı): yalnız camlı cephede; cam ölçüsü ve profil hesabı değişmez
  const ctV = { y: 0, d: 0, en: 0.03, ...(md.cita?.[yuz] || {}) }, camliYuz = !['bos', 'duvar', 'zip'].includes(md.cephe[yuz].split('+')[0]);
  const citaSayi = (k, ad) => {
    const deg = (v) => degisti(() => citaYaz(yuz, { ...ctV, [k]: Math.min(6, Math.max(0, v)) })), i = et('input');
    i.type = 'number'; i.inputMode = 'numeric'; i.min = 0; i.max = 6; i.value = ctV[k]; i.dataset.k = 'cita' + k; i.setAttribute('aria-label', `${ad} çıta sayısı`); i.onchange = () => deg(Math.round(+i.value) || 0);
    return et('div', 'alan', et('span', 'kucuk', ad), et('div', 'sayac', d(`cita${k}-`, '−', false, () => deg(ctV[k] - 1), `${ad} çıta azalt`), i, d(`cita${k}+`, '+', false, () => deg(ctV[k] + 1), `${ad} çıta artır`)));
  };
  const citaAlan = !camliYuz ? [] : [et('div', 'alan citaAlan', et('span', 'etiket', 'Cam çıtası (her camda)'),
    et('div', 'citaIki', citaSayi('y', 'Yatay'), citaSayi('d', 'Dikey')),
    ...(ctV.y || ctV.d ? [et('div', 'sar', ...[[0.02, '20 mm'], [0.03, '30 mm'], [0.05, '50 mm']].map(([v, y]) => d('citaEn' + v, y, Math.abs(ctV.en - v) < 0.001, () => degisti(() => citaYaz(yuz, { ...ctV, en: v })))))] : []),
    et('p', 'kucuk', 'Camı görsel olarak böler. Fiyata kendiliğinden eklenmez.'))];
  const gruplu = (ops) => et('div', 'sar', ...ops.map(([o, y]) => d('dl' + o, y, o === md.cephe[yuz], () => degisti(() => dolguSec(o)))));
  const egimVar = (yuz === 'sol' || yuz === 'sag') && md.cati !== 'duz' && md.h2 - md.h1 > 0.04;
  const tekler = Object.entries(DOLGULAR).filter(([k]) => !k.includes('+') && k !== 'duvar' && !DOGRAMALAR.includes(k) && (!EGIMLI.includes(k) || egimVar)), dograma = Object.entries(DOLGULAR).filter(([k]) => DOGRAMALAR.includes(k)), ciftler = Object.entries(DOLGULAR).filter(([k]) => k.includes('+'));
  const cephe = [modSec(), plan,
    acilir('dolgu', `${YUZ[yuz]} cephe`, DOLGULAR[md.cephe[yuz]], gruplu(tekler), et('span', 'etiket', 'Kapı, pencere ve doğrama'), gruplu(dograma), et('p', 'kucuk', 'C60 ve Aldox ölçüleri üretici kataloglarından. Fiyatı teklifte elle yazılır.'), et('span', 'etiket', 'Cam + önünde zip perde'), gruplu(ciftler), gruplu([['duvar', 'Mevcut duvar']])),
    ...(model?.bilgi?.ustDolgu?.length || (spec.ustDolgu?.tip === 'yok' && spec.ekler.length) ? [et('div', 'kapiAyar', et('span', 'etiket', 'Yüksek modülün yanındaki üçgen boşluk'),
      et('div', 'kIs kapiSatir', et('span', 'kapiAd', 'Dolgu'), ...[['cam', 'Sabit cam'], ['kompozit', 'Kompozit'], ['yok', 'Boş']].map(([v, y]) => dugme(y, (spec.ustDolgu?.tip || 'cam') === v, () => degisti(() => { spec.ustDolgu = { ...spec.ustDolgu, tip: v }; })))),
      et('div', 'kIs kapiSatir', et('span', 'kapiAd', 'Profil'), ...[['c60', 'C60'], ['aldox', 'Aldox']].map(([v, y]) => dugme(y, (spec.ustDolgu?.profil || 'c60') === v, () => degisti(() => { spec.ustDolgu = { ...spec.ustDolgu, profil: v }; })))),
      et('p', 'kucuk', 'Alçak komşu tavanın üstünde kalan üçgen / yamuk boşluk otomatik kapatılır.'))] : []),
    ...(md.cephe[yuz] === 'kavis' ? kavisAlan(secim) : []),
    ...(KAPI_DOLGU.includes(md.cephe[yuz]) ? [kapiAyar(md.kapi?.[yuz], (yuz === 'arka' && md.cati === 'tek' ? md.h2 : md.h1) - 0.2, (v) => degisti(() => { const m = modul(); m.kapi = { ...(m.kapi || {}), [yuz]: v }; }))] : []),
    ...(md.cephe[yuz] === 'duvar' ? [boslukAlan({ k: `m${mi}${yuz}`, ...yuzBosluk(modul, yuz), boy: yuz === 'on' || yuz === 'arka' ? md.en : md.derinlik, H: (yuz === 'arka' && md.cati === 'tek' ? md.h2 : md.h1) - 0.25, solda0: true }, { d, secim, sayac })] : []), ...citaAlan, hepsi];

  // renk ve cam
  const renkD = (r, k) => d(k + r.kod, `<i style="background:${r.hex}"></i><span>${r.kod}</span>`, spec.renk === r.hex, () => degisti(() => { spec.renk = r.hex; spec.renkAd = r.ad; }), r.ad);
  const ara = et('input'); ara.type = 'search'; ara.placeholder = 'RAL kodu ya da adı (ör. 7016, antrasit)'; ara.value = ralAra; ara.dataset.k = 'ralAra'; ara.setAttribute('aria-label', 'RAL ara');
  const tum = et('div', 'ral', ...RAL.map((r) => { const b = renkD(r, 't'); b.dataset.ara = `${r.kod} ${r.ad} ${cevir(r.ad)}`.toLocaleLowerCase('tr'); return b; }));
  const suz = () => { const q = ara.value.trim().toLocaleLowerCase('tr'); ralAra = ara.value; for (const b of tum.children) b.hidden = !!q && !b.dataset.ara.includes(q); };
  ara.oninput = suz; suz();
  const camli = mods.some((x) => x.ortu === 'camSabit' || x.ortu === 'camSurme');
  const zipCephe = mods.some((x) => Object.values(x.cephe).some((t) => t.includes('zip'))) || (model?.bilgi.bosluklar || []).some((x) => x.dolgu === 'zip'), zipli = zipCephe || mods.some((x) => x.tavanZip);
  const renk = [
    acilir('renk', 'Profil rengi', `<i class="cam" style="background:${spec.renk}"></i>${spec.renkAd}`, et('div', 'sar renkler', ...RAL_POPULER.map((r) => renkD(r, 'p'))), et('details', 'ralTum', et('summary', '', 'Tüm RAL renkleri'), ara, tum)),
    secim('doku', 'Boya dokusu', Object.entries(DOKULAR).map(([k, v]) => [k, v.ad]), spec.doku, (v) => { spec.doku = v; }),
    secim('camTip', 'Cephe camı', Object.entries(CAMLAR).map(([k, v]) => [k, `<i class="cam" style="background:${v.hex};opacity:${0.35 + v.a * 0.65}"></i>${v.ad}`]), spec.camTip, (v) => { spec.camTip = v; }),
  ];
  const dokuKart = (alan, t, L, duz) => et('div', 'sar kumaslar', ...Object.entries(L).map(([k, v]) => {
    const b = d(alan + k, '', (spec[alan] || 'duz') === k, () => degisti(() => { if (k === 'duz') delete spec[alan]; else spec[alan] = k; }), v.ad); b.className = 'kumas dokuK';
    b.append(dokuOrnek[t + k] ||= ornek(t, k, v, duz), et('span', '', v.ad)); return b;
  }));
  const dokuSatir = (alan, ad, t, L, duz) => acilir(alan, ad, (L[spec[alan] || 'duz'] || {}).ad || '', acikSec === alan ? dokuKart(alan, t, L, duz) : '');
  const dokular = [dokuSatir('zeminD', 'Yapının zemini', 'doseme', DOSEMELER, '#d3cfc5'), dokuSatir('duvarD', 'Duvar ve bina', 'duvar', DUVARLAR, '#e6dfd1'), dokuSatir('yerD', 'Çevre zemini', 'yer', YERLER, '#3a3129'),
    et('p', 'kucuk', 'Dokular görsel içindir; fiyata ve malzeme listesine girmez.')];
  if (camli) renk.push(secim('tavanCam', 'Tavan camı', Object.entries(CAMLAR).map(([k, v]) => [k, `<i class="cam" style="background:${v.hex};opacity:${0.35 + v.a * 0.65}"></i>${v.ad}`]), spec.tavanCam, (v) => { spec.tavanCam = v; }));
  if (zipli) {
    const zr = ZIP_RENK[spec.zipRenk], kart = (k, v) => { const b = d('z' + k, '', spec.zipRenk === k, () => degisti(() => { spec.zipRenk = k; })); b.className = 'kumas'; b.title = v.ad; b.setAttribute('aria-label', `Kumaş ${v.ad}`); b.style.setProperty('--k', v.hex); b.innerHTML = `<i></i><span>${v.ad}</span>`; return b; };
    renk.push(acilir('kumas', 'Zip perde kumaşı', `<i class="cam" style="background:${zr.hex}"></i>${zr.marka ? `${zr.marka} ${zr.ad}` : zr.ad}`,
      ...Object.entries(ZIP_SERI).map(([sk, sa]) => et('div', 'kumasSeri', et('span', 'kucuk', sa), et('div', 'sar kumaslar', ...Object.entries(ZIP_RENK).filter(([, v]) => v.seri === sk).map(([k, v]) => kart(k, v))))),
      et('details', 'ralTum', et('summary', '', 'Düz renkler'), et('div', 'sar kumaslar', ...Object.entries(ZIP_RENK).filter(([, v]) => !v.seri).map(([k, v]) => kart(k, v))))));
  }
  if (zipCephe) {
    const z = spec.zipLogo, yuzde = (k, ad, v, ata) => { const i = et('input'); i.type = 'range'; i.min = 0; i.max = 100; i.value = Math.round(v * 100); i.dataset.k = k; i.setAttribute('aria-label', ad); i.onchange = () => degisti(() => ata(+i.value / 100)); return et('label', 'alan', et('span', 'kucuk', ad), i); };
    const sec_ = d('zlSec', z ? 'Logoyu değiştir' : '+ Müşteri logosu ekle', false, logoSec);
    renk.push(et('div', 'alan logoAlan', et('span', 'etiket', 'Zip perdede müşteri logosu'),
      ...(z ? [Object.assign(et('img', 'logoOrnek'), { src: z.img, alt: 'Yüklenen logo' })] : []), sec_,
      ...(z ? [secim('zlYuz', 'Hangi perdelerde?', [['on', 'Yalnız ön cephe'], ['hepsi', 'Tüm zip perdeler']], z.yuz, (v) => { spec.zipLogo.yuz = v; }),
        secim('zlRenk', 'Baskı rengi', Object.entries(LOGO_RENK), z.renk, (v) => { spec.zipLogo.renk = v; }),
        yuzde('zlEn', 'Logo büyüklüğü', z.en, (v) => { spec.zipLogo.en = v; }), yuzde('zlY', 'Yükseklik (aşağı – yukarı)', z.y, (v) => { spec.zipLogo.y = v; }),
        Object.assign(d('zlSil', 'Logoyu kaldır', false, () => degisti(() => { delete spec.zipLogo; })), { className: 'ince sil' })] : []),
      et('p', 'kucuk', z ? 'Baskı fiyatı kendiliğinden eklenmez; teklifte ayrıca yazın.' : 'PNG ya da JPG. Beyaz zemin kendiliğinden silinir.')));
  }
  if (!yd) renk.push(secim('isik', 'Aydınlatma', Object.entries(ISIKLAR), spec.isik, (v) => { spec.isik = v; if (v !== 'yok') isikAcik = true; }));
  if (spec.isik !== 'yok') renk.push(secim('isikRenk', 'Işık rengi', Object.entries(ISIK_RENK).map(([k, v]) => [k, `<i class="cam" style="background:${v.hex}"></i>${v.ad}`]), spec.isikRenk, (v) => { spec.isikRenk = v; }));
  renk.push(yazi('cam', 'Cam yazısı', '4+12+4 temperli ısıcam'), yazi('ad', 'Proje adı', 'İsteğe bağlı'), yazi('musteri', 'Müşteri', 'İsteğe bağlı'));

  const acikTum = document.querySelector('.ralTum')?.open;
  $('#bolumler').replaceChildren(
    bol('sistem', 'Sistem', sistemler, sablonAlan), bol('yerlesim', yd ? 'Duvarlar' : 'Plan ve yerleşim', ...yerlesim), ...(yd ? [] : [bol('olcu', 'Ölçü', ...olcu),
    bol('cephe', 'Cepheler', ...cephe)]), bol('renk', 'Renk, cam ve ışık', ...renk), bol('doku', 'Zemin ve duvar', ...dokular));
  { const rt = document.querySelector('#bolumler .ralTum'); if (rt && (acikTum || ralAra)) rt.open = true; }
  $('#btnGeri').disabled = !gecmis.length; $('#btnIleri').disabled = !ileri.length;
  if (odak) document.querySelector(`#bolumler [data-k="${CSS.escape(odak)}"]`)?.focus({ preventScroll: true });
}
// seçilen cepheyi (ya da modülü) modelde kısa süre boyar
const vurguM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffedd7', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthTest: false }));
vurguM.visible = false; vurguM.renderOrder = 9; sahne.add(vurguM);
let vT;
function vurgula(k, modulu) {
  clearTimeout(vT); vurguM.visible = (!!k || !!modulu) && !foto; kirli = true; if (!k && !modulu) return;
  const md = moduller(spec)[mi] || moduller(spec)[0], W = md.en, D = md.derinlik, H = md.h1;
  if (k === 'duvar') { const w = spec.duvarlar[modulu]; if (!w) { vurguM.visible = false; return; } vurguM.scale.set(duvarBoy(w), w.h, 1); vurguM.rotation.set(0, -Math.atan2(w.z2 - w.z1, w.x2 - w.x1), 0); vurguM.position.set((w.x1 + w.x2) / 2, w.h / 2, (w.z1 + w.z2) / 2); }
  else if (!k) { if (!spec.ekler.length) { vurguM.visible = false; return; } vurguM.scale.set(W, D, 1); vurguM.rotation.set(-Math.PI / 2, 0, 0); vurguM.position.set(md.x + W / 2, Math.max(md.h1, md.h2) + 0.15, md.z + D / 2); }
  else {
    const yan = k === 'sol' || k === 'sag';
    vurguM.scale.set(yan ? D : W, H, 1); vurguM.rotation.set(0, yan ? Math.PI / 2 : 0, 0);
    vurguM.position.set(md.x + (k === 'sol' ? W : k === 'sag' ? 0 : W / 2), H / 2, md.z + (k === 'on' ? 0 : k === 'arka' ? D : D / 2));
  }
  if (md.aci && k !== 'duvar') { // dönmüş modülde yüzey de döner
    const p = dondur(md, [vurguM.position.x, vurguM.position.z]), a = (md.aci * Math.PI) / 180; vurguM.position.x = p[0]; vurguM.position.z = p[1];
    if (k) vurguM.rotation.y += a; else vurguM.rotation.z = a;
  }
  vT = setTimeout(() => vurgula(null), 1100);
}
// ekrandaki noktanın altındaki öğe: { tur: 'modul'|'duvar'|'bina'|'obje', i, yuz?, b?, t }
const dokunIsin = new THREE.Raycaster();
const isinAl = (e) => { const r = tuval.getBoundingClientRect(); dokunIsin.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), kam); return dokunIsin.ray; };
function altindaki(e) {
  const o = isinAl(e), L = [], mods = moduller(spec), Y0 = spec.zeminY || 0;
  spec.duvarlar.forEach((w, i) => {
    const B = duvarBoy(w), ux = (w.x2 - w.x1) / B, uz = (w.z2 - w.z1) / B, t = ((w.x1 - o.origin.x) * uz - (w.z1 - o.origin.z) * ux) / (o.direction.x * uz - o.direction.z * ux);
    if (!(t > 0)) return;
    const p = o.at(t, new THREE.Vector3()), u = (p.x - w.x1) * ux + (p.z - w.z1) * uz; if (u < 0 || u > B || p.y < 0 || p.y > w.h) return;
    L.push({ tur: 'duvar', i, t, b: (w.bosluk || []).findIndex((q) => u >= q.u && u <= q.u + q.en && p.y >= q.alt && p.y <= q.alt + Math.max(q.h, q.h2 ?? 0)) });
  });
  spec.binalar.forEach((b, i) => { const p = o.intersectBox(new THREE.Box3(new THREE.Vector3(b.x, 0, b.z), new THREE.Vector3(b.x + b.en, b.h, b.z + b.derinlik)), new THREE.Vector3()); if (p) L.push({ tur: 'bina', i, t: p.distanceTo(o.origin) }); });
  const ob = []; model.root.traverse((g) => { if (g.userData.obje != null) ob.push(g); });
  for (const h of dokunIsin.intersectObjects(ob, true)) { let g = h.object; while (g && g.userData.obje == null) g = g.parent; if (g) { L.push({ tur: 'obje', i: g.userData.obje, t: h.distance }); break; } }
  const o0 = o;
  if (!yalnizMi(spec)) for (const md of mods) {
    const o = md.aci ? o0.clone() : o0; // dönmüş modülde ışın modülün eksenine çevrilir
    if (md.aci) { const p = coz(md, [o0.origin.x, o0.origin.z]), q = coz(md, [o0.origin.x + o0.direction.x, o0.origin.z + o0.direction.z]); o.origin.x = p[0]; o.origin.z = p[1]; o.direction.x = q[0] - p[0]; o.direction.z = q[1] - p[1]; }
    const { x, z, en: W, derinlik: D } = md, H = md.h1;
    for (const [k, ek, v, a, b] of [['on', 'z', z, x, x + W], ['arka', 'z', z + D, x, x + W], ['sag', 'x', x, z, z + D], ['sol', 'x', x + W, z, z + D]]) {
      const t = (v - o.origin[ek]) / o.direction[ek]; if (!(t > 0)) continue;
      const p = o.at(t, new THREE.Vector3()), q = ek === 'z' ? p.x : p.z;
      if (q < a || q > b || p.y < Y0 || p.y > Y0 + H) continue;
      const u = { on: q - x, arka: x + W - q, sol: q - z, sag: z + D - q }[k];
      if (ortaklar(mods, md, k).some(([u0, u1]) => u >= u0 && u <= u1)) continue; // iç kenar
      L.push({ tur: 'modul', i: md.i, yuz: k, t, acik: md.cephe[k] === 'bos' });
    }
    const t = (Y0 + Math.max(md.h1, md.h2) - o.origin.y) / o.direction.y; // tavan
    if (t > 0) { const p = o.at(t, new THREE.Vector3()); if (p.x >= x && p.x <= x + W && p.z >= z && p.z <= z + D) L.push({ tur: 'modul', i: md.i, t }); }
  }
  L.sort((a, b) => a.t - b.t);
  const dolu = L.find((x) => !x.acik); // açık cepheden içeri bakılırken içerideki obje seçilir
  return dolu?.tur === 'obje' ? dolu : L[0] || null;
}
{ // modele dokununca o öğe seçilir ve kartı açılır
  let b0 = null;
  tuval.addEventListener('pointerdown', (e) => { b0 = sunum || !e.isPrimary ? null : [e.clientX, e.clientY]; });
  tuval.addEventListener('pointerup', (e) => {
    if (isaretArac || adim !== 1 || foto || !b0 || Math.hypot(e.clientX - b0[0], e.clientY - b0[1]) > 6) return;
    const en = altindaki(e);
    if (!en) { kartKapat(); return; }
    if (!MISAFIR) {
      planSec = { tur: en.tur, i: en.i }; editor?.sec(planSec);
      if (en.tur === 'modul') { mi = en.i; if (en.yuz && spec.cephe) { yuz = en.yuz; bolum = 'cephe'; } else if (bolum === 'sistem' || bolum === 'renk') bolum = spec.ekler.length ? 'yerlesim' : 'olcu'; }
      else { if (en.tur === 'duvar' && en.b >= 0) bosSec[`d${en.i}`] = en.b; bolum = 'yerlesim'; }
      cizimKur(); document.querySelector(`[data-bolum=${bolum}]`)?.scrollIntoView({ block: 'nearest' });
      if (en.tur === 'duvar') vurgula('duvar', en.i); else if (en.tur === 'modul') en.yuz ? vurgula(yuz) : vurgula(null, true);
    }
    kartAc(en);
  });
}

// ---------- dokunulan sistemin kartı: elle aç/kapat, taşı, değiştir, yanına ekle, sil ----------
let kart = null, kartPanel = null, kartTasi = false, kartBirlikte = true, kartGolge = () => {}, kartIkili = false;
/** Bir cepheye konabilecek ürünler, gruplu: [[başlık, [[anahtar, ad], ...]], ...] */
function cepheUrunleri(md, y) {
  const egimVar = (y === 'sol' || y === 'sag') && md.cati !== 'duz' && md.h2 - md.h1 > 0.04, E = Object.entries(DOLGULAR);
  return [['Cam ve perde', E.filter(([k]) => !k.includes('+') && k !== 'duvar' && !DOGRAMALAR.includes(k) && (!EGIMLI.includes(k) || egimVar))],
    ['Kapı, pencere ve doğrama', E.filter(([k]) => DOGRAMALAR.includes(k))], ['Cam + önünde zip perde', E.filter(([k]) => k.includes('+'))], ['Diğer', [['duvar', DOLGULAR.duvar]]]];
}
function cepheKoy(i, y, v) { // i. modülün y cephesine ürün
  mi = i; degisti(() => { const m = i ? spec.ekler[i - 1] : spec; m.cephe[y] = v; if (!i && y === 'arka') spec.montaj = v === 'duvar' ? 'duvar' : 'serbest'; });
  bildir(`${YUZ[y]} cephe: ${DOLGULAR[v]}`, 3000, true);
}
const YON_EKLE = [['sol', 'Sola'], ['sag', 'Sağa'], ['arka', 'Arkaya'], ['on', 'Öne']];
const kartOge = () => kart && (kart.tur === 'modul' ? !yalnizMi(spec) && moduller(spec)[kart.i] : spec[{ duvar: 'duvarlar', bina: 'binalar', obje: 'objeler' }[kart.tur]][kart.i]);
function kartAc(en) { kart = en; kartPanel = null; kartTasi = !MISAFIR; kartCiz(); }
function kartKapat() { if (!kart) return; kart = null; kartTasi = false; $('#secKart').hidden = true; sahneKay(0); }
const sahneKay = (px) => sahneEl.style.setProperty('--yukari', `${Math.round(px)}px`); // telefonda kart modeli örtmesin
function kartHareket() { // kartın öğesindeki hareketli parçalar: [hareket, sahip]; dokunulan cephe önce
  const on = { modul: 'm', duvar: 'd', bina: 'b' }[kart.tur] + kart.i + ':', L = new Map();
  for (const k in acik) for (const f of model.anim[k]) if (f.yer?.startsWith(on)) L.set(`${k}|${f.yer}`, [k, f.yer]);
  const once = ([, y]) => (kart.yuz && y.startsWith(on + kart.yuz) ? 0 : kart.tur === 'duvar' && kart.b >= 0 && y === on + kart.b ? 0 : 1);
  return [...L.values()].sort((a, b) => once(a) - once(b));
}
function elleHedef(k, yer, v) {
  if (canliYayin) topluHedef(k, v); // canlı gösterimde müşteri de görsün diye toplu hareket
  else (tekil[`${k}|${yer}`] ||= { a: acik[k], h: hedef[k] }).h = v;
  konumAnim = k; kirli = true;
}
function kartSatir([k, yer]) {
  const [, p, n] = yer.split(':'), v = () => tekil[`${k}|${yer}`]?.h ?? hedef[k];
  const ad = kart.tur === 'modul' ? (p === 'tavan' ? KONUM_AD[k] : `${YUZ[p] || 'Açılı köşe'} · ${KONUM_AD[k]}`) : `${kart.tur === 'bina' ? `${YUZ[p]} · ` : ''}${KONUM_AD[k]} ${+(kart.tur === 'bina' ? n : p) + 1}`;
  const i = et('input'), y = et('b', '', `%${Math.round(v() * 100)}`);
  i.type = 'range'; i.min = 0; i.max = 100; i.step = 1; i.value = Math.round(v() * 100); i.setAttribute('aria-label', `${KONUM_AD[k]} açıklığı, yüzde`);
  const bas = dugme('', false, () => koy(v() >= 0.5 ? 0 : 1)); bas.className = 'kAc';
  const yazi = () => { y.textContent = `%${Math.round(v() * 100)}`; bas.textContent = v() >= 0.5 ? 'Kapat' : 'Aç'; };
  const koy = (x) => { elleHedef(k, yer, x); i.value = Math.round(x * 100); yazi(); };
  i.oninput = () => { const x = +i.value / 100, t = tekil[`${k}|${yer}`]; elleHedef(k, yer, x); const q = t || tekil[`${k}|${yer}`]; if (q && !canliYayin) { q.a = x; animUygula(k); } yazi(); }; // parmağı anında izler
  yazi(); return et('div', 'kSatir', et('span', '', ad), i, y, bas);
}
function kartCiz() {
  const o = kartOge(), el = $('#secKart'); if (!o) { kartKapat(); return; }
  const H = kart.tur === 'obje' ? [] : kartHareket(); if (MISAFIR && !H.length) { kartKapat(); return; }
  const modulMu = kart.tur === 'modul', cok = spec.ekler.length > 0, kay = el.scrollTop;
  const ad = modulMu ? `${cok ? `Modül ${kart.i + 1} · ` : ''}${o.cati === 'kose' ? 'Köşe parçası · ' : ''}${ORTULER[o.ortu]}` : kart.tur === 'duvar' ? `Duvar ${kart.i + 1}` : kart.tur === 'bina' ? `Bina ${kart.i + 1}` : o.tip === 'model' ? o.ad || 'Kendi modelim' : OBJELER[o.tip].ad;
  const panel = (k, yazi) => { const b = dugme(yazi, kartPanel === k, () => { kartPanel = kartPanel === k ? null : k; kartCiz(); }); return b; };
  const ic = [et('div', 'kBas', et('strong', '', ad), dugme('✕', false, kartKapat, 'Kapat')), ...H.map(kartSatir)];
  if (modulMu && !H.length && !MISAFIR) ic.push(et('p', 'kucuk', 'Bu sistemde açılıp kapanan parça yok.'));
  if (!MISAFIR) {
    const sil = dugme(modulMu ? (cok ? 'Modülü sil' : 'Sistemi sil') : 'Sil', false, () => ogeSil(kart)); sil.className = 'sil';
    const c = [sil, dugme('✥ Taşı', kartTasi, () => { kartTasi = !kartTasi; kartCiz(); bildir(kartTasi ? 'Seçili öğeyi sürükleyip taşıyın. Boş yerden sürükleyince görünüm döner.' : 'Taşıma kapalı.', 2500); }), panel('don', '↻ Döndür')];
    if (modulMu) c.push(panel('sistem', '⇄ Değiştir'), panel('ekle', '+ Yanına ekle'));
    const tip = modulMu && kart.yuz && o.cephe[kart.yuz];
    if (tip && tip !== 'bos') c.push(dugme(`${YUZ[kart.yuz]} cepheyi boşalt`, false, () => { const y = kart.yuz; mi = kart.i; degisti(() => { modul().cephe[y] = 'bos'; if (!mi && y === 'arka') spec.montaj = 'serbest'; }); bildir('Silindi', 5000, true); }));
    if (modulMu && !kart.yuz && o.cati !== 'kose' && !['panel', 'kompozit'].includes(o.ortu || spec.ortu)) c.push(dugme(o.tavanZip ? '✓ Tavan zip' : '＋ Tavan zip', !!o.tavanZip, () => { const { i } = kart; mi = i; degisti(() => { const m = i ? spec.ekler[i - 1] : spec; if (m.tavanZip) delete m.tavanZip; else m.tavanZip = true; }); kartAc({ tur: 'modul', i }); }, 'Cam tavanın üstüne tavan zip perdesi'));
    if (kart.tur === 'duvar' && kart.b >= 0 && o.bosluk?.[kart.b]) c.push(dugme('Boşluğu kaldır', false, () => { const { i, b } = kart; kart.b = -1; tekil = {}; degisti(() => { spec.duvarlar[i].bosluk.splice(b, 1); }); bildir('Silindi', 5000, true); }));
    if (document.getElementById('uyg').classList.contains('genis') || innerWidth < 700) c.push(dugme('Ayarlar', false, () => { const b = bolum; kartKapat(); editor?.kucult(); cizimKur(); bolumeGit(b); }));
    ic.push(et('div', 'kIs', ...c));
    if (modulMu && kart.yuz && o.cephe[kart.yuz] !== undefined) { // dokunulan cepheye doğrudan ürün
      const { i, yuz: y } = kart;
      if (KAPI_DOLGU.includes(o.cephe[y])) ic.push(kapiAyar(o.kapi?.[y], (y === 'arka' && o.cati === 'tek' ? o.h2 : o.h1) - 0.2, (v) => { mi = i; degisti(() => { const m = i ? spec.ekler[i - 1] : spec; m.kapi = { ...(m.kapi || {}), [y]: v }; }); kartAc({ tur: 'modul', i, yuz: y }); }));
      ic.push(et('span', 'etiket', `${YUZ[y]} cepheye ürün koy`), ...cepheUrunleri(o, y).map(([, L]) => et('div', 'kIs kUrun', ...L.map(([k, ad]) => dugme(k === 'bos' ? 'Boş bırak' : ad, o.cephe[y] === k, () => { tekil = {}; cepheKoy(i, y, k); kartAc({ tur: 'modul', i, yuz: y }); })))));
    }
    if (modulMu && kartPanel === 'sistem') ic.push(et('div', 'kIs', ...SISTEM_TIP.map((k) => dugme(SISTEMLER[k].ad, false, () => { const { i } = kart; kartPanel = null; kart.yuz = null; tekil = {}; degisti(() => sistemDegis(spec, i, k)); }))));
    if (kartPanel === 'don') ic.push(donPanel(kart, spec, kartDondur, kartBirlikte, (v) => { kartBirlikte = v; kartCiz(); }));
    if (modulMu && kartPanel === 'ekle') ic.push(et('div', 'kIs', dugme('Tek modül', !kartIkili, () => { kartIkili = false; kartCiz(); }), dugme('İkili (2 modül)', kartIkili, () => { kartIkili = true; kartCiz(); })), et('div', 'kIs', ...YON_EKLE.map(([k, y]) => dugme('+ ' + y, false, () => { const n = spec.ekler.length; mi = kart.i; modulEkle(k); if (kartIkili && spec.ekler.length > n) { mi = spec.ekler.length; modulEkle(k); } if (spec.ekler.length > n) { planSec = { tur: 'modul', i: mi }; editor?.sec(planSec); kartAc({ tur: 'modul', i: mi }); } })),
      ...(o.cati === 'kose' ? [] : [['sol', 'Köşeyi sola dön'], ['sag', 'Köşeyi sağa dön']].map(([k, y]) => dugme('◣ ' + y, false, () => { const i = mi = kart.i; kartPanel = null; koseEkle(k); kartAc({ tur: 'modul', i }); })))));
  }
  el.replaceChildren(...ic); el.hidden = false; el.scrollTop = kay;
  sahneKay(innerWidth < 700 && getComputedStyle(el).position !== 'fixed' ? el.offsetHeight * 0.55 : 0);
}
function kartDondur(derece, son) {
  const s = editor.sabitle(spec), kay = ogeDondur(s, kart, derece, kartBirlikte), hatali = kart.tur === 'modul' && ustUste(s);
  if (!son) { kartGolge(s, kay, hatali); return; }
  kartGolge(null);
  if (hatali) { bildir('Bu açıda başka bir modülle çakışıyor.'); kartCiz(); return; }
  yerindeDegis(s, kay);
}
function yerindeDegis(s, kay) { // yeni yerleşimi yazar, kamera yerinde kalır (ana modül kayınca dünya da kayar)
  const g = gorunum, b = { fov: kam.fov, poz: kam.position.clone(), hedef: orb.target.clone() };
  degisti(() => { spec = s; });
  for (const v of [b.poz, b.hedef]) { v.x -= kay[0]; v.z -= kay[1]; }
  tween = null; gorunum = g; uygula(b); kirli = true;
}
function ogeSil({ tur, i }) {
  const n = structuredClone(spec);
  if (tur === 'modul') {
    modulCikar(n, i);
  } else n[{ bina: 'binalar', duvar: 'duvarlar', obje: 'objeler' }[tur]].splice(i, 1);
  if (yalnizMi(n) && !n.duvarlar.length) n.bos = true;
  kartKapat(); planSec = null; mi = 0; tekil = {}; editor?.sec(null);
  degisti(() => { spec = n; }); bildir('Silindi', 5000, true);
}
{ // karttaki Taşı açıkken: öğe yerde sürüklenir, bırakınca planın yakalama kurallarıyla oturur
  const golgeK = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffedd7', transparent: true, opacity: 0.35, depthTest: false }));
  golgeK.visible = false; golgeK.renderOrder = 10; sahne.add(golgeK);
  const yer = (e, y) => { const o = isinAl(e), t = (y - o.origin.y) / o.direction.y; return t > 0 && t < 400 ? o.at(t, new THREE.Vector3()) : null; };
  const koy = (s) => {
    const Y0 = spec.zeminY || 0, { tur, i } = kart;
    if (tur === 'duvar') { const w = s.duvarlar[i]; golgeK.scale.set(duvarBoy(w), w.h, w.k); golgeK.position.set((w.x1 + w.x2) / 2, w.h / 2, (w.z1 + w.z2) / 2); golgeK.rotation.y = -Math.atan2(w.z2 - w.z1, w.x2 - w.x1); return; }
    if (tur === 'obje') { const o = s.objeler[i], b = objeBilgi(o); golgeK.scale.set(b.en, 0.6, b.derinlik); golgeK.position.set(o.x, 0.3, o.z); golgeK.rotation.y = (o.aci * Math.PI) / 180; return; }
    const m = tur === 'bina' ? s.binalar[i] : moduller(s)[i], h = tur === 'bina' ? m.h : Math.max(m.h1, m.h2);
    golgeK.scale.set(m.en, h, m.derinlik); golgeK.position.set(m.x + m.en / 2, (tur === 'bina' ? 0 : Y0) + h / 2, m.z + m.derinlik / 2); golgeK.rotation.y = ((m.aci || 0) * Math.PI) / 180;
  };
  kartGolge = (s, kay, hatali) => {
    golgeK.visible = !!s; kirli = true; if (!s) return;
    koy(s); golgeK.position.x += kay[0]; golgeK.position.z += kay[1]; golgeK.material.color.set(hatali ? '#e0452a' : '#ffedd7');
  };
  let sr = null;
  const bitir = () => { sr = null; golgeK.visible = false; kirli = true; };
  sahneEl.addEventListener('pointerdown', (e) => {
    if (!kartTasi || !kart || e.target !== tuval || !e.isPrimary) { if (sr) bitir(); return; }
    const a = altindaki(e); if (!a || a.tur !== kart.tur || a.i !== kart.i) return;
    const y = Math.min(isinAl(e).at(a.t, new THREE.Vector3()).y, kam.position.y - 0.4), p = yer(e, y); if (!p) return;
    e.stopPropagation(); e.preventDefault(); tween = null; orb.autoRotate = false;
    sr = { id: e.pointerId, y, p, s0: editor.sabitle(spec), r: null };
  }, true);
  addEventListener('pointermove', (e) => {
    if (!sr || e.pointerId !== sr.id) return;
    const p = yer(e, sr.y); if (!p) return;
    const s = structuredClone(sr.s0), dx = p.x - sr.p.x, dz = p.z - sr.p.z;
    sr.r = editor.tasiDene({ tur: kart.tur, i: kart.i }, s, dx, dz);
    // ana modül (0,0)'da durur ve dünya kayar: gölge ekranda yine parmağın altında görünsün
    kartGolge(sr.r.s, sr.r.kay, sr.r.hatali);
  });
  addEventListener('pointerup', (e) => {
    if (!sr || e.pointerId !== sr.id) return;
    const r = sr.r; bitir(); if (!r) return;
    if (r.hatali) { bildir('Modüller üst üste binemez; eski yerine döndü.'); return; }
    yerindeDegis(r.s, r.kay);
  });
  addEventListener('pointercancel', () => { if (sr) bitir(); });
}

let bT;
function bildir(t, sure = 3500, geri) { const b = $('#bildirim'); b.textContent = t; if (geri) b.append(' ', dugme('Geri al', false, () => { b.hidden = true; geriAl(); })); b.hidden = false; clearTimeout(bT); bT = setTimeout(() => (b.hidden = true), sure); }

// ---------- görüntü alma ----------
function durumlu(fn) {
  const y = { poz: kam.position.clone(), fov: kam.fov, as: kam.aspect, q: kam.quaternion.clone(), pr: R.getPixelRatio(), b: R.getSize(new THREE.Vector2()), o: model.olcu.visible };
  const geri = () => {
    R.setPixelRatio(y.pr); R.setSize(y.b.x, y.b.y); model.olcu.visible = y.o;
    kam.position.copy(y.poz); kam.quaternion.copy(y.q); kam.fov = y.fov; kam.aspect = y.as; kam.updateProjectionMatrix(); kirli = true;
  };
  try { const s = fn(); if (s?.then) return s.finally(geri); geri(); return s; } catch (e) { geri(); throw e; }
}
function kopyaTuval(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function modelGorseli(...a) { // teklif görselleri her zaman tam model ve gerçek renkte; beyaz maket ve kesit yalnız ekranda
  if (!maket && !kesit) return modelGorseliAl(...a);
  const m = maket, k = kesit; maket = false; kesit = null; maketUygula(); kesitUygula();
  try { return modelGorseliAl(...a); } finally { maket = m; kesit = k; maketUygula(); kesitUygula(); }
}
function modelGorseliAl(w = 1100, h = 720, q = 0.78) {
  return durumlu(() => {
    const t0 = orb.target.clone();
    R.setPixelRatio(1); R.setSize(w, h, false); kam.aspect = w / h;
    model.olcu.visible = true;
    uygula(bakis('3d', w / h)); hat.tam(24);
    const c = kopyaTuval(w, h); c.getContext('2d').drawImage(tuval, 0, 0, w, h);
    orb.target.copy(t0);
    return c.toDataURL('image/jpeg', q);
  });
}

// ---------- fotoğrafa yerleştirme ----------
const gorselYukle = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Fotoğraf açılamadı')); i.src = src; });
async function fotoAc(dosya) {
  const u = URL.createObjectURL(dosya);
  try {
    const i = await gorselYukle(u);
    const o = Math.min(1, Math.min(telefon ? 2000 : 2800, R.capabilities.maxTextureSize) / Math.max(i.naturalWidth, i.naturalHeight));
    const c = kopyaTuval(Math.round(i.naturalWidth * o), Math.round(i.naturalHeight * o));
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    fotoMod(c);
  } catch (e) { bildir(e.message); } finally { URL.revokeObjectURL(u); }
}
function fotoMod(c, eski) {
  const oran = c.width / c.height;
  fotoBirak();
  const an = eski?.an || fotoAnaliz(c), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  foto = { c, oran, an, tex, firca: eski?.firca || firca(c, $('#onplan')) };
  hat.fotoKur(foto);
  if (!eski) { $('#gunes').value = an.yon; $('#gunesY').value = 46; $('#isik').value = 100; $('#ton').value = 0; }
  $('#onplan').hidden = false;
  sahneEl.classList.add('fotoda');
  sahne.background = null; sahne.fog = null; zemin.visible = false; golge.visible = true; orb.enabled = false; tween = null;
  // başlangıç: telefonla çekilmiş gibi göz hizası (1,6 m), ufuk biraz yukarıda, yapı önden çapraz ve alt yarıda
  const kp = kapsam(spec), fov = THREE.MathUtils.degToRad(oran < 1 ? 62 : 48), t = Math.tan(fov / 2), uf = 0.42, kh = 1.6;
  const pit = Math.atan((uf - 0.5) * 2 * t), yuk = pit + Math.atan((1 - 2 * 0.7) * t);
  const uz = Math.max(kh / Math.tan(-yuk), Math.max(kp.W, kp.D) * 1.15 + 2), a0 = 0.38;
  const cx = (kp.x0 + kp.x1) / 2, cz = (kp.z0 + kp.z1) / 2;
  foto.kam = [cx - uz * Math.sin(a0), kh, cz - uz * Math.cos(a0), a0, pit, fov];
  foto.kose = tabanNokta().map((p) => kameraYansit(foto.kam, p, oran));
  if (eski) { foto.kam = eski.kam; foto.kose = eski.kose; }
  sonFoto = foto; $('#baslik').hidden = true;
  fotoArac(eski?.arac || 'yer'); kur(); boyut(); yerKaydirici();
  if (!eski) adimGit(2);
}
function fotoBirak() { if (!foto) return; foto.tex.dispose(); foto.ortam?.rt.dispose(); sahne.environment = studyoOrtam.texture; }
const tabanNokta = () => { const k = kapsam(spec); return [[k.x0, 0, k.z0], [k.x1, 0, k.z0], [k.x1, 0, k.z1], [k.x0, 0, k.z1]]; };
function kameraUygula() {
  const [x, y, z, yaw, pit, fov] = foto.kam;
  kam.position.set(x, y, z); kam.fov = THREE.MathUtils.radToDeg(fov);
  kam.lookAt(x + Math.sin(yaw) * Math.cos(pit), y + Math.sin(pit), z + Math.cos(yaw) * Math.cos(pit));
  kam.updateProjectionMatrix(); gunesKur(); kirli = true;
  ufukCiz();
}
// kolay yerleştirme: kamera parametreleri üzerinde doğrudan işlemler (model sabit, kamera ters yönde hareket eder)
const ufukV = () => { const [, , , , pit, fov] = foto.kam; return 0.5 + Math.tan(pit) / (2 * Math.tan(fov / 2)); };
function zeminNokta(u, v) {
  const [x, y, z, a, b, fov] = foto.kam, t = Math.tan(fov / 2), sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b);
  const su = (2 * u - 1) * t * foto.oran, sv = (1 - 2 * v) * t;
  const d = [sa * cb - ca * su - sa * sb * sv, sb + cb * sv, ca * cb + sa * su - ca * sb * sv];
  if (d[1] > -0.02) d[1] = -0.02; // ufkun üstü: çok uzak bir zemin noktası say
  const k = -y / d[1];
  return [x + d[0] * k, z + d[2] * k];
}
const yerMerkez = () => { const k = kapsam(spec); return [(k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2]; };
function yerDondur(dt) {
  const [cx, cz] = yerMerkez(), p = foto.kam, c = Math.cos(-dt), s = Math.sin(-dt), dx = p[0] - cx, dz = p[2] - cz;
  p[0] = cx + dx * c + dz * s; p[2] = cz - dx * s + dz * c; p[3] -= dt;
}
function yerOlcek(o) { // kamera yüksekliği o katına; merkez görüntüde yerinde kalır
  const p = foto.kam, y = Math.min(12, Math.max(0.4, p[1] * o)), r = y / p[1], [cx, cz] = yerMerkez();
  p[0] = cx + (p[0] - cx) * r; p[2] = cz + (p[2] - cz) * r; p[1] = y;
}
function yerLens(fov) { const v = ufukV(), p = foto.kam; p[5] = fov; p[4] = Math.atan((v - 0.5) * 2 * Math.tan(fov / 2)); }
function yerUfuk(v) { const p = foto.kam; p[4] = Math.atan((Math.min(0.97, Math.max(0.03, v)) - 0.5) * 2 * Math.tan(p[5] / 2)); }
function yerGuncelle() { foto.kose = tabanNokta().map((q) => kameraYansit(foto.kam, q, foto.oran)); kameraUygula(); koseCiz(); yerKaydirici(); }
let donSon = 0;
function yerKaydirici() {
  if (!foto) return;
  $('#yerBoy').value = Math.round(Math.log(foto.kam[1] / 1.6) * -100);
  $('#yerLens').value = Math.round(THREE.MathUtils.radToDeg(foto.kam[5]));
}
function ufukCiz() {
  const e = $('#ufuk'); if (!foto) return;
  const kb = tuvalKutu(), v = ufukV();
  e.hidden = arac !== 'yer' || v < 0 || v > 1;
  e.style.cssText = `left:${kb.x}px;width:${kb.w}px;top:${kb.y + v * kb.h}px`;
}
function fotoCoz() {
  if (arac !== 'kose') { kameraUygula(); return; }
  const r = kameraCoz(tabanNokta(), foto.kose, foto.oran, foto.kam);
  foto.kam = r.p;
  kameraUygula();
  foto.ipucu = r.hata > 0.02
    ? `Köşeler ${olcuYazi()} ölçüsüne tam oturmuyor. Noktaları düzeltin ya da yönü çevirin.`
    : 'Dört noktayı zeminin köşelerine sürükleyin. Turuncular ön cephe.';
  ipucuYaz();
}
let arac = 'kose';
function ipucuYaz() { $('#fotoIpucu').textContent = { yer: 'Kesikli çizgiyi fotoğraftaki göz hizasına (ufka) getirin. Sonra yapıyı parmağınızla sürükleyin, iki parmakla döndürün ya da büyütün.', kose: foto.ipucu || 'Dört noktayı zeminin köşelerine sürükleyin. Turuncular ön cephe.', maske: foto.firca.sil ? 'Fazla boyanan yeri silin.' : 'Yapının önünde kalacak nesneyi boyayın: korkuluk, ağaç, araba.', isik: 'Gölgeler fotoğraftakilerle aynı yöne düşsün.' }[arac]; }
function fotoArac(a) {
  arac = a;
  foto.arac = a;
  for (const [k, q] of [['yer', '#aracYer'], ['kose', '#aracKose'], ['maske', '#aracMaske'], ['isik', '#aracIsik']]) { $(q).hidden = k !== a; $(`[data-is=${{ yer: 'fotoYer', kose: 'fotoKose', maske: 'fotoMaske', isik: 'fotoIsik' }[k]}]`).setAttribute('aria-pressed', k === a); }
  $('#koseler').hidden = a !== 'kose'; $('#koseCizgi').toggleAttribute('hidden', a !== 'kose' && a !== 'yer');
  if (a === 'kose' || a === 'yer') { foto.kose = tabanNokta().map((q) => kameraYansit(foto.kam, q, foto.oran)); koseCiz(); }
  $('#onplan').classList.toggle('boya', a === 'maske'); $('#onplan').classList.toggle('yer', a === 'yer'); $('#imlec').hidden = true; ufukCiz();
  const f = foto.firca; if (f.goster !== (a === 'maske')) { f.goster = a === 'maske'; if (f.boyali) f.yaz(); }
  fircaDugme(); ipucuYaz();
}
function fircaDugme() {
  const f = foto.firca, b = (k, v) => $(`[data-is=${k}]`).setAttribute('aria-pressed', v);
  b('maskeBoya', !f.sil); b('maskeSil', f.sil); b('maskeAkilli', f.akilli); $('[data-is=maskeGeri]').disabled = !f.geri;
}
{ // ön plan boyama (fare, kalem, dokunma)
  const o = $('#onplan'), im = $('#imlec'); let id = null;
  const yer = (e) => { const b = o.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * o.width, ((e.clientY - b.top) / b.height) * o.height]; };
  const halka = (e) => { const b = o.getBoundingClientRect(), s = sahneEl.getBoundingClientRect(), r = foto.firca.boyut * b.width * 2; im.hidden = false; im.style.cssText = `left:${e.clientX - s.left}px;top:${e.clientY - s.top}px;width:${r}px;height:${r}px`; };
  o.onpointerdown = (e) => { if (arac !== 'maske' || id !== null) return; e.preventDefault(); id = e.pointerId; o.setPointerCapture(id); halka(e); foto.firca.basla(...yer(e)); fircaDugme(); };
  o.onpointermove = (e) => { if (arac !== 'maske' || !foto) return; halka(e); if (e.pointerId === id) for (const h of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) foto.firca.surukle(...yer(h)); };
  o.onpointerup = o.onpointercancel = (e) => { if (e.pointerId === id) id = null; if (e.pointerType !== 'mouse') im.hidden = true; };
  o.onpointerleave = () => { im.hidden = true; };
}
{ // yerleştirme: tek parmak taşır, iki parmak döndürür ve büyütür, tekerlek büyütür
  const o = $('#onplan'), P = new Map();
  const uv = (e) => { const b = o.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; };
  const iki = () => { const [a, b] = [...P.values()]; return { ac: Math.atan2(b[1] - a[1], (b[0] - a[0]) * foto.oran), uz: Math.hypot((b[0] - a[0]) * foto.oran, b[1] - a[1]) }; };
  let onceki = null;
  o.addEventListener('pointerdown', (e) => { if (arac !== 'yer' || !foto) return; e.preventDefault(); o.setPointerCapture(e.pointerId); P.set(e.pointerId, uv(e)); onceki = P.size === 2 ? iki() : null; });
  o.addEventListener('pointermove', (e) => {
    if (arac !== 'yer' || !P.has(e.pointerId)) return;
    const eski = P.get(e.pointerId), yeni = uv(e); P.set(e.pointerId, yeni);
    if (P.size === 1) {
      const a = zeminNokta(...eski), b = zeminNokta(...yeni);
      // ufka yakın noktada bir piksel çok metre eder: adım başına hareketi ve uzaklığı sınırla
      const k = kapsam(spec), lim = Math.max(0.25, Math.max(k.W, k.D) * 0.08);
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz); if (l > lim) { dx *= lim / l; dz *= lim / l; }
      const [cx, cz] = yerMerkez(), nx = foto.kam[0] - dx, nz = foto.kam[2] - dz;
      if (Math.hypot(nx - cx, nz - cz) < 90) { foto.kam[0] = nx; foto.kam[2] = nz; }
    } else if (P.size === 2 && onceki) {
      const s = iki(); let da = s.ac - onceki.ac; da = Math.atan2(Math.sin(da), Math.cos(da));
      yerDondur(-da); if (s.uz > 0.02 && onceki.uz > 0.02) yerOlcek(onceki.uz / s.uz); onceki = s;
    }
    yerGuncelle();
  });
  const bit = (e) => { P.delete(e.pointerId); onceki = P.size === 2 ? iki() : null; };
  o.addEventListener('pointerup', bit); o.addEventListener('pointercancel', bit);
  o.addEventListener('wheel', (e) => { if (arac !== 'yer' || !foto) return; e.preventDefault(); yerOlcek(Math.exp(e.deltaY * 0.0012)); yerGuncelle(); }, { passive: false });
  // ufuk çizgisi
  const u = $('#ufuk');
  u.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); u.setPointerCapture(e.pointerId);
    u.onpointermove = (h) => { const b = tuval.getBoundingClientRect(); yerUfuk((h.clientY - b.top) / b.height); yerGuncelle(); };
    u.onpointerup = u.onpointercancel = () => { u.onpointermove = null; };
  });
  $('#yerDon').oninput = (e) => { const v = +e.target.value; yerDondur(THREE.MathUtils.degToRad(v - donSon)); donSon = v; yerGuncelle(); };
  $('#yerDon').onchange = (e) => { e.target.value = 0; donSon = 0; };
  $('#yerBoy').oninput = (e) => { const y = 1.6 * Math.exp(-e.target.value / 100); yerOlcek(y / foto.kam[1]); yerGuncelle(); };
  $('#yerLens').oninput = (e) => { yerLens(THREE.MathUtils.degToRad(+e.target.value)); yerGuncelle(); };
}
const tuvalKutu = () => { const s = sahneEl.getBoundingClientRect(), t = tuval.getBoundingClientRect(); return { x: t.left - s.left, y: t.top - s.top, w: t.width, h: t.height }; };
function koseCiz() {
  const kb = tuvalKutu(), P = foto.kose.map(([x, y]) => [kb.x + x * kb.w, kb.y + y * kb.h]);
  P.push([P.reduce((a, p) => a + p[0], 0) / 4, P.reduce((a, p) => a + p[1], 0) / 4]);
  $('#koseCizgi polygon').setAttribute('points', P.slice(0, 4).map((p) => p.join(',')).join(' '));
  const el = $('#koseler');
  if (!el.children.length) for (let i = 0; i < 5; i++) {
    const n = document.createElement('i'); n.className = i === 4 ? 'orta' : i < 2 ? 'on' : '';
    n.onpointerdown = (e) => {
      n.setPointerCapture(e.pointerId); e.preventDefault();
      let sx = e.clientX, sy = e.clientY;
      n.onpointermove = (h) => {
        const b = tuvalKutu(), dx = (h.clientX - sx) / b.w, dy = (h.clientY - sy) / b.h; sx = h.clientX; sy = h.clientY;
        foto.kose.forEach((k, j) => { if (i === 4 || i === j) { k[0] += dx; k[1] += dy; } });
        fotoCoz(); koseCiz();
      };
      n.onpointerup = n.onpointercancel = () => { n.onpointermove = null; };
    };
    el.append(n);
  }
  P.forEach((p, i) => { el.children[i].style.left = p[0] + 'px'; el.children[i].style.top = p[1] + 'px'; });
}
function fotoCik() {
  fotoBirak(); foto = null; hat.fotoKur(null); $('#onplan').hidden = true; $('#imlec').hidden = true; sahneEl.classList.remove('fotoda');
  sahne.background = sis.color.clone(); sahne.fog = sis; zemin.visible = true; golge.visible = false; orb.enabled = true;
  $('#koseler').hidden = true; $('#koseCizgi').toggleAttribute('hidden', true); $('#ufuk').hidden = true; $('#onplan').classList.remove('yer'); $('#baslik').hidden = false;
  kur(); boyut(); git('3d', true);
}
async function fotoRender() {
  if (kayitta) return;
  const { c, firca: f } = foto, dg = $('[data-is=fotoAl]'), w = c.width, h = c.height;
  const cikti = kopyaTuval(w, h), x = cikti.getContext('2d');
  f.goster = false; if (f.boyali) f.yaz();
  kayitta = true; dg.disabled = true;
  const buyuk = R.capabilities.maxTextureSize >= 8192 && !(navigator.deviceMemory < 4);
  const golgeBoy = (n) => { gunes.shadow.mapSize.set(n, n); gunes.shadow.map?.dispose(); gunes.shadow.map = null; };
  try {
    fotoOrtam();
    if (buyuk) golgeBoy(4096);
    await durumlu(async () => {
      R.setPixelRatio(1); R.setSize(w, h, false);
      const n = telefon ? 32 : 64; // her örnek piksel içinde kayar: 2x üst örneklemeden daha temiz kenar, aynı bellek
      for (let i = 0; i < n; i++) { hat.ornek(i); if (i % 8 === 7) { dg.textContent = `%${Math.round(((i + 1) / n) * 100)}`; await new Promise(requestAnimationFrame); } }
      hat.goster(); x.drawImage(tuval, 0, 0, w, h);
    });
    if (f.boyali) x.drawImage($('#onplan'), 0, 0);
  } finally { if (buyuk) golgeBoy(2048); kayitta = false; dg.disabled = false; dg.textContent = 'Render al'; }
  sonRender = { once: c, sonra: cikti, kucuk: kucult(cikti, 1000, 0.74), imza: imza() };
  adimGit(3);
}
async function renderAc() {
  const { once: c, sonra: cikti, kucuk } = sonRender;
  if (!cikti) { sonucGoster(await (await fetch(kucuk)).blob(), 'render.jpg', 'Yerinde görünüm', `<img alt="Fotoğrafa yerleştirilmiş tasarım" src="${kucuk}">`); return; }
  const w = c.width, h = c.height;
  const blob = (k, q) => new Promise((r) => k.toBlob(r, 'image/jpeg', q)), [b, o] = [await blob(cikti, 0.93), await blob(c, 0.85)];
  sonucGoster(b, 'render.jpg', 'Yerinde görünüm', `<div class="kiyas" style="aspect-ratio:${w}/${h};max-width:calc(52dvh*${(w / h).toFixed(4)})"><img alt="Fotoğrafa yerleştirilmiş tasarım" src="${URL.createObjectURL(b)}"><img class="once" alt="Fotoğrafın ilk hali" src="${URL.createObjectURL(o)}"><span>Önce</span><span>Sonra</span><i></i><input type="range" min="0" max="100" value="50" aria-label="Önce ve sonra karşılaştırması"></div>`);
  $('.kiyas input').oninput = (e) => e.target.parentNode.style.setProperty('--k', e.target.value + '%');
}
function kucult(c, en, q) { const o = Math.min(1, en / Math.max(c.width, c.height)), k = kopyaTuval(Math.round(c.width * o), Math.round(c.height * o)); k.getContext('2d').drawImage(c, 0, 0, k.width, k.height); return k.toDataURL('image/jpeg', q); }

// ---------- video ----------
// Senaryo tasarımdan kurulur: açılış → kamera turu → her ürünün çalışması tek tek → (varsa) gece + LED → iç görünüm
// → (varsa) fotoğrafta önce/sonra → kapanış. Destekleyen cihazda kare kare çizilip WebCodecs ile MP4'e yazılır:
// telefon yavaş olsa da video akıcı çıkar. Desteklemeyende eski yöntem (MediaRecorder, gerçek zamanlı) kullanılır.
let iptal = false;
const FPS = 30;
const URUN_YAZI = {
  tavan: () => spec.ortu === 'lamel' ? ['Bioklimatik lameller', 'Lameller dönerek açılır, güneşi ve havayı ayarlar'] : spec.ortu === 'camSurme' ? ['Açılır cam tavan', 'Tavan camları kayarak açılır'] : ['Tavan', 'Tavan açılır ve kapanır'],
  tavanZip: () => ['Tavan zip perdesi', 'Tavanın altında perde açılır, gölge verir'],
  giyotin: () => ['Giyotin cam', 'Cam paneller dikey olarak açılıp kapanır'],
  surme: () => ['Sürme cam', 'Kanatlar raylar üzerinde yana kayar'],
  katlanir: () => ['Katlanır cam', 'Kanatlar katlanarak bir yana toplanır'],
  kapi: () => ['Kapı ve pencere', 'Kanatlar içeri doğru açılır'],
  zip: () => ['Zip perde', 'Perde yanlardan kilitli olarak iner ve toplanır'],
};
const URUN_SIRA = ['tavan', 'tavanZip', 'giyotin', 'surme', 'katlanir', 'kapi', 'zip'];
function videoSenaryo(canli = false) {
  const L = [], ekle = (ad, sure, ek = {}) => L.push({ ad, sure, ...ek });
  ekle('acilis', 3);
  ekle('tur', 8.8);
  for (const k of URUN_SIRA) if (model.anim[k]?.length) ekle('urun', 4.6, { k });
  if (spec.isik !== 'yok') ekle('gece', 5);
  ekle('ic', 3.6);
  if (!canli && gecerli()?.sonra) ekle('foto', 4);
  ekle('kapanis', 3);
  let t = 0; for (const x of L) { x.bas = t; t += x.sure; }
  return { L, top: t };
}
// kendi filmi: kaydedilen sahneler sırayla + kapanış kartı
function filmSenaryo() {
  const L = [], F = spec.film || []; let t = 0;
  F.forEach((f, i) => {
    const sonra = f.kam === 'suzul' ? F[i + 1] : null, once = i > 0 && F[i - 1].kam === 'suzul';
    L.push({ ad: 'sahne', f, sonra, girisYok: once, cikisYok: !!sonra, bas: t, sure: f.sure }); t += f.sure;
  });
  L.push({ ad: 'kapanis', bas: t, sure: 3 }); t += 3;
  return { L, top: t };
}
const filmSuresi = () => Math.round((spec.film || []).reduce((t, f) => t + f.sure, 3));
function filmBakis(f, oran, u = null) { // u: 0–1 sahne içi ilerleme
  const hed = new THREE.Vector3(...f.h), v = new THREE.Vector3(...f.p).sub(hed), kp = kapsam(spec);
  const iceride = f.p[0] > kp.x0 && f.p[0] < kp.x1 && f.p[2] > kp.z0 && f.p[2] < kp.z1 && f.p[1] < (spec.zeminY || 0) + kp.H;
  let fov = f.fov; const dar = f.o / oran;
  if (dar > 1.02) { // geniş ekranda kaydedilen bakış dik videoya taşınır: dışarıda geri çekilir, içeride açı genişler
    if (iceride) fov = Math.min(84, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * dar)));
    else v.multiplyScalar(Math.min(2.6, dar * 0.92 + 0.08));
  }
  if (u != null) {
    const a = { sag: 1, sol: -1 }[f.kam], y = new THREE.Vector3(0, 1, 0);
    if (a) { if (iceride) { v.applyAxisAngle(y, (u - 0.5) * 0.5 * -a); hed.copy(new THREE.Vector3(...f.p)).sub(v); } else v.applyAxisAngle(y, (u - 0.5) * 0.44 * a); }
    if (f.kam === 'yaklas') v.multiplyScalar(1.06 - 0.22 * u); else if (f.kam === 'uzaklas') v.multiplyScalar(0.86 + 0.22 * u);
  }
  return { fov, hedef: hed, poz: hed.clone().add(v) };
}
function filmAcik(f, u) { // u: sahne içi saniye; hareket sahnenin ortasında oynar
  const [k, y] = (f.hrk || '').split(':');
  for (const a in acik) {
    let v = f.acik[a] || 0;
    if (a === k) { const S = f.sure; v = y === 'ac' ? yum(0.4, S - 0.6, u) : y === 'kapat' ? 1 - yum(0.4, S - 0.6, u) : yum(0.3, S * 0.45, u) - yum(S * 0.55, S - 0.3, u); } else v = yumusak(v);
    model.anim[a].forEach((g) => g(v));
  }
}
const videoSuresi = () => Math.round(videoSenaryo().top);
const yum = (a, b, t) => yumusak(Math.min(1, Math.max(0, (t - a) / (b - a))));
// kamera: model çevresinde a açısında; bina ya da duvar arkadaysa arka yarıda drone gibi çatının üstünden geçer
function turBakis(a, oran, yukari = 0) {
  const b = bakis('3d', oran), v = b.poz.clone().sub(b.hedef);
  let r = v.length(), egim = Math.asin(v.y / r);
  const h = new THREE.Vector3(v.x, 0, v.z).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
  const engel = spec.montaj === 'duvar' || (spec.binalar?.length || 0) > 0;
  const arka = engel ? yumusak(Math.min(1, Math.max(0, (h.z + 0.15) / 0.75))) : 0; // +z = arka: oraya hiç gitmeyen açılar kullanılır, yine de güvence
  const kp = kapsam(spec), yuk = Math.max(kp.H, ...(spec.binalar || []).map((x) => x.h || 0));
  // arka tarafta neredeyse tepeden bakar: bina ya da duvar yapıyı örtmez
  egim += (1.42 - egim) * arka; egim += (1.0 - egim) * yukari * (1 - arka);
  r = Math.max(r * (1 + 0.15 * arka), (yuk + 3) * arka);
  b.poz.copy(b.hedef).add(h.multiplyScalar(Math.cos(egim) * r)).add(new THREE.Vector3(0, Math.sin(egim) * r, 0));
  return b;
}
// bina ya da duvar varken 360 tur yerine önden, binaya girmeyen farklı açılardan çekimler
// [yatay açı (°, 0 = tam ön), yükseklik açısı (°), uzaklık katı, çekim boyunca yatay kayma (°), yakınlaşma]
const ACILAR = [[-38, 16, 1.0, 10, 0], [0, 7, 0.88, 0, 0.12], [42, 22, 1.05, -10, 0], [-8, 58, 1.15, 12, 0], [-75, 12, 0.95, 8, 0], [75, 12, 0.95, -8, 0], [20, 34, 0.75, -6, 0.1]];
function aciBakis(azDer, egDer, k, oran) {
  const b = bakis('3d', oran), r = b.poz.distanceTo(b.hedef) * k, az = (azDer * Math.PI) / 180, e = (egDer * Math.PI) / 180;
  b.poz.set(b.hedef.x + Math.sin(az) * Math.cos(e) * r, b.hedef.y + Math.sin(e) * r, b.hedef.z - Math.cos(az) * Math.cos(e) * r);
  return b;
}
function aciGorunur(b) { // kamera ile yapı arasında bina var mı
  const hed = [b.hedef.clone(), b.hedef.clone().add(new THREE.Vector3(0, kapsam(spec).H * 0.4, 0))];
  for (const h of hed) {
    const yon = h.clone().sub(b.poz), d = yon.length(), isn = new THREE.Ray(b.poz.clone(), yon.normalize());
    for (const x of spec.binalar || []) {
      const k = new THREE.Box3(new THREE.Vector3(x.x, 0, x.z), new THREE.Vector3(x.x + x.en, x.h, x.z + x.derinlik));
      if (k.containsPoint(b.poz)) return false;
      const p = isn.intersectBox(k, new THREE.Vector3()); if (p && p.distanceTo(b.poz) < d - 0.3) return false;
    }
  }
  return true;
}
function cekimler(oran) { const L = ACILAR.filter(([a, e, k, kay]) => aciGorunur(aciBakis(a, e, k, oran)) && aciGorunur(aciBakis(a + kay, e, k, oran))); return (L.length >= 2 ? L : ACILAR.slice(0, 4)).slice(0, 4); }
const engelVar = () => spec.montaj === 'duvar' || (spec.binalar?.length || 0) > 0;
function animAyarla(k, v) { for (const a in acik) model.anim[a].forEach((f) => f(a === k ? v : 0)); }
function geceAyarla(v, g = v) { if (isikAcik !== v || geceMod !== g) { isikAcik = v; geceMod = g; isikUygula(); } }
/** Bir sunum sahnesini modele ve kameraya uygular (video ve canlı sunum ortak); ekran yazılarını döndürür. */
function sahneUygula(sc, u, oran, cek) {
  let alt1 = '', alt2 = '', kesme = 0;
  if (sc.ad === 'sahne') {
    const { f, sonra } = sc, o = Math.min(1, u / sc.sure); geceAyarla(!!f.gece && spec.isik !== 'yok', !!f.gece); model.olcu.visible = false; filmAcik(f, u);
    let b = filmBakis(f, oran, sonra ? 0 : o);
    if (sonra) { const c = filmBakis(sonra, oran, 0), e = yumusak(o); b = { fov: b.fov + (c.fov - b.fov) * e, hedef: b.hedef.lerp(c.hedef, e), poz: b.poz.lerp(c.poz, e) }; }
    uygula(b); return { alt1: f.ad, alt2, kesme };
  }
  if (sc.ad === 'gece') { // ışık gösterisi: karanlık → yavaşça yan → söndür → yak
    const t = u, sr = sc.sure, kapali = t < 0.5 || (t > sr * 0.62 && t < sr * 0.62 + 0.35);
    geceAyarla(!kapali, true); dimKat = kapali ? 1 : t < 1.6 ? Math.max(0.1, (t - 0.5) / 1.1) : 1; isikUygula();
  } else { if (dimKat !== 1) { dimKat = 1; isikUygula(); } geceAyarla(false); }
  model.olcu.visible = sc.ad === 'acilis';
  if (sc.ad === 'acilis') { animAyarla(null, 0); uygula(turBakis(-0.55 + u * 0.05, oran)); alt1 = `${baslikYazi()} ${olcuYazi()}`; alt2 = urunYazi(); }
  else if (sc.ad === 'tur') {
    animAyarla(null, 0);
    if (!cek.length) { uygula(turBakis(-0.4 + (u / sc.sure) * Math.PI * 2, oran)); alt1 = '360° tur'; }
    else {
      const n = cek.length, len = sc.sure / n, i = Math.min(n - 1, Math.floor(u / len)), d0 = u - i * len, d1 = (i + 1) * len - u, v = Math.min(1, d0 / len), [a, e, k, kay, yak] = cek[i];
      uygula(aciBakis(a + kay * v, e, k * (1 - yak * v), oran)); alt1 = 'Farklı açılardan';
      kesme = i > 0 && d0 < 0.22 ? 1 - d0 / 0.22 : i < n - 1 && d1 < 0.22 ? 1 - d1 / 0.22 : 0; // çekimler arası kısa karartma
    }
  } else if (sc.ad === 'urun') {
    const v = yum(0.5, 2.0, u) - yum(3.0, 4.3, u); animAyarla(sc.k, v);
    const yuk = sc.k === 'tavan' || sc.k === 'tavanZip' ? 0.35 : 0;
    uygula(turBakis(-0.5 + u * 0.06, oran, yuk)); [alt1, alt2] = URUN_YAZI[sc.k]();
  } else if (sc.ad === 'gece') {
    const k0 = URUN_SIRA.find((k) => model.anim[k]?.length && k !== 'zip'); animAyarla(k0 || null, k0 ? 0.6 : 0);
    uygula(turBakis(0.35 - u * 0.12, oran)); alt1 = 'Gece · LED aydınlatma'; alt2 = ISIKLAR[spec.isik];
  } else if (sc.ad === 'ic') {
    animAyarla(URUN_SIRA.find((k) => model.anim[k]?.length && k !== 'zip') || null, 1);
    const ic = bakis('ic', oran), d = (u - sc.sure / 2) * 0.22; ic.hedef.sub(ic.poz).applyAxisAngle(new THREE.Vector3(0, 1, 0), d).add(ic.poz); uygula(ic); alt1 = 'İçeriden görünüm';
  }
  return { alt1, alt2, kesme };
}
async function videoCek(dikey, film = IZLE && !!spec.film) {
  sunumBitir(); if (film && !spec.film) return;
  const w = dikey ? 720 : 1280, h = dikey ? 1280 : 720, c = kopyaTuval(w, h), x = c.getContext('2d');
  const { L, top } = film ? filmSenaryo() : videoSenaryo();
  const cek = engelVar() ? cekimler(w / h) : [];
  const kodlar = ['avc1.42001f', 'avc1.4d0028', 'avc1.640028'];
  let kod = null;
  if (window.VideoEncoder && window.VideoFrame) for (const k of kodlar) { try { if ((await VideoEncoder.isConfigSupported({ codec: k, width: w, height: h, bitrate: 6e6, framerate: FPS })).supported) { kod = k; break; } } catch {} }
  const tip = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t));
  if (!kod && (!tip || !HTMLCanvasElement.prototype.captureStream)) { bildir('Bu cihaz video kaydını desteklemiyor'); return; }
  $('#dVideo').close(); $('#dKayit').showModal(); iptal = false;
  const isik0 = isikAcik, gece0 = geceMod, t0 = orb.target.clone(), ac0 = { ...acik };
  const blob = await durumlu(async () => {
    kayitta = true; orb.autoRotate = false;
    R.setPixelRatio(1); R.setSize(w, h, false); kam.aspect = w / h;
    try {
      kare(0);
      if (kod) { // kare kare: her kare tam çizilir, süre gerçek zamandan bağımsız
        const { Muxer, ArrayBufferTarget } = await import('./vendor/mp4-muxer.mjs');
        const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h, frameRate: FPS }, fastStart: 'in-memory' });
        let hata = null;
        const enc = new VideoEncoder({ output: (ch, meta) => muxer.addVideoChunk(ch, meta), error: (e) => { hata = e; } });
        enc.configure({ codec: kod, width: w, height: h, bitrate: 6e6, framerate: FPS, avc: { format: 'avc' } });
        const n = Math.round(top * FPS);
        for (let i = 0; i < n && !iptal && !hata; i++) {
          kare(i / FPS);
          const f = new VideoFrame(c, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
          enc.encode(f, { keyFrame: i % (FPS * 2) === 0 }); f.close();
          if (i % 3 === 0) { $('#kayitCubuk').value = i / n; $('#kayitYazi').textContent = `Video hazırlanıyor · %${Math.round((i / n) * 100)}`; await new Promise(requestAnimationFrame); }
          while (enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4));
        }
        if (hata) throw hata;
        if (iptal) { enc.close(); return null; }
        await enc.flush(); enc.close(); muxer.finalize();
        return new Blob([muxer.target.buffer], { type: 'video/mp4' });
      }
      // yedek: gerçek zamanlı kayıt
      const akis = c.captureStream(FPS), rec = new MediaRecorder(akis, { mimeType: tip, videoBitsPerSecond: 5e6 }), par = [];
      rec.ondataavailable = (e) => e.data.size && par.push(e.data);
      const bitti = new Promise((r) => (rec.onstop = r));
      rec.start(500);
      const bas = performance.now();
      await new Promise((r) => { const f = () => { const t = (performance.now() - bas) / 1000; if (t >= top || iptal) return r(); kare(t); $('#kayitCubuk').value = t / top; requestAnimationFrame(f); }; f(); });
      rec.stop(); await bitti; akis.getTracks().forEach((t) => t.stop());
      return iptal ? null : new Blob(par, { type: tip.split(';')[0] });
    } finally {
      kayitta = false; orb.target.copy(t0); Object.assign(acik, ac0);
      animUygula();
      geceAyarla(isik0, gece0);
      model.olcu.visible = olcuAcik; $('#kayitYazi').textContent = 'Video hazırlanıyor';
    }
  }).finally(() => { $('#dKayit').close(); boyut(); git(gorunum, true); });
  if (!blob) return;
  const uz = blob.type.includes('mp4') ? 'mp4' : 'webm';
  sonucGoster(blob, `tasarim.${uz}`, 'Video hazır', `<video src="${URL.createObjectURL(blob)}" controls autoplay muted loop playsinline></video>`);

  function kare(t) {
    const sc = L.find((s) => t < s.bas + s.sure) || L[L.length - 1], u = t - sc.bas, oran = w / h;
    if (sc.ad === 'foto') { sonKare(u); return; }
    if (sc.ad === 'kapanis') { kapanis(u, sc.sure); return; }
    const { alt1, alt2, kesme } = sahneUygula(sc, u, oran, cek);
    hat.hizli();
    x.globalAlpha = 1; x.drawImage(tuval, 0, 0, w, h);
    // sahne geçişlerinde kısa karartma
    const kenar = Math.min(u, sc.sure - u), k = sc.bas > 0 && !sc.girisYok && u < 0.3 ? 1 - u / 0.3 : sc.bas + sc.sure < top && !sc.cikisYok && sc.sure - u < 0.3 ? 1 - kenar / 0.3 : 0;
    const kar = Math.max(k, kesme * 0.85);
    if (kar > 0) { x.fillStyle = `rgba(16,9,4,${Math.min(1, kar)})`; x.fillRect(0, 0, w, h); }
    if (alt1) yazi(alt1, alt2, Math.min(1, u / 0.5, (sc.sure - u) / 0.4));
  }
  function sonKare(t) { // önce fotoğraf, sonra render
    const ciz = (g, a) => { const o = Math.min(w / g.width, h / g.height) * (1 + t * 0.008); x.globalAlpha = a; x.drawImage(g, (w - g.width * o) / 2, (h - g.height * o) / 2, g.width * o, g.height * o); x.globalAlpha = 1; };
    x.fillStyle = '#100904'; x.fillRect(0, 0, w, h);
    ciz(sonRender.once, 1); ciz(sonRender.sonra, Math.min(1, Math.max(0, (t - 1) / 0.9)));
    yazi(t < 1.4 ? 'Bugün' : 'Tasarım yerinde', '');
  }
  function kapanis(u, sure) {
    x.fillStyle = '#100904'; x.fillRect(0, 0, w, h);
    const a = Math.min(1, u / 0.6, (sure - u + 0.6) / 0.6), f = (n, p) => `${p} ${n}px -apple-system,"Segoe UI",Roboto,sans-serif`;
    x.globalAlpha = a; x.fillStyle = '#ffedd7'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = f(dikey ? 52 : 56, 700); x.fillText(firma || baslikYazi(), w / 2, h / 2 - 40, w - 80);
    x.font = f(26, 400); x.fillStyle = '#e6d3bc'; x.fillText(`${baslikYazi()} · ${olcuYazi()}`, w / 2, h / 2 + 22, w - 80);
    x.font = f(22, 500); x.fillStyle = '#a8957f'; x.fillText('Teklifiniz için bizimle iletişime geçin', w / 2, h / 2 + 70, w - 80);
    x.textAlign = 'start'; x.globalAlpha = 1;
  }
  function yazi(a, alt, gor = 1) {
    const m = 36, f = (n, p) => `${p} ${n}px -apple-system,"Segoe UI",Roboto,sans-serif`;
    x.textBaseline = 'middle';
    if (firma) { x.font = f(24, 700); const g = x.measureText(firma).width; x.fillStyle = 'rgba(16,9,4,.86)'; x.beginPath(); x.roundRect(m, m, g + 36, 50, 10); x.fill(); x.fillStyle = '#ffedd7'; x.fillText(firma, m + 18, m + 26); }
    if (gor <= 0) return;
    x.globalAlpha = Math.max(0, gor);
    x.font = f(32, 700); let g = x.measureText(a).width; x.font = f(21, 400); g = Math.max(g, x.measureText(alt).width);
    const y = alt ? 98 : 62; x.fillStyle = 'rgba(16,9,4,.86)'; x.beginPath(); x.roundRect(m, h - m - y, Math.min(g + 40, w - 2 * m), y, 12); x.fill();
    x.fillStyle = '#ffedd7'; x.font = f(32, 700); x.fillText(a, m + 20, h - m - y + 32, w - 2 * m - 40);
    if (alt) { x.fillStyle = '#c9b49b'; x.font = f(21, 400); x.fillText(alt, m + 20, h - m - 30, w - 2 * m - 40); }
    x.globalAlpha = 1;
  }
}

// ---------- kendi filmim: kaydedilen bakışlar sıralanır, her birine hareket verilir ----------
const FILM_HRK = { tavan: 'Tavan', tavanZip: 'Tavan zipi', giyotin: 'Giyotin', surme: 'Sürme', katlanir: 'Katlanır', kapi: 'Kapı', zip: 'Zip perde' };
const filmKucukler = new Map();
let filmT = 0;
function filmKaydet(ciz = true) {
  if (spec.film && !spec.film.length) delete spec.film;
  if (DENE) deneKaydet(); else if (!spec.bos) try { localStorage.setItem('tasarim3d_son', JSON.stringify({ ...spec, musteri: '' })); } catch {}
  if (ciz) filmCiz();
}
function filmKucuk(f) { // küçük resim: sahnenin kendi açıklığı ve ışığıyla bir kez çizilir
  const k = imza() + JSON.stringify([f.p, f.h, f.fov, f.acik, f.hrk, f.gece]);
  if (!filmKucukler.has(k)) {
    const i0 = isikAcik, g0 = geceMod, [, y] = (f.hrk || '').split(':');
    try { geceAyarla(!!f.gece && spec.isik !== 'yok', !!f.gece); filmAcik(f, y === 'kapat' ? 0 : f.sure * (y === 'acKapat' ? 0.5 : 1)); filmKucukler.set(k, goruntu(filmBakis(f, 1.6), 192, 120, 0.75)); } finally {
      animUygula(); geceAyarla(i0, g0); kirli = true;
    }
    if (filmKucukler.size > 60) filmKucukler.delete(filmKucukler.keys().next().value);
  }
  return filmKucukler.get(k);
}
const filmAd = (b) => { // bakış yönünden ad önerisi
  const kp = kapsam(spec), p = b.poz, v = p.clone().sub(b.hedef).normalize();
  if (p.x > kp.x0 && p.x < kp.x1 && p.z > kp.z0 && p.z < kp.z1 && p.y < (spec.zeminY || 0) + kp.H) return 'İçeriden görünüm';
  if (v.y > 0.8) return 'Üstten görünüm';
  return Math.abs(v.x) < 0.35 ? (v.z < 0 ? 'Önden görünüm' : 'Arkadan görünüm') : Math.abs(v.z) < 0.35 ? 'Yandan görünüm' : 'Çapraz görünüm';
};
const filmSahne = (b, ek = {}) => ({ ad: filmAd(b), p: b.poz.toArray().map((v) => Math.round(v * 1000) / 1000), h: b.hedef.toArray().map((v) => Math.round(v * 1000) / 1000), fov: Math.round(b.fov * 10) / 10, o: Math.round(kam.aspect * 1000) / 1000, acik: {}, hrk: '', kam: 'sabit', gece: false, sure: 4, ...ek });
function filmEkle() {
  if (planGorunur()) { planGoster(false); bildir('3B görünümde bakışı ayarlayın, sonra ekleyin.'); return; }
  const F = spec.film || []; if (F.length >= 12) { bildir('En çok 12 sahne eklenebilir.'); return; }
  const ac = {}; for (const k in hedef) if (model.anim[k].length && hedef[k] > 0) ac[k] = hedef[k];
  spec.film = [...F, filmSahne(tween ? tween.b : { poz: kam.position, hedef: orb.target, fov: kam.fov }, { acik: ac, gece: geceMod })];
  filmKaydet(); $('#filmPanel .filmListe')?.lastElementChild?.scrollIntoView({ block: 'nearest' });
}
function filmHazir() { // başlangıç taslağı: otomatik videonun sahneleri düzenlenebilir hale gelir
  const oran = kam.aspect, L = [filmSahne(turBakis(-0.55, oran), { ad: `${baslikYazi()} ${olcuYazi()}`, kam: 'sag' })];
  for (const k of URUN_SIRA) if (model.anim[k]?.length) L.push(filmSahne(turBakis(-0.35, oran, k === 'tavan' || k === 'tavanZip' ? 0.35 : 0), { ad: URUN_YAZI[k]()[0], hrk: `${k}:acKapat`, sure: 5 }));
  if (spec.isik !== 'yok') L.push(filmSahne(turBakis(0.3, oran), { ad: 'Gece · LED aydınlatma', gece: true, kam: 'sol' }));
  L.push(filmSahne(bakis('ic', oran), { ad: 'İçeriden görünüm', kam: 'sag' }));
  spec.film = L; filmKaydet();
}
function filmPaneli(ac) {
  const p = $('#filmPanel'); if (!p.hidden && !ac) { p.hidden = true; return; }
  if (adim !== 1) adimGit(1); if (planGorunur()) planGoster(false);
  for (const k of ['#kesitPanel', '#gunesPanel', '#surumPanel']) $(k).hidden = true;
  p.hidden = false; filmCiz();
}
function filmCiz() {
  const p = $('#filmPanel'); if (p.hidden) return;
  const F = spec.film || [], ust = p.querySelector('.filmListe')?.scrollTop || 0;
  const sel = (ops, v, fn, ad) => { const s = et('select'); for (const [k, y] of ops) { const o = et('option', '', y); o.value = k; s.append(o); } s.value = String(v); s.setAttribute('aria-label', ad); s.onchange = () => fn(s.value); return s; };
  const hrk = [['', 'Hareket yok'], ...URUN_SIRA.filter((k) => model.anim[k]?.length).flatMap((k) => [[`${k}:ac`, `${FILM_HRK[k]} açılır`], [`${k}:kapat`, `${FILM_HRK[k]} kapanır`], [`${k}:acKapat`, `${FILM_HRK[k]} açılıp kapanır`]])];
  const deg = (i, o) => { if (spec.film?.[i]) Object.assign(spec.film[i], o); filmKaydet(); };
  const kart = (f, i) => {
    const im = et('img'); im.src = filmKucuk(f); im.alt = `${i + 1}. sahne`;
    const bak = dugme('', false, () => kameraGit(new THREE.Vector3(...f.p), new THREE.Vector3(...f.h)), `${i + 1}. sahnenin bakışına git`); bak.className = 'filmBak'; bak.append(im, et('b', '', String(i + 1)));
    const ad = et('input'); ad.value = T(f.ad); ad.maxLength = 60; ad.placeholder = 'Ekran yazısı (boş kalabilir)'; ad.setAttribute('aria-label', `${i + 1}. sahnenin ekran yazısı`); ad.onchange = () => deg(i, { ad: ad.value.trim() });
    const tasi = (y) => { const L = [...spec.film]; [L[i], L[i + y]] = [L[i + y], L[i]]; spec.film = L; filmKaydet(); };
    const yk = dugme('↑', false, () => tasi(-1), 'Yukarı taşı'), as = dugme('↓', false, () => tasi(1), 'Aşağı taşı'), sil = dugme('✕', false, () => { spec.film = spec.film.filter((_, j) => j !== i); filmKaydet(); }, `${i + 1}. sahneyi sil`);
    yk.disabled = !i; as.disabled = i === F.length - 1;
    const alt = [sel(hrk, hrk.some(([k]) => k === f.hrk) ? f.hrk : '', (v) => deg(i, { hrk: v }), 'Hareket'),
      ...(spec.isik !== 'yok' ? [sel([['0', 'Gündüz'], ['1', 'Gece']], f.gece ? '1' : '0', (v) => deg(i, { gece: v === '1' }), 'Işık')] : []),
      sel(Object.entries(FILM_KAM).filter(([k]) => k !== 'suzul' || i < F.length - 1 || f.kam === 'suzul'), f.kam, (v) => deg(i, { kam: v }), 'Kamera'),
      sel([2, 3, 4, 5, 6, 8, 10].map((v) => [v, `${v} sn`]), f.sure, (v) => deg(i, { sure: +v }), 'Süre')];
    if (spec.isik === 'yok') alt[0].classList.add('tam');
    return et('li', 'filmSahne', bak, et('div', 'filmOrta', ad, et('div', 'filmAyar', ...alt)), et('div', 'filmTasi', yk, as, sil));
  };
  const kapat = dugme('✕', false, () => { p.hidden = true; }, 'Kapat'); kapat.className = 'gunesKapat';
  const liste = et('ol', 'filmListe', ...F.map(kart));
  const ekle = dugme('＋ Bu bakışı ekle', false, filmEkle), izle = dugme('▶ İzle', false, () => { p.hidden = true; filmT = 1; sunumOyna(true); });
  const al = (y, d) => { const b = dugme(y, false, () => videoCek(d, true)); b.className = 'ana'; return b; };
  p.replaceChildren(
    et('div', 'gunesUst', et('b', '', F.length ? `Kendi filmim · ${F.length} sahne · ${filmSuresi()} sn` : 'Kendi filmim'), kapat),
    ...(F.length ? [liste] : [et('p', 'kucuk', 'Modeli istediğiniz açıya döndürün, “Bu bakışı ekle”ye dokunun. Sahneleri sıralayıp her birine hareket verin.')]),
    et('div', 'ikili', ekle, F.length ? izle : dugme('Hazır taslakla başla', false, filmHazir)),
    ...(F.length ? [et('div', 'ikili', al('Dikey video', true), al('Yatay video', false))] : []));
  const y = p.querySelector('.filmListe'); if (y) y.scrollTop = ust;
}

// ---------- canlı sunum (paylaşım linkinde kendiliğinden, uygulamada ▶ Sunum ile) ----------
let sunum = null;
function sunumOyna(film = IZLE && !!spec.film) { // müşteri linkinde, hazırlanmışsa firmanın kendi filmi oynar
  if (sunum || !model) return;
  if (planGorunur()) planGoster(false);
  const { L, top } = film ? filmSenaryo() : videoSenaryo(true);
  sunum = { L, top, bas: performance.now(), cek: engelVar() ? cekimler(kam.aspect) : [], isik0: isikAcik, gece0: geceMod, olcu0: model.olcu.visible };
  tween = null; orb.enabled = false; orb.autoRotate = false;
  $('#sunumKatman').hidden = false; arayuz();
}
function sunumBitir() {
  if (!sunum) return;
  const s = sunum; sunum = null;
  animUygula();
  geceAyarla(s.isik0, s.gece0);
  model.olcu.visible = s.olcu0; orb.enabled = !foto; $('#sunumKatman').hidden = true;
  git('3d'); arayuz(); kirli = true;
  if (filmT) { filmT = 0; filmPaneli(true); }
}
function sunumAdim(z) {
  const t = (z - sunum.bas) / 1000;
  if (t >= sunum.top) { sunumBitir(); return; }
  const sc = sunum.L.find((x) => t < x.bas + x.sure) || sunum.L[sunum.L.length - 1], u = t - sc.bas;
  const kat = $('#sunumKatman'), yz = kat.querySelector('.sYazi'), kp = kat.querySelector('.sKapanis'), kr = kat.querySelector('.sKarart');
  if (sc.ad === 'kapanis') {
    kp.hidden = false; yz.hidden = true; kr.style.opacity = 0;
    kp.querySelector('b').textContent = firma || baslikYazi(); kp.querySelector('span').textContent = `${baslikYazi()} · ${olcuYazi()}`;
    kp.style.opacity = Math.min(1, u / 0.6); return;
  }
  kp.hidden = true;
  const r = sahneUygula(sc, u, kam.aspect, sunum.cek); kirli = true;
  const giris = sc.bas > 0 && !sc.girisYok && u < 0.3 ? 1 - u / 0.3 : 0, cikis = !sc.cikisYok && sc.sure - u < 0.3 ? 1 - (sc.sure - u) / 0.3 : 0;
  kr.style.opacity = Math.max(giris, cikis, r.kesme * 0.85);
  yz.hidden = !r.alt1; yz.querySelector('b').textContent = r.alt1; yz.querySelector('span').textContent = r.alt2;
  yz.style.opacity = Math.max(0, Math.min(1, u / 0.5, (sc.sure - u) / 0.4));
}
tuval.addEventListener('pointerdown', () => { if (sunum) { canliAyril(); sunumBitir(); } }); // dokununca durur, müşteri kendisi döndürür

// ---------- farklı açılardan fotoğraflar (teklife eklenir) ----------
const ACI_AD = ['Sol çapraz', 'Önden', 'Sağ çapraz', 'Kuşbakışı'];
function goruntu(b, w = 1100, h = 720, q = 0.8) {
  return durumlu(() => {
    const t0 = orb.target.clone();
    R.setPixelRatio(1); R.setSize(w, h, false); kam.aspect = w / h; model.olcu.visible = false;
    if (b) uygula(b); else kam.updateProjectionMatrix();
    hat.tam(24);
    const c = kopyaTuval(w, h); c.getContext('2d').drawImage(tuval, 0, 0, w, h);
    orb.target.copy(t0);
    return c.toDataURL('image/jpeg', q);
  });
}
async function acilarOlustur() {
  const oran = 1100 / 720, L = [];
  ACI_AD.forEach((ad, i) => { const [a, e, k] = ACILAR[i], b = aciBakis(a, e, k, oran); if (aciGorunur(b)) L.push([ad, b]); });
  L.push(['İçeriden', bakis('ic', oran)]);
  const bos = 8 - acilar.length; if (bos <= 0) { bildir('En çok 8 fotoğraf eklenebilir. Önce birkaçını silin.'); return; }
  bildir('Fotoğraflar hazırlanıyor…', 8000);
  for (const [ad, b] of L.slice(0, bos)) { acilar.push({ ad, src: goruntu(b) }); acilarCiz(); await new Promise(requestAnimationFrame); }
  bildir(`${Math.min(L.length, bos)} fotoğraf eklendi`);
}
function aciEkleSimdi() {
  if (acilar.length >= 8) { bildir('En çok 8 fotoğraf eklenebilir. Önce birkaçını silin.'); return; }
  acilar.push({ ad: `Görünüm ${acilar.length + 1}`, src: goruntu(null) });
  acilarCiz(); bildir(adim === 3 ? 'Fotoğraf eklendi' : 'Fotoğraf eklendi. Teklif adımında görürsünüz.');
}
function acilarCiz() {
  const k = $('#acilar'); if (!k) return;
  const kart = (a, i) => {
    const f = et('figure', 'aci'), sil = dugme('✕', false, () => { acilar.splice(i, 1); acilarCiz(); }, `${a.ad} fotoğrafını sil`);
    const im = et('img'); im.src = a.src; im.alt = a.ad; f.append(im, et('figcaption', '', a.ad), sil); return f;
  };
  k.replaceChildren(
    et('span', 'etiket', `Farklı açılardan fotoğraflar · ${acilar.length}/8`),
    ...(acilar.length ? [et('div', 'aciIzgara', ...acilar.map(kart))] : [et('p', 'kucuk', 'Teklife eklenir. Üstte görünümü döndürüp “📷 Fotoğraf” ile kendiniz de çekebilirsiniz.')]),
    et('div', 'ikili', dugme('Otomatik açılar', false, acilarOlustur), dugme('📷 Bu görünümü ekle', false, aciEkleSimdi)));
}

// ---------- müşteri linki ----------
// link seçenekleri: fiyat, not, geçerlilik, filigran, teknik föy (bu cihazda hatırlanır; fiyat ve not tasarıma özel)
const LINK_AYAR = 'tasarim3d_linkAyar';
const gunSonra = (n) => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function linkIste() {
  if (!ozellik.includes('paylas')) { bildir('Link için uygulamayı güncelleyin.'); return; }
  let kayit = {}; try { kayit = JSON.parse(localStorage.getItem(LINK_AYAR) || '{}'); } catch {}
  const a = { fiyatGoster: kayit.fiyatGoster ?? true, paraBirimi: kayit.paraBirimi || 'TL', kdvDahil: !!kayit.kdvDahil, gun: kayit.gun ?? 15, filigranAcik: kayit.filigranAcik ?? true, foy: kayit.foy ?? true };
  const hes = fiyatKalem().birimFiyat; if (!DIL.tr) a.paraBirimi = hes ? 'TL' : kayit.paraBirimi && kayit.paraBirimi !== 'TL' ? kayit.paraBirimi : DIL.pb; // hesaptan gelen fiyat TL'dir
  const d = document.createElement('dialog'); d.className = 'arDialog linkDialog';
  const giris = (tip, deger, ad) => { const i = document.createElement('input'); i.type = tip; if (tip === 'checkbox') i.checked = !!deger; else i.value = deger ?? ''; i.setAttribute('aria-label', ad); return i; };
  const sat = (ad, el) => et('label', 'linkSat', et('span', '', ad), el);
  const fGoster = giris('checkbox', a.fiyatGoster, 'Fiyatı göster'), fiyatI = giris('number', hes || '', 'Fiyat'); fiyatI.inputMode = 'decimal'; fiyatI.placeholder = 'ör. 250000';
  const pb = document.createElement('select'); for (const k of { tr: ['TL', 'USD', 'EUR'], de: ['EUR', 'CHF', 'USD', 'TL'], en: ['USD', 'GBP', 'EUR', 'TL'], it: ['EUR', 'USD', 'TL'] }[DIL.kod]) { const o = document.createElement('option'); o.value = o.textContent = k; o.selected = a.paraBirimi === k; pb.append(o); }
  if (!DIL.tr && hes) pb.onchange = () => { if (pb.value !== 'TL' && Number(fiyatI.value) === hes) fiyatI.value = ''; else if (pb.value === 'TL' && !fiyatI.value) fiyatI.value = hes; }; // TL fiyat başka simgeyle gitmesin
  const kdv = giris('checkbox', a.kdvDahil, 'KDV dahil');
  const notI = document.createElement('textarea'); notI.rows = 3; notI.maxLength = 1000; notI.placeholder = 'Müşteriye not (ör. montaj dahil, teslim 3 hafta)'; notI.setAttribute('aria-label', 'Not');
  const tarih = giris('date', gunSonra(a.gun), 'Geçerlilik tarihi'); tarih.min = gunSonra(0);
  const fil = giris('checkbox', a.filigranAcik, 'Filigran'), filYazi = giris('text', kayit.filigran || firma || T('TEKLİF'), 'Filigran yazısı'); filYazi.maxLength = 60;
  const foy = giris('checkbox', a.foy, 'Teknik föy');
  const onceki = !canliYayin && canliKayit();
  const olustur = dugme('Link oluştur', false, () => {
    const fiyat = Number(String(fiyatI.value).replace(',', '.'));
    const gun = Math.round((new Date(tarih.value) - new Date(gunSonra(0))) / 864e5);
    localStorage.setItem(LINK_AYAR, JSON.stringify({ fiyatGoster: fGoster.checked, paraBirimi: pb.value, kdvDahil: kdv.checked, gun: Number.isFinite(gun) && gun >= 0 ? gun : 15, filigranAcik: fil.checked, filigran: filYazi.value.trim(), foy: foy.checked }));
    d.close();
    const logoOk = /^data:image\/(jpeg|png|webp);base64,/.test(logo) && logo.length < 700000;
    bildir('Link hazırlanıyor…', 8000);
    canliAday = { anahtar: canliAnahtar(), ad: [`${spec.ad || baslikYazi()} ${olcuYazi()}`, spec.musteri].filter(Boolean).join(' · ') };
    surumAl('Müşteri linki oluşturuldu');
    gonder({ type: 'paylas', veri: {
      canli: canliAday.anahtar, spec, baslik: `${spec.ad || cevir(baslikYazi())} ${olcuYazi()}`, firma, logo: logoOk ? logo : null, gorsel: modelGorseli(800, 520, 0.72), musteri: spec.musteri || '',
      fiyat: fGoster.checked && fiyat > 0 ? fiyat : null, paraBirimi: pb.value, kdvDahil: kdv.checked, not: notI.value.trim(),
      gecerlilik: tarih.value || null, filigran: fil.checked ? filYazi.value.trim() : '', foy: foy.checked,
    } });
  });
  olustur.className = 'ana';
  d.append(et('h3', '', 'Müşteri linki'), et('p', 'not', 'Müşteriniz üye olmadan açar: 3B sunum, video, AR ve aşağıda seçtikleriniz.'),
    sat('Fiyatı göster', fGoster), et('div', 'linkFiyat', fiyatI, pb), sat('KDV dahil', kdv),
    ...(hes ? [et('p', 'not', 'Fiyat, Albert Genau hesabından geldi; değiştirebilirsiniz.')] : []),
    notI, sat('Geçerlilik tarihi', tarih), sat('Filigran', fil), filYazi, sat('Teknik föy (PDF) indirilebilsin', foy),
    olustur, ...(onceki ? [dugme(`● Son linki canlı göster: ${onceki.ad}`, false, () => { d.close(); canliBasla(onceki); })] : []), dugme('Vazgeç', false, () => d.close()));
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
window.tasarimLink = (v) => {
  if (!v?.url) { bildir(v?.hata || 'Link oluşturulamadı'); return; }
  v = { ...v, url: DIL.link(v.url) };
  $('#bildirim').hidden = true; $('#linkMetin').value = v.url;
  try { const q = qrcode(0, 'M'); q.addData(v.url); q.make(); $('#linkQr').innerHTML = q.createImgTag(4, 0, 'Linkin QR kodu'); } catch { $('#linkQr').replaceChildren(); }
  const slug = new URL(v.url).searchParams.get('izle');
  if (canliAday && slug) { try { localStorage.setItem(CANLI_KAYIT, JSON.stringify({ ...canliAday, slug, url: v.url, zaman: Date.now() })); } catch {} canliAday.slug = slug; }
  $('#dLink').showModal();
};
async function linkKopyala() {
  const i = $('#linkMetin');
  try { await navigator.clipboard.writeText(i.value); } catch { i.select(); document.execCommand?.('copy'); }
  bildir('Link kopyalandı', 1800);
}
function linkWhatsapp() { window.open(`https://wa.me/?text=${encodeURIComponent(cevir(`${spec.ad || baslikYazi()} 3B tasarımınız: ${$('#linkMetin').value}`))}`, '_blank'); }

// ---------- canlı gösterim ----------
// Satıcı: link oluşturan sayfa anahtarı bilir; kamera, aç/kapa, ışık ve tasarım değişikliği sunucuya gider.
// Müşteri: link sayfası akışı dinler; kamera yumuşakça takip eder, dokununca kendi gezer.
const CANLI_KAYIT = 'tasarim3d_canliLink', CANLI_BAYAT = 20000;
let canliAday = null, canliYayin = null;
const canliAnahtar = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, '-').replace(/\//g, '_');
function canliKayit() { try { const k = JSON.parse(localStorage.getItem(CANLI_KAYIT)); return k?.slug && k.anahtar && Date.now() - k.zaman < 14 * 864e5 ? k : null; } catch { return null; } }
const canliPost = (y, govde, ek) => fetch(`${API_KOK}/tasarim3d/canli/${encodeURIComponent(y.slug)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ anahtar: y.anahtar, ...govde }), ...ek });
function canliBasla(k) {
  if (!k?.slug || IZLE) return;
  canliBitir(true);
  $('#dLink').close();
  canliYayin = { slug: k.slug, anahtar: k.anahtar, son: '', specSon: '', zaman: 0, izleyen: 0, mesgul: false, sayac: setInterval(canliGonder, 200) };
  if (planGorunur()) planGoster(false);
  canliBarCiz(); canliGonder();
  bildir('Canlı gösterim başladı. Linki açan müşteri ekranınızı takip eder.', 4200);
}
function canliBitir(sessiz) {
  const y = canliYayin; if (!y) return;
  clearInterval(y.sayac); canliYayin = null; canliBarCiz();
  canliPost(y, { bitti: true }, { keepalive: true }).catch(() => {});
  if (!sessiz) bildir('Canlı gösterim bitti');
}
async function canliGonder() {
  const y = canliYayin; if (!y || y.mesgul) return;
  const simdi = performance.now(), yv = (v) => Math.round(v * 1000) / 1000;
  // plan, fotoğraf ve video sırasında 3B kamera müşteriye anlamlı değil: son görünüm kalır
  const d = kayitta || foto || planGorunur() ? { ...y.durum } : {
    k: [...kam.position.toArray(), ...orb.target.toArray()].map(yv), f: yv(kam.fov), o: yv(kam.aspect), g: gorunum,
    a: { ...hedef }, i: isikAcik, n: geceMod, l: olcuAcik, s: sunum ? 1 : 0,
  };
  if (d.s) d.k = y.durum?.k || d.k; // sunumu müşteri sayfası kendi oynatır, kare kare gönderilmez
  const metin = JSON.stringify(d), sm = JSON.stringify(spec), specDegisti = sm !== y.specSon;
  const bekle = y.izleyen ? 5000 : 2000;
  if ((metin === y.son && !specDegisti && simdi - y.zaman < 5000) || (!y.izleyen && simdi - y.zaman < bekle)) return;
  y.mesgul = true; y.zaman = simdi; y.durum = d;
  try {
    const r = await canliPost(y, { durum: d, ...(specDegisti ? { spec } : {}) }, { signal: AbortSignal.timeout(8000) });
    if (y !== canliYayin) return;
    if ([403, 404, 413].includes(r.status)) { const h = await r.json().catch(() => ({})); canliBitir(true); bildir(h.detail || 'Canlı gösterim açılamadı', 5000); return; }
    if (!r.ok) throw new Error();
    const v = await r.json();
    y.son = metin; y.specSon = v.specGerek ? '' : sm; y.koptu = false;
    if (v.izleyen > y.izleyen) bildir('Müşteri canlı izliyor', 2600);
    y.izleyen = v.izleyen;
  } catch { y.koptu = true; }
  finally { y.mesgul = false; if (y === canliYayin) canliBarCiz(); }
}
function canliBarCiz() {
  const b = $('#canliBar'), y = canliYayin;
  if (IZLE) return;
  b.hidden = !y; document.body.classList.toggle('canliYayin', !!y); if (!y) { b.dataset.m = ''; return; }
  const m = y.koptu ? 'Bağlantı bekleniyor' : y.izleyen ? `${y.izleyen} kişi izliyor` : 'Müşteri bekleniyor';
  if (b.dataset.m === m) return;
  b.dataset.m = m; b.classList.toggle('soluk', !!y.koptu || !y.izleyen);
  b.replaceChildren(et('i'), et('span', '', et('b', '', 'Canlı'), ` ${m}`), dugme('Bitir', false, () => canliBitir()));
}
addEventListener('pagehide', () => canliBitir(true));

// müşteri tarafı
let canliVar = false, canliTakip = true, canliKam = null, canliSunum = false, canliAkis = null, canliSaat = 0;
function canliAdim(dt) {
  const u = 1 - Math.exp(-dt * 7), c = canliKam, fark = kam.position.distanceTo(c.poz) + orb.target.distanceTo(c.hedef) + Math.abs(kam.fov - c.fov) * 0.05;
  if (fark < 0.002) return;
  uygula({ fov: THREE.MathUtils.lerp(kam.fov, c.fov, u), poz: kam.position.clone().lerp(c.poz, u), hedef: orb.target.clone().lerp(c.hedef, u) });
  kirli = true;
}
function canliHedef(d) {
  if (!d?.k) return;
  const poz = new THREE.Vector3(...d.k.slice(0, 3)), hd = new THREE.Vector3(...d.k.slice(3, 6));
  // satıcının ekranı geniş, müşterininki dikse kamera geri çekilir ki aynı alan görünsün
  if (d.g !== 'ic' && kam.aspect < d.o) poz.sub(hd).multiplyScalar(Math.min(2.6, d.o / kam.aspect)).add(hd);
  gorunum = d.g; orb.maxPolarAngle = d.g === 'ic' ? Math.PI * 0.9 : Math.PI / 2 - 0.02;
  canliKam = { poz, hedef: hd, fov: d.f };
}
function canliUygula(d) {
  if (!d) return;
  for (const k in acik) if (typeof d.a?.[k] === 'number') topluHedef(k, d.a[k]);
  if (isikAcik !== d.i || geceMod !== !!d.n) { isikAcik = d.i; geceMod = !!d.n; isikUygula(); }
  if (olcuAcik !== d.l) { olcuAcik = d.l; model.olcu.visible = olcuAcik; isaretGorunur(); }
  if (d.s && !canliSunum) { canliSunum = true; canliKam = null; sunumBitir(); sunumOyna(); }
  if (!d.s) {
    if (canliSunum || sunum) { canliSunum = false; sunumBitir(); }
    tween = null; canliHedef(d);
  }
  arayuz(); kirli = true;
}
function canliAl(m) {
  clearTimeout(canliSaat);
  if (m.bitti) { canliKapa(); return; }
  const { spec: ys, ...d } = m;
  canliSaat = setTimeout(canliKapa, CANLI_BAYAT);
  if (ys) { const s0 = sunum; if (s0) sunumBitir(); spec = hazirSpec(ys.sistem || 'camTavan', ys); kur(); canliSunum = false; }
  const yeni = !canliVar; canliVar = true; canliSonDurum = d;
  if (yeni) { canliTakip = true; canliSunum = false; }
  if (canliTakip) canliUygula(d);
  if (yeni || ys) canliIzleCiz();
}
let canliSonDurum = null;
function canliKapa() {
  clearTimeout(canliSaat); if (!canliVar) return;
  canliVar = false; canliKam = null; if (canliSunum) { canliSunum = false; sunumBitir(); }
  canliIzleCiz(); bildir('Canlı gösterim bitti. Tasarımı kendiniz inceleyebilirsiniz.', 4000);
}
function canliAyril() { if (!IZLE || !canliVar || !canliTakip) return; canliTakip = false; canliKam = null; canliSunum = false; canliIzleCiz(); }
function canliDon() { if (sunum) sunumBitir(); canliTakip = true; canliSunum = false; canliUygula(canliSonDurum); canliIzleCiz(); }
function canliIzleCiz() {
  const b = $('#canliBar'); b.hidden = !canliVar; document.body.classList.toggle('canliIzle', canliVar); if (!canliVar) return;
  b.classList.toggle('soluk', !canliTakip);
  b.replaceChildren(et('i'), et('span', '', et('b', '', 'Canlı'), canliTakip ? ` ${firma || 'Firma'} gösteriyor` : ' Kendiniz geziyorsunuz'),
    canliTakip ? dugme('Kendim gezeyim', false, canliAyril) : dugme('Canlıya dön', true, canliDon));
}
orb.addEventListener('start', () => canliAyril());
for (const q of ['#gorunumler', '#ackapa', '#kup']) $(q).addEventListener('click', canliAyril, true); // müşteri düğmeye basınca takipten çıkar, işi boşa gitmez
function canliDinle() {
  let bekleyen = 0;
  const ac = () => {
    clearTimeout(bekleyen); if (canliAkis || document.hidden) return;
    const a = canliAkis = new EventSource(`${API_KOK}/tasarim3d/canli/${encodeURIComponent(IZLE)}`);
    a.onmessage = (e) => { try { canliAl(JSON.parse(e.data)); } catch (h) { console.error(h); } };
    a.onerror = () => { if (a.readyState === 2) { canliAkis = null; bekleyen = setTimeout(ac, 20000); } };
  };
  const kapat = () => { canliAkis?.close(); canliAkis = null; clearTimeout(bekleyen); };
  document.addEventListener('visibilitychange', () => (document.hidden ? kapat() : ac()));
  addEventListener('pagehide', kapat); ac();
}

// ---------- paylaşım linki: müşteri görünümü ----------
async function izleBaslat() {
  document.body.classList.add('izle'); planAcik = false;
  try {
    const r = await fetch(`${API_KOK}/tasarim3d/paylasim/${encodeURIComponent(IZLE)}`);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.detail || 'Bu tasarım linki açılamadı.');
    spec = hazirSpec(d.spec?.sistem || 'camTavan', d.spec || {}); firma = d.firma || ''; logo = d.logo || '';
    document.title = `${d.baslik || baslikYazi()} · 3B tasarım`;
    ozgun($('#izleFirma')).textContent = firma; $('#izleFirma').hidden = !firma; $('#izleBar').hidden = false;
    izleYerlesim(); izleTeklif(d);
    hepsiKapali();
    kur(); boyut(); git('3d', true); adimGit(1); requestAnimationFrame(dongu);
    if (d.canli) canliDinle();
    setTimeout(() => { if (!canliVar) sunumOyna(); }, 800);
  } catch (e) {
    document.body.innerHTML = `<p style="padding:32px;max-width:40ch;color:#ffedd7;font:16px/1.5 -apple-system,sans-serif">${String(e.message).replace(/</g, '&lt;')}</p>`;
  }
}

// Başlık kutusu firma çubuğunun soluna sığıyorsa yanında, sığmıyorsa altında durur
function izleYerlesim() {
  const bar = $('#izleBar'), b = $('#baslik');
  const olc = () => {
    const g = bar.offsetWidth, bos = $('#sahne').clientWidth - g - 36, alt = g > 0 && bos < 300;
    document.body.classList.toggle('izleAlt', alt);
    b.style.maxWidth = g > 0 && !alt ? `${bos}px` : '';
    b.style.top = alt ? `${bar.offsetTop + bar.offsetHeight + 8}px` : '';
    // görünüm küpü geniş ekranda fiyat kutusunun, telefonda başlığın altına iner
    const ust = $('#sahne').clientWidth > 600 ? $('#izleTeklif') : alt ? b : null;
    $('#kup').style.top = ust?.offsetHeight ? `${ust.offsetTop + ust.offsetHeight + 12}px` : '';
  };
  const o = new ResizeObserver(olc); o.observe(bar); o.observe($('#sahne')); o.observe($('#izleTeklif')); o.observe(b); olc();
}

function izleTeklif(d) {
  const para = (v, pb) => !DIL.tr ? ph(v, pb) : `${Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${pb === 'TL' ? '₺' : pb}`;
  const k = $('#izleTeklif'), ic = [];
  if (d.fiyat != null) ic.push(et('div', 'izleFiyat', et('span', '', 'Teklif fiyatı'), et('b', '', para(d.fiyat, d.paraBirimi || 'TL')), et('small', '', d.kdvDahil ? 'KDV dahil' : '+ KDV')));
  if (d.not) ic.push(ozgun(et('p', 'izleNot', d.not)));
  if (d.gecerlilik) ic.push(et('small', 'izleTarih', `Geçerlilik: ${new Date(d.gecerlilik + 'T12:00').toLocaleDateString(DIL.loc)}`));
  if (d.foy) ic.push(dugme('📄 Teknik föy (PDF)', false, pdf));
  k.replaceChildren(...ic); k.hidden = !ic.length;
  const f = $('#filigran');
  if (d.filigran) { f.replaceChildren(...Array.from({ length: 24 }, () => ozgun(et('span', '', d.filigran)))); f.hidden = false; } else f.hidden = true;
}

// ---------- çıktı ----------
let sonuc = null;
function sonucGoster(blob, ad, baslik, html) {
  const on = T(`${baslikYazi()} ${olcuYazi()}`).toLocaleLowerCase(DIL.kod).replace(/[^a-z0-9ğüşıöçäß]+/g, '-').replace(/-$/, '');
  sonuc = { dosya: new File([blob], `${on}-${ad}`, { type: blob.type }) };
  $('#dSonuc h2').textContent = baslik; $('#sonuc').innerHTML = html;
  $('[data-is=paylas]').hidden = !RN && !navigator.canShare?.({ files: [sonuc.dosya] });
  $('[data-is=indir]').hidden = !!RN;
  $('#dSonuc').showModal();
}
async function paylas() {
  if (RN) {
    const b64 = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(sonuc.dosya); });
    gonder({ type: 'dosya', ad: sonuc.dosya.name, mime: sonuc.dosya.type, b64 }); return;
  }
  try { await navigator.share({ files: [sonuc.dosya] }); } catch (e) { if (e.name !== 'AbortError') bildir('Paylaşım açılamadı, indirip gönderin'); }
}
function indir() { const a = document.createElement('a'); a.href = URL.createObjectURL(sonuc.dosya); a.download = sonuc.dosya.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

function paket() {
  const h = sec();
  const svg = teknikCizimler(spec, model.bilgi); for (const k in svg) svg[k] = cevirHtml(svg[k]);
  return { satirlar: h.satir.map(([a, b]) => [cevir(a), cevir(b)]), svg, aciklama: cevir(h.aciklama), detay: teknikDetay(spec, model.bilgi).map(([a, b]) => [cevir(a), cevir(b)]) };
}
function pdf() {
  const p = paket();
  const html = cevirHtml(teknikFoy({ spec, baslik: `${baslikYazi()} ${olcuYazi()}`, satir: p.satirlar, detay: p.detay, svg: p.svg, gorsel: modelGorseli(1500, 1000, 0.85), render: gecerli() && (sonRender.sonra ? kucult(sonRender.sonra, 1500, 0.85) : sonRender.kucuk), acilar, firma, logo, tarih: new Date().toLocaleDateString('tr-TR') }));
  if (RN) { gonder({ type: 'pdf', html }); return; }
  const w = window.open('', '_blank');
  if (!w) { bildir('Açılır pencere engellendi. Tarayıcıdan izin verin.'); return; }
  w.document.write(html); w.document.close();
  Promise.all([...w.document.images].map((i) => i.decode().catch(() => {}))).then(() => { w.focus(); w.print(); });
}
function ekle(ust) { // ust: hızlı teklif penceresinden gelen fiyat ve müşteri
  surumAl('Teklife eklendi');
  const p = paket();
  gonder({
    type: 'ekle', ...(ust?.hizli ? { hizli: ust.hizli } : {}),
    kalem: { urunAdi: spec.ad || cevir(baslikYazi()), aciklama: p.aciklama, ...(DIL.tr ? {} : { paraBirimi: DIL.pb }), ...(ust?.kalem || fiyatKalem()) },
    cizim: { kind: '3d', spec: { ...spec, surumler: surumler.slice(-12) }, satirlar: p.satirlar, svg: p.svg, gorsel: modelGorseli(), render: gecerli()?.kucuk || null, acilar },
  });
}


// ---------- fiyat ve sipariş: Albert Genau ----------
// 3B yalnız ölçüyü verir; fiyat, profil ve aksesuar listesi uygulamadaki Albert Genau hesabından
// olduğu gibi gelir (profil detayları burada değiştirilmez). Cam listesi açıklık/kanat ölçüsüdür.
const AG_FINISH = { SATINE_NATUREL: 'Satine naturel', ANTRASIT_GRI: 'Antrasit gri', BRONZ_1122_BOYALI: 'Bronz 1122 boyalı', DIGER_RAL: 'Diğer RAL', BRONZ_ELOKSAL: 'Bronz eloksal', PRES: 'Pres' };
const FIYAT_AYAR = 'tasarim3d_fiyatAyar', ayarAd = () => (DIL.tr ? FIYAT_AYAR : `${FIYAT_AYAR}_${DIL.pb}`); // tutarlar para birimine göre ayrı saklanır
function ayarOku() {
  const bos = { iskonto: 0, montaj: 0, imalat: 0, kar: 0, odeme: 'nakit', finish: '' };
  try { const k = localStorage.getItem(ayarAd()); return { ...bos, ...JSON.parse(k || localStorage.getItem(FIYAT_AYAR) || '{}'), ...(k || DIL.tr ? {} : { montaj: 0, imalat: 0 }) }; } catch { return bos; }
}
let fiyatAyar = ayarOku();
let fiyat = null, fiyatBekle = false; // fiyat: { imza, sonuc[] }
const tl = (v) => `${(Math.round((Number(v) || 0) * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`;
const ph = (v, pb = DIL.pb) => (DIL.tr ? tl(v) : DIL.para((Math.round((Number(v) || 0) * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), pb));
const KARISIK = () => `Fiyatlar birleştirilemez: Albert Genau fiyatı ₺, diğer tutarlar ${DIL.simge()}. Satış fiyatı boş bırakıldı.`;
const agKarisik = () => !DIL.tr && (+fiyatAyar.montaj > 0 || +fiyatAyar.imalat > 0); // Albert Genau listesi TL'dir, € ya da $ gider üstüne eklenmez
const fiyatGecerli = () => (fiyat?.imza === imza() + JSON.stringify(fiyatAyar) ? fiyat : null);
function agModuller() {
  return moduller(spec).map((md, j) => ({ md, j, ag: md.ortu === 'lamel' }));
}
function agIstek(md) {
  const fin = fiyatAyar.finish || (/7016/.test(spec.renkAd || '') || /antrasit/i.test(spec.renkAd || '') ? 'ANTRASIT_GRI' : 'DIGER_RAL');
  return {
    tip: spec.montaj === 'duvar' ? '2ayak_duvar' : '4ayak_ustu',
    genislikMm: Math.round(md.en * 1000), derinlikMm: Math.round(md.derinlik * 1000), yukseklikMm: Math.round(md.h1 * 1000),
    finish: fin, ledOption: String(spec.isik || '').includes('serit') ? 'warm' : null,
    alisIskontoPct: +fiyatAyar.iskonto || 0, montajBedeli: (DIL.tr && +fiyatAyar.montaj) || 0, imalatBedeli: (DIL.tr && +fiyatAyar.imalat) || 0,
    karMarjiPct: +fiyatAyar.kar || 0, odemeTipi: fiyatAyar.odeme === 'kredi_karti' ? 'kredi_karti' : 'nakit',
  };
}
function fiyatIste() {
  const L = agModuller().filter((m) => m.ag);
  if (!L.length) { bildir('Albert Genau hesabı yalnız bioklimatik (lamel) tavanlarda yapılır.'); return; }
  fiyatBekle = true; fiyatCiz();
  fiyat = { imza: imza() + JSON.stringify(fiyatAyar), sonuc: null, sira: L.map((m) => m.j) };
  gonder({ type: 'fiyat', istekler: L.map((m) => agIstek(m.md)) });
}
window.tasarimFiyat = (v) => {
  fiyatBekle = false;
  if (fiyat) fiyat.sonuc = (v?.sonuc || []).map((r, i) => ({ ...r, j: fiyat.sira[i] }));
  fiyatCiz(); teklifDinle?.();
};
function derinlikSec(j, mm) {
  degisti(() => { const m = j === 0 ? spec : spec.ekler[j - 1]; m.derinlik = mm / 1000; });
  fiyatIste();
}
function camListesi() {
  const L = [], bilgi = model?.bilgi, mods = moduller(spec);
  mods.forEach((md, j) => {
    const mb = bilgi?.moduller?.[j] || (j === 0 ? bilgi : null), on = mods.length > 1 ? `M${j + 1} ` : '';
    for (const k of ['on', 'arka', 'sol', 'sag', 'pah']) {
      const tip = md.cephe?.[k] || 'bos', cb = mb?.cepheBilgi?.[k], ana = tip.split('+')[0];
      if (!cb || ['bos', 'duvar', 'zip'].includes(ana)) continue;
      const yer = on + { on: 'Ön', arka: 'Arka', sol: 'Sol', sag: 'Sağ', pah: 'Açılı köşe' }[k];
      if (cb.parca) parcaliCam(L, yer, DOLGULAR[ana], cb.parca, cb.cita); else L.push({ yer, tur: DOLGULAR[ana], adet: cb.kanat, ...(ana === 'giyotin' ? { w: cb.L / cb.aks, h: cb.H / (cb.kanat / cb.aks) } : { w: cb.L / cb.kanat, h: cb.H }), cita: cb.cita }); // giyotinde paneller üst üstedir;
      parcaliCam(L, yer, 'üst eğimli cam', cb.ustCam || []);
    }
    if (md.cati === 'kose') { if (md.ortu === 'camSabit') parcaliCam(L, on + 'Tavan', 'köşe üçgen cam', koseCam(md)); }
    else if (md.ortu === 'camSabit' || md.ortu === 'camSurme') {
      const nr = Math.max(2, Math.ceil(md.en / 0.75)), dilim = md.cati === 'besik' ? 2 : 1, parca = md.ortu === 'camSurme' ? 3 : 1;
      const D = md.cati === 'besik' ? md.derinlik / 2 : md.derinlik, eg = md.cati === 'duz' ? D : Math.hypot(D, md.h2 - md.h1);
      L.push({ yer: on + 'Tavan', tur: 'temperli lamine tavan camı', adet: nr * dilim * parca, w: md.en / nr, h: eg / parca });
    }
  });
  for (const u of bilgi?.ustDolgu || []) if (u.tip === 'cam') L.push({ yer: `M${u.i + 1} ${({ on: 'Ön', arka: 'Arka', sol: 'Sol', sag: 'Sağ' })[u.yuz]} üçgen`, tur: 'üçgen sabit temperli cam', adet: Math.max(1, Math.round(u.L / 0.9)), w: u.L / Math.max(1, Math.round(u.L / 0.9)), h: u.hMax, h2: 0 });
  (bilgi?.bosluklar || []).filter((x) => !['bos', 'zip'].includes(x.dolgu)).forEach((x) => {
    const yer = `${x.ad} · ${x.no}. boşluk`;
    if (x.parca.length) parcaliCam(L, yer, DOLGULAR[x.dolgu], x.parca); else L.push({ yer, tur: DOLGULAR[x.dolgu], adet: x.kanat, w: x.L / (x.dolgu === 'giyotin' ? x.aks : x.kanat), h: x.dolgu === 'giyotin' ? x.H / (x.kanat / x.aks) : x.H });
    parcaliCam(L, yer, x.b.kemer ? 'üst kemerli cam' : 'üst eğimli cam', x.ust || []);
  });
  return L;
}
/** Aynı ölçüdeki camları toplar; h2 trapez camın kısa kenarı (üçgende 0). */
function parcaliCam(L, yer, tur, P, cita) {
  const g = new Map();
  for (const c of P) { const tr = c.h2 != null && c.h - c.h2 > 0.004, k = `${Math.round(c.w * 1000)}x${Math.round(c.h * 1000)}x${tr ? Math.round(c.h2 * 1000) : ''}`; const v = g.get(k); if (v) v.adet++; else g.set(k, { yer, tur: c.R ? `${c.bombe || /kemer/.test(tur) ? tur : 'Kemerli sabit cam'} · R ${Math.round(c.R * 1000)} mm` : tur, adet: 1, w: c.w, h: c.h, ...(c.a ? { a: c.a } : {}), ...(tr ? { h2: c.h2 } : {}), ...(cita ? { cita } : {}) }); }
  L.push(...g.values());
}
const kgYazi = (v) => (v == null ? '–' : `${v.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} kg`);
const camKg = (c) => Math.round((c.a ?? (c.w * (c.h + (c.h2 ?? c.h))) / 2) * camKgM2(spec) * 10) / 10; // bir kanat / cam
const dosyaAdi = (son) => `${(spec.ad || T(baslikYazi())).replace(/[^\wğüşıöçĞÜŞİÖÇäßÄ -]/g, '').trim() || 'tasarim'}${son}`;
function dosyaVer(metin, ad, mime) {
  if (RN) { gonder({ type: 'dosya', ad, mime, b64: btoa(unescape(encodeURIComponent(metin))) }); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([metin], { type: mime })); a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const dxfMetni = () => dxfUret({ spec, bilgi: model.bilgi, satir: sec().satir.map(([a, b]) => [cevir(a), cevir(b)]), baslik: `${baslikYazi()} ${olcuYazi()}`, firma, tarih: new Date().toLocaleDateString('tr-TR') });
function dxf() { dosyaVer(dxfMetni(), dosyaAdi(` - ${T('teknik cizim')}.dxf`), 'application/dxf'); if (!RN) bildir('DXF indirildi: ölçüler mm, AutoCAD ve benzeri programlarda açılır', 3500); }
function siparisCsv() {
  const vir = (v) => (v == null ? '' : String(v).replace('.', DIL.kod === 'en' ? '.' : ',')); // Türkçe ve Almanca Excel ondalığı virgülle okur
  const f = fiyatGecerli(), sat = [['Bölüm', 'Kod', 'Malzeme', 'Miktar', 'Birim fiyat (TL)', 'Toplam (TL)', 'Ağırlık (kg)']];
  (f?.sonuc || []).forEach((r) => (r.ok?.kalemler || []).forEach((k) => sat.push([`M${r.j + 1} ${r.ok.tipAdi}`, k.sku, k.label, vir(k.miktar), vir(k.birimFiyat), vir(k.toplam), vir(k.agirlikKg)])));
  sat.push([]); sat.push(['Cam', 'Yer', 'Tür', 'Adet', 'En (mm)', 'Boy (mm)', 'Kısa boy (mm, eğimli cam)', 'Toplam ağırlık (kg)', 'Çıta (cam başına)']);
  camListesi().forEach((c) => sat.push(['Cam', c.yer, c.tur, c.adet, Math.round(c.w * 1000), Math.round(c.h * 1000), c.h2 != null ? Math.round(c.h2 * 1000) : '', String(Math.round(camKg(c) * c.adet)).replace('.', ','), c.cita ? citaYazi(c.cita) : '']));
  sat.push([]); sat.push(['Ağırlık', '', sec().satir.find(([k]) => k === 'Ağırlık')?.[1] || '']);
  const csv = '﻿' + sat.map((r) => r.map((h) => `"${cevir(String(h ?? '')).replace(/"/g, '""')}"`).join(DIL.kod === 'en' ? ',' : ';')).join('\r\n');
  dosyaVer(csv, dosyaAdi(` - ${T('siparis')}.csv`), 'text/csv');
}
let fiyatGizli = !!localStorage.getItem('tasarim3d_fiyatGizli');
function fiyatCiz() {
  const k = $('#fiyat'); if (!k) return;
  const acik = gomulu && ozellik.includes('fiyat') && !yalnizMi(spec); k.hidden = !acik && !camListesi().length;
  k.replaceChildren(); if (k.hidden) return;
  const gz = dugme(fiyatGizli ? '👁 Fiyatları göster' : '🙈 Fiyatları gizle', fiyatGizli, () => { fiyatGizli = !fiyatGizli; localStorage.setItem('tasarim3d_fiyatGizli', fiyatGizli ? '1' : ''); fiyatCiz(); }, 'Müşteri yanınızdayken fiyat ve maliyetleri gizler');
  gz.className = 'fiyatGizleDugme';
  k.append(et('div', 'fiyatBaslik', et('h3', '', acik ? 'Fiyat ve sipariş · Albert Genau' : 'Sipariş listesi'), gz));
  if (fiyatGizli) { k.append(et('p', 'not', 'Fiyatlar gizli. Müşteriniz ekranı görürken açık kalabilir.')); return; }
  if (acik) {
    const ay = et('details', 'fiyatAyar'), g = (ad, key, tip = 'number') => {
      const i = document.createElement('input'); i.type = tip; i.inputMode = 'decimal'; i.value = fiyatAyar[key]; i.setAttribute('aria-label', ad);
      i.onchange = () => { fiyatAyar[key] = Number(String(i.value).replace(',', '.')) || 0; localStorage.setItem(ayarAd(), JSON.stringify(fiyatAyar)); fiyatCiz(); };
      return et('label', '', et('span', '', ad), i);
    };
    const sec = (ad, key, ops) => {
      const s = document.createElement('select'); s.setAttribute('aria-label', ad);
      for (const [v, t] of ops) { const o = document.createElement('option'); o.value = v; o.textContent = t; o.selected = fiyatAyar[key] === v; s.append(o); }
      s.onchange = () => { fiyatAyar[key] = s.value; localStorage.setItem(ayarAd(), JSON.stringify(fiyatAyar)); fiyatCiz(); };
      return et('label', '', et('span', '', ad), s);
    };
    ay.append(et('summary', '', 'Hesap ayarları'), g('Alış iskontosu %', 'iskonto'), g('Kâr marjı %', 'kar'), g(`Montaj (${DIL.simge()})`, 'montaj'), g(`İmalat (${DIL.simge()})`, 'imalat'),
      sec('Ödeme', 'odeme', [['nakit', 'Nakit'], ['kredi_karti', 'Kredi kartı']]), sec('Boya', 'finish', [['', 'Renge göre'], ...Object.entries(AG_FINISH)]));
    k.append(ay);
    const f = fiyatGecerli(), L = agModuller();
    if (L.some((m) => !m.ag)) k.append(et('p', 'not', `${L.filter((m) => !m.ag).map((m) => `M${m.j + 1}`).join(', ')}: lamelli tavan değil, Albert Genau hesabına girmez; fiyatı teklifte elle yazın.`));
    if (model?.bilgi.bosluklar?.some((x) => x.dolgu !== 'bos') || moduller(spec).some((md) => Object.values(md.cephe || {}).some((t) => !['bos', 'duvar'].includes(t)))) k.append(et('p', 'not', 'Zip perdeler ve cam cepheler bu fiyata dahil değil.'));
    let toplam = 0, tam = true;
    for (const r of f?.sonuc || []) {
      const kart = et('div', 'fiyatKart');
      if (r.ok) {
        toplam += r.ok.satisFiyati;
        const tablo = et('table', ''), b = et('tbody', '');
        for (const x of r.ok.kalemler || []) b.append(et('tr', '', et('td', '', x.label), et('td', 'sag', (Number(x.miktar) || 0).toLocaleString('tr-TR', { maximumFractionDigits: 3 })), et('td', 'sag', kgYazi(x.agirlikKg)), et('td', 'sag', tl(x.toplam))));
        tablo.append(b);
        const fark = Math.abs(r.ok.girdi.yapilabilirDerinlikMm - r.ok.girdi.derinlikMmGirilen) > 1 ? ` · üretilen derinlik ${r.ok.girdi.yapilabilirDerinlikMm} mm` : '';
        kart.append(et('div', 'fiyatBas', et('b', '', `M${r.j + 1} · ${r.ok.tipAdi}`), et('span', '', tl(r.ok.satisFiyati))),
          et('small', '', `${r.ok.girdi.genislikMm} × ${r.ok.girdi.derinlikMmGirilen} mm · ${r.ok.girdi.modulSayisi} modül${fark} · maliyet ${tl(r.ok.maliyetIndirimli)}`),
          et('details', '', et('summary', '', `Malzeme listesi (${(r.ok.kalemler || []).length} kalem${r.ok.toplamAgirlikKg ? ` · ≈ ${Math.round(r.ok.toplamAgirlikKg).toLocaleString('tr-TR')} kg` : ''})`), tablo,
            ...(r.ok.agirligiOlmayanKalem ? [et('p', 'not', `Ağırlık Albert Genau listesindendir; ${r.ok.agirligiOlmayanKalem} kalemin (conta, kumanda vb.) ağırlığı listede yok, toplama girmedi.`)] : [])));
      } else if (r.derinlik) {
        tam = false;
        kart.append(et('b', '', `M${r.j + 1}: derinlik standart ölçüye denk gelmiyor`),
          et('div', 'ikili', dugme(`${(r.derinlik.alt / 1000).toLocaleString('tr-TR')} m yap`, false, () => derinlikSec(r.j, r.derinlik.alt)),
            dugme(`${(r.derinlik.ust / 1000).toLocaleString('tr-TR')} m yap`, false, () => derinlikSec(r.j, r.derinlik.ust))));
      } else { tam = false; kart.append(et('b', '', `M${r.j + 1}: ${r.hata || 'hesaplanamadı'}`)); }
      k.append(kart);
    }
    if (f?.sonuc?.length && tam && agKarisik()) k.append(et('p', 'not', KARISIK()));
    else if (f?.sonuc?.length && tam) k.append(et('div', 'fiyatToplam', et('span', '', 'Satış fiyatı (KDV hariç)'), et('b', '', tl(toplam))));
    const btn = dugme(fiyatBekle ? 'Hesaplanıyor…' : f?.sonuc ? 'Yeniden hesapla' : 'Fiyatı hesapla', false, fiyatIste);
    btn.className = f?.sonuc ? '' : 'ana'; btn.disabled = fiyatBekle;
    if (!f && fiyat?.sonuc) k.append(et('p', 'not', 'Tasarım ya da ayar değişti; fiyatı yeniden hesaplayın.'));
    if (L.some((m) => m.ag)) k.append(btn);
  }
  const cam = camListesi();
  if (cam.length) {
    const b = et('tbody', '');
    for (const c of cam) b.append(et('tr', '', et('td', '', `${c.yer} · ${c.tur}`), et('td', 'sag', `${c.adet} ad`), et('td', 'sag', `${Math.round(c.w * 1000)} × ${Math.round(c.h * 1000)}${c.h2 != null ? `/${Math.round(c.h2 * 1000)}` : ''}`), et('td', 'sag', `${kgYazi(camKg(c))}/ad`)));
    k.append(et('details', '', et('summary', '', `Cam listesi (${cam.reduce((t, c) => t + c.adet, 0)} adet · ≈ ${Math.round(cam.reduce((t, c) => t + camKg(c) * c.adet, 0)).toLocaleString('tr-TR')} kg)`),
      et('p', 'not', 'Açıklık ÷ kanat ölçüsüdür; siparişten önce sistemin cam düşümünü uygulayın. C60, Aldox, alüminyum ve kavisli camda her yandan 5 mm düşülmüştür.'), et('table', '', b)));
  }
  const ind = dugme('⬇ Sipariş listesi (Excel/CSV)', false, siparisCsv); k.append(ind);
}
function fiyatKalem() {
  const f = fiyatGecerli(); if (!f?.sonuc?.length || f.sonuc.some((r) => !r.ok) || agKarisik()) return {};
  const t = (a) => Math.round(f.sonuc.reduce((s, r) => s + (Number(r.ok[a]) || 0), 0) * 100) / 100;
  return { birimFiyat: t('satisFiyati'), maliyet: t('maliyetIndirimli'), montaj: t('montajBedeli'), ...(DIL.tr ? {} : { paraBirimi: 'TRY' }) };
}

// ---------- hızlı teklif: giderleri ve kârı söyle, fiyat çıksın, teklif ve PDF hazırlansın ----------
let teklifDinle = null;
function teklifAc(r) {
  const ag = ozellik.includes('fiyat') && agModuller().every((m) => m.ag); // bioklimatik malzeme fiyatı Albert Genau hesabından
  const d = document.createElement('dialog'); d.className = 'arDialog linkDialog anlatDialog teklifDialog';
  const g = { maliyet: 0, montaj: +fiyatAyar.montaj || 0, imalat: +fiyatAyar.imalat || 0, kar: +fiyatAyar.kar || 0, iskonto: +fiyatAyar.iskonto || 0, karTl: null };
  const durum = et('p', 'not', SesTanima ? 'Söyleyin ya da alanları elle doldurun.' : 'Yazın ya da alanları elle doldurun.');
  const soz = document.createElement('textarea'); soz.rows = 2; soz.maxLength = 400; soz.placeholder = 'Montaj 15 bin, imalat 20 bin, kâr yüzde 25, müşteri…'; soz.setAttribute('aria-label', 'Gider ve kârı söyleyin');
  let yabanci = null; // söylenen tutar başka para birimindeyse kodu
  const alan = {}, giris = (ad, k) => { const i = document.createElement('input'); i.type = 'text'; i.inputMode = 'decimal'; i.setAttribute('aria-label', ad); alan[k] = i;
    i.onchange = () => { if (!DIL.tr && k !== 'kar' && k !== 'iskonto') yabanci = yabanciPara(i.value, DIL.pb); g[k] = Math.max(0, para_(i.value)); if (k === 'kar') g.karTl = null; yaz(); if (k === 'iskonto') hesapla_(); }; return et('label', 'linkSat', et('span', '', ad), i); };
  const para_ = (s) => DIL.kod === 'en' ? Number(String(s).replace(/[^\d.]/g, '')) || 0 : Number(String(s).replace(/[^\d.,]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) || 0;
  const musteri = document.createElement('input'); musteri.type = 'text'; musteri.maxLength = 200; musteri.placeholder = 'Ad soyad ya da firma'; musteri.setAttribute('aria-label', 'Müşteri'); musteri.value = spec.musteri || '';
  musteri.oninput = () => ciz_();
  const ozet = et('div', 'teklifOzet');
  const sonucAg = () => { const f = ag && fiyatGecerli(); return f?.sonuc || null; };
  const toplam = () => {
    const L = sonucAg(); if (ag && (!L || L.some((x) => !x.ok))) return null;
    const malzeme = (L || []).reduce((t, x) => t + (Number(x.ok.maliyetIndirimli) || 0), 0) + g.maliyet; if (!(malzeme > 0)) return null;
    const kar = g.karTl ?? malzeme * g.kar / 100, y = (v) => Math.round(v * 100) / 100;
    if (!DIL.tr && ag) { const ek = [g.maliyet, g.montaj, g.imalat, g.karTl || 0]; return ek.some((v) => v > 0) ? { karisik: true, malzeme: y(malzeme - g.maliyet) } : { malzeme: y(malzeme), kar: y(kar), satis: y(malzeme + kar), pb: 'TRY' }; }
    return { malzeme: y(malzeme), kar: y(kar), satis: y(malzeme + kar + g.montaj + g.imalat) };
  };
  const yaz = () => { for (const k in alan) alan[k].value = k === 'kar' && g.karTl != null ? '' : g[k] ? g[k].toLocaleString(DIL.loc, { maximumFractionDigits: 2 }) : ''; alan.kar.placeholder = g.karTl != null ? T(ph(g.karTl)) : '0'; ciz_(); };
  const hesapla_ = () => { // montaj, imalat ve kâr sonradan eklenir; Albert Genau'dan yalnız iskontolu malzeme maliyeti gerekir
    Object.assign(fiyatAyar, { montaj: g.montaj, imalat: g.imalat, kar: g.kar, iskonto: g.iskonto }); localStorage.setItem(ayarAd(), JSON.stringify(fiyatAyar));
    if (ag) fiyatIste(); ciz_();
  };
  const duyulan = (x) => {
    for (const k of ['maliyet', 'montaj', 'imalat', 'kar', 'iskonto']) if (x.gider[k] != null) g[k] = x.gider[k];
    if (x.gider.karTl != null) g.karTl = x.gider.karTl; else if (x.gider.kar != null) g.karTl = null;
    if (x.musteri) musteri.value = x.musteri;
    if (!DIL.tr && ['maliyet', 'montaj', 'imalat', 'karTl'].some((k) => x.gider[k] != null)) yabanci = x.yabanci || null;
  };
  const hizliVar = ozellik.includes('hizliTeklif');
  const kaydet = dugme(hizliVar ? 'Teklifi kaydet, PDF’i hazırla' : 'Teklife ekle', false, () => {
    const t = toplam(); if (!t) return; const ad = musteri.value.trim();
    if (t.karisik) { spec.musteri = ad || spec.musteri; ekle({ kalem: {} }); d.close(); return; } // fiyatı kullanıcı teklifte yazar
    if (hizliVar && !ad) { durum.textContent = 'Müşteri adını yazın ya da söyleyin.'; musteri.focus(); return; }
    spec.musteri = ad || spec.musteri;
    ekle({ hizli: hizliVar ? { musteri: ad } : null, kalem: { birimFiyat: t.satis, maliyet: t.malzeme, montaj: g.montaj, imalat: g.imalat, ...(DIL.tr ? {} : { paraBirimi: t.pb || DIL.pb }) } });
    d.close();
  }); kaydet.className = 'ana';
  const ciz_ = () => {
    const L = sonucAg(), t = toplam(), c = []; kaydet.disabled = !t;
    if (!DIL.tr) kaydet.textContent = t?.karisik ? 'Fiyatsız teklife ekle' : hizliVar ? 'Teklifi kaydet, PDF’i hazırla' : 'Teklife ekle';
    if (yabanci) c.push(et('p', 'not', yabanciNot(yabanci)));
    const sor = L?.find((x) => x.derinlik);
    if (ag && fiyatBekle) c.push(et('p', 'not', 'Albert Genau malzeme fiyatı hesaplanıyor…'));
    else if (sor) c.push(et('b', '', `${sy(moduller(spec)[sor.j].derinlik)} m derinlik üretilmiyor. Hangisi olsun?`), et('div', 'ikili', ...[sor.derinlik.alt, sor.derinlik.ust].map((v) => dugme(`${(v / 1000).toLocaleString('tr-TR')} m`, false, () => { derinlikSec(sor.j, v); ciz_(); }))));
    else if (L?.some((x) => x.hata)) c.push(et('p', 'not', L.find((x) => x.hata).hata));
    else if (t?.karisik) {
      const s = (a, v, pb) => et('div', 'linkSat', et('span', '', a), et('b', '', ph(v, pb)));
      c.push(s('Albert Genau malzemesi', t.malzeme, 'TRY'), ...[['Ek malzeme', g.maliyet], ['Montaj', g.montaj], ['İmalat', g.imalat], ['Kâr', g.karTl]].filter(([, v]) => v > 0).map(([a, v]) => s(a, v)), et('p', 'not', KARISIK()));
    } else if (t) {
      const s = (a, v, b) => et('div', 'linkSat' + (b ? ' buyuk' : ''), et('span', '', a), et('b', '', ph(v, t.pb)));
      c.push(s('Malzeme', t.malzeme), s('Kâr', t.kar), s('Montaj', g.montaj), s('İmalat', g.imalat), s('Satış fiyatı (+ KDV)', t.satis, true));
      if (ag && !g.maliyet && moduller(spec).some((md) => Object.values(md.cephe || {}).some((x) => !['bos', 'duvar'].includes(x)))) c.push(et('p', 'not', 'Cephedeki zip perde ve camlar bu fiyatta yok. Maliyetini “Ek malzeme”ye yazın.'));
    } else c.push(et('p', 'not', 'Malzeme maliyetini yazın ya da söyleyin: “malzeme 200 bin”.'));
    ozet.replaceChildren(...c);
  };
  const dinle = () => { const x = giderCoz(soz.value); if (!Object.keys(x.gider).length && !x.musteri) return; const isk = g.iskonto; duyulan(x); yaz(); if (g.iskonto !== isk) hesapla_(); };
  const mik = mikrofon(soz, durum, () => {}, () => { dinle(); durum.textContent = 'Rakamları kontrol edin, yanlışı elle düzeltin.'; });
  soz.onchange = dinle; teklifDinle = ciz_;
  d.append(et('h3', '', '🎙 Hızlı teklif'), durum, et('div', 'anlSatir', soz, mik), et('label', 'linkSat', et('span', '', 'Müşteri'), musteri),
    giris(ag ? `Ek malzeme (${DIL.simge()})` : `Malzeme maliyeti (${DIL.simge()})`, 'maliyet'), giris(`Montaj (${DIL.simge()})`, 'montaj'), giris(`İmalat (${DIL.simge()})`, 'imalat'), giris('Kâr (%)', 'kar'), ...(ag ? [giris('Alış iskontosu (%)', 'iskonto')] : []),
    ozet, kaydet, dugme('Kapat', false, () => d.close()));
  d.onclose = () => { mik.birak(); teklifDinle = null; d.remove(); fiyatAyar.montaj = g.montaj; fiyatAyar.imalat = g.imalat; fiyatAyar.kar = g.kar; localStorage.setItem(ayarAd(), JSON.stringify(fiyatAyar)); fiyatCiz(); };
  if (r) duyulan(r);
  document.body.append(d); d.showModal(); yaz(); if (ag) hesapla_();
}

// ---------- AR: telefonun kendi AR görüntüleyicisiyle bahçede gerçek ölçüde ----------
let arBekle = false;
async function arAc() {
  if (arBekle) return;
  if (!IZLE && !ozellik.includes('ar')) { bildir('AR için uygulamayı güncelleyin.'); return; }
  arBekle = true; bildir('AR modeli hazırlanıyor…', 20000);
  try {
    const { arDosyalari, b64 } = await import('./ar.js');
    const { glb, usdz } = await arDosyalari(model.root, model.olcu);
    const veri = { glb: b64(glb), usdz: usdz ? b64(usdz) : null, ad: spec.ad || baslikYazi() };
    if (IZLE) {
      const r = await fetch(`${API_KOK}/tasarim3d/paylasim/${encodeURIComponent(IZLE)}/ar`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(veri) });
      if (!r.ok) throw new Error('AR modeli yüklenemedi');
      arBekle = false; location.href = DIL.link((await r.json()).url); return;
    }
    gonder({ type: 'ar', ...veri });
  } catch (h) { arBekle = false; bildir(h.message || 'AR modeli hazırlanamadı'); }
}
window.tasarimAr = (v) => {
  arBekle = false;
  if (v?.hata || !v?.url) { bildir(v?.hata || 'AR modeli yüklenemedi'); return; }
  if (RN) { bildir('AR sayfası açıldı. "AR\'da gör"e dokunun.'); return; }
  bildir('AR modeli hazır', 1500);
  const d = document.createElement('dialog'); d.className = 'arDialog';
  const a = document.createElement('a'); a.href = DIL.link(v.url); a.target = '_blank'; a.rel = 'noopener'; a.className = 'ana'; a.textContent = 'AR sayfasını aç';
  const k = document.createElement('button'); k.textContent = 'Kapat'; k.onclick = () => d.close();
  d.append(et('p', '', 'AR modeli hazır. Sayfada telefonla okutulacak QR kodu da var.'), a, k);
  a.onclick = () => setTimeout(() => d.close(), 300);
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
};


// ---------- gerçekçi render: cihazda, ücretsiz (yumuşak gölge biriktirme + gökyüzü + çim + sahne objeleri) ----------
let renderOrtam = null; // gunesKur bu ön ayarı okur
const RENDER_ORTAM = {
  gunduz: { ad: 'Güneşli', a: 215, y: 52, gunesRenk: [1, 0.95, 0.86], gokRenk: [0.8, 0.9, 1], pay: 0.3, zem: [0.32, 0.4, 0.24] },
  aksam: { ad: 'Gün batımı', a: 245, y: 12, gunesRenk: [1, 0.58, 0.3], gokRenk: [0.55, 0.6, 0.85], pay: 0.45, zem: [0.3, 0.32, 0.22], poz: 0.8 },
  bulutlu: { ad: 'Bulutlu', a: 200, y: 62, gunesRenk: [0.92, 0.93, 0.95], gokRenk: [0.86, 0.9, 0.97], pay: 0.82, zem: [0.3, 0.36, 0.24] },
  gece: { ad: 'Gece', a: 215, y: 46, gece: true },
};
let cimen = null;
function cimenDoku() {
  const n = 512, c = kopyaTuval(n, n), x = c.getContext('2d');
  x.fillStyle = '#5d7a3a'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 90; i++) { const r = 30 + Math.random() * 90, a = Math.random() * n, b = Math.random() * n, g = x.createRadialGradient(a, b, 0, a, b, r), k = Math.random() < 0.5 ? '78,104,46' : '112,138,64'; g.addColorStop(0, `rgba(${k},.35)`); g.addColorStop(1, `rgba(${k},0)`); x.fillStyle = g; x.fillRect(a - r, b - r, 2 * r, 2 * r); }
  for (let i = 0; i < 60000; i++) { const g = 70 + Math.random() * 90; x.fillStyle = `rgba(${g * 0.75},${g},${g * 0.45},.35)`; x.fillRect(Math.random() * n, Math.random() * n, 1, 2.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70); t.anisotropy = 8; return t;
}
const gokArka = studyoGok.clone(); gokArka.needsUpdate = true;
function renderEkler(o) { // seçilen sahne objeleri yapının çevresine geçici olarak eklenir
  const k = kapsam(spec), cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2, L = [], O = (tip, x, z, aci = 0) => L.push({ tip, x, z, aci });
  if (o.mobilya) { O('masa', cx, cz); if (k.W > 4) O('kanepe', k.x0 + 1.4, cz + 0.4, 0); }
  if (o.insan) { O('insan', cx + 1.1, k.z0 - 1.3); if (k.W > 5) O('insan', k.x0 + 0.8, cz); }
  if (o.agac) { O('agac', k.x1 + 3.5, k.z0 + 0.5); O('agac', k.x0 - 3.8, k.z1 - 1); }
  if (o.cali) { O('saksi', k.x0 - 0.7, k.z0 - 0.6); O('saksi', k.x1 + 0.7, k.z0 - 0.6); }
  return duvarDisi(L);
}
async function gercekciRender(o) {
  const yedekSpec = structuredClone(spec), yedekIsik = isikAcik, yedekGece = geceMod, ro = RENDER_ORTAM[o.ortam] || RENDER_ORTAM.gunduz;
  if (ro.gece && spec.isik === 'yok') bildir('Tasarımda aydınlatma yok; gece görüntüsü karanlık çıkar. Renk bölümünden LED ekleyebilirsiniz.', 6000);
  else bildir('Render hazırlanıyor… Birkaç saniye sürebilir.', 30000);
  await new Promise((r) => setTimeout(r, 60));
  const ek = renderEkler(o);
  if (ek.length) { spec.objeler = [...(spec.objeler || []), ...ek]; kur(); }
  renderOrtam = ro.gece ? null : o.ortam; isikAcik = !!ro.gece; geceMod = !!ro.gece; isikUygula();
  const arka = { bg: sahne.background, fog: sahne.fog, map: zemin.material.map, renk: zemin.material.color.clone() };
  if (!ro.gece) {
    cimen = cimen || cimenDoku();
    sahne.background = gokArka; sahne.backgroundIntensity = o.ortam === 'aksam' ? 0.75 : 1; sahne.fog = new THREE.Fog(new THREE.Color(0.66, 0.76, 0.84), 40, 170);
    zemin.material.map = yerDokusu(spec.yerD, 360) || cimen; zemin.material.color.setRGB(1, 1, 1); zemin.material.needsUpdate = true;
  }
  let tv;
  try {
    const w = telefon ? 1920 : 2560, h = Math.round((w * 9) / 16);
    tv = durumlu(() => {
      R.setPixelRatio(1); R.setSize(w, h, false); kam.aspect = w / h; kam.updateProjectionMatrix(); model.olcu.visible = false;
      hat.tam(telefon ? 64 : 128);
      const c = kopyaTuval(w, h); c.getContext('2d').drawImage(tuval, 0, 0, w, h);
      return c;
    });
  } finally {
    sahne.background = arka.bg; sahne.backgroundIntensity = 1; sahne.fog = arka.fog;
    zemin.material.map = arka.map; zemin.material.color.copy(arka.renk); zemin.material.needsUpdate = true;
    renderOrtam = null; isikAcik = yedekIsik; geceMod = yedekGece;
    if (ek.length) { spec = yedekSpec; kur(); }
    isikUygula(); kirli = true;
  }
  const url = tv.toDataURL('image/jpeg', 0.9), blob = await new Promise((r) => tv.toBlob(r, 'image/jpeg', 0.9));
  if (acilar.length < 8) { acilar.push({ ad: `Gerçekçi render · ${ro.ad}`, src: kucult(tv, 1100, 0.82) }); acilarCiz(); }
  bildir(acilar.length <= 8 ? 'Render teklif fotoğraflarına da eklendi' : 'Render hazır');
  sonucGoster(blob, 'gercekci-render.jpg', `Gerçekçi render · ${ro.ad}`, `<img alt="Gerçekçi render" src="${url}">`);
}
let renderAyar = { ortam: 'gunduz', insan: true, agac: true, cali: true, mobilya: true };
function renderPenceresi() {
  const d = document.createElement('dialog'); d.className = 'arDialog renderDialog';
  const ortam = et('div', 'renderOrtam', ...Object.entries(RENDER_ORTAM).map(([k, v]) => { const b = dugme(v.ad, renderAyar.ortam === k, () => { renderAyar.ortam = k; ortam.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); }); return b; }));
  const kutu = (k, ad) => { const i = document.createElement('input'); i.type = 'checkbox'; i.checked = renderAyar[k]; i.onchange = () => { renderAyar[k] = i.checked; }; return et('label', 'renderEk', i, et('span', '', ad)); };
  const al = dugme('Render al', false, async () => { d.close(); try { await gercekciRender(renderAyar); } catch (h) { console.error(h); bildir('Render alınamadı'); } }); al.className = 'ana';
  const vaz = dugme('Vazgeç', false, () => d.close());
  d.append(et('h3', '', 'Gerçekçi render'), et('p', 'not', 'Şu anki bakış açısından, yüksek çözünürlükte. Cihazınızda hesaplanır, ücretsizdir.'),
    et('span', 'etiket', 'Ortam'), ortam, et('span', 'etiket', 'Sahneye ekle'), et('div', 'renderEkler', kutu('insan', 'İnsan'), kutu('agac', 'Ağaç'), kutu('cali', 'Saksı / çalı'), kutu('mobilya', 'Mobilya')), al, vaz);
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}

// ---------- olaylar ----------
const fotoSec = () => (RN ? gonder({ type: 'fotoSec' }) : $('#dosya').click());
window.tasarimFoto = async (u) => { try { fotoAc(await (await fetch(u)).blob()); } catch { bildir('Fotoğraf açılamadı'); } };
const ISLER = {
  adim1: () => adimGit(1), adim2: () => adimGit(2), adim3: () => adimGit(3), geriAl, yinele, renderAc,
  sunum: () => { canliAyril(); if (sunum) sunumBitir(); else sunumOyna(); }, link: linkIste, linkKopyala, linkWhatsapp, canliBasla: () => canliBasla(canliAday?.slug ? canliAday : canliKayit()),
  foto: fotoSec, fotoDegis: fotoSec, fotoAl: fotoRender,
  fotoDondur: () => { foto.kose.push(foto.kose.shift()); const [x, , z] = foto.kam; foto.kam[0] = spec.en - z; foto.kam[2] = x; fotoCoz(); koseCiz(); },
  fotoYer: () => fotoArac('yer'), yer90: () => { yerDondur(Math.PI / 2); yerGuncelle(); }, fotoKose: () => fotoArac('kose'), fotoMaske: () => fotoArac('maske'), fotoIsik: () => fotoArac('isik'),
  maskeBoya: () => { foto.firca.sil = false; fircaDugme(); ipucuYaz(); }, maskeSil: () => { foto.firca.sil = true; fircaDugme(); ipucuYaz(); },
  maskeAkilli: () => { foto.firca.akilli = !foto.firca.akilli; fircaDugme(); }, maskeGeri: () => { foto.firca.geriAl(); fircaDugme(); },
  video: () => { $('#vSure').textContent = IZLE && spec.film ? filmSuresi() : videoSuresi(); $('#vFilm').hidden = !!IZLE; $('#dVideo').showModal(); },
  videoDikey: () => videoCek(true), videoYatay: () => videoCek(false), film: () => { $('#dVideo').close(); filmPaneli(true); }, kayitIptal: () => { iptal = true; },
  pdf, dxf, ekle: () => ekle(), teklif: () => teklifAc(), indir, paylas, ar: arAc, gercekci: renderPenceresi, galeri: galeriZip, anlat: anlatAc, kolay: kolayAc, kose: koseAc,
};
// basılan düğme yaylanarak yerine oturur (panel yeniden çizilse de son tıklanan seçili düğme)
let sonTik = null;
document.addEventListener('pointerup', (e) => { const b = e.target.closest('button'); sonTik = b?.dataset.k || b?.id || null; }, true);
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-is]'); if (!b) return;
  try { await ISLER[b.dataset.is](); } catch (h) { console.error(h); bildir(h.message || 'İşlem tamamlanamadı'); }
});
$('#dosya').onchange = (e) => { const d = e.target.files[0]; e.target.value = ''; if (d) { for (const x of document.querySelectorAll('dialog[open]')) x.close(); fotoAc(d); } };
$('#fircaBoy').oninput = (e) => { foto.firca.boyut = e.target.value / 1000; };
for (const k of ['#gunes', '#gunesY', '#isik', '#ton']) $(k).oninput = () => { gunesKur(); kirli = true; };
$('#dKayit').addEventListener('cancel', (e) => { e.preventDefault(); iptal = true; });


// ---------- stüdyo (giriş ekranı): menüden açılınca karşılar; teklif kaleminden açılınca atlanır ----------
const hub = $('#hub');
function hubAc() {
  if (IZLE) return;
  canliBitir();
  ozgun($('#hubFirma')).textContent = firma || ''; hub.hidden = false; document.body.classList.add('hubAcik');
  $('#hubSistemler').replaceChildren(...Object.entries(SISTEMLER).map(([k, v]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hubSistem'; b.innerHTML = simge(v.p) + `<span>${v.ad}</span>`; b.onclick = () => yeniTasarim(k); return b;
  }));
  $('#hubCevreler').replaceChildren(...CEVRELER.filter(([k]) => k !== 'temiz').map(([k, y]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hubCevreB'; b.innerHTML = `<svg viewBox="0 0 56 38" aria-hidden="true">${CEVRE_SIMGE[k]}</svg><span>${y}</span>`; b.onclick = () => yeniTasarim('bioklimatik', k); return b; }));
  if (sablonlar === null) sablonlariAl();
  hubListe();
}
function hubKapat() { hub.hidden = true; document.body.classList.remove('hubAcik'); boyut(); }
function sonKayit() { try { const k = JSON.parse(localStorage.getItem('tasarim3d_son')); return k?.sistem ? k : null; } catch { return null; } }
function hubListe() {
  if (hub.hidden) return;
  const q = ($('#hubAra').value || '').toLocaleLowerCase(DIL.kod), son = sonKayit(), L = [];
  if (son) L.push({ ad: T(`Son tasarım · ${SISTEMLER[son.sistem]?.ad || ''} ${yalnizMi(son) ? duvarOlcu(son) : `${sy(son.en)} × ${sy(son.derinlik)} m`}`), ac: () => hubDevam() });
  for (const x of sablonlar || []) L.push({ ad: x.ad, ac: () => { surumYaz([]); sablonAc(x); hubKapat(); surumSon = Date.now(); gecmis.length = 0; } });
  const F = L.filter((x) => `${x.ad} ${cevir(x.ad)}`.toLocaleLowerCase('tr').includes(q)).slice(0, 6);
  $('#hubListe').replaceChildren(...(F.length ? F.map((x) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'hubSatir'; b.textContent = x.ad; b.onclick = x.ac; return et('li', '', b); })
    : [et('li', 'hubBos', sablonlar === null ? 'Yükleniyor…' : q ? 'Eşleşen tasarım yok.' : 'Henüz kayıtlı şablon yok. Tasarımı Çizim adımında “Kaydet” ile saklayın.')]));
}
function yeniTasarim(sistem, cevre) {
  const musteri = spec.musteri || '', bos = sistem === 'bos'; if (bos) spec = hazirSpec('duvar', { bos: true, musteri });
  surumYaz([]); surumSon = Date.now(); hazirAcik = !cevre; if (!bos) spec = hazirSpec(sistem, { musteri }); if (!DIL.tr) spec.paraBirimi = DIL.ana; gecmis.length = 0; ileri.length = 0; mi = 0; planSec = null; hepsiKapali();
  if (cevre) cevreKur(cevre); if (sistem === 'duvar') bolum = 'yerlesim';
  planAcik = true; bolum = sistem === 'duvar' || bos ? 'yerlesim' : 'olcu'; editor?.sec(null);
  hubKapat(); adimGit(1); kur(); git('3d', true); cizimKur(); editor?.sigdir(); editor?.seciliArac(bos ? 'modul' : 'sec'); if (sistem === 'duvar') bolumeGit('yerlesim');
  if (cevre) bildir('Çevre eklendi. Planda sürükleyip yerini değiştirebilirsiniz.');
}
function hubDevam(uc) {
  const son = sonKayit(); if (son) spec = hazirSpec(son.sistem, son);
  gecmis.length = 0; ileri.length = 0; mi = 0; planSec = null;
  hazirAcik = false; hubKapat(); adimGit(1); kur(); cizimKur(); editor?.sigdir();
  if (uc) { planGoster(false); git('3d'); vitrin(); } else git('3d', true);
}
hub.addEventListener('click', (e) => {
  const k = e.target.closest('[data-hub]')?.dataset.hub; if (!k) return;
  if (k === 'anlat') anlatAc(); else if (k === 'kolay') kolayAc(); else if (k === 'bos') yeniTasarim('bos'); else if (k === 'kose') koseAc();
});
$('#hubAra').addEventListener('input', hubListe);
$('#adimlar .hubDon').onclick = () => hubAc();
// ---------- üyeliksiz deneme ----------
const DENE_KAYIT = 'tasarim3d_deneme', DENE_SURE = 7 * 864e5; // tasarım 7 gün saklanır, sonra silinir
let deneHazir = false, hakDolu = false; // hakDolu: SkyArt'taki tek çizim hakkı kullanıldı (taslakla birlikte 7 günde silinir)
function deneKayit() {
  try {
    const k = JSON.parse(localStorage.getItem(DENE_KAYIT));
    if (k?.spec?.sistem && Date.now() - k.zaman < DENE_SURE) return k;
    localStorage.removeItem(DENE_KAYIT);
  } catch {}
  return null;
}
function deneKaydet(ek) { if (deneHazir) try { localStorage.setItem(DENE_KAYIT, JSON.stringify({ spec: { ...spec, musteri: '' }, zaman: Date.now(), ...(SKY && { hak: hakDolu }), ...ek })); } catch {} }
function deneBaslat() {
  document.body.classList.add('izle', 'dene'); document.title = 'Üye olmadan 3B deneyin · Anında Teklif'; planAcik = false;
  const k = deneKayit();
  if (k) spec = hazirSpec(k.spec.sistem, k.spec); else { spec = hazirSpec('bioklimatik', { en: 6, derinlik: 4 }); cevreKur('villa'); }
  hakDolu = SKY && !!k?.hak;
  kur(); boyut(); git('3d', true); adimGit(1); requestAnimationFrame(dongu); deneBarCiz();
  if (hakDolu) { deneHazir = true; vitrin(); skyKapi('don'); } else deneSor(k);
}
function deneSor(kayit) {
  const d = document.createElement('dialog'); d.className = 'arDialog linkDialog kolayDialog'; d.setAttribute('aria-label', 'Üye olmadan deneyin');
  let n = 0, yer = 'villa'; const olcu = { en: 6, derinlik: 4 };
  const BOS = { temiz: 'Boş alan' };
  const kart = (svg, ad, is) => { const b = dugme('', false, is); b.innerHTML = `${svg}<span>${ad}</span>`; b.className = 'kSistem'; return b; };
  const ADIMLAR = [
    ['Nereye yapacaksınız?', () => et('div', 'kGovde',
      et('div', 'kIzgara', ...CEVRELER.map(([k, y]) => kart(`<svg viewBox="0 0 56 38" aria-hidden="true">${CEVRE_SIMGE[k]}</svg>`, BOS[k] || y, () => { yer = k; n = 1; ciz(); }))),
      ...(kayit ? [dugme(`Son denemenize devam edin: ${baslikYazi()} ${olcuYazi()}`, false, () => { d.close(); deneHazir = true; vitrin(); })] : []))],
    ['Ölçüsü yaklaşık ne kadar?', () => et('div', 'kGovde', olcuSayaci(olcu, 'Genişlik (en)', 'en', 1, 40), olcuSayaci(olcu, 'Derinlik (çıkma)', 'derinlik', 1, 20),
      et('div', 'kHazir', et('span', 'not', 'Hızlı seç:'), ...[[3, 3], [4, 3], [5, 4], [6, 4], [8, 5]].map(([a, b]) => dugme(`${a} × ${b}`, olcu.en === a && olcu.derinlik === b, () => { olcu.en = a; olcu.derinlik = b; ciz(); }))))],
    ['Sistemi seçin', () => et('div', 'kIzgara', ...Object.entries(SISTEMLER).map(([k, v]) => kart(simge(v.p), v.ad, () => { d.close(); deneKur(k, yer, olcu); })))],
  ];
  const ciz = () => {
    const [baslik, govde] = ADIMLAR[n], geri = dugme('← Geri', false, () => { n--; ciz(); }), ileri = dugme('İleri →', false, () => { n++; ciz(); }); ileri.className = 'ana';
    d.replaceChildren(et('div', 'kUst', et('span', 'not', `Adım ${n + 1} / 3`), et('div', 'kNokta', ...[0, 1, 2].map((j) => et('i', j <= n ? 'dolu' : ''))), dugme('✕', false, () => d.close(), 'Kapat')),
      et('h3', '', baslik), ...(n ? [] : [et('p', 'not', 'Üye olmadan deneyin: üç adımda 3B tasarımınız ekranda.')]), govde(), ...(n === 1 ? [et('div', 'kAlt', geri, ileri)] : n ? [geri] : []));
  };
  ciz(); d.onclose = () => { deneHazir = true; d.remove(); }; document.body.append(d); d.showModal();
}
function deneKur(sistem, yer, olcu) {
  if (sunum) sunumBitir();
  deneHazir = true; hakDolu = SKY; isikAcik = false; geceMod = false; hepsiKapali();
  spec = hazirSpec(sistem, { en: olcu.en, derinlik: olcu.derinlik }); cevreKur(yer);
  kur(); git('3d', true); deneBarCiz(); vitrin();
}
const DENE_ISTEK = { cephe: 'Cam ya da perde eklemek', sistem: 'Yeni sistem eklemek', isik: 'Işık ve aksesuar eklemek', teklif: 'Fiyatlı teklif hazırlamak', uye: 'Tasarıma devam etmek' };
function deneBarCiz() {
  const b = $('#deneBar'), ek = (y, k) => dugme(y, false, () => (SKY && k !== 'uye' ? skyKapi(k) : deneKapi(k)));
  const renkler = RAL_POPULER.slice(0, 6).map((r) => { const x = dugme('', false, () => { spec.renk = r.hex; spec.renkAd = r.ad; kur(); deneBarCiz(); }, r.ad); x.className = 'deneRenk' + (spec.renk === r.hex ? ' secili' : ''); x.style.background = r.hex; x.setAttribute('aria-pressed', spec.renk === r.hex); return x; });
  if (SKY) {
    const kesif = dugme('Keşif iste', false, () => kesifeGit()); kesif.className = 'ana';
    b.replaceChildren(et('div', 'deneRenkler', ...renkler),
      et('div', 'deneEkle', ...(yalnizMi(spec) ? [] : [dugme('Ölçüyü düzelt', false, skyOlcu)]), ek('+ Cam / perde ekle', 'cephe'), ek('+ Sistem ekle', 'sistem'), ek('+ Işık ekle', 'isik')),
      et('div', 'deneAlt', dugme('Baştan başla', false, () => (hakDolu ? skyKapi('hak') : deneSor(null))), ek('Firmayım, devam et', 'uye')), kesif);
    b.hidden = false; return;
  }
  const uye = ek('Ücretsiz üye ol', 'uye'); uye.className = 'ana';
  b.replaceChildren(et('div', 'deneRenkler', ...renkler), et('div', 'deneEkle', ek('+ Cam / perde ekle', 'cephe'), ek('+ Sistem ekle', 'sistem'), ek('+ Işık ekle', 'isik'), ek('Teklif hazırla', 'teklif')),
    et('div', 'deneAlt', dugme('Baştan başla', false, () => deneSor(null)), uye));
  b.hidden = false;
}
function deneKapi(istek) {
  const d = document.createElement('dialog'); d.className = 'arDialog linkDialog deneKapi';
  const git_ = (yol) => async (e) => {
    const bas = e.currentTarget, eski = bas.textContent;
    for (const b of d.querySelectorAll('button')) b.disabled = true;
    bas.textContent = 'Tasarımınız saklanıyor…';
    let id = null;
    try { const r = await fetch(`${API_KOK}/tasarim3d/deneme`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spec, ...(KAYNAK && { kaynak: KAYNAK }) }), signal: AbortSignal.timeout(8000) }); if (r.ok) id = (await r.json()).id; } catch {}
    deneKaydet({ id, uyelik: true }); // bağlantı koptuysa uygulama girişten sonra tasarımı kendisi yollar
    // Başka sitenin içindeyken bu depoyu üyelik sayfası göremez; tasarım yalnız adresteki kodla taşınır.
    if (!id && window.top !== window) {
      for (const b of d.querySelectorAll('button')) b.disabled = false;
      bas.textContent = eski; bildir('Bağlantı kurulamadı. Lütfen tekrar deneyin.', 6000); return;
    }
    const u = new URL(DIL.link(yol), location.href); if (id) u.searchParams.set('deneme', id);
    window.top.location.href = u.href; // assign() başka kökenli üst pencerede yasak
  };
  const uye = dugme('Ücretsiz üye ol ve devam et', false, git_('/register')); uye.className = 'ana';
  d.append(et('h3', '', `${DENE_ISTEK[istek]} için üye olun`),
    et('p', '', `${baslikYazi()} ${olcuYazi()} tasarımınız sizi bekler; üye olunca kaldığınız yerden eklemeye devam edersiniz.`),
    et('ul', 'deneMadde', et('li', '', '3B Tasarım 7 gün ücretsiz, sonra ek pakettir'), et('li', '', 'Ücretsiz planda ayda 5 teklif'), et('li', '', 'Kredi kartı istenmez')),
    uye, dugme('Zaten üyeyim', false, git_('/login')), dugme('Bakmaya devam et', false, () => d.close()),
    et('p', 'not', 'Deneme tasarımı 7 gün saklanır, sonra silinir.'));
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}

// ---------- SkyArt sitesindeki tek çizim ----------
const SKY_URUN = { bioklimatik: 'bioclimatic-pergola', camTavan: 'hareketli-cam-tavan', sabitCamTavan: 'sabit-cam-tavan', giyotin: 'giyotin-cam', zip: 'zip-perde', surme: 'surme-cam', katlanir: 'katlanir-cam', pergola: 'pergola-tavan', pergolaKompozit: 'kompozit-tavan', sabitTavan: 'panel-tavan' };
const SKY_EK = { cephe: 'cam ya da perde', sistem: 'ikinci sistem', isik: 'ışık' };
/** SkyArt teklif formu: sistem, ölçü ve renk dolu açılır; kişisel veri taşınmaz. */
function kesifeGit(ek) {
  const don = new URLSearchParams(location.search).get('don'), yol = ['en', 'es', 'de', 'it'].includes(don) ? `/${don}` : '';
  const q = new URLSearchParams({ k: '3b', en: yalnizMi(spec) ? '' : spec.en, boy: yalnizMi(spec) ? '' : spec.derinlik, renk: T(spec.renkAd || ''), urun: SKY_URUN[spec.sistem] || '' });
  if (SKY_EK[ek]) q.set('ek', T(SKY_EK[ek]));
  window.top.location.href = `https://skyart-group.com${yol}/teklif-al?${q}#form`;
}
function skyOlcu() {
  const d = document.createElement('dialog'); d.className = 'arDialog linkDialog kolayDialog'; const o = { en: spec.en, derinlik: spec.derinlik };
  const tamam = dugme('Uygula', false, () => { spec.en = o.en; spec.derinlik = o.derinlik; kur(); deneBarCiz(); d.close(); vitrin(); }); tamam.className = 'ana';
  d.append(et('h3', '', 'Ölçüyü düzelt'), et('div', 'kGovde', olcuSayaci(o, 'Genişlik (en)', 'en', 1, 40), olcuSayaci(o, 'Derinlik (çıkma)', 'derinlik', 1, 20)), et('div', 'kAlt', dugme('Vazgeç', false, () => d.close()), tamam));
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
/** Hak dolunca ya da ekleme istenince: ev sahibi keşfe, firma üyeliğe, isteyen çizimine döner. */
function skyKapi(istek) {
  const d = document.createElement('dialog'), eklemeMi = !!SKY_EK[istek]; d.className = 'arDialog linkDialog deneKapi';
  const [baslik, metin] = eklemeMi ? ['Bunu da ekleyelim', 'Bu sayfada tek sistem çizilir. İsteğinizi keşif notuna yazalım, birlikte netleştirelim.']
    : [istek === 'don' ? 'Önceki çiziminiz duruyor' : 'Çiziminiz hazır', 'Bu sayfada bir proje çizebilirsiniz. Ölçüsünü ve rengini değiştirmeye devam edebilirsiniz.'];
  const kesif = dugme(eklemeMi ? 'Notuma ekle ve keşif iste' : 'Evime yaptıracağım: keşif iste', false, () => kesifeGit(istek)); kesif.className = 'ana';
  d.append(et('h3', '', baslik), et('p', '', metin), kesif, et('p', 'not', 'Çizdiğiniz sistem ve ölçü forma yazılır. Fiyat, yerinde ölçüden sonra verilir.'),
    dugme('Firmayım: çizmeye devam et', false, () => { d.close(); deneKapi('uye'); }), et('p', 'not', 'AnındaTeklif, SkyArt ekibinin firmalar için geliştirdiği yazılımdır.'),
    dugme('Çizimime dön', false, () => d.close()));
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}

window.tasarimBasla = (v) => {
  canliBitir(true); canliAday = null;
  adimGit(1); sonFoto = null; sonRender = null; gecmis.length = 0; ileri.length = 0; mi = 0;
  firma = v.firma || ''; logo = v.logo || '';
  ozellik = Array.isArray(v.ozellik) ? v.ozellik : [];
  if (RN) SesTanima = ozellik.includes('ses') ? UygulamaSesi : null;
  modeller = null; modelBekler = null; sablonlar = null; sablonBekle = false; fiyat = null; fiyatBekle = false; // uygulama sunucu şablonlarını destekliyorsa oradan yeniden alınır
  acilar = (Array.isArray(v.acilar) ? v.acilar : []).filter((a) => a && /^data:image\/jpeg;base64,/.test(a.src)).slice(0, 8).map((a) => ({ ad: String(a.ad || 'Görünüm').slice(0, 60), src: a.src }));
  if (v.spec?.sistem) { const { surumler: S, ...sp } = v.spec; spec = hazirSpec(sp.sistem, sp); if (!DIL.tr && !spec.paraBirimi) spec.paraBirimi = DIL.ana; surumYaz(surumOku(S)); surumSon = Date.now(); }
  if (v.musteri && !spec.musteri) spec.musteri = v.musteri;
  hepsiKapali();
  planSec = null; kur(); git('3d', true); cizimKur(); editor.sigdir();
  if (v.spec && v.render) sonRender = { kucuk: v.render, imza: imza() };
  if (!v.spec?.sistem) hubAc(); else hubKapat();
  // Claude bağlantısıyla gelen kalem: tasarım hazır, görseli ve çizimleri burada üretilip kendiliğinden geri gönderilir.
  if (v.otomatik && v.spec?.sistem) setTimeout(async () => { await modelBekle(spec); ekle(); }, 600);
};
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.data?.kaynak !== 'anindateklif') return;
  if (e.data.type === 'basla') window.tasarimBasla(e.data);
  if (e.data.type === 'cagri' && ['tasarimLink', 'tasarimSablonlar', 'tasarimFiyat', 'tasarimAr', 'tasarimModeller'].includes(e.data.fn)) window[e.data.fn](e.data.v);
});

editor = planKur($('#plan'), {
  spec: () => spec,
  kaydet: (yeni, sc) => { hazirAcik = false; planSec = sc; if (sc?.tur === 'modul') mi = sc.i; degisti(() => { spec = yeni; }); },
  sec: planSecildi,
  bildir,
  dikmeler: () => model?.bilgi?.dikmeler || [],
  cepheUrunleri: (i, y) => { const m = moduller(spec)[i]; return m ? cepheUrunleri(m, y) : []; }, cepheKoy: (i, y, v) => cepheKoy(i, y, v),
  geriAl, yinele, temizle, ekleAc,
  uc: () => { planGoster(false); git('3d', true); },
  ayar: (sc) => { planGoster(false); git('3d', true); orb.autoRotate = false; bolum = yalnizMi(spec) || sc.tur !== 'modul' ? 'yerlesim' : 'cephe'; cizimKur(); $('#dock').scrollTop = 0; },
  koseDon: (i, yan) => { mi = i; koseEkle(yan); },
  silindi: () => { tekil = {}; bildir('Silindi', 5000, true); },
  calistir: (sc) => { planGoster(false); git('3d', true); orb.autoRotate = false; kartAc({ ...sc }); },
});
const yerel = ['localhost', '127.0.0.1'].includes(location.hostname);
if (IZLE) {
  izleBaslat();
} else if (DENE) {
  deneBaslat();
} else if (!gomulu && !yerel) {
  document.body.innerHTML = `<p style="padding:32px;max-width:40ch">3B Tasarım, AnındaTeklif uygulamasının içinden açılır. <a style="color:#4f46e5" href="${DIL.link('/')}">Uygulamaya git</a></p>`;
} else {
  kur(); boyut(); git('3d', true); adimGit(1); requestAnimationFrame(dongu); gonder({ type: 'hazir' });
  if (!gomulu) hubAc();
}
