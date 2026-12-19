import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { DOLGULAR, ORTULER, SISTEMLER, hazirSpec, normalize, olustur, hesapla, moduller, kapsam, ortaklar, kayAraligi } from './model.js';
import { RAL, RAL_POPULER, CAMLAR, DOKULAR, ZIP_RENK } from './renkler.js';
import { teknikCizimler, teknikFoy } from './cizim.js';
import { kameraCoz, kameraYansit } from './perspektif.js';
import { fotoAnaliz, ortamYap, malzemeIsle, golgeMalzeme, hatKur, firca } from './foto.js';

const $ = (q) => document.querySelector(q);
const RN = window.ReactNativeWebView;
const gomulu = !!RN || window.parent !== window;
const gonder = (m) => (RN ? RN.postMessage(JSON.stringify(m)) : gomulu && window.parent.postMessage({ ...m, kaynak: 'tasarim3d' }, location.origin));

// ---------- sahne ----------
const sahneEl = $('#sahne'), tuval = $('#tuval');
const telefon = matchMedia('(pointer:coarse)').matches;
const R = new THREE.WebGLRenderer({ canvas: tuval, antialias: false, alpha: true });
R.shadowMap.enabled = true;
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
const zemin = new THREE.Mesh(new THREE.CircleGeometry(180, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: zeminDoku(), roughness: 0.95 }));
zemin.receiveShadow = true;
const golge = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), golgeMalzeme());
golge.receiveShadow = true; golge.visible = false; golge.renderOrder = -1;
sahne.add(zemin, golge);

// ortam: stüdyoda hafif bulutlu gökyüzü, fotoğraf modunda fotoğrafın kendisi
const pm = new THREE.PMREMGenerator(R);
const STUDYO = { ust: [0.16, 0.33, 0.62], ufuk: [0.66, 0.76, 0.84], zem: [0.42, 0.41, 0.38], goklu: true, bulut: true };
const studyoGok = ortamYap(STUDYO), studyoOrtam = pm.fromEquirectangular(studyoGok);
const sis = new THREE.Fog(new THREE.Color().setRGB(...[0, 1, 2].map((k) => THREE.DataUtils.fromHalfFloat(studyoGok.image.data[256 * 1024 * 4 + k]))), 45, 150); // ufukla aynı renk
sahne.environment = studyoOrtam.texture; sahne.background = studyoGok; sahne.fog = sis;
const hat = hatKur({ R, sahne, kam, gunes, gok, golge });
const ORNEK = telefon ? 24 : 48;

const M = {
  frame: new THREE.MeshStandardMaterial({ metalness: 0.2, roughness: 0.5 }),
  lamel: new THREE.MeshStandardMaterial({ metalness: 0.12, roughness: 0.55 }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#b9d6d2', roughness: 0.03, metalness: 0, ior: 1.92, transparent: true, opacity: 0.1, premultipliedAlpha: true, side: THREE.DoubleSide, depthWrite: false }),
  panel: new THREE.MeshStandardMaterial({ color: '#dcdedf', roughness: 0.6, metalness: 0.15 }),
  fabric: new THREE.MeshStandardMaterial({ color: '#e9e3d5', roughness: 0.95, side: THREE.DoubleSide }),
  zip: new THREE.MeshStandardMaterial({ color: '#666c70', roughness: 0.95, transparent: true, opacity: 0.84, side: THREE.DoubleSide }),
  pad: new THREE.MeshStandardMaterial({ color: '#d3cfc5', roughness: 0.95 }),
  wall: new THREE.MeshStandardMaterial({ color: '#e6dfd1', roughness: 0.96 }),
  fitil: new THREE.MeshStandardMaterial({ color: '#17191b', roughness: 0.9, metalness: 0 }),
  led: new THREE.MeshStandardMaterial({ color: '#f4efe4', emissive: '#ffd9a0', emissiveIntensity: 0.25, roughness: 0.6 }),
  kompozit: new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.3 }),
};
M.tavanCam = M.glass.clone();
malzemeIsle(M);
function camUygula(mt, c) { mt.color.set(c.hex); mt.opacity = c.a; mt.roughness = c.r ?? 0.03; mt.metalness = c.p ?? 0; mt.needsUpdate = true; }

// ---------- durum ----------
let spec = hazirSpec('camTavan');
let model = null, firma = '', logo = '';
let olcuAcik = true, gorunum = '3d', kirli = true, kayitta = false;
const acik = { tavan: 0, surme: 0, giyotin: 0, katlanir: 0, zip: 0 };
const hedef = { ...acik };
let foto = null; // { c, oran, kose:[[x,y]*4], kam, an: çözümleme, tex, firca }
let sonRender = null; // { once, sonra, kucuk, imza }; tekliften gelende yalnız kucuk + imza
let sonFoto = null; // adım değişince fotoğraf, köşeler ve boyama kaybolmasın
let tween = null;

try { const k = JSON.parse(localStorage.getItem('tasarim3d_son')); if (k?.sistem) spec = hazirSpec(k.sistem, k); } catch {}

function kur() {
  if (model) {
    sahne.remove(model.root);
    model.root.traverse((o) => { o.geometry?.dispose(); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } else if (o.isLine) o.material.dispose(); });
  }
  const dk = DOKULAR[spec.doku] || DOKULAR.ince;
  M.frame.color.set(spec.renk); M.frame.roughness = dk.r; M.frame.metalness = dk.m;
  M.lamel.color.set(spec.renk).lerp(new THREE.Color('#fff'), 0.12); M.lamel.roughness = dk.r + 0.05; M.lamel.metalness = dk.m;
  M.kompozit.color.set(spec.renk).lerp(new THREE.Color('#fff'), 0.05);
  camUygula(M.glass, CAMLAR[spec.camTip] || CAMLAR.seffaf); camUygula(M.tavanCam, CAMLAR[spec.tavanCam] || CAMLAR.seffaf);
  M.zip.color.set((ZIP_RENK[spec.zipRenk] || ZIP_RENK.antrasit).hex);
  model = olustur(spec, M);
  spec = model.spec;
  sahne.add(model.root);
  for (const k in acik) model.anim[k].forEach((f) => f(acik[k]));
  model.olcu.visible = olcuAcik && !foto;
  model.root.traverse((o) => { if (o.name === 'cevre') o.visible = !foto; });
  gunesKur();
  try { localStorage.setItem('tasarim3d_son', JSON.stringify({ ...spec, musteri: '' })); } catch {}
  arayuz();
  if (foto) fotoCoz();
  kirli = true;
  tutamakKur();
}

function gunesKur() {
  const kp = kapsam(spec), r = Math.hypot(kp.W, kp.D, kp.H) / 2 + 1.2, der = THREE.MathUtils.degToRad;
  const an = foto?.an || { gunesRenk: [1, 0.95, 0.86], gokRenk: [0.8, 0.9, 1], zem: STUDYO.zem, pay: 0.3, poz: 0.95 };
  const a = foto ? foto.kam[3] + der(+$('#gunes').value) : der(215), y = der(foto ? +$('#gunesY').value : 46);
  const ton = foto ? +$('#ton').value / 100 : 0, g = foto ? +$('#isik').value / 100 : 1, E = Math.PI * an.poz * g, k = an.pay;
  hat.hedef.set((kp.x0 + kp.x1) / 2, kp.H / 2, (kp.z0 + kp.z1) / 2); hat.yon.set(Math.sin(a) * Math.cos(y), Math.sin(y), Math.cos(a) * Math.cos(y)); hat.uzak = r * 2.5;
  for (const l of [gunes, gok]) {
    l.target.position.copy(hat.hedef);
    const s = l.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = 0.1; s.far = r * 12; s.updateProjectionMatrix();
  }
  const renk = (l, c) => l.color.setRGB(c[0] * (1 + ton * 0.3), c[1], c[2] * (1 - ton * 0.45));
  renk(gunes, an.gunesRenk); gunes.intensity = ((1 - k) * E) / Math.sin(y);
  renk(gok, an.gokRenk); gok.intensity = (k * E) / 0.55;
  yerIsik.groundColor.setRGB(...an.zem); yerIsik.intensity = Math.PI * 0.6 * g;
  sahne.environmentIntensity = Math.sqrt(g);
  hat.isikKur(new THREE.Color().copy(gunes.color).multiplyScalar(1 - k), new THREE.Color().copy(gok.color).multiplyScalar(k));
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
  const c = new THREE.Vector3(kp.x0 + W / 2, H * 0.45, kp.z0 + D / 2);
  const y = (dx, dy, dz, d) => ({ fov, hedef: c.clone(), poz: c.clone().add(new THREE.Vector3(dx, dy, dz).normalize().multiplyScalar(d)) });
  if (ad === 'on') return y(0, 0.06, -1, uz(W + 2.4, H + 1.2) + D / 2);
  if (ad === 'arka') return y(0, 0.06, 1, uz(W + 2.4, H + 1.2) + D / 2);
  if (ad === 'yan') return y(-1, 0.06, 0, uz(D + 2.4, H + 1.2) + W / 2);
  if (ad === 'ust') return y(0, 1, -0.001, uz(W + 2.6, D + 2.6) + H / 2);
  if (ad === 'ic') { const w = spec.en, d = spec.derinlik, p = new THREE.Vector3(w * 0.5, 1.62, d * 0.9); return { fov, poz: p, hedef: new THREE.Vector3(w * 0.46, 1.6, d * 0.9 - 0.8) }; }
  return y(0.62, 0.34, -1, uz((W + D * 0.6) * 0.98 + 1, H + D * 0.45 + 1) + D * 0.35);
}
function uygula(b) { kam.fov = b.fov; kam.position.copy(b.poz); orb.target.copy(b.hedef); kam.lookAt(b.hedef); kam.updateProjectionMatrix(); }
function git(ad, aninda) {
  gorunum = ad;
  orb.maxPolarAngle = ad === 'ic' ? Math.PI * 0.9 : Math.PI / 2 - 0.02;
  const b = bakis(ad);
  if (aninda || matchMedia('(prefers-reduced-motion:reduce)').matches) { tween = null; uygula(b); }
  else tween = { t: 0, a: { fov: kam.fov, poz: kam.position.clone(), hedef: orb.target.clone() }, b };
  arayuz(); kirli = true;
}
orb.addEventListener('start', () => { tween = null; });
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

const yumusak = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
let son = performance.now(), say = 0, durus = 0;
function dongu(z) {
  requestAnimationFrame(dongu);
  const dt = Math.min(0.05, (z - son) / 1000); son = z;
  if (kayitta) return;
  for (const k in acik) if (acik[k] !== hedef[k]) {
    const d = dt / 1.3;
    acik[k] = hedef[k] > acik[k] ? Math.min(hedef[k], acik[k] + d) : Math.max(hedef[k], acik[k] - d);
    model.anim[k].forEach((f) => f(yumusak(acik[k]))); kirli = true;
  }
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 0.9);
    const e = yumusak(tween.t);
    uygula({ fov: THREE.MathUtils.lerp(tween.a.fov, tween.b.fov, e), poz: tween.a.poz.clone().lerp(tween.b.poz, e), hedef: tween.a.hedef.clone().lerp(tween.b.hedef, e) });
    if (tween.t === 1) tween = null;
    kirli = true;
  } else if (!foto) orb.update();
  // hareket varken tek kare; durunca örnekler birikir ve görüntü render kalitesine oturur
  if (kirli) { kirli = false; say = 0; durus = z; hat.hizli(); }
  else if (z - durus > 140 && say < ORNEK) { if (!say && foto) fotoOrtam(); hat.ornek(say++); if (say > 11) hat.goster(); }
}

// ---------- arayüz ----------
const AC = { tavan: ['Tavanı aç', 'Tavanı kapat'], surme: ['Sürmeleri aç', 'Sürmeleri kapat'], giyotin: ['Giyotinleri aç', 'Giyotinleri kapat'], katlanir: ['Katlanırları aç', 'Katlanırları kapat'], zip: ['Zip perdeleri topla', 'Zip perdeleri indir'] };
const GOR = [['3d', '3D'], ['on', 'Ön'], ['arka', 'Arka'], ['yan', 'Yan'], ['ust', 'Üst'], ['ic', 'İçeri']];
const dugme = (yazi, basili, fn, ad) => {
  const b = document.createElement('button');
  b.innerHTML = yazi; b.setAttribute('aria-pressed', !!basili); if (ad) { b.title = ad; b.setAttribute('aria-label', ad); }
  b.onclick = fn; return b;
};
const sec = () => hesapla(spec, model.bilgi);
const baslikYazi = () => SISTEMLER[spec.sistem].ad;
const sy = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
const olcuYazi = () => { const k = kapsam(spec); return k.n > 1 ? `${k.n} modül · ${sy(k.W)} × ${sy(k.D)} m` : `${sy(spec.en)} × ${sy(spec.derinlik)} m`; };

function arayuz() {
  $('#baslik strong').textContent = `${baslikYazi()} ${olcuYazi()}`;
  $('#baslik span').textContent = [ORTULER[spec.ortu], spec.renkAd].join(' · ');
  $('#gorunumler').replaceChildren(...GOR.filter(([k]) => k !== 'arka' || spec.montaj !== 'duvar').map(([k, y]) => dugme(y, gorunum === k, () => git(k))));
  $('#ackapa').replaceChildren(
    dugme('Ölçüler', olcuAcik, () => { olcuAcik = !olcuAcik; model.olcu.visible = olcuAcik; arayuz(); kirli = true; }),
    ...Object.keys(AC).filter((k) => model.anim[k].length).map((k) => dugme(AC[k][hedef[k]], hedef[k], () => { hedef[k] = hedef[k] ? 0 : 1; arayuz(); })));
  $('#ozet').replaceChildren(...sec().satir.flatMap(([k, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; return [a, b]; }));
  $('#btnEkle').hidden = !gomulu;
  for (let i = 1; i < 4; i++) { const b = $(`#adimlar [data-is=adim${i}]`); b.toggleAttribute('aria-current', i === adim); b.classList.toggle('tamam', i < adim && (i !== 2 || !!gecerli())); }
}

// ---------- adımlar: 1 çizim, 2 fotoğraf, 3 teklif ----------
let adim = 1, bolum = 'sistem', yuz = 'on';
const gecmis = []; // geri al
const imza = () => JSON.stringify({ ...spec, ad: '', musteri: '', cam: '' });
const gecerli = () => (sonRender?.imza === imza() ? sonRender : null); // tasarım değiştiyse eski render kullanılmaz
function adimGit(n) {
  if (kayitta) return;
  if (foto && n !== 2) fotoCik();
  vurgula(null);
  adim = n;
  if (n === 2 && !foto && sonFoto) fotoMod(sonFoto.c, sonFoto);
  $('#cizimPanel').hidden = n !== 1; $('#fotoBos').hidden = n !== 2 || !!foto; $('#fotoPanel').hidden = n !== 2 || !foto; $('#teklifPanel').hidden = n !== 3;
  $('#cubuk').hidden = !!foto; $('#dock').scrollTop = 0;
  if (n === 1) cizimKur();
  if (n === 3) onizle();
  arayuz(); tutamakKur(); if (n !== 1) modBar(false);
}
function onizle() {
  const r = gecerli(), k = (ad, ic) => `<figure><figcaption>${ad}</figcaption>${ic}</figure>`, svg = teknikCizimler(spec, model.bilgi);
  $('#onizleme').innerHTML = k('Tasarım', `<img alt="3B tasarım" src="${modelGorseli(900, 590, 0.8)}">`)
    + k('Teknik çizim', `<img class="kagit" alt="Ölçülü ön görünüş" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.on)}">`)
    + k('Yerinde görünüm', r ? `<button class="resim" data-is="renderAc" aria-label="Büyüt, indir ya da paylaş"><img alt="Fotoğraf üzerinde tasarım" src="${r.kucuk}"></button>`
      : `<button class="bos" data-is="adim2">${sonRender ? 'Tasarım değişti. Renderı yenileyin.' : 'Fotoğraf ekleyin'}</button>`);
}

// ---------- çizim paneli ----------
const BOLUM = [['sistem', 'Sistem'], ['yerlesim', 'Yerleşim'], ['olcu', 'Ölçü'], ['cephe', 'Cephe'], ['renk', 'Renk']];
const YUZ = { on: 'Ön', sol: 'Sol', sag: 'Sağ', arka: 'Arka' };
let mi = 0; // seçili modül (0 = ana)
const modul = () => (mi === 0 ? spec : spec.ekler[mi - 1]);
const et = (ad, sinif, ...c) => { const e = document.createElement(ad); if (sinif) e.className = sinif; e.append(...c); return e; };
function simge(p) { // sistemin küçük ön/çapraz çizimi; çatı ve cephe tipinden üretilir
  const on = p.cephe?.on, cati = p.cati || 'tek', y = 15;
  const g = [];
  if (cati === 'besik') g.push('M6 15 28 4 50 15Z', 'M17 15V9.5M28 15V4M39 15V9.5');
  else if (cati === 'tek') g.push('M6 15 14 5H42L50 15Z', 'M17 15 21 5M28 15V5M39 15 35 5');
  else if (p.ortu === 'lamel') g.push('M6 15 14 7H42L50 15Z', 'M11 10H45M8.5 12.5H47.5');
  else g.push('M6 15 14 7H42L50 15Z', 'M18 15Q20 10 20 7M28 15V7M38 15Q36 10 36 7');
  g.push(`M6 ${y}V34M50 ${y}V34M4 34H52`);
  if (p.ortu === 'camSurme') g.push('M28 12.5V6.5M25.5 9 28 6.5 30.5 9M14 5V1.5H42V5');
  if (on === 'surme' || on === 'sabit') g.push('M17 15V34M28 15V34M39 15V34');
  if (on === 'katlanir') g.push('M6 17 13 19V34M20 17 13 19M20 17V34M20 17 27 19V34M34 17 27 19M34 17V34');
  if (on === 'giyotin') g.push('M6 21H50M6 27H50');
  if (on === 'zip') g.push('M6 17H50M6 20H50M6 23H50M6 26H50M6 29H50');
  return `<svg viewBox="0 0 56 38" aria-hidden="true">${p.ortu === 'panel' ? '<path d="M6 15 14 5H42L50 15Z" fill="currentColor" stroke="none" opacity=".45"/>' : ''}<path d="${g.join('')}"/></svg>`;
}
// yerleşim şablonlarının üstten küçük çizimi
const YER_SIMGE = {
  tek: '<rect x="14" y="8" width="28" height="18"/>',
  yan: '<rect x="4" y="8" width="24" height="18"/><rect x="28" y="8" width="24" height="18"/>',
  L: '<rect class="d" x="6" y="4" width="31" height="14"/><rect x="6" y="18" width="44" height="14"/><rect x="37" y="4" width="13" height="14"/>',
  U: '<rect class="d" x="17" y="4" width="22" height="16"/><rect x="4" y="20" width="48" height="14"/><rect x="4" y="4" width="13" height="16"/><rect x="39" y="4" width="13" height="16"/>',
  Uon: '<path class="d" d="M4 3H52"/><rect x="4" y="5" width="48" height="13"/><rect x="4" y="18" width="13" height="15"/><rect x="39" y="18" width="13" height="15"/>',
};
const ust = (v) => Math.round(v * 100) / 100;
function sablon(ad) {
  const s = spec, kol = Math.min(s.derinlik, 3);
  const mod = (o) => ({ cati: 'duz', cephe: { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos' }, hiza: 'bas', ana: 0, ...o });
  if (ad === 'tek') { s.ekler = []; return; }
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
const cakisir = (s) => { const L = moduller(s); return L.some((a, i) => L.some((b, j) => j > i && Math.min(a.x + a.en, b.x + b.en) - Math.max(a.x, b.x) > 0.01 && Math.min(a.z + a.derinlik, b.z + b.derinlik) - Math.max(a.z, b.z) > 0.01)); };
function modulEkle(bag) {
  const p = modul(), yan = bag === 'sol' || bag === 'sag', h = bag === 'arka' ? Math.max(p.h1, p.h2) : p.h1;
  const yeni = { bag, ana: mi, hiza: 'bas', en: yan ? p.en : Math.min(p.en, 3), derinlik: yan ? p.derinlik : 3, h1: yan ? p.h1 : h, h2: yan ? p.h2 : h, cati: yan ? p.cati : 'duz', cephe: { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos' } };
  const dene = structuredClone(spec); dene.ekler.push(yeni);
  if (cakisir(normalize(dene))) { bildir('Bu kenarda başka modül var. Başka kenar seçin.'); return; }
  degisti(() => { spec.ekler.push(yeni); mi = spec.ekler.length; });
}
// seçili modülün aynısını bir yöne n kez ekler (zincir: her kopya bir öncekine bağlanır)
function cogalt(bag, n) {
  const p = modul();
  if (spec.ekler.length + n > 11) { bildir(`En çok 12 modül olabilir. ${Math.max(0, 11 - spec.ekler.length)} modül daha eklenebilir.`); return; }
  const dene = structuredClone(spec); let ana = mi;
  for (let i = 0; i < n; i++) {
    dene.ekler.push({ bag, ana, hiza: 'bas', kay: 0, en: p.en, derinlik: p.derinlik, h1: p.h1, h2: p.h2, cati: p.cati, cephe: structuredClone(p.cephe) });
    ana = dene.ekler.length;
  }
  if (cakisir(normalize(dene))) { bildir('Bu yönde yer yok, başka modülle çakışıyor. Başka yön seçin.'); return; }
  degisti(() => { spec.ekler = dene.ekler; mi = spec.ekler.length; });
  bildir(n > 1 ? `${n} kopya eklendi` : 'Kopya eklendi', 2000);
}
// ek modülü kenar boyunca kaydırır; dw: dünya ekseninde (m) — yan modüllerde +z arka, ön/arka modüllerde +x sol
function kaydir(dw) {
  if (!mi) return;
  degisti(() => { const e = spec.ekler[mi - 1]; e.kay = Math.round(((e.kay || 0) + (e.hiza === 'son' ? -dw : dw)) * 1000) / 1000; });
}
// basılı tutunca tekrar eden düğme (panel her adımda yeniden kurulduğu için bırakma pencereden dinlenir)
let tekrarT = null;
function tekrarla(b, fn) {
  const dur = () => { clearTimeout(tekrarT); clearInterval(tekrarT); tekrarT = null; };
  b.onclick = (e) => { if (e.detail === 0) fn(); }; // klavye
  b.onpointerdown = (e) => {
    e.preventDefault(); dur(); fn();
    tekrarT = setTimeout(() => { tekrarT = setInterval(fn, 140); }, 420);
    addEventListener('pointerup', dur, { once: true }); addEventListener('pointercancel', dur, { once: true });
  };
  return b;
}

// ---------- hızlı ölçü: "600x400x250", "6m x 4m", "6000mm", "+50", "x450" ----------
// Birim yazılmazsa: 30'dan küçük = metre, 1000 ve üstü = mm, arası = cm. "+50" gibi göreli değerde birimsiz = cm.
const OLCU_ALAN = [['en', 'Genişlik', 1, 40], ['derinlik', 'Derinlik', 1, 20], ['h1', 'Yükseklik', 1.8, 8], ['h2', 'Arka / mahya yüksekliği', 1.8, 10]];
const olcuAlanlari = (md) => OLCU_ALAN.slice(0, md.cati === 'duz' ? 3 : 4);
function olcuCoz(metin, md) {
  const alan = olcuAlanlari(md), p = metin.toLocaleLowerCase('tr').replace(/\s+/g, '').split(/[x×*]/);
  if (!metin.trim()) return { hata: 'Ölçü yazın' };
  if (p.length > alan.length) return { hata: `En çok ${alan.length} ölçü: ${alan.map((a) => a[1].toLocaleLowerCase('tr')).join(' × ')}` };
  const deg = {};
  for (let i = 0; i < p.length; i++) {
    const [k, ad, a, b] = alan[i], t = p[i];
    if (!t) continue; // boş bırakılan ölçü değişmez
    const m = t.match(/^([+-])?(\d+(?:[.,]\d+)?)(mm|cm|m)?$/);
    if (!m) return { hata: `"${t}" okunamadı` };
    let v = +m[2].replace(',', '.');
    const br = m[3] || (m[1] ? 'cm' : v < 30 ? 'm' : v >= 1000 ? 'mm' : 'cm');
    v = br === 'mm' ? v / 1000 : br === 'cm' ? v / 100 : v;
    if (m[1]) v = md[k] + (m[1] === '-' ? -v : v);
    v = Math.round(v * 1000) / 1000;
    if (v < a || v > b) return { hata: `${ad} ${sy(a)}–${sy(b)} m arasında olmalı (yazılan ${sy(v)} m)` };
    deg[k] = v;
  }
  if (deg.h2 !== undefined && deg.h2 < (deg.h1 ?? md.h1)) return { hata: 'Arka yükseklik ön yükseklikten küçük olamaz' };
  const KISA = { en: 'En', derinlik: 'Derinlik', h1: md.cati === 'duz' ? 'Yükseklik' : 'Ön y.', h2: md.cati === 'besik' ? 'Mahya' : 'Arka y.' };
  return { deg, yazi: alan.map(([k]) => `${KISA[k]} ${sy(deg[k] ?? md[k])} m`).join(' · ') };
}
const olcuMetni = (md) => olcuAlanlari(md).map(([k]) => Math.round(md[k] * 100)).join('x');
let hizliMetin = null; // tuş takımında yazılan
function olcuUygula(metin) {
  const r = olcuCoz(metin, modul());
  if (r.hata) { bildir(r.hata); return false; }
  degisti(() => { const o = modul(); Object.assign(o, r.deg); if (o.cati !== 'duz' && o.h2 < o.h1) o.h2 = o.h1; });
  return true;
}
// telefonda: sistem klavyesinde "×" olmadığı için kendi tuş takımımız
function tusTakimi() {
  let t = $('#tus');
  if (!t) {
    t = et('div'); t.id = 'tus'; t.hidden = true; t.setAttribute('role', 'dialog'); t.setAttribute('aria-label', 'Ölçü tuş takımı');
    const ekran = et('div', 'ekran', et('b'), et('span')), tuslar = et('div', 'tuslar');
    const T = ['7', '8', '9', '⌫', '4', '5', '6', '×', '1', '2', '3', '+', ',', '0', 'm', 'cm', 'Temizle', 'mm', 'İptal', 'Tamam'];
    for (const k of T) {
      const b = et('button', k === 'Tamam' ? 'ana' : k.length > 2 ? 'yazi' : '', k); b.type = 'button';
      b.onpointerdown = (e) => e.preventDefault();
      b.onclick = () => {
        if (k === 'Tamam') { if (olcuUygula(hizliMetin)) { t.hidden = true; hizliMetin = null; } return; }
        if (k === 'İptal') { t.hidden = true; hizliMetin = null; return; }
        if (k === 'Temizle') hizliMetin = '';
        else if (k === '⌫') hizliMetin = hizliMetin.slice(0, -1);
        else hizliMetin += k === '×' ? 'x' : k;
        tusYaz();
      };
      tuslar.append(b);
    }
    t.append(ekran, tuslar); document.body.append(t);
  }
  hizliMetin = olcuMetni(modul()); t.hidden = false; tusYaz();
}
function tusYaz() {
  const t = $('#tus'), r = olcuCoz(hizliMetin, modul());
  t.querySelector('.ekran b').textContent = hizliMetin.replace(/x/g, ' × ') || ' ';
  const s = t.querySelector('.ekran span'); s.textContent = r.hata || r.yazi; s.classList.toggle('hata', !!r.hata);
}

function modulSil(k) {
  const sil = new Set([k]);
  for (let deg = true; deg;) { deg = false; spec.ekler.forEach((e, j) => { if (!sil.has(j + 1) && sil.has(e.ana)) { sil.add(j + 1); deg = true; } }); }
  const yeni = [], harita = { 0: 0 };
  spec.ekler.forEach((e, j) => { if (!sil.has(j + 1)) { harita[j + 1] = yeni.length + 1; yeni.push(e); } });
  spec.ekler = yeni.map((e) => ({ ...e, ana: harita[e.ana] })); mi = 0;
}
function degisti(fn) {
  const once = structuredClone(spec); fn(); spec = normalize(spec);
  if (cakisir(spec)) { spec = once; bildir('Modüller üst üste biniyor. Ölçüyü küçültün ya da hizayı değiştirin.'); cizimKur(); return; }
  if (JSON.stringify(once) !== JSON.stringify(spec)) { gecmis.push(once); if (gecmis.length > 40) gecmis.shift(); }
  if (mi > spec.ekler.length) mi = 0;
  const boyutlu = JSON.stringify(kapsam(once)) !== JSON.stringify(kapsam(spec)) || once.montaj !== spec.montaj;
  kur(); if (boyutlu) git(gorunum === 'arka' && spec.montaj === 'duvar' ? '3d' : gorunum); cizimKur();
}
function geriAl() { const s = gecmis.pop(); if (!s) return; spec = s; if (mi > spec.ekler.length) mi = 0; kur(); git(gorunum === 'arka' && spec.montaj === 'duvar' ? '3d' : gorunum); cizimKur(); }
let ralAra = '', cogAdet = 1, kayAdim = 10, cephePano = null;
function cizimKur() {
  const odak = document.activeElement?.dataset?.k;
  const bol = (k, baslik, ...c) => { const s = et('section', 'bolum' + (bolum === k ? ' acik' : ''), et('h3', '', baslik), ...c); s.dataset.bolum = k; return s; };
  const d = (k, yazi, basili, fn, ad) => { const b = dugme(yazi, basili, fn, ad); b.dataset.k = k; return b; };
  const secim = (k, ad, ops, v, fn) => { const g = et('div', 'sar', ...ops.map(([o, y]) => d(k + o, y, o === v, () => degisti(() => fn(o))))); g.setAttribute('role', 'group'); g.setAttribute('aria-label', ad); return et('div', 'alan', et('span', 'etiket', ad), g); };
  const md = modul();
  const sayi = (k, ad, adimi = 10) => {
    const i = et('input'); i.type = 'number'; i.inputMode = 'numeric'; i.value = Math.round(md[k] * 100); i.dataset.k = k; i.setAttribute('aria-label', ad + ', santimetre');
    i.onchange = () => degisti(() => { modul()[k] = +i.value / 100; });
    const art = (y) => degisti(() => { const o = modul(); o[k] = Math.round((o[k] * 100 + y) / 5) * 5 / 100; });
    return et('div', 'alan', et('span', 'etiket', ad), et('div', 'sayac', d(k + '-', '−', false, () => art(-adimi), ad + ' azalt'), i, et('span', 'birim', 'cm'), d(k + '+', '+', false, () => art(adimi), ad + ' artır')));
  };
  const yazi = (k, ad, ph) => { const i = et('input'); i.value = spec[k] || ''; i.placeholder = ph; i.maxLength = 80; i.dataset.k = k; i.onchange = () => degisti(() => { spec[k] = i.value.trim(); }); return et('label', 'alan', et('span', 'etiket', ad), i); };
  const cok = spec.ekler.length > 0;
  const modSec = () => (cok ? et('div', 'alan', et('span', 'etiket', 'Modül'), et('div', 'sar', ...[0, ...spec.ekler.map((_, j) => j + 1)].map((k) => d('m' + k, k ? `Modül ${k + 1}` : 'Ana modül', mi === k, () => { mi = k; cizimKur(); vurgula(null, true); })))) : '');

  $('#bolumSec').replaceChildren(...BOLUM.map(([k, y]) => dugme(y, bolum === k, () => { bolum = k; cizimKur(); $('#dock').scrollTop = 0; if (k === 'cephe') vurgula(yuz); if (k === 'yerlesim' || k === 'olcu') vurgula(null, true); })));
  const sistemler = et('div', 'kartlar', ...Object.entries(SISTEMLER).map(([k, v]) => d('s' + k, simge(v.p) + `<span>${v.ad}</span>`, spec.sistem === k, () => degisti(() => {
    const { renk, renkAd, cam, ad, musteri, doku, camTip, tavanCam, zipRenk } = spec;
    spec = hazirSpec(k, { renk, renkAd, cam, ad, musteri, doku, camTip, tavanCam, zipRenk }); mi = 0; for (const j in acik) acik[j] = hedef[j] = 0;
  }))));

  // yerleşim
  const sab = [['tek', 'Tek modül'], ['yan', 'Yan yana'], ['L', 'L köşe'], ['U', 'U (evi saran)'], ['Uon', 'U (öne kollu)']];
  const sablonlar = et('div', 'kartlar yer', ...sab.map(([k, y]) => d('t' + k, `<svg viewBox="0 0 56 38" aria-hidden="true">${YER_SIMGE[k]}</svg><span>${y}</span>`, false, () => degisti(() => { sablon(k); mi = 0; }))));
  const ekleD = et('div', 'sar', ...[['sol', 'Sola'], ['sag', 'Sağa'], ['arka', 'Arkaya'], ['on', 'Öne']].map(([k, y]) => d('e' + k, '+ ' + y, false, () => modulEkle(k), `Seçili modülün ${y.toLowerCase()} modül ekle`)));
  const YON = [['sol', 'Sola'], ['sag', 'Sağa'], ['arka', 'Arkaya'], ['on', 'Öne']];
  const adetD = et('div', 'sar adet', ...[1, 2, 3, 4].map((n) => d('ca' + n, '×' + n, cogAdet === n, () => { cogAdet = n; cizimKur(); }, `${n} kopya`)));
  const cogD = et('div', 'sar', ...YON.map(([k, y]) => d('c' + k, '⧉ ' + y, false, () => cogalt(k, cogAdet), `Seçili modülün aynısını ${y.toLocaleLowerCase('tr')} ${cogAdet} kez ekle`)));
  const yerlesim = [et('div', 'alan', et('span', 'etiket', 'Hazır yerleşim'), sablonlar), modSec(),
    et('div', 'alan', et('span', 'etiket', `${mi ? `Modül ${mi + 1}` : 'Ana modül'} kenarına boş modül ekle`), ekleD),
    et('div', 'alan', et('span', 'etiket', `${mi ? `Modül ${mi + 1}` : 'Ana modül'}: aynısını çoğalt (ölçü + cepheler)`), adetD, cogD)];
  if (mi > 0) {
    const e = spec.ekler[mi - 1], yan = e.bag === 'sol' || e.bag === 'sag';
    yerlesim.push(secim('hiza', 'Hizalama', yan ? [['bas', 'Önden hizalı'], ['son', 'Arkadan hizalı']] : [['bas', 'Sağ uca hizalı'], ['son', 'Sol uca hizalı']], e.hiza, (v) => { const o = spec.ekler[mi - 1]; o.hiza = v; o.kay = 0; }));
    // konum: ok düğmeleri (basılı tutunca kayar), adım seçimi, kesin mesafe
    const [ka, kb] = kayAraligi(spec, mi - 1), adm = kayAdim / 100;
    const okD = (k, yazi, dw, ad) => tekrarla(d(k, yazi, false, null, ad), () => kaydir(dw));
    const oklar = et('div', 'oklar', ...(yan
      ? [okD('kOn', '▼ Öne', -adm, `${kayAdim} cm öne kaydır`), okD('kArka', 'Arkaya ▲', adm, `${kayAdim} cm arkaya kaydır`)]
      : [okD('kSol', '◀ Sola', adm, `${kayAdim} cm sola kaydır`), okD('kSag', 'Sağa ▶', -adm, `${kayAdim} cm sağa kaydır`)]));
    const adimD = et('div', 'sar adet', ...[1, 5, 10, 50].map((n) => d('ka' + n, n + ' cm', kayAdim === n, () => { kayAdim = n; cizimKur(); }, `Adım ${n} cm`)));
    const uc = yan ? (e.hiza === 'son' ? 'Arka uçtan' : 'Ön uçtan') : (e.hiza === 'son' ? 'Sol uçtan' : 'Sağ uçtan');
    const ki = et('input'); ki.type = 'number'; ki.inputMode = 'numeric'; ki.value = Math.round((e.kay || 0) * 100); ki.dataset.k = 'kay'; ki.setAttribute('aria-label', uc + ' mesafe, santimetre');
    ki.onchange = () => degisti(() => { spec.ekler[mi - 1].kay = +ki.value / 100; });
    yerlesim.push(et('div', 'alan', et('span', 'etiket', `Konum · ${uc} ${Math.round((e.kay || 0) * 100)} cm`), oklar, adimD,
      et('div', 'sayac tek', ki, et('span', 'birim', 'cm')),
      et('span', 'kucuk', `${uc} ${Math.round(ka * 100)} … ${Math.round(kb * 100)} cm arası. Eksi değer modülü uçtan dışarı taşırır.`)));
    const sil = d('sil', `Modül ${mi + 1}'i sil`, false, () => degisti(() => modulSil(mi))); sil.className = 'ince sil';
    yerlesim.push(sil);
  }
  yerlesim.push(et('p', 'kucuk', 'Modüle dokunarak da seçebilirsiniz. Bitişik kenarlara cephe konmaz, köşe dikmeleri ortak kullanılır.'));

  // ölçü
  const perg = spec.ortu === 'lamel' || spec.ortu === 'kumas';
  const hizli = (() => {
    const i = et('input'); i.value = olcuMetni(md).replace(/x/g, ' × '); i.dataset.k = 'hizli'; i.autocomplete = 'off'; i.spellcheck = false;
    i.setAttribute('aria-label', 'Hızlı ölçü, örnek 600 × 400 × 250');
    const on = et('span', 'kucuk', 'Örn. 600×400×250 · 6m×4m · 6000mm · +50 (ekle) · ×450 (yalnız derinlik)');
    if (telefon) { i.readOnly = true; i.inputMode = 'none'; i.onclick = tusTakimi; }
    else {
      i.oninput = () => { const r = olcuCoz(i.value, modul()); on.textContent = r.hata || '→ ' + r.yazi; on.classList.toggle('hata', !!r.hata); };
      i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); olcuUygula(i.value); } else if (e.key === 'Escape') { i.value = olcuMetni(modul()).replace(/x/g, ' × '); i.oninput(); } };
    }
    const tamam = d('hizliTamam', telefon ? 'Yaz' : 'Uygula', false, () => (telefon ? tusTakimi() : olcuUygula(i.value)));
    const ad = olcuAlanlari(md).map((a) => a[1].replace('Arka / mahya yüksekliği', md.cati === 'besik' ? 'mahya' : 'arka y.').toLocaleLowerCase('tr')).join(' × ');
    return et('div', 'alan hizli', et('span', 'etiket', `Hızlı ölçü (${ad}, cm)`), et('div', 'hizliSira', i, tamam), on);
  })();
  const olcu = [modSec(), hizli, sayi('en', 'Genişlik'), sayi('derinlik', 'Derinlik'), sayi('h1', md.cati === 'duz' ? 'Yükseklik' : 'Ön yükseklik', 5)];
  if (md.cati !== 'duz') olcu.push(sayi('h2', md.cati === 'besik' ? 'Mahya yüksekliği' : 'Arka yükseklik', 5));
  if (spec.ortu !== 'lamel') olcu.push(secim('cati', 'Çatı biçimi', [['tek', 'Tek eğim'], ...(perg ? [] : [['besik', 'Beşik']]), ['duz', 'Düz']], md.cati, (v) => { const o = modul(); if (v !== 'duz' && o.h2 <= o.h1) o.h2 = o.h1 + 0.5; o.cati = v; }));
  if (mi === 0) {
    olcu.push(sayi('maxAks', 'Dikmeler arası en çok'));
    olcu.push(secim('montaj', 'Montaj', [['duvar', 'Duvara bağlı'], ['serbest', 'Bağımsız']], spec.montaj, (v) => { spec.montaj = v; if (v === 'serbest' && spec.cephe.arka === 'duvar') spec.cephe.arka = 'bos'; }));
  }
  olcu.push(secim('ortu', 'Tavan', Object.entries(ORTULER), spec.ortu, (v) => { spec.ortu = v; }));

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
  const hepsi = d('hepsi', 'Tüm açık cephelere uygula', false, () => degisti(() => { const v = modul().cephe[yuz]; for (const k in YUZ) if (!tamOrtak(k) && modul().cephe[k] !== 'duvar') modul().cephe[k] = v; })); hepsi.className = 'ince';
  const gruplu = (ops) => et('div', 'sar', ...ops.map(([o, y]) => d('dl' + o, y, o === md.cephe[yuz], () => degisti(() => dolguSec(o)))));
  const tekler = Object.entries(DOLGULAR).filter(([k]) => !k.includes('+') && k !== 'duvar'), ciftler = Object.entries(DOLGULAR).filter(([k]) => k.includes('+'));
  const pano = et('div', 'sar',
    d('cKop', '⧉ Kopyala', false, () => { cephePano = md.cephe[yuz]; bildir(`${YUZ[yuz]} cephe kopyalandı: ${DOLGULAR[cephePano]}`, 2000); cizimKur(); }, `${YUZ[yuz]} cephe ayarını kopyala`),
    Object.assign(d('cYap', 'Yapıştır' + (cephePano ? ` (${DOLGULAR[cephePano]})` : ''), false, () => degisti(() => dolguSec(cephePano)), `${YUZ[yuz]} cepheye yapıştır`), { disabled: !cephePano }),
    Object.assign(d('cHep', 'Tüm modüllere yapıştır', false, () => degisti(() => {
      const L = moduller(spec);
      L.forEach((m, j) => { const o = j ? spec.ekler[j - 1] : spec; for (const k in YUZ) {
        const uz = k === 'on' || k === 'arka' ? m.en : m.derinlik;
        if (ortaklar(L, m, k).reduce((t, [a, b]) => t + b - a, 0) > uz - 0.05 || o.cephe[k] === 'duvar' || (j === 0 && k === 'arka' && spec.montaj === 'duvar')) continue;
        o.cephe[k] = cephePano; } });
    }), 'Kopyalanan cepheyi tüm modüllerin açık cephelerine yapıştır'), { disabled: !cephePano || !cok }));
  const cephe = [modSec(), plan,
    et('div', 'alan', et('span', 'etiket', `${YUZ[yuz]} cephe`), gruplu(tekler)),
    et('div', 'alan', et('span', 'etiket', 'Cam + önünde zip perde'), gruplu(ciftler)),
    et('div', 'alan', gruplu([['duvar', 'Mevcut duvar']])), hepsi,
    et('div', 'alan', et('span', 'etiket', 'Cephe kopyala / yapıştır'), pano)];

  // renk ve cam
  const renkD = (r, k) => d(k + r.kod, `<i style="background:${r.hex}"></i><span>${r.kod}</span>`, spec.renk === r.hex, () => degisti(() => { spec.renk = r.hex; spec.renkAd = r.ad; }), r.ad);
  const ara = et('input'); ara.type = 'search'; ara.placeholder = 'RAL kodu ya da adı (ör. 7016, antrasit)'; ara.value = ralAra; ara.dataset.k = 'ralAra'; ara.setAttribute('aria-label', 'RAL ara');
  const tum = et('div', 'ral', ...RAL.map((r) => { const b = renkD(r, 't'); b.dataset.ara = `${r.kod} ${r.ad}`.toLocaleLowerCase('tr'); return b; }));
  const suz = () => { const q = ara.value.trim().toLocaleLowerCase('tr'); ralAra = ara.value; for (const b of tum.children) b.hidden = !!q && !b.dataset.ara.includes(q); };
  ara.oninput = suz; suz();
  const camli = spec.ortu === 'camSabit' || spec.ortu === 'camSurme';
  const zipli = mods.some((x) => Object.values(x.cephe).some((t) => t.includes('zip')));
  const renk = [
    et('div', 'alan', et('span', 'etiket', `Profil rengi · ${spec.renkAd}`), et('div', 'sar renkler', ...RAL_POPULER.map((r) => renkD(r, 'p')))),
    et('details', 'ralTum', et('summary', '', 'Tüm RAL renkleri'), ara, tum),
    secim('doku', 'Boya dokusu', Object.entries(DOKULAR).map(([k, v]) => [k, v.ad]), spec.doku, (v) => { spec.doku = v; }),
    secim('camTip', 'Cephe camı', Object.entries(CAMLAR).map(([k, v]) => [k, `<i class="cam" style="background:${v.hex};opacity:${0.35 + v.a * 0.65}"></i>${v.ad}`]), spec.camTip, (v) => { spec.camTip = v; }),
  ];
  if (camli) renk.push(secim('tavanCam', 'Tavan camı', Object.entries(CAMLAR).map(([k, v]) => [k, `<i class="cam" style="background:${v.hex};opacity:${0.35 + v.a * 0.65}"></i>${v.ad}`]), spec.tavanCam, (v) => { spec.tavanCam = v; }));
  if (zipli) renk.push(secim('zipRenk', 'Zip perde kumaşı', Object.entries(ZIP_RENK).map(([k, v]) => [k, `<i class="cam" style="background:${v.hex}"></i>${v.ad}`]), spec.zipRenk, (v) => { spec.zipRenk = v; }));
  renk.push(yazi('cam', 'Cam yazısı', '4+12+4 temperli ısıcam'), yazi('ad', 'Proje adı', 'İsteğe bağlı'), yazi('musteri', 'Müşteri', 'İsteğe bağlı'));

  const acikTum = document.querySelector('.ralTum')?.open;
  $('#bolumler').replaceChildren(
    bol('sistem', 'Sistem', sistemler), bol('yerlesim', 'Yerleşim', ...yerlesim), bol('olcu', 'Ölçü', ...olcu),
    bol('cephe', 'Cepheler', ...cephe), bol('renk', 'Renk ve cam', ...renk));
  if (acikTum || ralAra) document.querySelector('.ralTum').open = true;
  $('#btnGeri').disabled = !gecmis.length;
  if (odak) document.querySelector(`#bolumler [data-k="${CSS.escape(odak)}"]`)?.focus({ preventScroll: true });
  tutamakKur(); if (!$('#modBar')?.hidden) modBar(true);
}
// seçilen cepheyi (ya da modülü) modelde kısa süre boyar
const vurguM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#4f46e5', transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthTest: false }));
vurguM.visible = false; vurguM.renderOrder = 9; sahne.add(vurguM);
let vT;
function vurgula(k, modulu) {
  clearTimeout(vT); vurguM.visible = (!!k || !!modulu) && !foto; kirli = true; if (!k && !modulu) return;
  const md = moduller(spec)[mi] || moduller(spec)[0], W = md.en, D = md.derinlik, H = md.h1;
  if (!k) { if (!spec.ekler.length) { vurguM.visible = false; return; } vurguM.scale.set(W, D, 1); vurguM.rotation.set(-Math.PI / 2, 0, 0); vurguM.position.set(md.x + W / 2, Math.max(md.h1, md.h2) + 0.15, md.z + D / 2); }
  else {
    const yan = k === 'sol' || k === 'sag';
    vurguM.scale.set(yan ? D : W, H, 1); vurguM.rotation.set(0, yan ? Math.PI / 2 : 0, 0);
    vurguM.position.set(md.x + (k === 'sol' ? W : k === 'sag' ? 0 : W / 2), H / 2, md.z + (k === 'on' ? 0 : k === 'arka' ? D : D / 2));
  }
  vT = setTimeout(() => vurgula(null), 1100);
}
{ // modele dokununca o modül ve cephe seçilir
  let b0 = null; const isin = new THREE.Raycaster();
  tuval.addEventListener('pointerdown', (e) => { b0 = [e.clientX, e.clientY]; });
  tuval.addEventListener('pointerup', (e) => {
    if (adim !== 1 || foto || !b0 || Math.hypot(e.clientX - b0[0], e.clientY - b0[1]) > 6) return;
    const r = tuval.getBoundingClientRect(); isin.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), kam);
    const o = isin.ray, mods = moduller(spec); let en = null;
    for (const md of mods) {
      const { x, z, en: W, derinlik: D } = md, H = md.h1;
      for (const [k, ek, v, a, b] of [['on', 'z', z, x, x + W], ['arka', 'z', z + D, x, x + W], ['sag', 'x', x, z, z + D], ['sol', 'x', x + W, z, z + D]]) {
        if (md.cephe[k] === 'duvar') continue;
        const t = (v - o.origin[ek]) / o.direction[ek]; if (!(t > 0) || (en && t > en.t)) continue;
        const p = o.at(t, new THREE.Vector3()), q = ek === 'z' ? p.x : p.z;
        if (q >= a && q <= b && p.y >= 0 && p.y <= H) {
          const u = { on: q - x, arka: x + W - q, sol: q - z, sag: z + D - q }[k];
          if (ortaklar(mods, md, k).some(([u0, u1]) => u >= u0 && u <= u1)) continue; // iç kenar
          en = { k, t, i: md.i };
        }
      }
      // tavana dokunma: modül seçimi
      const t = (Math.max(md.h1, md.h2) - o.origin.y) / o.direction.y;
      if (t > 0 && (!en || t < en.t)) { const p = o.at(t, new THREE.Vector3()); if (p.x >= x && p.x <= x + W && p.z >= z && p.z <= z + D) en = { t, i: md.i }; }
    }
    if (!en) { modBar(false); return; }
    mi = en.i;
    if (en.k) { yuz = en.k; bolum = 'cephe'; } else if (bolum === 'sistem' || bolum === 'renk') bolum = spec.ekler.length ? 'yerlesim' : 'olcu';
    cizimKur(); document.querySelector(`[data-bolum=${bolum}]`).scrollIntoView({ block: 'nearest' }); en.k ? vurgula(yuz) : vurgula(null, true);
    modBar(true);
  });
}

// ---------- doğrudan düzenleme: modülü tutup sürükle, köşeden boyutlandır ----------
// Seçili modülün dört tavan köşesinde tutamak durur. Tutamak çekilince o köşe hareket eder, karşı köşe yerinde kalır.
// Ek modül gövdesi tutulup sürüklenince bağlı olduğu kenar boyunca kayar (5 cm adım, komşu kenarlara mıknatıs).
// Seçili olmayan modül ancak basılı tutunca (uzun basış) tutulur; boşlukta ya da kısa sürüklemede kamera döner.
const tutG = new THREE.SphereGeometry(1, 20, 14), tutM = new THREE.MeshBasicMaterial({ color: '#4f46e5', depthTest: false }), tutB = new THREE.MeshBasicMaterial({ color: '#fff', depthTest: false });
const tutamaklar = [0, 1, 2, 3].map(() => {
  const t = new THREE.Mesh(tutG, tutM), h = new THREE.Mesh(tutG, tutB);
  t.renderOrder = 11; h.renderOrder = 10; h.scale.setScalar(1.45); t.add(h); t.visible = false; sahne.add(t); return t;
});
function tutamakOlcek() { for (const t of tutamaklar) if (t.visible) t.scale.setScalar(Math.max(0.06, t.position.distanceTo(kam.position) * 0.014)); }
function tutamakKur() {
  const md = moduller(spec)[mi], goster = adim === 1 && !foto && !kayitta && !!md;
  tutamaklar.forEach((t, c) => {
    t.visible = goster; if (!goster) return;
    const xMax = c & 1, zMax = c >> 1;
    t.position.set(md.x + (xMax ? md.en : 0), (zMax && md.cati === 'tek' ? md.h2 : md.h1) + 0.03, md.z + (zMax ? md.derinlik : 0));
    t.userData = { xMax, zMax };
  });
  tutamakOlcek(); kirli = true;
}
orb.addEventListener('change', tutamakOlcek);

// sahnede seçili modül çubuğu: dokunulan modülü hemen değiştir
function modBar(goster) {
  let b = $('#modBar');
  if (!b) { b = et('div'); b.id = 'modBar'; b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Seçili modül'); sahneEl.append(b); }
  if (!goster || adim !== 1 || foto) { b.hidden = true; return; }
  const md = moduller(spec)[mi]; if (!md) { b.hidden = true; return; }
  const ac = (k) => { bolum = k; cizimKur(); $('#dock').scrollTop = 0; document.querySelector(`[data-bolum=${k}]`)?.scrollIntoView({ block: 'nearest' }); };
  const ad = spec.ekler.length ? (mi ? `M${mi + 1}` : 'Ana') : 'Modül';
  const btn = (y, fn, sinif) => { const x = dugme(y, false, fn); if (sinif) x.className = sinif; return x; };
  b.replaceChildren(
    et('span', 'ad', et('b', '', ad), ` ${Math.round(md.en * 100)}×${Math.round(md.derinlik * 100)}`),
    btn('Ölçü', () => { ac('olcu'); if (telefon) tusTakimi(); }),
    btn('Cephe', () => { ac('cephe'); vurgula(yuz); }),
    btn('⧉ Çoğalt', () => { ac('yerlesim'); setTimeout(() => document.querySelector('[data-k^=c][data-k$=sag]')?.scrollIntoView({ block: 'center' }), 0); }),
    ...(mi ? [btn('Sil', () => { degisti(() => modulSil(mi)); modBar(false); }, 'sil')] : []),
    btn('✕', () => modBar(false), 'kapat'));
  b.lastChild.setAttribute('aria-label', 'Kapat');
  b.hidden = false;
}

{
  const isin = new THREE.Raycaster(), A = 0.05, q = (v) => Math.round(v / A) * A;
  let drag = null, basili = null, uzunT = null;
  const isinAl = (e) => { const r = tuval.getBoundingClientRect(); isin.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), kam); return isin.ray; };
  const duzlem = (e, y) => { const o = isinAl(e), t = (y - o.origin.y) / o.direction.y; return t > 0 && t < 500 ? o.at(t, new THREE.Vector3()) : null; };
  const ekran = (v) => { const p = v.clone().project(kam), r = tuval.getBoundingClientRect(); return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height]; };
  function govde(e) {
    const o = isinAl(e); let en = null;
    for (const md of moduller(spec)) {
      const k = new THREE.Box3(new THREE.Vector3(md.x, 0, md.z), new THREE.Vector3(md.x + md.en, Math.max(md.h1, md.h2), md.z + md.derinlik));
      const p = o.intersectBox(k, new THREE.Vector3()); if (!p) continue;
      const t = p.distanceTo(o.origin); if (!en || t < en.t) en = { t, i: md.i, p };
    }
    return en;
  }
  function basla(e, ek) {
    drag = { id: e.pointerId, ...ek, once: structuredClone(spec), eski: moduller(spec), kam0: kam.position.clone(), hedef0: orb.target.clone(), S: { x: 0, z: 0 } };
    tween = null; orb.enabled = false; navigator.vibrate?.(12); modBar(false);
  }
  function uygulaSurukle() {
    const [dx, dz] = drag.son, eski = drag.eski;
    spec = structuredClone(drag.once);
    const hedef = eski.map((m) => ({ x: m.x, z: m.z }));
    let yazi;
    if (drag.tur === 'tasi') {
      const j = drag.i, e = spec.ekler[j - 1], yan = e.bag === 'sol' || e.bag === 'sag', m0 = eski[j], L = yan ? m0.derinlik : m0.en;
      let v = yan ? m0.z + dz : m0.x + dx, iyi = null;
      for (const o of eski) {
        if (o.i === j) continue;
        for (const c of yan ? [o.z, o.z + o.derinlik] : [o.x, o.x + o.en]) for (const off of [0, L]) {
          const d = Math.abs(v + off - c); if (d < 0.15 && (!iyi || d < iyi.d)) iyi = { d, v: c - off };
        }
      }
      v = iyi ? iyi.v : m0[yan ? 'z' : 'x'] + q(v - m0[yan ? 'z' : 'x']);
      if (yan) hedef[j].z = v; else hedef[j].x = v;
      yazi = iyi ? 'Kenara hizalandı' : null;
    } else {
      const j = drag.j, m0 = eski[j], { xMax, zMax } = drag.kose, e = j ? spec.ekler[j - 1] : null;
      // ek modülün ana modüle bağlı kenarı sabittir: o kenarın köşesi yalnız diğer eksende çekilir
      const bagli = e ? { sol: ['x', 0], sag: ['x', 1], arka: ['z', 0], on: ['z', 1] }[e.bag] : null;
      let en = m0.en, de = m0.derinlik;
      if (!(bagli && bagli[0] === 'x' && bagli[1] === xMax)) en = Math.min(40, Math.max(1, q(m0.en + (xMax ? dx : -dx))));
      if (!(bagli && bagli[0] === 'z' && bagli[1] === zMax)) de = Math.min(20, Math.max(1, q(m0.derinlik + (zMax ? dz : -dz))));
      const o = j ? e : spec; o.en = en; o.derinlik = de;
      hedef[j] = { x: xMax ? m0.x : m0.x + m0.en - en, z: zMax ? m0.z : m0.z + m0.derinlik - de };
      yazi = `${Math.round(en * 100)} × ${Math.round(de * 100)} cm`;
    }
    // diğer modüller dünyada yerinde kalsın; ana modül kayarsa (model hep ana modülden kurulur) kamera dengelenir
    const S = { x: hedef[0].x, z: hedef[0].z };
    for (let j = 1; j < eski.length; j++) {
      const e = spec.ekler[j - 1], p = moduller(spec)[e.ana], yan = e.bag === 'sol' || e.bag === 'sag';
      const w = yan ? hedef[j].z - S.z : hedef[j].x - S.x;
      e.kay = yan ? (e.hiza === 'son' ? p.z + p.derinlik - e.derinlik - w : w - p.z) : (e.hiza === 'son' ? p.x + p.en - e.en - w : w - p.x);
    }
    spec = normalize(spec);
    if (cakisir(spec)) { spec = structuredClone(drag.gecerli || drag.once); yazi = 'Başka modülle çakışıyor'; }
    else { drag.gecerli = structuredClone(spec); drag.S = S; }
    kam.position.copy(drag.kam0).sub(new THREE.Vector3(drag.S.x, 0, drag.S.z)); orb.target.copy(drag.hedef0).sub(new THREE.Vector3(drag.S.x, 0, drag.S.z)); kam.lookAt(orb.target);
    kur(); tutamakKur();
    if (drag.tur === 'tasi') { const e = spec.ekler[drag.i - 1], yan = e.bag === 'sol' || e.bag === 'sag'; yazi ??= `${yan ? (e.hiza === 'son' ? 'Arka' : 'Ön') : (e.hiza === 'son' ? 'Sol' : 'Sağ')} uçtan ${Math.round(e.kay * 100)} cm`; }
    bildir(yazi, 1500);
  }
  tuval.addEventListener('pointerdown', (e) => {
    if (adim !== 1 || foto || kayitta || drag || !e.isPrimary || e.button > 0) return;
    for (const t of tutamaklar) {
      if (!t.visible) continue;
      const [sx, sy] = ekran(t.position);
      if (Math.hypot(e.clientX - sx, e.clientY - sy) < (telefon ? 32 : 18)) {
        e.preventDefault(); // kamera bu dokunuşu yok sayar: basla() onu hemen kapatır
        basla(e, { tur: 'boy', j: mi, kose: t.userData, p0: duzlem(e, t.position.y), hemen: true }); return;
      }
    }
    const h = govde(e); if (!h) return;
    const tut = (hemen) => {
      if (h.i === 0) { if (spec.ekler.length) bildir('Ana modül yerinde durur. Ek modülleri tutup sürükleyin, boyutu köşelerden değiştirin.'); return; }
      if (mi !== h.i) { mi = h.i; cizimKur(); }
      basla(e, { tur: 'tasi', i: h.i, p0: duzlem(e, h.p.y), hemen });
      bildir('Sürükleyin', 1200);
    };
    if (h.i === mi && h.i > 0) { e.preventDefault(); tut(true); return; }
    basili = { id: e.pointerId, x0: e.clientX, y0: e.clientY };
    clearTimeout(uzunT); uzunT = setTimeout(() => { if (basili) { basili = null; tut(false); } }, 380);
  }, { capture: true });
  tuval.addEventListener('pointermove', (e) => {
    if (basili && e.pointerId === basili.id && Math.hypot(e.clientX - basili.x0, e.clientY - basili.y0) > 8) { basili = null; clearTimeout(uzunT); }
    if (!drag || e.pointerId !== drag.id) return;
    e.stopImmediatePropagation();
    const p = drag.p0 && duzlem(e, drag.p0.y); if (!p) return;
    drag.son = [p.x + drag.S.x - drag.p0.x, p.z + drag.S.z - drag.p0.z]; // kamera S kadar kaydırıldı: ilk çerçeveye çevir
    if (!drag.kare) drag.kare = requestAnimationFrame(() => { if (!drag) return; drag.kare = 0; uygulaSurukle(); });
  }, { capture: true });
  const bitir = (e) => {
    if (basili && e.pointerId === basili.id) { basili = null; clearTimeout(uzunT); }
    if (!drag || e.pointerId !== drag.id) return;
    cancelAnimationFrame(drag.kare); if (drag.son) uygulaSurukle();
    orb.enabled = true;
    const once = drag.once; drag = null;
    if (JSON.stringify(once) !== JSON.stringify(spec)) { gecmis.push(once); if (gecmis.length > 40) gecmis.shift(); }
    cizimKur(); modBar(true);
  };
  tuval.addEventListener('pointerup', bitir, { capture: true });
  tuval.addEventListener('pointercancel', bitir, { capture: true });
}

let bT;
function bildir(t, sure = 3500) { const b = $('#bildirim'); b.textContent = t; b.hidden = false; clearTimeout(bT); bT = setTimeout(() => (b.hidden = true), sure); }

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
function modelGorseli(w = 1100, h = 720, q = 0.78) {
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
  sahne.background = studyoGok; sahne.fog = sis; zemin.visible = true; golge.visible = false; orb.enabled = true;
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
let iptal = false;
const TUR = 16, EK = 4;
async function videoCek(dikey) {
  const tip = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t));
  if (!tip || !HTMLCanvasElement.prototype.captureStream) { bildir('Bu cihaz video kaydını desteklemiyor'); return; }
  $('#dVideo').close(); $('#dKayit').showModal(); iptal = false;
  const w = dikey ? 720 : 1280, h = dikey ? 1280 : 720, c = kopyaTuval(w, h), x = c.getContext('2d');
  const top = TUR + (gecerli()?.sonra ? EK : 0);
  const blob = await durumlu(async () => {
    kayitta = true;
    const t0 = orb.target.clone();
    R.setPixelRatio(1); R.setSize(w, h, false); kam.aspect = w / h;
    try {
      kare(0); // ilk kare boş kalmasın
      const akis = c.captureStream(30), rec = new MediaRecorder(akis, { mimeType: tip, videoBitsPerSecond: 4e6 }), par = [];
      rec.ondataavailable = (e) => e.data.size && par.push(e.data);
      const bitti = new Promise((r) => (rec.onstop = r));
      rec.start(500);
      const bas = performance.now();
      await new Promise((r) => { const f = () => { const t = (performance.now() - bas) / 1000; if (t >= top || iptal) return r(); kare(t); $('#kayitCubuk').value = t / top; requestAnimationFrame(f); }; f(); });
      rec.stop(); await bitti; akis.getTracks().forEach((t) => t.stop());
      return iptal ? null : new Blob(par, { type: tip.split(';')[0] });
    } finally { kayitta = false; orb.target.copy(t0); for (const k in acik) model.anim[k].forEach((f) => f(yumusak(acik[k]))); }
  }).finally(() => { $('#dKayit').close(); boyut(); });
  if (!blob) return;
  const uz = blob.type.includes('mp4') ? 'mp4' : 'webm';
  sonucGoster(blob, `tasarim.${uz}`, 'Video hazır', `<video src="${URL.createObjectURL(blob)}" controls autoplay muted loop playsinline></video>`);

  function kare(t) {
    if (t >= TUR) { sonKare(t - TUR); return; }
    const ara = (a, b) => yumusak(Math.min(1, Math.max(0, (t - a) / (b - a))));
    const ac = ara(4, 6.2) - ara(12, 13.6);
    for (const k in acik) model.anim[k].forEach((f) => f(ac));
    const b = bakis('3d', w / h), iç = bakis('ic', w / h);
    const serbest = spec.montaj !== 'duvar';
    const aci = serbest ? -0.5 + (t / TUR) * Math.PI * 2 : Math.sin((t / TUR) * Math.PI * 2) * 0.7 - 0.25;
    b.poz.sub(b.hedef).applyAxisAngle(new THREE.Vector3(0, 1, 0), aci).add(b.hedef);
    const icte = t > 8.4 && t < 12;
    if (icte) { const d = (t - 10.2) * 0.28; iç.hedef.sub(iç.poz).applyAxisAngle(new THREE.Vector3(0, 1, 0), d).add(iç.poz); uygula(iç); } else uygula(b);
    model.olcu.visible = t < 4 || t > 13.6;
    hat.hizli();
    x.globalAlpha = 1; x.drawImage(tuval, 0, 0, w, h);
    // görünüm geçişlerinde kısa karartma
    const k = Math.max(0, 1 - Math.min(Math.abs(t - 8.4), Math.abs(t - 12)) / 0.3);
    if (k) { x.fillStyle = `rgba(23,32,36,${k})`; x.fillRect(0, 0, w, h); }
    yazi(icte ? 'İçeriden görünüm' : `${baslikYazi()} ${olcuYazi()}`, icte ? '' : `${ORTULER[spec.ortu]} · ${spec.renkAd}`);
  }
  function sonKare(t) { // önce fotoğraf, sonra render
    const ciz = (g, a) => { const o = Math.min(w / g.width, h / g.height) * (1 + t * 0.008); x.globalAlpha = a; x.drawImage(g, (w - g.width * o) / 2, (h - g.height * o) / 2, g.width * o, g.height * o); x.globalAlpha = 1; };
    x.fillStyle = '#172024'; x.fillRect(0, 0, w, h);
    ciz(sonRender.once, 1); ciz(sonRender.sonra, Math.min(1, Math.max(0, (t - 1) / 0.9)));
    yazi(t < 1.4 ? 'Bugün' : 'Tasarım yerinde', '');
  }
  function yazi(a, alt) {
    const m = 36, f = (n, p) => `${p} ${n}px -apple-system,"Segoe UI",Roboto,sans-serif`;
    if (firma) { x.font = f(24, 700); const g = x.measureText(firma).width; x.fillStyle = 'rgba(23,32,36,.86)'; x.beginPath(); x.roundRect(m, m, g + 36, 50, 10); x.fill(); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(firma, m + 18, m + 26); }
    x.font = f(32, 700); let g = x.measureText(a).width; x.font = f(21, 400); g = Math.max(g, x.measureText(alt).width);
    const y = alt ? 98 : 62; x.fillStyle = 'rgba(23,32,36,.86)'; x.beginPath(); x.roundRect(m, h - m - y, Math.min(g + 40, w - 2 * m), y, 12); x.fill();
    x.fillStyle = '#fff'; x.font = f(32, 700); x.fillText(a, m + 20, h - m - y + 32, w - 2 * m - 40);
    if (alt) { x.fillStyle = '#b5c6ca'; x.font = f(21, 400); x.fillText(alt, m + 20, h - m - 30, w - 2 * m - 40); }
  }
}

// ---------- çıktı ----------
let sonuc = null;
function sonucGoster(blob, ad, baslik, html) {
  const on = `${baslikYazi()}-${olcuYazi()}`.toLocaleLowerCase('tr').replace(/[^a-z0-9ğüşıöç]+/g, '-').replace(/-$/, '');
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
  return { satirlar: h.satir, svg: teknikCizimler(spec, model.bilgi), aciklama: h.aciklama };
}
function pdf() {
  const p = paket();
  const html = teknikFoy({ spec, baslik: `${baslikYazi()} ${olcuYazi()}`, satir: p.satirlar, svg: p.svg, gorsel: modelGorseli(1500, 1000, 0.85), render: gecerli() && (sonRender.sonra ? kucult(sonRender.sonra, 1500, 0.85) : sonRender.kucuk), firma, logo, tarih: new Date().toLocaleDateString('tr-TR') });
  if (RN) { gonder({ type: 'pdf', html }); return; }
  const w = window.open('', '_blank');
  if (!w) { bildir('Açılır pencere engellendi. Tarayıcıdan izin verin.'); return; }
  w.document.write(html); w.document.close();
  Promise.all([...w.document.images].map((i) => i.decode().catch(() => {}))).then(() => { w.focus(); w.print(); });
}
function ekle() {
  const p = paket();
  gonder({
    type: 'ekle',
    kalem: { urunAdi: spec.ad || baslikYazi(), aciklama: p.aciklama },
    cizim: { kind: '3d', spec, satirlar: p.satirlar, svg: p.svg, gorsel: modelGorseli(), render: gecerli()?.kucuk || null },
  });
}

// ---------- olaylar ----------
const fotoSec = () => (RN ? gonder({ type: 'fotoSec' }) : $('#dosya').click());
window.tasarimFoto = async (u) => { try { fotoAc(await (await fetch(u)).blob()); } catch { bildir('Fotoğraf açılamadı'); } };
const ISLER = {
  adim1: () => adimGit(1), adim2: () => adimGit(2), adim3: () => adimGit(3), geriAl, renderAc,
  foto: fotoSec, fotoDegis: fotoSec, fotoAl: fotoRender,
  fotoDondur: () => { foto.kose.push(foto.kose.shift()); const [x, , z] = foto.kam; foto.kam[0] = spec.en - z; foto.kam[2] = x; fotoCoz(); koseCiz(); },
  fotoYer: () => fotoArac('yer'), yer90: () => { yerDondur(Math.PI / 2); yerGuncelle(); }, fotoKose: () => fotoArac('kose'), fotoMaske: () => fotoArac('maske'), fotoIsik: () => fotoArac('isik'),
  maskeBoya: () => { foto.firca.sil = false; fircaDugme(); ipucuYaz(); }, maskeSil: () => { foto.firca.sil = true; fircaDugme(); ipucuYaz(); },
  maskeAkilli: () => { foto.firca.akilli = !foto.firca.akilli; fircaDugme(); }, maskeGeri: () => { foto.firca.geriAl(); fircaDugme(); },
  video: () => { $('#vSure').textContent = TUR + (gecerli()?.sonra ? EK : 0); $('#dVideo').showModal(); },
  videoDikey: () => videoCek(true), videoYatay: () => videoCek(false), kayitIptal: () => { iptal = true; },
  pdf, ekle, indir, paylas,
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-is]'); if (!b) return;
  try { await ISLER[b.dataset.is](); } catch (h) { console.error(h); bildir(h.message || 'İşlem tamamlanamadı'); }
});
$('#dosya').onchange = (e) => { const d = e.target.files[0]; e.target.value = ''; if (d) { for (const x of document.querySelectorAll('dialog[open]')) x.close(); fotoAc(d); } };
$('#fircaBoy').oninput = (e) => { foto.firca.boyut = e.target.value / 1000; };
for (const k of ['#gunes', '#gunesY', '#isik', '#ton']) $(k).oninput = () => { gunesKur(); kirli = true; };
$('#dKayit').addEventListener('cancel', (e) => { e.preventDefault(); iptal = true; });

window.tasarimBasla = (v) => {
  adimGit(1); sonFoto = null; sonRender = null; gecmis.length = 0; mi = 0;
  firma = v.firma || ''; logo = v.logo || '';
  if (v.spec?.sistem) spec = hazirSpec(v.spec.sistem, v.spec);
  if (v.musteri && !spec.musteri) spec.musteri = v.musteri;
  for (const k in acik) acik[k] = hedef[k] = 0;
  kur(); git('3d', true); cizimKur();
  if (v.spec && v.render) sonRender = { kucuk: v.render, imza: imza() };
};
window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data?.kaynak === 'anindateklif' && e.data.type === 'basla') window.tasarimBasla(e.data); });

const yerel = ['localhost', '127.0.0.1'].includes(location.hostname);
if (yerel) window.__t = { // yalnız yerel test için
  ekran: (x, y, z) => { const p = new THREE.Vector3(x, y, z).project(kam), r = tuval.getBoundingClientRect(); return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height]; },
  tut: () => tutamaklar.map((t) => [t.visible, ...t.position.toArray()]), spec: () => spec, mods: () => moduller(spec), mi: () => mi };
if (!gomulu && !yerel) {
  document.body.innerHTML = '<p style="padding:32px;max-width:40ch">3B Tasarım, AnındaTeklif uygulamasının içinden açılır. <a style="color:#4f46e5" href="/">Uygulamaya git</a></p>';
} else {
  kur(); boyut(); git('3d', true); adimGit(1); requestAnimationFrame(dongu); gonder({ type: 'hazir' });
}
