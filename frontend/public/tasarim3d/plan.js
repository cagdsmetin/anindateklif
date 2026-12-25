// Üstten plan editörü: modül, bina, duvar ve obje çizme / taşıma / boyutlandırma, açılı köşe, yakalama.
// Dünya: x sağdan sola (sol cephe x = en tarafı), z önden arkaya. Ekranda ön altta, dıştan bakış gibi aynalı.
import { moduller, modulPoligon, acikAraliklar, yuzNokta, pahNoktalar, ORTULER, doluTavan, aksSayisi, kavisIz, yalnizMi, SISTEMLER, SISTEM_TIP, sistemModul, sistemDegis, ilkSistem, modulCikar, modulSabitle, dondur, coz, cerceveKose, cercevede, ayniAci, modulCakis, ustUste, modulGrup, koseIsin, koseEsle, dikAci, ogeAci, ogeDondur, aciNorm } from './model.js';
import { OBJELER, objeBilgi } from './objeler.js';

const darMi = () => innerWidth < 700; // telefonda çizim bütün ekranı kaplar
const ARAC = [['sec', 'Seç'], ['modul', 'Sistem'], ['bina', 'Bina'], ['duvar', 'Duvar'], ['obje', 'Obje']];
const SIMGE = {
  sec: '<path d="M5 3l12 6-5 2-2 5z"/>',
  modul: '<rect x="3" y="5" width="14" height="10" rx="1"/><path d="M3 9h14M3 12h14" opacity=".5"/>',
  bina: '<path d="M4 17V4h8v13M12 8h4v9M2 17h16M6 7h2M6 10h2M6 13h2"/>',
  duvar: '<path d="M3 15L16 4" stroke-width="3"/>',
  obje: '<circle cx="10" cy="8" r="4"/><path d="M10 12v5M7 17h6"/>',
  sigdir: '<path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/>',
  miknatis: '<path d="M5 3v7a5 5 0 0010 0V3M5 6h3M12 6h3"/>',
  sil: '<path d="M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11"/>',
  dondur: '<path d="M15 10a5 5 0 11-2-4M13 3v3h3"/>',
  geri: '<path d="M7 5L3 9l4 4M3 9h9a4.5 4.5 0 010 9H9"/>',
  ileri: '<path d="M13 5l4 4-4 4M17 9H8a4.5 4.5 0 000 9h3"/>',
  arti: '<path d="M10 4v12M4 10h12"/>',
  temiz: '<path d="M5 3h7l4 4v10H5zM12 3v4h4"/>',
  uc: '<path d="M10 2.5l7 3.7v7.6l-7 3.7-7-3.7V6.2zM3 6.2l7 3.8 7-3.8M10 10v7.5"/>',
  genis: '<path d="M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5M3 3l5 5M17 3l-5 5M17 17l-5-5M3 17l5-5"/>',
  dar: '<path d="M8 3v5H3M17 8h-5V3M12 17v-5h5M3 12h5v5"/>',
};
// Tam ekran çizim: adım çubuğu ve alt panel gizlenir, sahne tüm ekranı alır.
const uygEl = () => document.getElementById('uyg');
const genisMi = () => !!uygEl()?.classList.contains('genis');
const IPUCU = {
  sec: 'Dokunup seçin, sürükleyip taşıyın. Kenardaki tutamakla boyutlandırın, köşedeki ◆ tutamağı içeri çekince köşe açılı kesilir. Ölçü yazısına dokunup santim yazabilirsiniz.',
  modul: 'Aşağıdan sistemi seçin, sonra boş yere dokunun ya da sürükleyip ölçüsünü çizin. Var olan sistemi sürükleyip taşıyabilirsiniz.',
  bina: 'Sürükleyerek binayı çizin. Binaya dayanan kenarlara dikme ve cam konmaz.',
  duvar: 'Başlangıçtan bitişe sürükleyerek duvar çizin. Açı 15°’lik adımlarla yakalanır, mıknatısı kapatınca serbest.',
  obje: 'Yukarıdan bir obje seçip plana dokunun.',
};
// AutoCAD tarzı katman renkleri: turuncu çerçeve, gri lamel, camgöbeği cam, mavi bina, kırmızı dikme, yeşil ölçü
const CAD = { zemin: '#1f242b', ince: '#272d35', ana: '#313944', cerceve: '#ff9a2e', lamel: '#7f8893', cam: '#2fc8e6', bina: '#5b9dff', dikme: '#ff4236', olcu: '#3ddc84', sec: '#ffffff', yazi: '#eef2f6', soluk: '#a3adb8', duvar: '#c3cad2', zip: '#d59bff' };
const ORTU_RENK = { lamel: '#2b3038', camSabit: '#17343d', camSurme: '#17343d', panel: '#444b55', kompozit: '#4a4136', kumas: '#453a2c' };
const KISA = { lamel: 'Bioklimatik', camSabit: 'Sabit cam', camSurme: 'Açılır cam', panel: 'Sandviç', kompozit: 'Kompozit', kumas: 'Tente' };
const kacis = (m) => m.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const OBJ_RENK = { agac: '#29442f', saksi: '#29442f', araba: '#353b43', insan: '#3a414a', jakuzi: '#1d4552' };

const yuvar = (v, a = 0.05) => Math.round(v / a) * a;
const cm = (v) => Math.round(v * 100);
const kis = (s, n) => Math.min(n, Math.max(-n, s));
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };

// ---------- AutoCAD gibi ölçü yazma: "600x400x250", "6m x 4m", "6000mm", "+50", "x450" ----------
// Birim yazılmazsa: 30'dan küçük = metre, 1000 ve üstü = mm, arası = cm. "+50" gibi göreli değerde birimsiz = cm.
// alanlar: [[anahtar, ad, en küçük, en büyük], ...] (metre); mevcut: { anahtar: değer }
export function olcuCoz(metin, alanlar, mevcut) {
  const p = metin.toLocaleLowerCase('tr').replace(/\s+/g, '').split(/[x×*]/);
  if (!metin.trim()) return { hata: 'Ölçü yazın' };
  if (p.length > alanlar.length) return { hata: `En çok ${alanlar.length} ölçü: ${alanlar.map((a) => a[1].toLocaleLowerCase('tr')).join(' × ')}` };
  const deg = {};
  for (let i = 0; i < p.length; i++) {
    const [k, ad, a, b] = alanlar[i], t = p[i];
    if (!t) continue; // boş bırakılan ölçü değişmez
    const m = t.match(/^([+-])?(\d+(?:[.,]\d+)?)(mm|cm|m)?$/);
    if (!m) return { hata: `"${t}" okunamadı` };
    let v = +m[2].replace(',', '.');
    const br = m[3] || (m[1] ? 'cm' : v < 30 ? 'm' : v >= 1000 ? 'mm' : 'cm');
    v = br === 'mm' ? v / 1000 : br === 'cm' ? v / 100 : v;
    if (m[1]) v = mevcut[k] + (m[1] === '-' ? -v : v);
    v = Math.round(v * 1000) / 1000;
    if (v < a || v > b) return { hata: `${ad} ${String(a).replace('.', ',')}–${String(b).replace('.', ',')} m arasında olmalı (yazılan ${String(v).replace('.', ',')} m)` };
    deg[k] = v;
  }
  const sy = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  return { deg, yazi: alanlar.map(([k, ad]) => `${ad} ${sy(deg[k] ?? mevcut[k])} m`).join(' · ') };
}
// Telefon klavyesinde "×" olmadığı için kendi tuş takımımız. Fiziksel klavyeyle de yazılır.
function tusTakimi(kap, { baslik, metin, alanlar, mevcut, uygula }) {
  document.querySelector('.tusTakimi')?.remove();
  const t = el('div', 'tusTakimi'), ekran = el('div', 'ekran'), ust = el('span', 'eUst', baslik), b = el('b'), alt = el('span', 'eAlt');
  ekran.append(ust, b, alt); t.setAttribute('role', 'dialog'); t.setAttribute('aria-label', baslik);
  let yazi = metin, ilk = true; // ilk tuş eski değeri siler (yeni ölçü yazılıyor varsayılır)
  const yaz = () => { const r = olcuCoz(yazi, alanlar, mevcut); b.textContent = yazi.replace(/x/g, ' × ') || ' '; alt.textContent = r.hata || r.yazi; alt.classList.toggle('hata', !!r.hata); return r; };
  const kapat = () => { t.remove(); removeEventListener('keydown', klavye, true); };
  const tamam = () => { const r = yaz(); if (r.hata) return; kapat(); uygula(r.deg); };
  const bas = (k) => {
    if (k === 'Tamam') return tamam();
    if (k === 'İptal') return kapat();
    if (k === 'Temizle') yazi = '';
    else if (k === '⌫') yazi = ilk ? '' : yazi.slice(0, -1);
    else { if (ilk) yazi = ''; yazi += k === '×' ? 'x' : k; }
    ilk = false; yaz();
  };
  const tuslar = el('div', 'tuslar');
  for (const k of ['7', '8', '9', '⌫', '4', '5', '6', '×', '1', '2', '3', '+', ',', '0', 'm', 'cm', 'Temizle', 'mm', 'İptal', 'Tamam']) {
    const d = el('button', k === 'Tamam' ? 'tamam' : k.length > 2 ? 'yazi' : '', k); d.type = 'button';
    d.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); }; d.onclick = () => bas(k); tuslar.append(d);
  }
  function klavye(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, m = { Enter: 'Tamam', Escape: 'İptal', Backspace: '⌫', '*': '×', x: '×', X: '×', '.': ',' }[k] || k;
    if (/^[0-9,+\-mc]$/.test(m) || ['Tamam', 'İptal', '⌫', '×'].includes(m)) { e.preventDefault(); e.stopPropagation(); bas(m === 'c' ? 'c' : m); }
  }
  addEventListener('keydown', klavye, true);
  t.append(ekran, tuslar); t.onpointerdown = (e) => e.stopPropagation(); document.body.append(t); yaz();
}

/** Döndürme paneli (plan ve 3B ortak): sürgü, adım düğmeleri; uygula(fark, son). */
export function donPanel(oge, s, uygula, birlikte, birlikteYap) {
  const bina = oge.tur === 'bina', ilk = ogeAci(s, oge), g = el('div', 'donPanel'), dug = el('div', 'kIs');
  const b = (yazi, fn, basili) => { const d = el('button', '', yazi); d.type = 'button'; if (basili !== undefined) d.setAttribute('aria-pressed', basili); d.onclick = fn; dug.append(d); };
  if (bina) { b('↺ 90°', () => uygula(90, true)); b('↻ 90°', () => uygula(-90, true)); g.append(dug); return g; }
  const r = el('input'), y = el('input', 'aciYaz'), ust = el('div', 'kSatir');
  Object.assign(r, { type: 'range', min: -180, max: 180, step: 1, value: ilk }); r.setAttribute('aria-label', 'Açı, derece');
  r.oninput = () => { y.value = r.value; uygula(+r.value - ilk, false); }; r.onchange = () => uygula(+r.value - ilk, true);
  { // dokunmatikte sürgüyü kendimiz sürüklüyoruz: kapsayıcıdaki touch-action:none bazı telefonlarda yerleşik sürgüyü kilitliyor
    const deger = (e) => { const k = r.getBoundingClientRect(), t = Math.min(1, Math.max(0, (e.clientX - k.left - 10) / Math.max(1, k.width - 20))); return Math.round(-180 + t * 360); };
    let tut = false;
    r.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; e.preventDefault(); tut = true; r.setPointerCapture(e.pointerId); r.value = deger(e); r.oninput(); });
    r.addEventListener('pointermove', (e) => { if (!tut) return; e.preventDefault(); r.value = deger(e); r.oninput(); });
    const bit = () => { if (!tut) return; tut = false; r.onchange(); };
    r.addEventListener('pointerup', bit); r.addEventListener('pointercancel', bit);
  }
  Object.assign(y, { type: 'number', min: -180, max: 180, step: 1, value: ilk, inputMode: 'numeric' }); y.setAttribute('aria-label', 'Açıyı yazın, derece');
  y.onchange = () => { const v = Math.max(-180, Math.min(180, Math.round(+y.value || 0))); uygula(v - ilk, true); };
  y.onkeydown = (e) => { if (e.key === 'Enter') y.blur(); };
  ust.append(r, y, el('span', 'derece', '°'));
  for (const d of [-15, -1, 1, 15, 90]) b(`${d > 0 ? '+' : '−'}${Math.abs(d)}°`, () => uygula(d, true));
  b('Düz', () => uygula(-ilk, true));
  g.append(ust, dug);
  if (oge.tur === 'modul' && modulGrup(s, oge.i).length > 1) b('Bitişiklerle birlikte', () => birlikteYap(!birlikte), birlikte);
  return g;
}
/** api: { spec(), kaydet(yeniSpec, secim), sec(secim), bildir(metin), dikmeler(), geriAl(), yinele() } */
export function planKur(kap, api) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'planSvg');
  const ust = el('div', 'planUst'), alt = el('div', 'planObjeler'), ipucu = el('p', 'planIpucu');
  const secBar = el('div', 'planSecim'), secAlt = el('div', 'planSecimAlt');
  const gost = el('div', 'planGosterge'); gost.hidden = true; // parmağın altında kalmayan canlı ölçü
  kap.append(svg, ust, alt, ipucu, secAlt, secBar, gost);
  const aracKap = el('div', 'planAracKap'); kap.append(aracKap);
  svg.addEventListener('pointerdown', () => ipucu.classList.add('gizli'));

  let gor = { cx: 300, cz: 300, sc: 40 }, ilk = true;
  let arac = 'sec', objeTip = 'masa', miknatis = true, secim = null;
  let taslak = null, sur = null, rehber = [], hatali = false;
  let urunYuz = null, ekleYon = null, ayakSec = null, ayakEkle = false, ayakIz = null; // seçili ayak {i, y, u, ek, x, z}; ayak ekleme kipi; sürüklenen ayağın yeri
  let sistemTip = null; // eklenecek sistem; null = seçili modülün aynısı
  let birlikte = true; // döndürürken bitişik modüller de döner
  let pano = null, acikPanel = null, adimCm = 10, adet = 1; // seçim çubuğu durumu
  const W = () => kap.clientWidth, H = () => kap.clientHeight;
  const X = (x) => gor.cx - x * gor.sc, Y = (z) => gor.cz - z * gor.sc;
  const dunya = (e) => { const r = svg.getBoundingClientRect(); return [(gor.cx - (e.clientX - r.left)) / gor.sc, (gor.cz - (e.clientY - r.top)) / gor.sc]; };
  const s0 = () => taslak || api.spec();
  const taban = () => (darMi() ? 86 : 64); // altta araç sırasının (telefon) ya da görünüm çubuğunun yeri
  const bosMu = (s) => !!s.bos && !s.binalar.length && !s.objeler.length;

  // ---------- veri yardımcıları ----------
  const mutlak = modulSabitle;
  const kaydir = (s, dx, dz) => {
    for (const e of s.ekler) { e.x += dx; e.z += dz; }
    for (const b of s.binalar) { b.x += dx; b.z += dz; }
    for (const d of s.duvarlar) { d.x1 += dx; d.x2 += dx; d.z1 += dz; d.z2 += dz; }
    for (const o of s.objeler) { o.x += dx; o.z += dz; }
  };
  const kayGor = ([x, z]) => { gor.cx -= x * gor.sc; gor.cz -= z * gor.sc; };
  const esle = (s, once) => kayGor(koseEsle(s, once)); // evin köşesini dönen L'de öbür kanat ve köşe uyar
  const modulVeri = (s, i) => (i ? s.ekler[i - 1] : s);
  /** Modülü dünyada bir dikdörtgene oturtur; ana modül hep (0,0)'da kalır, onun yerine diğerleri kayar. */
  function dikdortgen(s, i, x, z, en, d, g0) {
    const m = modulVeri(s, i);
    m.en = en; m.derinlik = d;
    if (m.pah) { m.pah.a = Math.min(m.pah.a, en - 0.3); m.pah.b = Math.min(m.pah.b, d - 0.3); }
    if (i === 0) { kaydir(s, -x, -z); if (g0) { gor.cx = g0.cx - x * gor.sc; gor.cz = g0.cz - z * gor.sc; } }
    else { m.x = x; m.z = z; }
  }
  const ustuste = ustUste;
  const boyutla = (s, i, en, d) => { const m = moduller(s)[i], k = cerceveKose(m, m.x, m.z, en, d); dikdortgen(s, i, k.x, k.z, en, d); };
  /** Ölçü yazılınca büyüyen (küçülen) kenara dayanan ne varsa birlikte kayar; bitişik modüller ve bina ayrılmaz. */
  function boyutIt(s, i, en, d) {
    const m = moduller(s)[i], duzMu = !moduller(s).some((o) => o.aci || o.cati === 'kose');
    const x1 = m.x + m.en, z1 = m.z + m.derinlik, fx = en - m.en, fz = d - m.derinlik, e = 0.02;
    const it = (kx, sinir, f, bas, son, boy) => { // kx: x ya da z
      const D = moduller(s).filter((o) => o.i !== i), dayali = [...D, ...s.binalar].some((o) => Math.abs(o[kx] - sinir) < e && o[bas] < son && o[bas] + o[bas === 'x' ? 'en' : 'derinlik'] > m[bas]);
      if (!dayali || Math.abs(f) < 1e-4) return;
      for (const o of s.ekler) if (o[kx] >= sinir - e) o[kx] += f;
      for (const o of s.binalar) if (o[kx] >= sinir - e) o[kx] += f; else if (o[kx] + o[boy] > sinir + e) o[boy] = Math.max(1, o[boy] + f);
      for (const o of s.objeler) if (o[kx] >= sinir - e) o[kx] += f;
      for (const w of s.duvarlar) for (const k of [kx + 1, kx + 2]) if (w[k] >= sinir - e) w[k] += f;
    };
    if (duzMu) { it('x', x1, fx, 'z', z1, 'en'); it('z', z1, fz, 'x', x1, 'derinlik'); }
    boyutla(s, i, en, d);
  }
  // yakalama adayları (taşınan öğe hariç)
  function adaylar(s, haric, cer) { // cer: dönmüş modül; yalnız aynı açıdakiler, onun ekseninde
    if (cer?.aci) { const L = moduller(s).filter((m) => m.i !== cer.i && dikAci(m, cer)).map((m) => cercevede(cer, m)); return { xs: L.flatMap((m) => [m.x, m.x + m.en]), zs: L.flatMap((m) => [m.z, m.z + m.derinlik]) }; }
    const xs = [0], zs = [0];
    moduller(s).forEach((m) => { if (haric?.tur === 'modul' && haric.i === m.i || m.aci % 90) return; if (m.aci) m = cercevede({ ...m, aci: 0 }, m); xs.push(m.x, m.x + m.en); zs.push(m.z, m.z + m.derinlik); });
    s.binalar.forEach((b, i) => { if (haric?.tur === 'bina' && haric.i === i) return; xs.push(b.x, b.x + b.en); zs.push(b.z, b.z + b.derinlik); });
    s.duvarlar.forEach((d, i) => {
      if (haric?.tur === 'duvar' && haric.i === i) return;
      xs.push(d.x1, d.x2); zs.push(d.z1, d.z2);
      // eksene paralel duvarın yüzleri: modül duvara yaslanabilsin
      if (Math.abs(d.z1 - d.z2) < 1e-3) zs.push(d.z1 - d.k / 2, d.z1 + d.k / 2);
      if (Math.abs(d.x1 - d.x2) < 1e-3) xs.push(d.x1 - d.k / 2, d.x1 + d.k / 2);
    });
    return { xs, zs };
  }
  const tol = () => 11 / gor.sc;
  // tek değeri yakala: [yeni değer, rehber]
  function yakala1(v, liste, eksen) {
    if (!miknatis) return [yuvar(v, 0.01), null];
    let en = null;
    for (const a of liste) if (Math.abs(a - v) < tol() && (!en || Math.abs(a - v) < Math.abs(en - v))) en = a;
    return en != null ? [en, { eksen, v: en }] : [yuvar(v), null];
  }
  // aralığı (iki kenarı) birlikte kaydırarak yakala
  function yakala2(a, b, liste, eksen) {
    if (!miknatis) return [yuvar(a, 0.01) - a, null];
    let en = null;
    for (const c of liste) for (const k of [a, b]) { const d = c - k; if (Math.abs(d) < tol() && (!en || Math.abs(d) < Math.abs(en.d))) en = { d, v: c }; }
    return en ? [en.d, { eksen, v: en.v }] : [yuvar(a) - a, null];
  }

  // ---------- çizim ----------
  const disari = () => { const k = kapsam(s0()), B = s0().binalar; return X(Math.max(k.x1, ...B.map((b) => b.x + b.en))) < 48 || X(Math.min(k.x0, ...B.map((b) => b.x))) > W() - 24 || Y(Math.max(k.z1, ...B.map((b) => b.z + b.derinlik))) < 90 || Y(k.z0) > H() - taban() - 40; };
  function sigdir() {
    if (!W() || !H()) { ilk = true; return; } // plan gizliyken ölçü yok: ilk açılışta sığdırılır
    const s = api.spec(), L = moduller(s);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    const at = (x, z) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); };
    L.forEach((m) => { for (const p of [[m.x, m.z], [m.x + m.en, m.z], [m.x + m.en, m.z + m.derinlik], [m.x, m.z + m.derinlik]]) at(...dondur(m, p)); });
    s.binalar.forEach((b) => { at(b.x, b.z); at(b.x + b.en, b.z + b.derinlik); });
    s.duvarlar.forEach((d) => { at(d.x1, d.z1); at(d.x2, d.z2); });
    s.objeler.forEach((o) => { at(o.x - 1, o.z - 1); at(o.x + 1, o.z + 1); });
    const w = Math.max(2, x1 - x0), d = Math.max(2, z1 - z0);
    // kenar payı: araç şeridi, üst çubuk ve ölçü zincirleri çizimin üstüne binmez
    const [l, r, t, b] = darMi() ? [58, 34, 112, 156] : [150, 70, 118, 150], pw = Math.max(120, W() - l - r), ph = Math.max(120, H() - t - b);
    gor.sc = Math.max(4, kis(Math.min(pw / w, ph / d), 300) || 40);
    gor.cx = l + pw / 2 + ((x0 + x1) / 2) * gor.sc; gor.cz = t + ph / 2 + ((z0 + z1) / 2) * gor.sc;
    ciz();
  }

  function izgara() {
    const sc = gor.sc, w = W(), h = H();
    const xa = (gor.cx - w) / sc, xb = gor.cx / sc, za = (gor.cz - h) / sc, zb = gor.cz / sc;
    let p1 = '', p2 = '';
    const adim = sc > 30 ? 0.5 : sc > 12 ? 1 : 5, ana = adim < 1 ? 1 : adim * 5;
    for (let x = Math.floor(xa / adim) * adim; x <= xb; x += adim) { const k = `M${X(x).toFixed(1)} 0V${h}`; Math.abs(x / ana - Math.round(x / ana)) < 1e-6 ? (p2 += k) : (p1 += k); }
    for (let z = Math.floor(za / adim) * adim; z <= zb; z += adim) { const k = `M0 ${Y(z).toFixed(1)}H${w}`; Math.abs(z / ana - Math.round(z / ana)) < 1e-6 ? (p2 += k) : (p1 += k); }
    return `<path d="${p1}" stroke="${CAD.ince}" stroke-width="1"/><path d="${p2}" stroke="${CAD.ana}" stroke-width="1"/>`;
  }
  const pts = (L) => L.map(([x, z]) => `${X(x).toFixed(1)},${Y(z).toFixed(1)}`).join(' ');
  const yz = (x, y, t, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.s || 12}" text-anchor="${o.a || 'middle'}" fill="${o.c || CAD.yazi}" font-weight="${o.b ? 650 : 500}"${o.r ? ` transform="rotate(${o.r} ${x.toFixed(1)} ${(o.m ?? y).toFixed(1)})"` : ''}${o.d ? ` ${o.d}` : ''}>${t}</text>`;
  let cizAci = 0; // içinde çizilen çerçevenin açısı: yazılar ters durmasın
  const cerceve = (m, ic) => { if (!m.aci) return ic(); cizAci = m.aci; const g = ic(); cizAci = 0; return `<g transform="rotate(${-m.aci} ${X(m.x + m.en / 2)} ${Y(m.z + m.derinlik / 2)})">${g}</g>`; };
  const sec = (t, i) => secim && secim.tur === t && secim.i === i;

  function olcuEtiket(x1, y1, x2, y2, deger, d, dis = 22, secili = true) { // iki nokta arasına ölçü çizgisi + dokunulabilir yazı
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const a = [x1 + nx * dis, y1 + ny * dis], b = [x2 + nx * dis, y2 + ny * dis];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    let ang = (Math.atan2(dy, dx) * 180) / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    if (Math.abs(aciNorm(ang - cizAci)) > 91) ang += 180;
    const yazi = `${cm(deger)}`;
    return `<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}M${x1} ${y1}L${a[0] + nx * 4} ${a[1] + ny * 4}M${x2} ${y2}L${b[0] + nx * 4} ${b[1] + ny * 4}" stroke="${CAD.olcu}" stroke-width="1"/>` + [a, b].map(([x, y]) => `<path d="M${x - 3.5} ${y + 3.5}l7 -7" stroke="${CAD.olcu}" stroke-width="1.8"/>`).join('') +
      `<g class="olcu" ${d}>${secili && /data-o/.test(d) ? `<rect x="${mx - 26}" y="${my - 18}" width="52" height="36" fill="transparent" transform="rotate(${ang} ${mx} ${my})"/>` : ''}<rect x="${mx - 3 - yazi.length * 3.3}" y="${my - 8.5}" width="${6 + yazi.length * 6.6}" height="17" rx="4" fill="${CAD.zemin}" stroke="${secili ? CAD.olcu : 'none'}" transform="rotate(${ang} ${mx} ${my})"/>` +
      yz(mx, my + 4, yazi, { s: 11, c: CAD.olcu, b: 1, r: ang, m: my }) + '</g>';
  }

  // seçim yokken her modülün dış kenarında ölçü zinciri; yazıya dokununca santim yazılır
  function zincir(s, mods) {
    let g = ''; const sc = gor.sc, L = mods.filter((m) => !m.gizli); if (!L.length) return '';
    const dis = (m, y) => acikAraliklar(s, mods, m, y).reduce((t, [a, b]) => t + b - a, 0) > 0.05, tut = (m, k) => (arac === 'sec' ? `data-o="${k}" data-hedef="${m.i}"` : 'pointer-events="none"');
    for (const m of L) {
      if (m.cati === 'kose') continue;
      const x0 = X(m.x + m.en), x1 = X(m.x), y0 = Y(m.z + m.derinlik), y1 = Y(m.z);
      g += cerceve(m, () => (m.en * sc < 26 ? '' : dis(m, 'on') ? olcuEtiket(x0, y1, x1, y1, m.en, tut(m, 'en'), 20, false) : !dis(m, 'arka') ? '' : olcuEtiket(x0, y0, x1, y0, m.en, tut(m, 'en'), -20, false))
        + (m.derinlik * sc < 26 ? '' : dis(m, 'sol') ? olcuEtiket(x0, y0, x0, y1, m.derinlik, tut(m, 'derinlik'), 20, false) : !dis(m, 'sag') ? '' : olcuEtiket(x1, y0, x1, y1, m.derinlik, tut(m, 'derinlik'), -20, false)));
    }
    if (L.length > 1 && !L.some((m) => m.aci % 90)) { // toplam
      const K = L.flatMap((m) => [[m.x, m.z], [m.x + m.en, m.z + m.derinlik]].map((p) => dondur(m, p))), xs = K.map((p) => p[0]), zs = K.map((p) => p[1]);
      const a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), y = 'pointer-events="none"';
      g += (L.some((m) => m.en > b - a - 0.01) ? '' : olcuEtiket(X(b), Y(c), X(a), Y(c), b - a, y, 44, false)) + (L.some((m) => m.derinlik > d - c - 0.01) ? '' : olcuEtiket(X(b), Y(d), X(b), Y(c), d - c, y, 44, false));
    }
    return g;
  }
  function gosterge(s, mods) { // sürüklerken üstte büyük ölçü
    let t = ''; const f = (v) => cm(v);
    if (sur?.tip === 'ciz' && sur.b) { const [a, b] = [sur.a, sur.b]; t = sur.arac === 'duvar' ? `${f(Math.hypot(b[0] - a[0], b[1] - a[1]))} cm` : `${f(Math.abs(b[0] - a[0]))} × ${f(Math.abs(b[1] - a[1]))} cm`; }
    else if (taslak && secim) { const o = secRect(s), d = secim.tur === 'duvar' && s.duvarlar[secim.i]; t = o ? `${f(o.en)} × ${f(o.derinlik)} cm` : d ? `${f(Math.hypot(d.x2 - d.x1, d.z2 - d.z1))} cm` : ''; }
    gost.hidden = !t; gost.textContent = t; gost.classList.toggle('hata', hatali);
  }

  function ciz() {
    const s = s0(), mods = moduller(s), sc = gor.sc;
    let g = `<defs><pattern id="tarama" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V8" stroke="#2f4a70" stroke-width="1.2"/></pattern></defs>`;
    g += `<rect width="100%" height="100%" fill="${CAD.zemin}"/>` + izgara();
    // binalar
    s.binalar.forEach((b, i) => {
      const x = X(b.x + b.en), y = Y(b.z + b.derinlik), w = b.en * sc, h = b.derinlik * sc;
      g += `<g data-t="bina" data-i="${i}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1c2a3d"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#tarama)" stroke="${sec('bina', i) ? CAD.sec : CAD.bina}" stroke-width="${sec('bina', i) ? 2.5 : 1.4}"/>`;
      if (w > 60 && h > 30) g += yz(x + w / 2, y + h / 2 + 4, `BİNA · ${String(b.h).replace('.', ',')} m`, { s: 11, c: '#b9d3ff', b: 1 });
      g += '</g>';
    });
    // duvarlar
    s.duvarlar.forEach((d, i) => {
      g += `<g data-t="duvar" data-i="${i}"><path d="M${X(d.x1)} ${Y(d.z1)}L${X(d.x2)} ${Y(d.z2)}" stroke="transparent" stroke-width="${Math.max(18, d.k * sc)}"/><path d="M${X(d.x1)} ${Y(d.z1)}L${X(d.x2)} ${Y(d.z2)}" stroke="${sec('duvar', i) ? CAD.sec : CAD.duvar}" stroke-width="${Math.max(3, d.k * sc)}" stroke-linecap="square"/>${bosluklar(d.bosluk, [d.x1, d.z1], [d.x2, d.z2], d.k)}</g>`;
    });
    // bina cephelerindeki ve modül duvarlarındaki boşluklar
    s.binalar.forEach((b) => { for (const k in b.bosluk || {}) g += yuzBosluk(b, k, b.bosluk[k]); });
    // modüller
    mods.forEach((m) => {
      if (m.gizli) return; // yalnız duvar: ana yapı çizilmez
      const poly = modulPoligon(m), o = m.ortu, dolu = doluTavan(o), sel = sec('modul', m.i);
      const disi = g; g = ''; cizAci = m.aci || 0;
      g += `<g data-t="modul" data-i="${m.i}"${m.aci ? ` transform="rotate(${-m.aci} ${X(m.x + m.en / 2)} ${Y(m.z + m.derinlik / 2)})"` : ''}><clipPath id="kp${m.i}"><polygon points="${pts(poly)}"/></clipPath>`;
      g += `<polygon points="${pts(poly)}" fill="${hatali && sel ? '#5a1d12' : ORTU_RENK[o] || '#2b3038'}"/>`;
      let ic = '';
      if (m.cati === 'kose') { const { tepe, P: U } = koseIsin(m); for (const u of U) ic += `M${X(tepe[0])} ${Y(tepe[1])}L${X(u[0])} ${Y(u[1])}`; }
      else if (o === 'lamel') { const n = Math.max(3, Math.round((m.yon === 'x' ? m.en : m.derinlik) / 0.23)); for (let k = 1; k < n; k++) ic += m.yon === 'x' ? `M${X(m.x + (m.en * k) / n)} ${Y(m.z)}V${Y(m.z + m.derinlik)}` : `M${X(m.x)} ${Y(m.z + (m.derinlik * k) / n)}H${X(m.x + m.en)}`; }
      else if (o === 'camSabit' || o === 'camSurme') { const n = Math.max(2, Math.ceil(m.en / 0.75)); for (let k = 1; k < n; k++) ic += `M${X(m.x + (m.en * k) / n)} ${Y(m.z)}V${Y(m.z + m.derinlik)}`; }
      else if (dolu) { const n = Math.max(1, Math.round(m.en / 1.25)); for (let k = 1; k < n; k++) ic += `M${X(m.x + (m.en * k) / n)} ${Y(m.z)}V${Y(m.z + m.derinlik)}`; }
      if (m.cati === 'tek' && !m.gizli) { const ax = X(m.x + m.en * 0.18), y1 = Y(m.z + m.derinlik * 0.8), y2 = Y(m.z + m.derinlik * 0.2), o_ = Math.max(4, Math.min(9, m.en * sc / 30)); if (Math.abs(y2 - y1) > 30) g += `<g stroke="${CAD.soluk}" stroke-width="1.4" fill="none" pointer-events="none"><path d="M${ax} ${y1}L${ax} ${y2}"/><path d="M${ax - o_} ${y2 - o_}L${ax} ${y2}L${ax + o_} ${y2 - o_}"/></g>`; } // eğim oku: yüksekten alçağa (suyun aktığı yön)
      if (ic) g += `<path d="${ic}" stroke="${o === 'camSabit' || o === 'camSurme' || m.cati === 'kose' ? '#2b8ea3' : CAD.lamel}" stroke-width="${o === 'lamel' ? 0.8 : 1}" clip-path="url(#kp${m.i})"/>`;
      // cepheler: açık aralıklarda renkli bant, duvarlı kenarda tarama
      for (const y of ['on', 'arka', 'sol', 'sag', ...(m.pah ? ['pah'] : [])]) {
        const tip = m.cephe[y]; if (!tip || tip === 'bos') continue;
        const ara = y === 'pah' ? [[pahNoktalar(m).p1, pahNoktalar(m).p2]] : acikAraliklar(s, mods, m, y).map(([a, b]) => [yuzNokta(m, y, a), yuzNokta(m, y, b)]);
        if (tip === 'kavis') {
          const mr = [m.x + m.en / 2, m.z + m.derinlik / 2];
          for (const [p, q] of ara) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); let d = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L]; if (d[0] * (p[0] - mr[0]) + d[1] * (p[1] - mr[1]) < 0) d = [-d[0], -d[1]]; for (const y_ of kavisIz(p, q, d, aksSayisi({ ...m, maxAks: s.maxAks }, y, L), s.kavis)) g += `<path d="M${y_.map(([a, b]) => `${X(a)} ${Y(b)}`).join('L')}" fill="none" stroke="${CAD.cam}" stroke-width="4"/>`; }
          continue;
        }
        for (const [p, q] of ara) g += `<path d="M${X(p[0])} ${Y(p[1])}L${X(q[0])} ${Y(q[1])}" stroke="${tip === 'duvar' ? CAD.duvar : tip.includes('zip') && !tip.includes('+') ? CAD.zip : CAD.cam}" stroke-width="${tip === 'duvar' ? 7 : 4}" stroke-linecap="butt"${tip.includes('+') ? ' stroke-dasharray="7 3"' : ''}/>`;
      }
      const kalin = kis(0.16 * sc, 9); // çerçeve profili gerçek kalınlığında, çift çizgi
      g += `<polygon points="${pts(poly)}" fill="none" stroke="${CAD.cerceve}" stroke-width="${Math.max(1.6, kalin * 2)}" stroke-opacity=".28" clip-path="url(#kp${m.i})"/>`;
      g += `<polygon points="${pts(poly)}" fill="none" stroke="${sel ? CAD.sec : CAD.cerceve}" stroke-width="${sel ? 2.6 : 1.6}"/>`;
      if (sel && arac === 'sec' && !ayakEkle) for (const y of ['on', 'arka', 'sol', 'sag']) { if (!acikAraliklar(s, mods, m, y).length) continue; const L = y === 'on' || y === 'arka' ? m.en : m.derinlik, [p, q] = [0, L].map((u) => yuzNokta(m, y, u)); g += `<path data-yuz="${y}" d="M${X(p[0])} ${Y(p[1])}L${X(q[0])} ${Y(q[1])}" stroke="${urunYuz === y && acikPanel === 'urun' ? CAD.sec : 'transparent'}" stroke-opacity=".35" stroke-width="16"/>`; } // cepheye dokununca ürün listesi
      const cx = X(m.x + m.en / 2), cy = Y(m.z + m.derinlik / 2), fs = kis(Math.min(m.en, m.derinlik) * sc / 7, darMi() ? 11 : 13);
      if (m.aci) g += `<g transform="rotate(${m.aci} ${cx} ${cy})">`; // ad düz okunur
      if (m.en * sc > 30 && m.derinlik * sc > 24) { // sığan kadarı yazılır: ad ve ölçü, yalnız numara, hiçbiri
        const no = mods.length > 1 ? `M${m.i + 1}` : '', tur = m.cati === 'kose' ? 'Köşe' : KISA[o] || '', s1 = Math.max(9.5, fs), s2 = Math.max(9, fs - 1.5), yer = m.en * sc - 8, en_ = (y, s) => y.length * s * 0.62 + 6;
        const olcu = `${cm(m.en)} × ${cm(m.derinlik)}`, tam = [no, tur].filter(Boolean).join(' · '), ad = en_(tam, s1) < yer ? tam : no, alt2 = m.derinlik * sc > 40 && en_(olcu, s2) < yer ? olcu : '', gn = Math.max(en_(ad, s1), alt2 ? en_(alt2, s2) : 0);
        const ax = m.pah ? cx + (m.pah.kose.endsWith('Sol') ? 1 : -1) * m.en * sc * 0.14 : cx, ay = m.pah ? cy + (m.pah.kose.startsWith('on') ? -1 : 1) * m.derinlik * sc * 0.14 : cy; // kesik köşeden uzağa
        if (ad || alt2) g += `<rect x="${ax - gn / 2}" y="${ay - fs - 4}" width="${gn}" height="${alt2 ? fs * 2 + 11 : fs + 9}" rx="5" fill="${CAD.zemin}" fill-opacity=".82"/>`;
        if (ad) g += yz(ax, ay - 1, ad, { s: s1, c: CAD.yazi, b: 1 });
        if (alt2) g += yz(ax, ay + fs + 2, alt2, { s: s2, c: CAD.soluk });
      }
      if (m.aci) g += '</g>';
      g += '</g>'; g = disi + g; cizAci = 0;
    });
    mods.forEach((m) => { for (const k in m.bosluk || {}) if (m.cephe[k] === 'duvar') g += cerceve(m, () => yuzBosluk(m, k, m.bosluk[k])); });
    // dikmeler (modelden; sürüklerken gizli)
    if (!taslak) {
      const q = Math.max(4, 0.15 * sc), tikla = arac === 'sec' && !ayakEkle;
      api.dikmeler().forEach((d, k) => {
        const [px, pz] = ayakIz && ayakSec && Math.hypot(d[0] - ayakSec.x, d[1] - ayakSec.z) < 1e-3 ? ayakIz : d, se = ayakSec && Math.hypot(d[0] - ayakSec.x, d[1] - ayakSec.z) < 1e-3;
        g += `<g${tikla ? ` data-ayak="${k}" style="cursor:grab"` : ' pointer-events="none"'}>${tikla ? `<circle cx="${X(px)}" cy="${Y(pz)}" r="${Math.max(13, q)}" fill="transparent"/>` : ''}<rect x="${X(px) - q / 2}" y="${Y(pz) - q / 2}" width="${q}" height="${q}" fill="${se ? CAD.sec : CAD.dikme}"${se ? ` stroke="${CAD.sec}" stroke-width="3"` : ''}/></g>`;
      });
    }
    if (!taslak && arac === 'sec' && !ayakEkle && !ayakSec && secim?.tur === 'modul' && mods[secim.i] && !mods[secim.i].gizli) { // seçili modülün boş kenarlarında "+": yanına 1 ya da 2 modül
      const m = mods[secim.i], o = dondur(m, [m.x + m.en / 2, m.z + m.derinlik / 2]), r = Math.max(13, Math.min(17, sc * 0.4));
      for (const y of ['on', 'arka', 'sol', 'sag']) {
        if (m.cephe[y] === 'duvar' || !acikAraliklar(s, mods, m, y).some(([a, b]) => b - a > kenarBoy(m, y) * 0.9)) continue;
        const pm = dondur(m, yuzNokta(m, y, kenarBoy(m, y) / 2)), p = dondur(m, yuzNokta(m, y, kenarBoy(m, y) * 0.8)), dx = X(pm[0]) - X(o[0]), dy = Y(pm[1]) - Y(o[1]), L = Math.hypot(dx, dy) || 1, ex = X(p[0]) + (dx / L) * (r + 8), ey = Y(p[1]) + (dy / L) * (r + 8); /* ortadaki ölçü ve döndürme tutamağıyla çakışmasın */
        g += `<g data-ekle="${y}" style="cursor:pointer"><circle cx="${ex}" cy="${ey}" r="${r}" fill="${ekleYon === y && acikPanel === 'ekle' ? CAD.sec : CAD.cerceve}"/><path d="M${ex - r * 0.45} ${ey}H${ex + r * 0.45}M${ex} ${ey - r * 0.45}V${ey + r * 0.45}" stroke="${CAD.zemin}" stroke-width="2.6" stroke-linecap="round"/></g>`;
      }
    }
    if (ayakEkle && secim?.tur === 'modul') { const m = mods[secim.i]; if (m) for (const y of ['on', 'arka', 'sol', 'sag']) { const L = y === 'on' || y === 'arka' ? m.en : m.derinlik, [a, b] = [0, L].map((u) => dondur(m, yuzNokta(m, y, u))); g += `<path d="M${X(a[0])} ${Y(a[1])}L${X(b[0])} ${Y(b[1])}" stroke="${CAD.sec}" stroke-width="10" stroke-opacity=".28" stroke-linecap="round" pointer-events="none"/>`; } }
    // objeler
    s.objeler.forEach((o, i) => {
      const t = objeBilgi(o), w = t.en * sc, h = t.derinlik * sc, x = X(o.x), y = Y(o.z), sel = sec('obje', i);
      const st = `fill="${OBJ_RENK[o.tip] || '#353b43'}" stroke="${sel ? CAD.sec : CAD.soluk}" stroke-width="${sel ? 2.4 : 1.1}"`;
      g += `<g data-t="obje" data-i="${i}" transform="translate(${x} ${y}) rotate(${-o.aci})">`;
      g += t.sekil === 'daire' ? `<ellipse rx="${w / 2}" ry="${h / 2}" ${st}/>` : `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) * 0.15}" ${st}/>`;
      g += `<path d="M0 ${h / 2 + 1}l-4 -6h8z" fill="${CAD.soluk}"/>`; // ön yüz
      if (Math.max(w, h) > 34) g += yz(0, 4, kacis(t.ad), { s: 10, c: CAD.yazi });
      g += '</g>';
    });
    // rehber çizgileri
    for (const r of rehber) g += r.eksen === 'x' ? `<path d="M${X(r.v)} 0V${H()}" stroke="#dc5000" stroke-dasharray="5 4" stroke-width="1"/>` : `<path d="M0 ${Y(r.v)}H${W()}" stroke="#dc5000" stroke-dasharray="5 4" stroke-width="1"/>`;
    // seçimin tutamakları ve ölçüleri
    if (secim?.tur === 'modul' && mods[secim.i]?.gizli) secim = null;
    if (yalnizMi(s)) s.duvarlar.forEach((d, i) => { if (!sec('duvar', i)) g += olcuEtiket(X(d.x1), Y(d.z1), X(d.x2), Y(d.z2), Math.hypot(d.x2 - d.x1, d.z2 - d.z1), arac === 'sec' ? `data-o="boy" data-hedef="d${i}"` : 'pointer-events="none"', 20, false); });
    if (!secim && !sur && !taslak) g += zincir(s, mods);
    if (secim) g += secim.tur === 'modul' && mods[secim.i]?.aci ? cerceve(mods[secim.i], () => tutamaklar(s, mods)) : tutamaklar(s, mods);
    // çizim önizlemesi
    if (sur?.tip === 'ciz' && sur.b) {
      const [a, b] = [sur.a, sur.b];
      if (sur.arac === 'duvar') g += `<path d="M${X(a[0])} ${Y(a[1])}L${X(b[0])} ${Y(b[1])}" stroke="${CAD.sec}" stroke-width="${Math.max(3, 0.2 * sc)}" stroke-linecap="square" opacity=".7"/>` + olcuEtiket(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), Math.hypot(b[0] - a[0], b[1] - a[1]), '');
      else {
        const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]);
        g += `<rect x="${X(x1)}" y="${Y(z1)}" width="${(x1 - x0) * sc}" height="${(z1 - z0) * sc}" fill="${sur.arac === 'bina' ? '#1c2a3d' : '#2b3038'}" stroke="${CAD.sec}" stroke-width="2" stroke-dasharray="6 4" opacity=".9"/>`;
        g += olcuEtiket(X(x1), Y(z0), X(x0), Y(z0), x1 - x0, '') + olcuEtiket(X(x1), Y(z1), X(x1), Y(z0), z1 - z0, '');
      }
    }
    // pusula: ön
    if (!bosMu(s)) g += arac !== 'sec' || secim ? '' : yz(W() / 2, H() - taban() - 12, '▼ ÖN', { s: 11, c: CAD.soluk, b: 1, d: 'pointer-events="none"' });
    else if (!sur) ['Boş plan', darMi() ? 'Alttan sistemi seçin,' : 'Soldan sistemi seçin,', 'sonra sürükleyerek çizin.'].forEach((t, i) => { g += yz(W() / 2, H() * 0.42 + i * 24, t, { s: i ? 14 : 19, c: i ? CAD.soluk : CAD.yazi, b: !i, d: 'pointer-events="none"' }); });
    svg.innerHTML = g; gosterge(s, mods);
  }

  // boşluk: duvar üzerinde açık renkli kesik
  function bosluklar(L, a, b, k = 0.3) {
    const bo = Math.hypot(b[0] - a[0], b[1] - a[1]), N = (u) => [a[0] + ((b[0] - a[0]) * u) / bo, a[1] + ((b[1] - a[1]) * u) / bo];
    return (L || []).map((o) => { const p = N(o.u), q = N(o.u + o.en), d = `M${X(p[0])} ${Y(p[1])}L${X(q[0])} ${Y(q[1])}`; return `<path d="${d}" stroke="${CAD.zemin}" stroke-width="${Math.max(5, k * gor.sc + 2)}" pointer-events="none"/><path d="${d}" stroke="${o.dolgu === 'bos' ? '#5a636e' : CAD.cam}" stroke-width="3" pointer-events="none"/>`; }).join('');
  }
  const yuzBosluk = (m, k, L) => bosluklar(L, yuzNokta(m, k, 0), yuzNokta(m, k, k === 'on' || k === 'arka' ? m.en : m.derinlik));

  function tutamaklar(s, mods) {
    const sc = gor.sc, R = darMi() ? 20 : 12; let g = ''; // R: parmak için görünmez geniş alan
    const nokta = (x, y, h, sekil = 'daire') => sekil === 'kare'
      ? `<circle data-h="${h}" cx="${x}" cy="${y}" r="${R}" fill="transparent"/><rect data-h="${h}" x="${x - 7}" y="${y - 7}" width="14" height="14" transform="rotate(45 ${x} ${y})" fill="${CAD.zemin}" stroke="${CAD.sec}" stroke-width="2" class="tut"/>`
      : `<circle data-h="${h}" cx="${x}" cy="${y}" r="${R}" fill="transparent"/><circle data-h="${h}" cx="${x}" cy="${y}" r="7.5" fill="${CAD.zemin}" stroke="${CAD.sec}" stroke-width="2" class="tut"/>`;
    if (secim.tur === 'modul' || secim.tur === 'bina') {
      const m = secim.tur === 'modul' ? mods[secim.i] : s.binalar[secim.i]; if (!m) return '';
      const x0 = X(m.x + m.en), x1 = X(m.x), y0 = Y(m.z + m.derinlik), y1 = Y(m.z);
      g += olcuEtiket(x0, y1, x1, y1, m.en, 'data-o="en"', 28) + olcuEtiket(x0, y0, x0, y1, m.derinlik, 'data-o="derinlik"', 28);
      for (const [h, x, y] of [['e-on', (x0 + x1) / 2, y1], ['e-arka', (x0 + x1) / 2, y0], ['e-sol', x0, (y0 + y1) / 2], ['e-sag', x1, (y0 + y1) / 2]]) g += nokta(x, y, h);
      if (secim.tur === 'modul') { const mx = (x0 + x1) / 2; g += `<path d="M${mx} ${y0 - 9}V${y0 - 34}" stroke="${CAD.sec}" stroke-dasharray="3 3"/><circle data-h="don" cx="${mx}" cy="${y0 - 42}" r="11" fill="${CAD.sec}" stroke="${CAD.zemin}" stroke-width="1.5" class="tut"/><path d="M${mx - 4.5} ${y0 - 41}a4.8 4.8 0 1 0 2 -4.6M${mx - 4.6} ${y0 - 48}l2 2.6l-3 1.2" fill="none" stroke="${CAD.zemin}" stroke-width="1.5" pointer-events="none"/>`; }
      if (secim.tur === 'modul' && m.cati !== 'kose' && m.ortu !== 'lamel') {
        const pn = pahNoktalar(m);
        for (const [k, x, z] of [['onSag', m.x, m.z], ['onSol', m.x + m.en, m.z], ['arkaSol', m.x + m.en, m.z + m.derinlik], ['arkaSag', m.x, m.z + m.derinlik]]) {
          if (pn && m.pah.kose === k) { g += nokta(X((pn.p1[0] + pn.p2[0]) / 2), Y((pn.p1[1] + pn.p2[1]) / 2), 'k-' + k, 'kare'); g += olcuEtiket(X(pn.p1[0]), Y(pn.p1[1]), X(pn.p2[0]), Y(pn.p2[1]), Math.hypot(m.pah.a, m.pah.b), 'data-o="pah"', 0); }
          else g += nokta(X(x), Y(z), 'k-' + k, 'kare');
        }
      }
    } else if (secim.tur === 'duvar') {
      const d = s.duvarlar[secim.i]; if (!d) return '';
      g += olcuEtiket(X(d.x1), Y(d.z1), X(d.x2), Y(d.z2), Math.hypot(d.x2 - d.x1, d.z2 - d.z1), 'data-o="boy"', 20);
      g += nokta(X(d.x1), Y(d.z1), 'u1') + nokta(X(d.x2), Y(d.z2), 'u2');
    } else if (secim.tur === 'obje') {
      const o = s.objeler[secim.i]; if (!o) return '';
      const t = objeBilgi(o), r = (Math.max(t.en, t.derinlik) / 2) * sc + 18, a = (o.aci * Math.PI) / 180;
      const hx = X(o.x) - Math.sin(a) * r, hy = Y(o.z) - Math.cos(a) * r; // arka yönde
      g += `<path d="M${X(o.x)} ${Y(o.z)}L${hx} ${hy}" stroke="${CAD.sec}" stroke-dasharray="3 3"/>` + nokta(hx, hy, 'don');
    }
    return g;
  }

  // ---------- araç çubuğu ----------
  function araclar() {
    const b = (k, ad, basili, fn, ek = '') => { const d = el('button', ek, `<svg viewBox="0 0 20 20" aria-hidden="true">${SIMGE[k]}</svg><span>${ad}</span>`); if (basili !== null) d.setAttribute('aria-pressed', !!basili); d.title = ad; d.setAttribute('aria-label', ad); d.type = 'button'; d.onclick = fn; return d; };
    const g1 = el('div', 'planGrup planArac'); g1.setAttribute('role', 'group'); g1.setAttribute('aria-label', 'Çizim aracı');
    for (const [k, ad] of ARAC) g1.append(b(k, ad, arac === k, () => { arac = k; if (k !== 'sec') secimYap(null); acikPanel = null; guncelle(); }));
    const g2 = el('div', 'planGrup planIsler'), dar = darMi(), g3 = el('div', 'planGrup planIsler');
    if (dar) g2.append(b('uc', '3B', null, () => api.uc(), 'yazili ana'));
    g2.append(b('geri', 'Geri al', null, () => { api.geriAl?.(); if (!dar) sigdir(); }), b('ileri', 'Yinele', null, () => api.yinele?.()), b('sigdir', 'Sığdır', null, sigdir), b('miknatis', 'Mıknatıs', miknatis, () => { miknatis = !miknatis; api.bildir(miknatis ? 'Mıknatıs açık: kenarlar birbirine yapışır.' : 'Mıknatıs kapalı: serbest çizim.', 1800); guncelle(); }));
    if (!dar) g2.append(b(genisMi() ? 'dar' : 'genis', genisMi() ? 'Küçült' : 'Tam ekran', genisMi(), () => genisAyarla(!genisMi())));
    g3.append(b('arti', 'Ekle', null, () => api.ekleAc?.(), 'yazili'), secim ? b('sil', 'Seçileni sil', null, silSecili, dar ? 'sil' : 'yazili sil') : b('sil', 'Temizle', null, () => { arac = 'sec'; api.temizle?.(); }, dar ? 'sil' : 'yazili sil')); // seçim varken çöp kutusu yalnız seçileni siler
    ust.replaceChildren(g2, g3); aracKap.replaceChildren(g1);
    alt.hidden = arac !== 'obje';
    if (arac === 'obje') alt.replaceChildren(...Object.entries(OBJELER).map(([k, v]) => { const d = el('button', '', v.ad); d.setAttribute('aria-pressed', objeTip === k); d.onclick = () => { objeTip = k; guncelle(); }; return d; }));
    ipucu.textContent = yalnizMi(api.spec()) && arac === 'sec' ? 'Duvara dokunup seçin, sürükleyip taşıyın. Ucundaki yuvarlaktan uzatın ya da döndürün. Ölçü yazısına dokunup santim yazabilirsiniz.' : IPUCU[arac]; ipucu.hidden = arac === 'sec'; ipucu.classList.remove('gizli');
    secimCubugu();
  }
  function genisAyarla(v) {
    uygEl()?.classList.toggle('genis', v); araclar();
    requestAnimationFrame(() => requestAnimationFrame(sigdir));
  }
  function guncelle() { araclar(); ciz(); kap.dataset.arac = arac; }

  // ---------- seçim çubuğu: ölçü yaz, çoğalt, kopyala / yapıştır, oklarla kaydır ----------
  const MOD_ALAN = [['en', 'En', 0.5, 40], ['derinlik', 'Derinlik', 0.5, 20], ['h', 'Yükseklik', 1.8, 8]];
  const BINA_ALAN = [['en', 'En', 1, 200], ['derinlik', 'Derinlik', 1, 200], ['h', 'Yükseklik', 2, 60]];
  const MOD_ALANLAR = ['en', 'derinlik', 'h1', 'h2', 'cati', 'kk', 'ortu', 'yon', 'cephe', 'pah', 'tavanZip', 'aci'];
  const modKopya = (v) => { const o = {}; for (const k of MOD_ALANLAR) if (v[k] !== undefined) o[k] = structuredClone(v[k]); return o; };
  const sm = (v) => `${cm(v)}`;
  // yön: ekranda sol/sağ/yukarı(arka)/aşağı(ön). Dünyada ekran solu = +x, ekran üstü = +z.
  const YON = { sol: [1, 0, '◀', 'Sola'], sag: [-1, 0, '▶', 'Sağa'], arka: [0, 1, '▲', 'Arkaya'], on: [0, -1, '▼', 'Öne'] };
  function yanina(r, yon, en, d, k = 1) { // r dikdörtgeninin yanına (en × d) koy; k. kopya
    const [ux, uz] = YON[yon];
    return cerceveKose(r, ux > 0 ? r.x + r.en + (k - 1) * en : ux < 0 ? r.x - k * en : r.x, uz > 0 ? r.z + r.derinlik + (k - 1) * d : uz < 0 ? r.z - k * d : r.z, en, d);
  }
  function secRect(s) {
    if (!secim) return null;
    if (secim.tur === 'modul') return moduller(s)[secim.i];
    if (secim.tur === 'bina') return s.binalar[secim.i];
    return null;
  }
  function ekle(s, tur, v, x, z) { // modül ya da bina ekler, yeni seçimi döndürür
    if (tur === 'bina') { s.binalar.push({ ...v, x, z }); return { tur: 'bina', i: s.binalar.length - 1 }; }
    if (s.ekler.length >= 15) return null;
    s.ekler.push({ ...modKopya(v), x, z, bag: 'sol', ana: 0, hiza: 'bas', kay: 0 });
    return { tur: 'modul', i: s.ekler.length };
  }
  function cogalt(yon, n) {
    const s = mutlak(structuredClone(api.spec())), r = secRect(s); if (!r) return;
    const tur = secim.tur, v = tur === 'modul' ? modulVeri(s, secim.i) : s.binalar[secim.i];
    let son = null;
    for (let k = 1; k <= n; k++) {
      const p = yanina(r, yon, r.en, r.derinlik, k);
      son = ekle(s, tur, tur === 'bina' ? { en: r.en, derinlik: r.derinlik, h: v.h } : v, p.x, p.z);
      if (!son) { api.bildir('En çok 16 modül olabilir.'); return; }
    }
    if (ustuste(s)) { api.bildir('Bu yönde yer yok: başka bir modülle çakışıyor. Başka yön seçin.'); return; }
    secim = son; api.kaydet(s, secim); api.bildir(n > 1 ? `${n} kopya eklendi` : 'Kopya eklendi');
  }
  function yanaSistem(yon, tip) { // seçili modülün yanına başka sistemden bir modül
    const s = mutlak(structuredClone(api.spec())), r = secRect(s); if (!r) return;
    const v = { ...sistemModul(tip), aci: r.aci }, yan = yon === 'sol' || yon === 'sag', en = yan ? v.en : r.en, d = yan ? r.derinlik : v.derinlik;
    const p = yanina(r, yon, en, d), son = ekle(s, 'modul', { ...v, en, derinlik: d }, p.x, p.z);
    if (!son) { api.bildir('En çok 16 modül olabilir.'); return; }
    if (ustuste(s)) { api.bildir('Bu yönde yer yok: başka bir modülle çakışıyor. Başka yön seçin.'); return; }
    secim = son; api.kaydet(s, secim); api.bildir(`${SISTEMLER[tip].ad} eklendi`);
  }
  function bosYereKoy(s, tur, v, en, d, r) { // r'nin yanında ilk boş yere (sağ, sol, arka, ön)
    if (tur === 'modul') v = { ...v, aci: r.aci }; else r = { ...r, aci: 0 };
    for (const yon of ['sag', 'sol', 'arka', 'on']) {
      const t = structuredClone(s), p = yanina(r, yon, en, d), yeni = ekle(t, tur, v, p.x, p.z);
      if (yeni && !ustuste(t)) return { s: t, secim: yeni };
    }
    return null;
  }
  function kopyala() {
    const s = api.spec(), r = secRect(s); if (!r) return;
    pano = secim.tur === 'modul' ? { tur: 'modul', v: modKopya(modulVeri(s, secim.i)) } : { tur: 'bina', v: { en: r.en, derinlik: r.derinlik, h: s.binalar[secim.i].h } };
    api.bildir(`Kopyalandı: ${sm(pano.v.en)} × ${sm(pano.v.derinlik)} cm`, 1800); guncelle();
  }
  function yapistir() {
    if (!pano) return;
    const s = mutlak(structuredClone(api.spec())), r = secRect(s) || moduller(s)[0];
    const yer = bosYereKoy(s, pano.tur, pano.v, pano.v.en, pano.v.derinlik, r);
    if (!yer) { api.bildir('Yanında boş yer yok. Önce başka bir modül seçin.'); return; }
    secim = yer.secim; api.kaydet(yer.s, secim); api.bildir('Yapıştırıldı', 1500);
  }
  function kaydirSecili(ux, uz) { // ekranda ok yönünde adımCm kadar
    if (!secim) return;
    const dx = (ux * adimCm) / 100, dz = (uz * adimCm) / 100;
    degis((s) => {
      const { tur, i } = secim;
      if (tur === 'modul') { const m = moduller(s)[i]; dikdortgen(s, i, m.x + dx, m.z + dz, m.en, m.derinlik, { ...gor }); }
      else if (tur === 'bina') { s.binalar[i].x += dx; s.binalar[i].z += dz; }
      else if (tur === 'duvar') { const d = s.duvarlar[i]; d.x1 += dx; d.x2 += dx; d.z1 += dz; d.z2 += dz; }
      else if (tur === 'obje') { s.objeler[i].x += dx; s.objeler[i].z += dz; }
    });
  }
  function olcuYazSecili() {
    const s = api.spec(), r = secRect(s); if (!r) return;
    const tur = secim.tur, i = secim.i, v = tur === 'modul' ? modulVeri(s, i) : s.binalar[i];
    const mevcut = { en: r.en, derinlik: r.derinlik, h: tur === 'modul' ? v.h1 : v.h };
    tusTakimi(kap, {
      baslik: `${tur === 'modul' ? (i ? `Modül ${i + 1}` : 'Ana modül') : 'Bina'} · en × derinlik × yükseklik`,
      metin: `${sm(r.en)}x${sm(r.derinlik)}x${sm(mevcut.h)}`, alanlar: tur === 'modul' ? MOD_ALAN : BINA_ALAN, mevcut,
      uygula: (d) => degis((n) => {
        if (tur === 'modul') {
          const m = moduller(n)[i], mv = modulVeri(n, i);
          boyutIt(n, i, d.en ?? m.en, d.derinlik ?? m.derinlik);
          if (d.h !== undefined) { const fark = d.h - mv.h1; mv.h1 = d.h; mv.h2 = Math.max(d.h, mv.h2 + fark); }
        } else Object.assign(n.binalar[i], { en: d.en ?? r.en, derinlik: d.derinlik ?? r.derinlik, h: d.h ?? mevcut.h });
      }),
    });
  }
  function olcuyleCiz() { // seçili araçla (modül / bina) ölçü yazarak yeni öğe
    const s = api.spec(), tur = arac === 'bina' ? 'bina' : 'modul', ref = (secim?.tur === 'modul' && moduller(s)[secim.i]) || moduller(s)[0];
    const mo = tur === 'modul' && modulOzellik();
    const mevcut = tur === 'bina' ? { en: 10, derinlik: 8, h: 6 } : { en: mo.en, derinlik: mo.derinlik, h: mo.h1 };
    tusTakimi(kap, {
      baslik: `Yeni ${tur === 'bina' ? 'bina' : 'modül'} · en × derinlik × yükseklik`,
      metin: `${sm(mevcut.en)}x${sm(mevcut.derinlik)}x${sm(mevcut.h)}`, alanlar: tur === 'bina' ? BINA_ALAN : MOD_ALAN, mevcut,
      uygula: (d) => {
        const n = mutlak(structuredClone(api.spec())), en = d.en ?? mevcut.en, de = d.derinlik ?? mevcut.derinlik, h = d.h ?? mevcut.h;
        let yer;
        if (tur === 'bina') { // binayı yapının arkasına koy
          const L = moduller(n), z = Math.max(...L.map((m) => m.z + m.derinlik)), x = Math.min(...L.map((m) => m.x));
          n.binalar.push({ x, z, en, derinlik: de, h }); yer = { s: n, secim: { tur: 'bina', i: n.binalar.length - 1 } };
        } else {
          const o = modulOzellik(), v = { ...o, en, derinlik: de, h1: h, h2: h + (o.h2 - o.h1) };
          if (yalnizMi(n)) { const k = moduller(n)[0]; arac = 'sec'; if (modulYap(k.x, k.z, en, de)) degis((t) => { const f = t.h2 - t.h1; t.h1 = h; t.h2 = h + f; }); return; }
          yer = bosYereKoy(n, 'modul', v, en, de, ref);
        }
        if (!yer) { api.bildir('Seçili modülün yanında yer yok. Başka modül seçin ya da sürükleyerek çizin.'); return; }
        arac = 'sec'; secim = yer.secim; api.kaydet(yer.s, secim); api.sec(secim); guncelle();
      },
    });
  }
  function secimCubugu() {
    secimCiz(); // ipucu çubukların altında kalmasın
    ipucu.style.bottom = secBar.hidden ? '' : `${taban() + secBar.offsetHeight + (secAlt.hidden ? 0 : secAlt.offsetHeight + 8) + 10}px`;
  }
  function secimCiz() {
    const b = (yazi, fn, ad, sinif = '') => { const d = el('button', sinif, yazi); d.type = 'button'; d.onclick = fn; if (ad) { d.title = ad; d.setAttribute('aria-label', ad); } return d; };
    const cizimAraci = arac === 'modul' || arac === 'bina';
    const kutu = secim && (secim.tur === 'modul' || secim.tur === 'bina');
    if (!cizimAraci && !secim && !pano) { secBar.hidden = secAlt.hidden = true; return; }
    const c = [];
    const sisteml = secim?.tur === 'modul', panel = (k) => () => { acikPanel = acikPanel === k ? null : k; secimCubugu(); };
    if (cizimAraci) c.push(b('✎ Ölçü yazarak ekle', olcuyleCiz, `Ölçü yazarak yeni ${arac === 'bina' ? 'bina' : 'modül'} ekle`, 'ana'));
    else if (ayakSec) {
      c.push(b('Ayağı kaldır', ayakSil, 'Seçili ayağı kaldır', 'sil'), b('Ortaya al', ayakOrtaya, 'Ayağı kenarın ortasına al'), b('Tamam', () => { ayakSec = null; guncelle(); }, 'Ayak seçimini bırak'));
    } else {
      if (kutu) c.push(b('Ölçü', olcuYazSecili, 'En, derinlik ve yükseklik yaz', 'ana'));
      if (secim) c.push(b('Sil', silSecili, 'Seçileni sil', 'sil'));
      if (secim && darMi()) c.push(b('⚙ Ayarlar', () => api.ayar(secim), 'Cephe, tavan ve renk ayarları'));
      if (sisteml) c.push(b(ayakEkle ? '✕ Ayak eklemeyi bırak' : '＋ Ayak', () => { ayakEkle = !ayakEkle; acikPanel = null; guncelle(); if (ayakEkle) api.bildir('Ayağı koymak istediğiniz kenar noktasına dokunun. Var olan ayağa dokunup sürükleyerek taşıyın.', 5000); }, 'İstediğiniz noktaya ayak ekleyin', ayakEkle ? 'acik' : ''));
      if (sisteml) c.push(b('▶ Çalıştır', () => api.calistir(secim), '3B’de aç, kapat'));
      if (secim) c.push(b('↻ Döndür', panel('don'), 'İstediğiniz açıya döndür', acikPanel === 'don' ? 'acik' : ''));
      if (sisteml && moduller(api.spec())[secim.i]?.cati !== 'kose') c.push(b('⇅ Yön', panel('yon'), 'Çalışma / eğim yönünü değiştir', acikPanel === 'yon' ? 'acik' : ''));
      if (sisteml) c.push(b('⇄ Değiştir', panel('sistem'), 'Sistemi değiştir', acikPanel === 'sistem' ? 'acik' : ''));
      if (sisteml && moduller(api.spec())[secim.i]?.cati !== 'kose') c.push(b('◣ Köşe', panel('kose'), 'Evin köşesini dön', acikPanel === 'kose' ? 'acik' : ''));
      if (secim) c.push(b('✥ Kaydır', () => { acikPanel = acikPanel === 'kay' ? null : 'kay'; secimCubugu(); }, 'Oklarla kaydır', acikPanel === 'kay' ? 'acik' : ''));
      if (kutu) c.push(b('⧉ Çoğalt', () => { acikPanel = acikPanel === 'cog' ? null : 'cog'; secimCubugu(); }, 'Aynısından yanına ekle', acikPanel === 'cog' ? 'acik' : ''));
      if (kutu) c.push(b('Kopyala', kopyala, 'Kopyala (Ctrl+C)'));
      if (pano) c.push(b('Yapıştır', yapistir, 'Yapıştır (Ctrl+V)'));
    }
    secBar.replaceChildren(...c); secBar.hidden = false;
    secBar.style.bottom = `${taban()}px`; secAlt.style.bottom = `${taban() + secBar.offsetHeight + 8}px`;
    const cipler = arac === 'modul' || (acikPanel === 'sistem' && sisteml && !cizimAraci);
    secAlt.classList.toggle('cipler', cipler);
    if (cipler) {
      const s = api.spec(), ekleme = arac === 'modul', L = ekleme && !yalnizMi(s) ? [[null, 'Aynısı']] : [];
      if (ekleme && yalnizMi(s) && !sistemTip) sistemTip = 'bioklimatik';
      const kay = secAlt.scrollLeft;
      secAlt.replaceChildren(...[...L, ...[...SISTEM_TIP].sort((a, c) => (c === 'bioklimatik') - (a === 'bioklimatik')).map((k) => [k, SISTEMLER[k].ad])].map(([k, ad]) => {
        const d = b(ad, () => { if (ekleme) { sistemTip = k; secimCubugu(); } else { const i = secim.i; acikPanel = null; degis((n) => sistemDegis(n, i, k)); api.sec(secim); guncelle(); } });
        if (ekleme) d.setAttribute('aria-pressed', sistemTip === k); return d;
      }));
      secAlt.hidden = false; secAlt.scrollLeft = kay; return;
    }
    if (!secim || cizimAraci || !acikPanel || (acikPanel === 'cog' && !kutu)) { secAlt.hidden = true; return; }
    if (acikPanel === 'don') { secAlt.replaceChildren(donPanel(secim, api.spec(), (v, son) => dondurSecili(v, son), birlikte, (v) => { birlikte = v; secimCubugu(); })); secAlt.hidden = false; return; }
    if (acikPanel === 'urun' && urunYuz && secim?.tur === 'modul') {
      const i = secim.i, m = moduller(api.spec())[i], ad = { on: 'Ön', arka: 'Arka', sol: 'Sol', sag: 'Sağ' }[urunYuz];
      const L = (api.cepheUrunleri?.(i, urunYuz) || []).flatMap(([, x]) => x).map(([k, y]) => { const d = b(k === 'bos' ? 'Boş bırak' : y, () => { api.cepheKoy(i, urunYuz, k); secim = { tur: 'modul', i }; api.sec(secim); guncelle(); }, `${ad} cepheye ${y}`); d.setAttribute('aria-pressed', m?.cephe[urunYuz] === k); return d; });
      secAlt.classList.add('cipler'); secAlt.replaceChildren(el('span', 'urunBas', `${ad} cephe:`), ...L); secAlt.hidden = false; return;
    }
    if (acikPanel === 'ekle' && ekleYon) {
      const ad = YON[ekleYon][3], k = el('div', 'kIs');
      k.append(b(`＋ 1 modül · ${ad.toLocaleLowerCase('tr')}`, () => { acikPanel = null; cogalt(ekleYon, 1); guncelle(); }, 'Yanına aynısından tek modül ekle', 'ana'), b(`＋ 2 modül (ikili)`, () => { acikPanel = null; cogalt(ekleYon, 2); guncelle(); }, 'Yanına aynısından iki modül ekle'), b('Farklı sistem', () => { acikPanel = 'sistemEkle'; secimCubugu(); }, 'Yanına başka bir sistem ekle'));
      secAlt.replaceChildren(k); secAlt.hidden = false; return;
    }
    if (acikPanel === 'sistemEkle' && ekleYon) {
      const k = el('div', 'kIs');
      k.append(...[...SISTEM_TIP].map((t) => b(SISTEMLER[t].ad, () => { acikPanel = null; yanaSistem(ekleYon, t); guncelle(); })));
      secAlt.classList.add('cipler'); secAlt.replaceChildren(...k.children); secAlt.hidden = false; return;
    }
    if (acikPanel === 'yon') {
      const m = moduller(api.spec())[secim.i], L = [];
      if (m?.ortu === 'lamel') for (const [k, ad] of [['z', 'Lameller genişlik boyunca'], ['x', 'Lameller derinlik boyunca']]) { const d = b(ad, () => { const i = secim.i; degis((n) => { hedef(n, i).yon = k; }); guncelle(); }, ad); d.setAttribute('aria-pressed', (m.yon || 'z') === k); L.push(d); }
      else {
        if (m?.cati === 'tek') L.push(b('⇅ Eğimi ters çevir', () => dondurSecili(180, true), 'Alçak taraf arkaya, yüksek taraf öne gelir'));
        L.push(b('↻ 90° çevir', () => dondurSecili(90, true), 'Sistemi çalışma yönüyle birlikte 90° çevir'), b('↺ 90° çevir', () => dondurSecili(-90, true), 'Sistemi çalışma yönüyle birlikte 90° çevir'));
      }
      const k = el('div', 'kIs'); k.append(...L); secAlt.replaceChildren(k); secAlt.hidden = false; return;
    }
    if (acikPanel === 'kose') {
      secAlt.replaceChildren(...[['sol', '◣ Sola dön'], ['sag', 'Sağa dön ◢']].map(([k, y]) => b(y, () => { const i = secim.i; acikPanel = null; api.koseDon(i, k); secim = { tur: 'modul', i }; api.sec(secim); guncelle(); }, 'Evin köşesini dön: sabit köşe parçası ve yan kanat eklenir')));
      secAlt.hidden = false; return;
    }
    const adimlar = el('div', 'adimlar'), oklar = el('div', 'oklar');
    if (acikPanel === 'kay') {
      for (const n of [1, 5, 10, 50]) { const d = b(`${n} cm`, () => { adimCm = n; secimCubugu(); }, `Adım ${n} cm`); d.setAttribute('aria-pressed', adimCm === n); adimlar.append(d); }
      for (const k of ['sol', 'on', 'arka', 'sag']) {
        const [ux, uz, ok, ad] = YON[k], d = b(`${ok}`, null, `${adimCm} cm ${ad.toLocaleLowerCase('tr')} kaydır`, 'ok ' + k);
        let t = null; const dur = () => { clearTimeout(t); clearInterval(t); t = null; };
        d.onpointerdown = (e) => { e.preventDefault(); dur(); kaydirSecili(ux, uz); t = setTimeout(() => { t = setInterval(() => kaydirSecili(ux, uz), 120); }, 400); addEventListener('pointerup', dur, { once: true }); addEventListener('pointercancel', dur, { once: true }); };
        d.onclick = (e) => { if (e.detail === 0) kaydirSecili(ux, uz); };
        oklar.append(d);
      }
      secAlt.replaceChildren(oklar, adimlar);
    } else {
      for (const n of [1, 2, 3, 4]) { const d = b(`×${n}`, () => { adet = n; secimCubugu(); }, `${n} kopya`); d.setAttribute('aria-pressed', adet === n); adimlar.append(d); }
      for (const k of ['sol', 'on', 'arka', 'sag']) { const [, , ok, ad] = YON[k]; oklar.append(b(ok, () => cogalt(k, adet), `${ad} ${adet} kopya`, 'ok ' + k)); }
      secAlt.replaceChildren(oklar, adimlar);
    }
    secAlt.hidden = false;
  }

  let donS = null;
  function dondurSecili(derece, son) { // derece: şimdiki duruştan fark; son: bırakıldı
    donS ||= { s: mutlak(structuredClone(api.spec())), g: { ...gor } };
    const s = structuredClone(donS.s), k = ogeDondur(s, secim, derece, birlikte);
    gor = { ...gor, cx: donS.g.cx - k[0] * gor.sc, cz: donS.g.cz - k[1] * gor.sc };
    hatali = secim.tur === 'modul' && ustuste(s);
    if (!son) { taslak = s; ciz(); return; }
    const g = donS.g; donS = taslak = null;
    if (hatali) { hatali = false; gor = g; api.bildir('Bu açıda başka bir modülle çakışıyor.'); guncelle(); return; }
    api.kaydet(s, secim); guncelle();
  }
  // ---------- değişiklik ----------
  function degis(fn, yeniSecim = secim) {
    const s = mutlak(structuredClone(api.spec())), once = structuredClone(s), g = { ...gor };
    fn(s); esle(s, once);
    if (ustuste(s)) { gor = g; api.bildir('Modüller üst üste biniyor.'); ciz(); return; }
    secim = yeniSecim; api.kaydet(s, secim);
  }
  function secimYap(sc) { if (!sc || sc.tur !== 'modul' || sc.i !== ayakSec?.i) ayakSec = null; if (!sc || sc.tur !== 'modul') ayakEkle = false; secim = sc; api.sec(sc); }
  // ---------- ayaklar (dikmeler): kenar boyunca taşı, kaldır, ekle ----------
  const kenarBoy = (m, y) => (y === 'on' || y === 'arka' ? m.en : m.derinlik);
  function kenarUzerinde(s, w, i, y) { // w noktasının i modülünün y kenarındaki izdüşümü (u yakalamalı)
    const m = moduller(mutlak(structuredClone(s)))[i]; if (!m || y === 'pah') return null;
    const L = kenarBoy(m, y), p0 = yuzNokta(m, y, 0), p1 = yuzNokta(m, y, L), [lx, lz] = coz(m, w), dx = (p1[0] - p0[0]) / L, dz = (p1[1] - p0[1]) / L;
    let u = (lx - p0[0]) * dx + (lz - p0[1]) * dz; const uzak = Math.abs((lx - p0[0]) * dz - (lz - p0[1]) * dx);
    const ic = u > -0.02 && u < L + 0.02; u = Math.max(0, Math.min(L, u));
    const yak = [0, L / 2, L].find((v) => Math.abs(v - u) * gor.sc < 12); u = yak ?? Math.round(u / 0.05) * 0.05; // uçlara ve ortaya yapışır, yoksa 5 cm
    return { u: +u.toFixed(3), L, uzak, ic, p: dondur(m, yuzNokta(m, y, u)) };
  }
  function kenarlar(s, w) { // w noktasına yakın tüm modül kenarları
    const n = mutlak(structuredClone(s)), r = [];
    moduller(n).forEach((m) => { if (m.gizli) return; for (const y of ['on', 'arka', 'sol', 'sag']) { const k = kenarUzerinde(s, w, m.i, y); if (k && k.uzak < 0.35) r.push({ i: m.i, y, ...k }); } });
    return r.sort((a, b) => a.uzak - b.uzak);
  }
  const hedef = (n, i) => (i ? n.ekler[i - 1] : n);
  function ayakDuzenle(fn) { const n = mutlak(structuredClone(api.spec())); fn(n); for (const m of [n, ...n.ekler]) if (m.ayak && !m.ayak.sil?.length && !m.ayak.ek?.length) delete m.ayak; api.kaydet(n, secim); }
  function ayakCikar(n, a) { // a: {i, y, u, ek, x, z}; ortak köşe ayağı tüm komşulardan kaldırılır
    if (a.ek) { const h = hedef(n, a.i); h.ayak.ek = h.ayak.ek.filter((q) => !(q.y === a.y && Math.abs(q.u - a.u) < 0.06)); return; }
    for (const k of kenarlar(api.spec(), [a.x, a.z])) { const h = hedef(n, k.i), u = k.u < 0.2 ? 0 : k.L - k.u < 0.2 ? k.L : k.u; h.ayak ||= { sil: [], ek: [] }; (h.ayak.sil ||= []).push({ y: k.y, u: +u.toFixed(3) }); h.ayak.ek ||= []; }
  }
  function ayakSil() { if (!ayakSec) return; const a = ayakSec; ayakSec = null; ayakDuzenle((n) => ayakCikar(n, a)); api.bildir('Ayak kaldırıldı. Geri almak için ↶.'); guncelle(); }
  function ayakTasi(u, i = ayakSec?.i, y = ayakSec?.y) {
    const a = ayakSec; if (!a) return;
    ayakDuzenle((n) => { ayakCikar(n, a); const h = hedef(n, i); h.ayak ||= { sil: [], ek: [] }; h.ayak.sil = (h.ayak.sil || []).filter((q) => !(q.y === y && Math.abs(q.u - u) < 0.12)); (h.ayak.ek ||= []).push({ y, u }); });
    ayakSec = null; guncelle();
  }
  function ayakOrtaya() { const m = moduller(mutlak(structuredClone(api.spec())))[ayakSec?.i]; if (m && ayakSec.y !== 'pah') ayakTasi(+(kenarBoy(m, ayakSec.y) / 2).toFixed(3)); }
  function ayakKoyTik(w) {
    const k = kenarlar(api.spec(), w).filter((q) => q.uzak * gor.sc < 40 || q.uzak < 0.6)[0] || (secim?.tur === 'modul' && ['on', 'arka', 'sol', 'sag'].map((y) => ({ y, i: secim.i, ...kenarUzerinde(api.spec(), w, secim.i, y) })).sort((a, b) => a.uzak - b.uzak)[0]);
    if (!k || k.uzak > 1.5) { api.bildir('Ayağı koymak için sistemin kenarına dokunun.'); return; }
    ayakEkle = false; ayakDuzenle((n) => { const h = hedef(n, k.i); h.ayak ||= { sil: [], ek: [] }; h.ayak.sil = (h.ayak.sil || []).filter((q) => !(q.y === k.y && Math.abs(q.u - k.u) < 0.12)); (h.ayak.ek ||= []).push({ y: k.y, u: k.u }); });
    api.bildir('Ayak eklendi. Sürükleyerek kenar boyunca kaydırabilirsiniz.'); guncelle();
  }
  function silSecili() {
    if (ayakSec) { ayakSil(); return; }
    if (!secim) return;
    const { tur, i } = secim, n = mutlak(structuredClone(api.spec()));
    if (tur === 'modul') {
      const e = !i && n.ekler[0]; // ana modül silinince sıradaki (0,0)'a gelir; ekranda yerinden oynamasın
      modulCikar(n, i);
      if (e) { gor.cx -= e.x * gor.sc; gor.cz -= e.z * gor.sc; }
    } else n[{ bina: 'binalar', duvar: 'duvarlar', obje: 'objeler' }[tur]].splice(i, 1);
    if (yalnizMi(n) && !n.duvarlar.length) n.bos = true; // son öğe de silindi: boş plan
    secim = null; acikPanel = null; api.sec(null); api.kaydet(n, null); api.silindi?.(); guncelle();
  }

  // ---------- işaretçi ----------
  const P = new Map(); let iki = null;
  svg.addEventListener('pointerdown', (e) => {
    e.preventDefault(); svg.setPointerCapture(e.pointerId);
    P.set(e.pointerId, [e.clientX, e.clientY]);
    if (P.size === 2) { // iki parmak: yakınlaştır + kaydır
      if (sur?.tip === 'ciz') sur = null; taslak = null; rehber = [];
      const [a, b] = [...P.values()]; iki = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], g: { ...gor } }; sur = null; return;
    }
    const w = dunya(e), hEl = e.target.closest('[data-h]'), oEl = e.target.closest('[data-o]'), tEl = e.target.closest('[data-t]');
    if (oEl && (secim || oEl.dataset.hedef) && arac === 'sec') { olcuYaz(oEl, e); return; }
    if (ayakEkle && arac === 'sec') { ayakKoyTik(w); return; }
    const eEl = arac === 'sec' && e.target.closest('[data-ekle]');
    if (eEl) { ekleYon = eEl.dataset.ekle; acikPanel = 'ekle'; guncelle(); return; }
    const aEl = arac === 'sec' && e.target.closest('[data-ayak]');
    if (aEl) { const d = api.dikmeler()[+aEl.dataset.ayak]; if (d) { ayakSec = { i: d.i, y: d.y, u: d.u, ek: d.ek, x: d[0], z: d[1] }; acikPanel = null; secimYap({ tur: 'modul', i: d.i }); guncelle(); sur = { tip: 'ayak', w0: w, oynadi: false }; return; } }
    if (ayakSec) { ayakSec = null; ayakIz = null; }
    if (arac === 'sec' && hEl && secim) { sur = { tip: 'tut', h: hEl.dataset.h, w0: w, s0: mutlak(structuredClone(api.spec())), g0: { ...gor } }; return; }
    const t0 = tEl && { tur: tEl.dataset.t, i: +tEl.dataset.i };
    if (t0 && arac !== 'sec' && (t0.tur === 'obje' || (t0.tur === 'modul' && arac === 'modul') || (t0.tur === 'bina' && arac === 'bina'))) { arac = 'sec'; secimYap(t0); guncelle(); }
    if (arac === 'obje') { const [x, z] = [yuvar(w[0]), yuvar(w[1])]; const s = api.spec(); degis((t) => t.objeler.push({ tip: objeTip, x, z, aci: 0 }), { tur: 'obje', i: s.objeler.length }); arac = 'sec'; api.sec(secim); guncelle(); return; }
    if (arac !== 'sec') { const s = api.spec(), { xs, zs } = adaylar(s); const a = [yakala1(w[0], xs, 'x')[0], yakala1(w[1], zs, 'z')[0]]; sur = { tip: 'ciz', arac, a, b: null, w, e0: [e.clientX, e.clientY], alt: t0 }; return; }
    if (tEl) {
      const sc = { tur: tEl.dataset.t, i: +tEl.dataset.i };
      if (!sec(sc.tur, sc.i)) { secimYap(sc); araclar(); }
      sur = { tip: 'tasi', w0: w, s0: mutlak(structuredClone(api.spec())), g0: { ...gor }, oynadi: false, yuz: sec(sc.tur, sc.i) && e.target.closest('[data-yuz]')?.dataset.yuz };
      ciz(); return;
    }
    sur = { tip: 'kay', e0: [e.clientX, e.clientY], g0: { ...gor }, oynadi: false };
  });
  svg.addEventListener('pointermove', (e) => {
    if (!P.has(e.pointerId)) { svg.style.cursor = e.target.closest('[data-h]') ? 'grab' : e.target.closest('[data-t]') && arac === 'sec' ? 'move' : ''; return; }
    P.set(e.pointerId, [e.clientX, e.clientY]);
    if (iki && P.size === 2) {
      const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const r = svg.getBoundingClientRect(), k = kis(iki.g.sc * (d / iki.d), 400) / iki.g.sc;
      gor.sc = Math.max(5, iki.g.sc * k);
      const mx = iki.m[0] - r.left, my = iki.m[1] - r.top, f = gor.sc / iki.g.sc;
      gor.cx = mx - (mx - iki.g.cx) * f + (m[0] - iki.m[0]); gor.cz = my - (my - iki.g.cz) * f + (m[1] - iki.m[1]);
      ciz(); return;
    }
    if (!sur) return;
    if (sur.tip === 'tasi' || sur.tip === 'tut') gor = { ...sur.g0 }; // ana modül kayınca dünya da kayar; ölçüm hep başlangıca göre
    const w = dunya(e);
    if (sur.tip === 'ayak') { const k0 = kenarUzerinde(api.spec(), w, ayakSec.i, ayakSec.y), k = (k0?.ic ? null : kenarlar(api.spec(), w).find((q) => q.ic && q.y === ayakSec.y)) || (k0 && { ...k0, i: ayakSec.i, y: ayakSec.y }); if (!k) return; sur.i = k.i ?? ayakSec.i; sur.y = k.y ?? ayakSec.y; /* bitişik modülün aynı kenarına geçebilir */ sur.oynadi ||= Math.hypot(w[0] - sur.w0[0], w[1] - sur.w0[1]) * gor.sc > 4; if (!sur.oynadi) return; sur.u = k.u; ayakIz = k.p; ciz(); return; }
    if (sur.tip === 'kay') { gor.cx = sur.g0.cx + e.clientX - sur.e0[0]; gor.cz = sur.g0.cz + e.clientY - sur.e0[1]; sur.oynadi ||= Math.hypot(e.clientX - sur.e0[0], e.clientY - sur.e0[1]) > 4; ciz(); return; }
    if (sur.tip === 'ciz') {
      const s = api.spec(), { xs, zs } = adaylar(s); rehber = [];
      let b = [w[0], w[1]];
      if (sur.arac === 'duvar') {
        const dx = b[0] - sur.a[0], dz = b[1] - sur.a[1]; let L = Math.hypot(dx, dz), an = Math.atan2(dz, dx);
        if (miknatis) { an = Math.round(an / (Math.PI / 12)) * (Math.PI / 12); L = yuvar(L); }
        b = [sur.a[0] + Math.cos(an) * L, sur.a[1] + Math.sin(an) * L];
        const ux = yakala1(b[0], xs, 'x'), uz = yakala1(b[1], zs, 'z');
        if (ux[1] && Math.abs(Math.cos(an)) > 0.01) b[0] = ux[0]; if (uz[1] && Math.abs(Math.sin(an)) > 0.01) b[1] = uz[0];
      } else { const ux = yakala1(b[0], xs, 'x'), uz = yakala1(b[1], zs, 'z'); b = [ux[0], uz[0]]; rehber = [ux[1], uz[1]].filter(Boolean); }
      sur.b = b; ciz(); return;
    }
    const dx = w[0] - sur.w0[0], dz = w[1] - sur.w0[1];
    if (Math.hypot(dx, dz) * gor.sc < 3 && !sur.oynadi) return;
    sur.oynadi = true;
    const s = structuredClone(sur.s0); rehber = [];
    if (sur.tip === 'tasi') tasi(s, dx, dz);
    else tutamak(s, w);
    esle(s, sur.s0); taslak = s; hatali = secim?.tur === 'modul' && ustuste(s);
    ciz();
  });
  const birak = (e) => {
    P.delete(e.pointerId);
    if (iki) { if (P.size < 2) iki = null; return; }
    if (!sur) return;
    const t = sur; sur = null; rehber = [];
    if (t.tip === 'kay') { if (!t.oynadi && secim) { secimYap(null); guncelle(); } return; }
    if (t.tip === 'ayak') { ayakIz = null; if (t.oynadi && t.u != null && e.type !== 'pointercancel') ayakTasi(t.u, t.i, t.y); else ciz(); return; }
    if (t.tip === 'ciz') {
      if (e.type === 'pointercancel') { ciz(); return; }
      if (Math.hypot(e.clientX - t.e0[0], e.clientY - t.e0[1]) > 8) { if (t.b) olustur(t); ciz(); return; }
      if (t.alt) { arac = 'sec'; secimYap(t.alt); guncelle(); } // çizim aracındayken dokunulan öğe seçilir
      else if (t.arac === 'modul') modulKoy(...t.w);
      else if (t.arac === 'bina') olustur({ arac: 'bina', a: [t.w[0] - 5, t.w[1] - 4], b: [t.w[0] + 5, t.w[1] + 4] });
      else api.bildir('Duvarı başlangıçtan bitişe sürükleyerek çizin.');
      return;
    }
    if (t.tip === 'tasi' && !t.oynadi && t.yuz) { urunYuz = t.yuz; acikPanel = 'urun'; guncelle(); return; }
    if (taslak) {
      const s = taslak; taslak = null;
      if (hatali) { hatali = false; api.bildir('Modüller üst üste binemez; eski yerine döndü.'); gor = { ...t.g0 }; ciz(); return; }
      api.kaydet(s, secim);
    }
  };
  svg.addEventListener('pointerup', birak); svg.addEventListener('pointercancel', birak);
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = svg.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, f = Math.exp(-e.deltaY * 0.0015);
    const yeni = kis(gor.sc * f, 400); if (yeni < 5) return; const k = yeni / gor.sc;
    gor.cx = mx - (mx - gor.cx) * k; gor.cz = my - (my - gor.cz) * k; gor.sc = yeni; ciz();
  }, { passive: false });

  // taşınan modül başkasının üstüne gelirse geri dönmez, en yakın boş kenara yaslanır
  function acikYer(s, m, x, z) {
    const t = { ...m, x, z }, D = moduller(s).filter((o) => o.i !== m.i && !o.gizli), bos = (p) => !D.some((o) => modulCakis(o, { ...t, ...p }));
    if (bos(t)) return { x, z };
    const uz = (p) => Math.hypot(p.x - x, p.z - z), C = D.filter((o) => dikAci(o, t)).flatMap((o) => {
      const q = cercevede(t, o); return [[q.x - m.en, z], [q.x + q.en, z], [x, q.z - m.derinlik], [x, q.z + q.derinlik]].map((p) => cerceveKose(t, p[0], p[1], m.en, m.derinlik));
    });
    for (let r = 0.2; r < 12; r += 0.2) for (let k = 0; k < 16; k++) C.push({ x: x + Math.cos((k * Math.PI) / 8) * r, z: z + Math.sin((k * Math.PI) / 8) * r });
    return C.sort((a, b) => uz(a) - uz(b)).find(bos) || { x, z };
  }
  function tasi(s, dx, dz) {
    const { tur, i } = secim, { xs, zs } = adaylar(s, secim);
    if (tur === 'modul') {
      const m = moduller(s)[i];
      if (m.aci) { // kendi ekseninde yakalar
        const o = [m.x + m.en / 2, m.z + m.derinlik / 2], c = coz(m, [o[0] + dx, o[1] + dz]), A = adaylar(s, secim, m);
        let x = c[0] - m.en / 2, z = c[1] - m.derinlik / 2;
        if (A.xs.length) { const u = yakala2(x, x + m.en, A.xs, 'x'), v = yakala2(z, z + m.derinlik, A.zs, 'z'); if (u[1]) x += u[0]; if (v[1]) z += v[0]; }
        const q = cerceveKose(m, x, z, m.en, m.derinlik), k = acikYer(s, m, q.x, q.z); dikdortgen(s, i, k.x, k.z, m.en, m.derinlik, sur.g0); return;
      }
      let [x, z] = [m.x + dx, m.z + dz];
      const [ddx, rx] = yakala2(x, x + m.en, xs, 'x'), [ddz, rz] = yakala2(z, z + m.derinlik, zs, 'z');
      x += ddx; z += ddz; rehber = [rx, rz].filter(Boolean);
      const k = acikYer(s, m, x, z); if (k.x !== x || k.z !== z) rehber = [];
      dikdortgen(s, i, k.x, k.z, m.en, m.derinlik, sur.g0);
    } else if (tur === 'bina') {
      const b = s.binalar[i]; let [x, z] = [b.x + dx, b.z + dz];
      const [ddx, rx] = yakala2(x, x + b.en, xs, 'x'), [ddz, rz] = yakala2(z, z + b.derinlik, zs, 'z');
      b.x = x + ddx; b.z = z + ddz; rehber = [rx, rz].filter(Boolean);
    } else if (tur === 'duvar') {
      const d = s.duvarlar[i]; const [ddx, rx] = yakala2(d.x1 + dx, d.x2 + dx, xs, 'x'), [ddz, rz] = yakala2(d.z1 + dz, d.z2 + dz, zs, 'z');
      d.x1 += dx + ddx; d.x2 += dx + ddx; d.z1 += dz + ddz; d.z2 += dz + ddz; rehber = [rx, rz].filter(Boolean);
    } else if (tur === 'obje') { const o = s.objeler[i]; o.x = yuvar(o.x + dx); o.z = yuvar(o.z + dz); }
  }
  const aciYakala = (a) => { const k = Math.round(a / 15) * 15; return miknatis && Math.abs(a - k) < 3 ? k : Math.round(a); }; // 15°'nin katlarına yakınsa oturur, yoksa 1° adım
  function tutamak(s, w) {
    const { tur, i } = secim, h = sur.h, M = tur === 'modul' ? moduller(s)[i] : null, { xs, zs } = adaylar(s, secim, M);
    if (tur === 'modul' && h === 'don') { const a = (Math.atan2(w[0] - M.x - M.en / 2, w[1] - M.z - M.derinlik / 2) * 180) / Math.PI; const k = ogeDondur(s, secim, aciNorm(aciYakala(a) - (M.aci || 0)), birlikte); gor.cx = sur.g0.cx - k[0] * gor.sc; gor.cz = sur.g0.cz - k[1] * gor.sc; return; }
    if (M?.aci) w = coz(M, w);
    if (tur === 'obje' && h === 'don') { const o = s.objeler[i]; let a = (Math.atan2(w[0] - o.x, w[1] - o.z) * 180) / Math.PI; o.aci = aciYakala(a); return; }
    if (tur === 'duvar') {
      const d = s.duvarlar[i], [ax, az, bk] = h === 'u1' ? [d.x2, d.z2, 1] : [d.x1, d.z1, 2];
      let L = Math.hypot(w[0] - ax, w[1] - az), an = Math.atan2(w[1] - az, w[0] - ax);
      if (miknatis) { an = Math.round(an / (Math.PI / 12)) * (Math.PI / 12); L = yuvar(L); }
      let p = [ax + Math.cos(an) * L, az + Math.sin(an) * L];
      const ux = yakala1(p[0], xs, 'x'), uz = yakala1(p[1], zs, 'z'); if (ux[1]) { p[0] = ux[0]; rehber.push(ux[1]); } if (uz[1]) { p[1] = uz[0]; rehber.push(uz[1]); }
      if (bk === 1) { d.x1 = p[0]; d.z1 = p[1]; } else { d.x2 = p[0]; d.z2 = p[1]; }
      return;
    }
    const m = tur === 'modul' ? moduller(s)[i] : s.binalar[i];
    let x0 = m.x, x1 = m.x + m.en, z0 = m.z, z1 = m.z + m.derinlik;
    if (h.startsWith('k-')) { // açılı köşe
      const kose = h.slice(2), cX = kose.endsWith('Sol') ? x1 : x0, cZ = kose.startsWith('on') ? z0 : z1;
      const a = yuvar(Math.abs(w[0] - cX)), b = yuvar(Math.abs(w[1] - cZ)), mv = modulVeri(s, i);
      if (Math.min(a, b) < 0.15) delete mv.pah;
      else mv.pah = { kose, a: Math.min(a, m.en - 0.3), b: Math.min(b, m.derinlik - 0.3) };
      return;
    }
    const kenar = h.slice(2), en = 0.5;
    if (kenar === 'sol') { const [v, r] = yakala1(w[0], xs, 'x'); x1 = Math.max(x0 + en, v); if (r) rehber.push(r); }
    if (kenar === 'sag') { const [v, r] = yakala1(w[0], xs, 'x'); x0 = Math.min(x1 - en, v); if (r) rehber.push(r); }
    if (kenar === 'arka') { const [v, r] = yakala1(w[1], zs, 'z'); z1 = Math.max(z0 + en, v); if (r) rehber.push(r); }
    if (kenar === 'on') { const [v, r] = yakala1(w[1], zs, 'z'); z0 = Math.min(z1 - en, v); if (r) rehber.push(r); }
    if (tur === 'modul') { const k = cerceveKose(m, x0, z0, x1 - x0, z1 - z0); if (m.aci) rehber = []; dikdortgen(s, i, k.x, k.z, x1 - x0, z1 - z0, sur.g0); }
    else Object.assign(m, { x: x0, z: z0, en: x1 - x0, derinlik: z1 - z0 });
  }
  function olustur(t) {
    const [a, b] = [t.a, t.b], s = api.spec();
    if (t.arac === 'duvar') {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.2) return;
      degis((n) => n.duvarlar.push({ x1: a[0], z1: a[1], x2: b[0], z2: b[1], h: 2.5, k: 0.2 }), { tur: 'duvar', i: s.duvarlar.length });
      api.sec(secim); araclar(); return;
    }
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]);
    if (x1 - x0 < 0.5 || z1 - z0 < 0.5) { api.bildir('Biraz daha büyük sürükleyin (en az 50 cm).'); return; }
    if (t.arac === 'bina') { degis((n) => n.binalar.push({ x: x0, z: z0, en: x1 - x0, derinlik: z1 - z0, h: 6 }), { tur: 'bina', i: s.binalar.length }); }
    else { modulYap(x0, z0, x1 - x0, z1 - z0); return; }
    arac = 'sec'; api.sec(secim); guncelle();
  }

  // yeni modülün özellikleri: seçilen sistemden ya da ana modülün aynısı (cepheleri boş)
  function modulOzellik() {
    const s = api.spec(), ref = moduller(s)[0], k = sistemTip || (yalnizMi(s) ? 'bioklimatik' : null);
    if (k) { const v = sistemModul(k); if (!yalnizMi(s) && v.cati === 'duz' && s.cati === 'duz') v.h1 = v.h2 = s.h1; return v; }
    return { ...modKopya(s), aci: undefined, pah: undefined, tavanZip: undefined, en: ref.en, derinlik: ref.derinlik, cephe: { on: 'bos', arka: 'bos', sol: 'bos', sag: 'bos' } };
  }
  function modulYap(x, z, en, d, aci) { // verilen dikdörtgene modül koyar; çakışırsa false
    const s = mutlak(structuredClone(api.spec())), v = modulOzellik(), g = { ...gor };
    let sc;
    if (yalnizMi(s)) { ilkSistem(s, sistemTip || 'bioklimatik', x, z, en, d); gor.cx -= x * gor.sc; gor.cz -= z * gor.sc; sc = { tur: 'modul', i: 0 }; }
    else { sc = ekle(s, 'modul', { ...v, en, derinlik: d, aci }, x, z); if (!sc) { api.bildir('En çok 16 modül olabilir.'); return false; } }
    if (ustuste(s)) { gor = g; api.bildir('Modüller üst üste biniyor.'); ciz(); return false; }
    arac = 'sec'; secim = sc; api.kaydet(s, sc); api.sec(sc); guncelle(); return true;
  }
  function modulKoy(x, z) { // boş yere dokunma: hazır ölçüde koyar, sığmazsa en yakın boş kenara
    const s = mutlak(structuredClone(api.spec())), v = modulOzellik(), { xs, zs } = adaylar(s);
    let x0 = x - v.en / 2, z0 = z - v.derinlik / 2;
    x0 += yakala2(x0, x0 + v.en, xs, 'x')[0]; z0 += yakala2(z0, z0 + v.derinlik, zs, 'z')[0];
    const cakis = !yalnizMi(s) && moduller(s).some((m) => modulCakis(m, { x: x0, z: z0, en: v.en, derinlik: v.derinlik }));
    if (!cakis) { if (modulYap(x0, z0, v.en, v.derinlik)) api.bildir('Sistem eklendi. Sürükleyip taşıyın, kenarından boyutlandırın.'); return; }
    const uz = (m) => Math.hypot(m.x + m.en / 2 - x, m.z + m.derinlik / 2 - z), L = [...moduller(s)].sort((a, b) => uz(a) - uz(b));
    for (const m of L) { const y = bosYereKoy(s, 'modul', v, v.en, v.derinlik, m); if (y) { const k = moduller(y.s)[y.secim.i]; if (modulYap(k.x, k.z, v.en, v.derinlik, k.aci)) api.bildir('Sistem eklendi. Sürükleyip taşıyın, kenarından boyutlandırın.'); return; } }
    api.bildir('Burada yer yok. Boş bir yere dokunun.');
  }
  // 3B'de sürükleme: aynı yakalama kurallarıyla yeni yer
  function tasiDene(sc, s0, dx, dz) {
    const eski = [secim, sur, gor, rehber], s = structuredClone(s0);
    secim = sc; gor = { ...gor, sc: 55 }; sur = { g0: gor };
    const ana = sc.tur === 'modul' && !sc.i, cx = gor.cx, cz = gor.cz;
    try { tasi(s, dx, dz); const kay = ana ? [(cx - gor.cx) / gor.sc, (cz - gor.cz) / gor.sc] : [0, 0]; return { s, kay, hatali: sc.tur === 'modul' && ustuste(s) }; } finally { [secim, sur, gor, rehber] = eski; }
  }

  // ölçüye dokununca santim yazılır
  function olcuYaz(oEl, e) {
    const k = oEl.dataset.o, s = api.spec(), hd = oEl.dataset.hedef, { tur, i } = hd ? (hd[0] === 'd' ? { tur: 'duvar', i: +hd.slice(1) } : { tur: 'modul', i: +hd }) : secim;
    const m = tur === 'modul' ? moduller(s)[i] : tur === 'bina' ? s.binalar[i] : null, d = tur === 'duvar' ? s.duvarlar[i] : null;
    const eski = k === 'boy' ? Math.hypot(d.x2 - d.x1, d.z2 - d.z1) : k === 'pah' ? m.pah.a : m[k];
    const r = kap.getBoundingClientRect(), inp = el('input', 'planGiris');
    inp.type = 'number'; inp.inputMode = 'numeric'; inp.value = cm(eski); inp.setAttribute('aria-label', 'Ölçü, santimetre');
    inp.style.left = `${Math.min(W() - 96, Math.max(8, e.clientX - r.left - 44))}px`; inp.style.top = `${Math.max(8, Math.min(e.clientY - r.top - 20, darMi() ? H() * 0.4 : H()))}px`; // klavye üstünü örtmesin
    kap.append(inp); inp.focus(); inp.select();
    let bitti = false;
    const uygula = () => {
      if (bitti) return; bitti = true; inp.remove();
      const v = +inp.value / 100; if (!(v > 0.1) || Math.abs(v - eski) < 0.001) return;
      degis((n) => {
        if (k === 'boy') { const w = n.duvarlar[i], L = Math.hypot(w.x2 - w.x1, w.z2 - w.z1); w.x2 = w.x1 + ((w.x2 - w.x1) * v) / L; w.z2 = w.z1 + ((w.z2 - w.z1) * v) / L; }
        else if (k === 'pah') { const mv = modulVeri(n, i); mv.pah.a = mv.pah.b = v / Math.SQRT2; }
        else if (tur === 'modul') { const mm = moduller(n)[i]; boyutIt(n, i, k === 'en' ? v : mm.en, k === 'derinlik' ? v : mm.derinlik); }
        else n.binalar[i][k] = v;
      });
      if (disari()) sigdir();
    };
    inp.onkeydown = (ev) => { if (ev.key === 'Enter') uygula(); if (ev.key === 'Escape') { bitti = true; inp.remove(); } };
    inp.onblur = uygula;
  }

  addEventListener('keydown', (e) => {
    if (kap.hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    if (document.querySelector('.tusTakimi')) return;
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? api.yinele?.() : api.geriAl?.(); return; }
    if (ctrl && k === 'y') { e.preventDefault(); api.yinele?.(); return; }
    if (ctrl && k === 'c' && secRect(api.spec())) { e.preventDefault(); kopyala(); return; }
    if (ctrl && k === 'v' && pano) { e.preventDefault(); yapistir(); return; }
    if (ctrl && k === 'd' && secRect(api.spec())) { e.preventDefault(); cogalt('sag', 1); return; }
    const ok = { ArrowLeft: 'sol', ArrowRight: 'sag', ArrowUp: 'arka', ArrowDown: 'on' }[e.key];
    if (ok && secim) { e.preventDefault(); const eski = adimCm; adimCm = e.shiftKey ? 50 : e.altKey ? 1 : 10; kaydirSecili(YON[ok][0], YON[ok][1]); adimCm = eski; return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && secim) { e.preventDefault(); silSecili(); }
    if (e.key === 'Escape') { if (genisMi()) { genisAyarla(false); return; } arac = 'sec'; secimYap(null); guncelle(); }
  });
  new ResizeObserver(() => { if (kap.hidden) return; if (ilk) { ilk = false; requestAnimationFrame(sigdir); } else { araclar(); ciz(); } }).observe(kap);

  return {
    ciz: () => { if (!kap.hidden) { araclar(); ciz(); } },
    sigdir, seciliArac(k, tip) { arac = k; if (tip) sistemTip = tip; secim = null; guncelle(); }, goster(v) { kap.hidden = !v; if (v) { araclar(); if (ilk) { ilk = false; requestAnimationFrame(sigdir); } else ciz(); } },
    sec(sc) { secim = sc; if (!kap.hidden) { araclar(); ciz(); } },
    kay: kayGor, tasiDene, sabitle: (s) => mutlak(structuredClone(s)), kucult() { if (genisMi()) genisAyarla(false); },
    get secim() { return secim; },
  };
}
