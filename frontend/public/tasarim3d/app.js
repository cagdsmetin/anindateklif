import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RENKLER, DOLGULAR, ORTULER, SISTEMLER, hazirSpec, normalize, olustur, hesapla } from './model.js';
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
};
malzemeIsle(M);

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
  M.frame.color.set(spec.renk);
  M.lamel.color.set(spec.renk).lerp(new THREE.Color('#fff'), 0.12);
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
}

function gunesKur() {
  const r = Math.hypot(spec.en, spec.derinlik, spec.h2) / 2 + 1.2, der = THREE.MathUtils.degToRad;
  const an = foto?.an || { gunesRenk: [1, 0.95, 0.86], gokRenk: [0.8, 0.9, 1], zem: STUDYO.zem, pay: 0.3, poz: 0.95 };
  const a = foto ? foto.kam[3] + der(+$('#gunes').value) : der(215), y = der(foto ? +$('#gunesY').value : 46);
  const ton = foto ? +$('#ton').value / 100 : 0, g = foto ? +$('#isik').value / 100 : 1, E = Math.PI * an.poz * g, k = an.pay;
  hat.hedef.set(spec.en / 2, spec.h2 / 2, spec.derinlik / 2); hat.yon.set(Math.sin(a) * Math.cos(y), Math.sin(y), Math.cos(a) * Math.cos(y)); hat.uzak = r * 2.5;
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
  const { en: W, derinlik: D } = spec, H = Math.max(spec.h1, spec.h2);
  const fov = ad === 'ic' ? (oran < 1 ? 82 : 66) : 38;
  const tv = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const uz = (w, h) => Math.max(h / 2 / tv, w / 2 / (tv * oran)) * 1.18;
  const c = new THREE.Vector3(W / 2, H * 0.45, D / 2);
  const y = (dx, dy, dz, d) => ({ fov, hedef: c.clone(), poz: c.clone().add(new THREE.Vector3(dx, dy, dz).normalize().multiplyScalar(d)) });
  if (ad === 'on') return y(0, 0.06, -1, uz(W + 2.4, H + 1.2) + D / 2);
  if (ad === 'arka') return y(0, 0.06, 1, uz(W + 2.4, H + 1.2) + D / 2);
  if (ad === 'yan') return y(-1, 0.06, 0, uz(D + 2.4, H + 1.2) + W / 2);
  if (ad === 'ust') return y(0, 1, -0.001, uz(W + 2.6, D + 2.6) + H / 2);
  if (ad === 'ic') { const p = new THREE.Vector3(W * 0.5, 1.62, D * 0.9); return { fov, poz: p, hedef: new THREE.Vector3(W * 0.46, 1.6, D * 0.9 - 0.8) }; }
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
  if (foto) { const f = $('#onplan'); f.style.width = cw + 'px'; f.style.height = ch + 'px'; koseCiz(); }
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
const olcuYazi = () => `${(spec.en).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} × ${(spec.derinlik).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} m`;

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
  arayuz();
}
function onizle() {
  const r = gecerli(), k = (ad, ic) => `<figure><figcaption>${ad}</figcaption>${ic}</figure>`, svg = teknikCizimler(spec, model.bilgi);
  $('#onizleme').innerHTML = k('Tasarım', `<img alt="3B tasarım" src="${modelGorseli(900, 590, 0.8)}">`)
    + k('Teknik çizim', `<img class="kagit" alt="Ölçülü ön görünüş" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.on)}">`)
    + k('Yerinde görünüm', r ? `<button class="resim" data-is="renderAc" aria-label="Büyüt, indir ya da paylaş"><img alt="Fotoğraf üzerinde tasarım" src="${r.kucuk}"></button>`
      : `<button class="bos" data-is="adim2">${sonRender ? 'Tasarım değişti. Renderı yenileyin.' : 'Fotoğraf ekleyin'}</button>`);
}

// ---------- çizim paneli ----------
const BOLUM = [['sistem', 'Sistem'], ['olcu', 'Ölçü'], ['cephe', 'Cephe'], ['renk', 'Renk']];
const YUZ = { on: 'Ön', sol: 'Sol', sag: 'Sağ', arka: 'Arka' };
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
function degisti(fn) {
  const once = structuredClone(spec); fn(); spec = normalize(spec);
  if (JSON.stringify(once) !== JSON.stringify(spec)) { gecmis.push(once); if (gecmis.length > 40) gecmis.shift(); }
  const boyutlu = once.en !== spec.en || once.derinlik !== spec.derinlik || once.h1 !== spec.h1 || once.h2 !== spec.h2 || once.montaj !== spec.montaj;
  kur(); if (boyutlu) git(gorunum === 'arka' && spec.montaj === 'duvar' ? '3d' : gorunum); cizimKur();
}
function geriAl() { const s = gecmis.pop(); if (!s) return; spec = s; kur(); git(gorunum === 'arka' && spec.montaj === 'duvar' ? '3d' : gorunum); cizimKur(); }
function cizimKur() {
  const odak = document.activeElement?.dataset?.k;
  const bol = (k, baslik, ...c) => { const s = et('section', 'bolum' + (bolum === k ? ' acik' : ''), et('h3', '', baslik), ...c); s.dataset.bolum = k; return s; };
  const d = (k, yazi, basili, fn, ad) => { const b = dugme(yazi, basili, fn, ad); b.dataset.k = k; return b; };
  const secim = (k, ad, ops, v, fn) => { const g = et('div', 'sar', ...ops.map(([o, y]) => d(k + o, y, o === v, () => degisti(() => fn(o))))); g.setAttribute('role', 'group'); g.setAttribute('aria-label', ad); return et('div', 'alan', et('span', 'etiket', ad), g); };
  const sayi = (k, ad, adimi = 10) => {
    const i = et('input'); i.type = 'number'; i.inputMode = 'numeric'; i.value = Math.round(spec[k] * 100); i.dataset.k = k; i.setAttribute('aria-label', ad + ', santimetre');
    i.onchange = () => degisti(() => { spec[k] = +i.value / 100; });
    const art = (y) => degisti(() => { spec[k] = Math.round((spec[k] * 100 + y) / 5) * 5 / 100; });
    return et('div', 'alan', et('span', 'etiket', ad), et('div', 'sayac', d(k + '-', '−', false, () => art(-adimi), ad + ' azalt'), i, et('span', 'birim', 'cm'), d(k + '+', '+', false, () => art(adimi), ad + ' artır')));
  };
  const yazi = (k, ad, ph) => { const i = et('input'); i.value = spec[k] || ''; i.placeholder = ph; i.maxLength = 80; i.dataset.k = k; i.onchange = () => degisti(() => { spec[k] = i.value.trim(); }); return et('label', 'alan', et('span', 'etiket', ad), i); };

  $('#bolumSec').replaceChildren(...BOLUM.map(([k, y]) => dugme(y, bolum === k, () => { bolum = k; cizimKur(); $('#dock').scrollTop = 0; if (k === 'cephe') vurgula(yuz); })));
  const sistemler = et('div', 'kartlar', ...Object.entries(SISTEMLER).map(([k, v]) => d('s' + k, simge(v.p) + `<span>${v.ad}</span>`, spec.sistem === k, () => degisti(() => {
    const { renk, renkAd, cam, ad, musteri } = spec;
    spec = hazirSpec(k, { renk, renkAd, cam, ad, musteri }); for (const j in acik) acik[j] = hedef[j] = 0;
  }))));

  const perg = spec.ortu === 'lamel' || spec.ortu === 'kumas';
  const olcu = [sayi('en', 'Genişlik'), sayi('derinlik', 'Derinlik'), sayi('h1', spec.cati === 'duz' ? 'Yükseklik' : 'Ön yükseklik', 5)];
  if (spec.cati !== 'duz') olcu.push(sayi('h2', spec.cati === 'besik' ? 'Mahya yüksekliği' : 'Arka yükseklik', 5));
  olcu.push(sayi('maxAks', 'Dikmeler arası en çok'));
  olcu.push(secim('montaj', 'Montaj', [['duvar', 'Duvara bağlı'], ['serbest', 'Bağımsız']], spec.montaj, (v) => { spec.montaj = v; }));
  if (spec.ortu !== 'lamel') olcu.push(secim('cati', 'Çatı biçimi', [['tek', 'Tek eğim'], ...(perg ? [] : [['besik', 'Beşik']]), ['duz', 'Düz']], spec.cati, (v) => { if (v !== 'duz' && spec.h2 <= spec.h1) spec.h2 = spec.h1 + 0.5; spec.cati = v; }));
  olcu.push(secim('ortu', 'Tavan', Object.entries(ORTULER), spec.ortu, (v) => { spec.ortu = v; }));

  if (yuz === 'arka' && spec.montaj === 'duvar') yuz = 'on';
  const yuzD = (k) => { const b = d('y' + k, `<b>${YUZ[k]}</b><span>${k === 'arka' && spec.montaj === 'duvar' ? 'Duvar' : DOLGULAR[spec.cephe[k]]}</span>`, yuz === k, () => { yuz = k; cizimKur(); vurgula(k); }); b.classList.add('y-' + k); b.disabled = k === 'arka' && spec.montaj === 'duvar'; return b; };
  const plan = et('div', 'plan', yuzD('arka'), yuzD('sol'), et('div', 'orta', olcuYazi()), yuzD('sag'), yuzD('on')); plan.setAttribute('role', 'group'); plan.setAttribute('aria-label', 'Üstten plan, cephe seçin');
  const hepsi = d('hepsi', 'Tüm cephelere uygula', false, () => degisti(() => { for (const k in YUZ) spec.cephe[k] = spec.cephe[yuz]; })); hepsi.className = 'ince';

  const renkler = et('div', 'sar renkler', ...RENKLER.map((r) => d('r' + r.hex, `<i style="background:${r.hex}"></i><span>${r.ad}</span>`, spec.renk === r.hex, () => degisti(() => { spec.renk = r.hex; spec.renkAd = r.ad; }))));

  $('#bolumler').replaceChildren(
    bol('sistem', 'Sistem', sistemler), bol('olcu', 'Ölçü', ...olcu),
    bol('cephe', 'Cepheler', plan, secim('dolgu', `${YUZ[yuz]} cephe`, Object.entries(DOLGULAR), spec.cephe[yuz], (v) => { spec.cephe[yuz] = v; }), hepsi),
    bol('renk', 'Renk ve cam', renkler, yazi('cam', 'Cam', '4+12+4 temperli ısıcam'), yazi('ad', 'Proje adı', 'İsteğe bağlı'), yazi('musteri', 'Müşteri', 'İsteğe bağlı')));
  $('#btnGeri').disabled = !gecmis.length;
  if (odak) document.querySelector(`#bolumler [data-k="${CSS.escape(odak)}"]`)?.focus({ preventScroll: true });
}
// seçilen cepheyi modelde kısa süre boyar
const vurguM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#2a9d9a', transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthTest: false }));
vurguM.visible = false; vurguM.renderOrder = 9; sahne.add(vurguM);
let vT;
function vurgula(k) {
  clearTimeout(vT); vurguM.visible = !!k && !foto; kirli = true; if (!k) return;
  const { en: W, derinlik: D, h1: H } = spec, yan = k === 'sol' || k === 'sag';
  vurguM.scale.set(yan ? D : W, H, 1); vurguM.rotation.y = yan ? Math.PI / 2 : 0;
  vurguM.position.set(k === 'sol' ? W : k === 'sag' ? 0 : W / 2, H / 2, k === 'on' ? 0 : k === 'arka' ? D : D / 2);
  vT = setTimeout(() => vurgula(null), 1100);
}
{ // modele dokununca o cephe seçilir
  let b0 = null; const isin = new THREE.Raycaster();
  tuval.addEventListener('pointerdown', (e) => { b0 = [e.clientX, e.clientY]; });
  tuval.addEventListener('pointerup', (e) => {
    if (adim !== 1 || foto || !b0 || Math.hypot(e.clientX - b0[0], e.clientY - b0[1]) > 6) return;
    const r = tuval.getBoundingClientRect(); isin.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), kam);
    const { en: W, derinlik: D, h1: H } = spec, o = isin.ray; let en = null;
    for (const [k, ek, v, u] of [['on', 'z', 0, W], ['arka', 'z', D, W], ['sag', 'x', 0, D], ['sol', 'x', W, D]]) {
      if (k === 'arka' && spec.montaj === 'duvar') continue;
      const t = (v - o.origin[ek]) / o.direction[ek]; if (!(t > 0) || (en && t > en.t)) continue;
      const p = o.at(t, new THREE.Vector3()), q = ek === 'z' ? p.x : p.z; if (q >= 0 && q <= u && p.y >= 0 && p.y <= H) en = { k, t };
    }
    if (en) { yuz = en.k; bolum = 'cephe'; cizimKur(); document.querySelector('[data-bolum=cephe]').scrollIntoView({ block: 'nearest' }); vurgula(yuz); }
  });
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
  // başlangıç: göz hizasından biraz yüksek, önden çapraz tahmini kamera
  const W = spec.en, D = spec.derinlik, u = Math.max(W, D);
  const C = [W / 2 + u * 0.75, 2.2 + u * 0.35, -u * 1.5];
  const hd = [W / 2 - C[0], 0.6 - C[1], D / 2 - C[2]];
  foto.kam = [...C, Math.atan2(hd[0], hd[2]), Math.atan2(hd[1], Math.hypot(hd[0], hd[2])), THREE.MathUtils.degToRad(oran < 1 ? 62 : 46)];
  foto.kose = tabanNokta().map((p) => kameraYansit(foto.kam, p, oran));
  if (eski) { foto.kam = eski.kam; foto.kose = eski.kose; }
  sonFoto = foto; $('#baslik').hidden = true;
  fotoArac('kose'); kur(); boyut();
  if (!eski) adimGit(2);
}
function fotoBirak() { if (!foto) return; foto.tex.dispose(); foto.ortam?.rt.dispose(); sahne.environment = studyoOrtam.texture; }
const tabanNokta = () => [[0, 0, 0], [spec.en, 0, 0], [spec.en, 0, spec.derinlik], [0, 0, spec.derinlik]];
function fotoCoz() {
  const r = kameraCoz(tabanNokta(), foto.kose, foto.oran, foto.kam);
  foto.kam = r.p;
  const [x, y, z, yaw, pit, fov] = r.p;
  kam.position.set(x, y, z); kam.fov = THREE.MathUtils.radToDeg(fov);
  kam.lookAt(x + Math.sin(yaw) * Math.cos(pit), y + Math.sin(pit), z + Math.cos(yaw) * Math.cos(pit));
  kam.updateProjectionMatrix(); gunesKur(); kirli = true;
  foto.ipucu = r.hata > 0.02
    ? `Köşeler ${olcuYazi()} ölçüsüne tam oturmuyor. Noktaları düzeltin ya da yönü çevirin.`
    : 'Dört noktayı zeminin köşelerine sürükleyin. Turuncular ön cephe.';
  ipucuYaz();
}
let arac = 'kose';
function ipucuYaz() { $('#fotoIpucu').textContent = { kose: foto.ipucu, maske: foto.firca.sil ? 'Fazla boyanan yeri silin.' : 'Yapının önünde kalacak nesneyi boyayın: korkuluk, ağaç, araba.', isik: 'Gölgeler fotoğraftakilerle aynı yöne düşsün.' }[arac]; }
function fotoArac(a) {
  arac = a;
  for (const [k, q] of [['kose', '#aracKose'], ['maske', '#aracMaske'], ['isik', '#aracIsik']]) { $(q).hidden = k !== a; $(`[data-is=${{ kose: 'fotoKose', maske: 'fotoMaske', isik: 'fotoIsik' }[k]}]`).setAttribute('aria-pressed', k === a); }
  $('#koseler').hidden = a !== 'kose'; $('#koseCizgi').toggleAttribute('hidden', a !== 'kose');
  $('#onplan').classList.toggle('boya', a === 'maske'); $('#imlec').hidden = true;
  const f = foto.firca; if (f.goster !== (a === 'maske')) { f.goster = a === 'maske'; if (f.boyali) f.yaz(); }
  fircaDugme(); if (foto.ipucu) ipucuYaz();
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
  $('#koseler').hidden = true; $('#koseCizgi').toggleAttribute('hidden', true); $('#baslik').hidden = false;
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
  fotoKose: () => fotoArac('kose'), fotoMaske: () => fotoArac('maske'), fotoIsik: () => fotoArac('isik'),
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
  adimGit(1); sonFoto = null; sonRender = null; gecmis.length = 0;
  firma = v.firma || ''; logo = v.logo || '';
  if (v.spec?.sistem) spec = hazirSpec(v.spec.sistem, v.spec);
  if (v.musteri && !spec.musteri) spec.musteri = v.musteri;
  for (const k in acik) acik[k] = hedef[k] = 0;
  kur(); git('3d', true); cizimKur();
  if (v.spec && v.render) sonRender = { kucuk: v.render, imza: imza() };
};
window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data?.kaynak === 'anindateklif' && e.data.type === 'basla') window.tasarimBasla(e.data); });

const yerel = ['localhost', '127.0.0.1'].includes(location.hostname);
if (!gomulu && !yerel) {
  document.body.innerHTML = '<p style="padding:32px;max-width:40ch">3B Tasarım, AnındaTeklif uygulamasının içinden açılır. <a style="color:#7fe0da" href="/">Uygulamaya git</a></p>';
} else {
  kur(); boyut(); git('3d', true); adimGit(1); requestAnimationFrame(dongu); gonder({ type: 'hazir' });
}
