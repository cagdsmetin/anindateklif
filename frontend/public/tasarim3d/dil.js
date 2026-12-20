// Sayfanın dili. Kaynak dil Türkçedir: kod Türkçe yazar, bu katman ekrana, tuvale ve çıktılara giden
// metni sözlükten (dil-veri.js) çevirir. Dil adresle gelir (?dil=en|it|de); Türkçede hiçbir şey yüklenmez.
// Sözlükte olmayan metin (firma, müşteri, proje adı…) olduğu gibi kalır.
const istenen = new URLSearchParams(location.search).get('dil');
export const dil = ['en', 'it', 'de'].includes(istenen) ? istenen : 'tr';
export const YEREL = { tr: 'tr-TR', en: 'en-GB', it: 'it-IT', de: 'de-DE' }[dil];

const kucuk = (t) => t.toLocaleLowerCase('tr'), buyuk = (t) => t.toLocaleUpperCase('tr');
const TAM = new Map(), KUCUK = new Map(), BELLEK = new Map(); let KALIP = [];
const eksik = ['localhost', '127.0.0.1'].includes(location.hostname) ? (window.dilEksik = new Set()) : null;

if (dil !== 'tr') {
  const [{ SOZLUK, RAL_AD }, { RAL }] = await Promise.all([import('./dil-veri.js'), import('./renkler.js')]);
  const s = { en: 1, it: 2, de: 3 }[dil], kacis = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const l of SOZLUK.split('\n')) {
    const p = l.split('|'); if (p.length !== 4) continue;
    if (/\{\d\}/.test(p[0])) {
      const sira = []; // "{0} … {1}" → düzenli ifade; yakalanan parçalar ayrıca çevrilir
      const re = p[0].split(/(\{\d\})/).map((x) => (/^\{\d\}$/.test(x) ? (sira.push(+x[1]), '([\\s\\S]*?)') : kacis(x))).join('');
      KALIP.push({ re: new RegExp(`^${re}$`), sira, ceviri: p[s], harf: p[0].replace(/\{\d\}|[^A-Za-zÇĞİÖŞÜçğıöşüâÂ]/g, '').length });
    } else { TAM.set(p[0], p[s]); if (!KUCUK.has(kucuk(p[0]))) KUCUK.set(kucuk(p[0]), p[s]); }
  }
  KALIP = KALIP.filter((k) => k.harf).sort((a, b) => b.harf - a.harf || b.sira.length - a.sira.length);
  const ad = new Map(RAL_AD.split(';').map((x) => [x.slice(0, 4), x.slice(5).split('|')[s - 1]]));
  for (const r of RAL) if (ad.has(r.kod)) {
    const y = ad.get(r.kod), yalin = r.ad.replace(/^(?:RAL )?\d{4} /, '');
    for (const [t, c] of [[yalin, y], [`${r.kod} ${yalin}`, `${r.kod} ${y}`], [`RAL ${r.kod} ${yalin}`, `RAL ${r.kod} ${y}`]]) if (!TAM.has(t)) { TAM.set(t, c); KUCUK.set(kucuk(t), c); }
  }
  document.documentElement.lang = dil;
}

const AYRAC = [/(\n)/, /( · | • )/, /( — |; )/, /(: )/, /(, )/, /( \+ )/, /( \(|\))/]; // dıştan içe bölünür
const TEKIL = { moduli: 'modulo', campate: 'campata', voci: 'voce', scene: 'scena', faretti: 'faretto', vetri: 'vetro', misure: 'misura', spettatori: 'spettatore', orizzontali: 'orizzontale', verticali: 'verticale', lamelle: 'lamella', ante: 'anta' };
const TEKIL_DE = { Module: 'Modul', Felder: 'Feld', Positionen: 'Position', Szenen: 'Szene', Spots: 'Spot', Scheiben: 'Scheibe', Fotos: 'Foto', Dateien: 'Datei', Maße: 'Maß', Notizen: 'Notiz', Lamellen: 'Lamelle', Kopien: 'Kopie', Tage: 'Tag' };
const tekil = (t) => (dil === 'de' ? t.replace(/(?<![\d.,])1 (Module|Felder|Positionen|Szenen|Spots|Scheiben|Fotos|Dateien|Maße|Notizen|Lamellen|Kopien|Tage)(?![a-zäöüß])/g, (_, s) => `1 ${TEKIL_DE[s]}`) : t.replace(dil === 'en' ? /(?<![\d.,])1 (module|bay|pane|pc|scene|photo|file|measurement|note|item|spot|louvre)s\b|(?<![\d.,])1 (leave)s\b/g : /(?<![\d.,])1 (moduli|campate|voci|scene|faretti|vetri|misure|spettatori|orizzontali|verticali|lamelle|ante)\b/g, (_, s, y) => `1 ${dil === 'en' ? (y ? 'leaf' : s) : TEKIL[s]}`));
function coz(k, d = 0) {
  const t = TAM.get(k); if (t !== undefined) return t;
  const a = KUCUK.get(kucuk(k)); if (a !== undefined) return k === kucuk(k) ? (dil === 'de' || /^.[A-Z]/.test(a) ? a : a[0].toLowerCase() + a.slice(1)) : k === buyuk(k) ? a.toUpperCase() : a;
  if (d > 5 || !/[A-Za-zÇĞİÖŞÜçğıöşüâÂ]{2}/.test(k)) return k;
  // "Cam pavyon 2 modül", "M1 Sağ yan": ad ve sayı ayrı çevrilir
  const mo = /^(\D+?) (\d+ (?:modül|duvar))$/.exec(k) || /^(M\d+) (\D+)$/.exec(k); if (mo) return `${coz(mo[1], d + 1)} ${coz(mo[2], d + 1)}`;
  for (const p of KALIP) {
    const m = p.re.exec(k); if (!m) continue;
    const parca = {}; p.sira.forEach((n, i) => { const g = m[i + 1], b = g.trim(); parca[n] = b ? g.replace(b, () => coz(b, d + 1)) : g; });
    return tekil(p.ceviri.replace(/\{(\d)\}/g, (_, n) => parca[n] ?? ''));
  }
  // "Bioklimatik pergola 5 × 4 m", "+ Sola": baştaki ad çevrilir, ölçü kalır
  const o = /^(\D+?) ([\d.,]+ × [\d.,]+(?: × [\d.,]+)? c?m)$/.exec(k); if (o) return `${coz(o[1], d + 1)} ${o[2]}`;
  const so = /^(\D+?) (\d+)$/.exec(k); if (so) return `${coz(so[1], d + 1)} ${so[2]}`;
  const ar = /^([+−]) (.+)$/.exec(k); if (ar) return `${ar[1]} ${coz(ar[2], d + 1)}`;
  const ral = /^(\d{4}) (.+)$/.exec(k); if (ral) return `${ral[1]} ${coz(ral[2], d + 1)}`;
  const ay = AYRAC.find((x) => x.test(k)); if (ay) return k.split(ay).map((x, i) => { const b = x.trim(); return i % 2 || !b ? x : x.replace(b, () => coz(b, d + 1)); }).join('');
  if (d === 0 || /[çğıöşüÇĞİÖŞÜ]/.test(k)) eksik?.add(k);
  return k;
}
export function cevir(t) {
  if (dil === 'tr' || typeof t !== 'string' || !/[A-Za-zÇĞİÖŞÜçğıöşüâÂ]/.test(t)) return t;
  const h = BELLEK.get(t); if (h !== undefined) return h;
  const b = t.trim().replace(/[ \t\r\n]+/g, ' ');
  const tam = t.trim().includes('\n') && !TAM.has(b) ? coz(t.trim()) : coz(b);
  const s = t.match(/^\s*/)[0] + tam + t.match(/\s*$/)[0];
  if (BELLEK.size > 5000) BELLEK.clear();
  BELLEK.set(t, s); return s;
}
/** Para birimi ve biçim: yabancı dilde gider ve fiyat ₺ değil, o dilin para birimiyle yazılır (de/it EUR, en USD).
 *  ana: yeni tasarımınki. pb: açık tasarımınki (app.js tasarımdan okur). soz: cümle çözücüsü olan diller (anlat-dil.js). */
const ana = { tr: 'TRY', en: 'USD', it: 'EUR', de: 'EUR' }[dil];
export const DIL = {
  kod: dil, loc: YEREL, tr: dil === 'tr', soz: dil === 'de' || dil === 'en', ana, pb: ana,
  simge: (pb = DIL.pb) => ({ TRY: '₺', TL: '₺', EUR: '€', USD: '$', GBP: '£' }[pb] || pb),
  para: (n, pb = DIL.pb) => (dil === 'en' && /^(EUR|USD|GBP)$/.test(pb) ? DIL.simge(pb) + n : `${n} ${DIL.simge(pb)}`),
  link: (u) => { // ürettiğimiz bağlantılar aynı dilde açılsın
    if (dil === 'tr') return u;
    try { const x = new URL(u, location.href); x.searchParams.set('dil', dil); return /^https?:/.test(u) ? x.href : x.pathname + x.search + x.hash; } catch { return u; }
  },
};
const ham = (t) => t.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const kacir = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** HTML ya da SVG metni: yalnız etiketler arası yazı ve başlık nitelikleri çevrilir. */
export const cevirHtml = (h) => (dil === 'tr' || typeof h !== 'string' ? h : h
  .replace(/( translate="no"[^>]*)?>([^<>]+)</g, (o, ozgun, t) => { if (ozgun) return o; const a = ham(t), b = cevir(a); return a === b ? o : `>${kacir(b)}<`; })
  .replace(/ (title|alt|aria-label)="([^"]+)"/g, (o, n, t) => ` ${n}="${kacir(cevir(ham(t)))}"`)
  .replace(/<html lang="tr"/, `<html lang="${dil}"`));

// ---- ekran: eklenen ve değişen her yazı, çizilmeden önce çevrilir ----
const NITELIK = ['title', 'aria-label', 'placeholder', 'alt'], yazilan = new WeakMap();
function metinDugumu(n) {
  if (yazilan.get(n) === n.data || /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode?.nodeName || '') || n.parentElement?.closest('[translate="no"]')) return;
  const c = cevir(n.data); yazilan.set(n, c); if (c !== n.data) n.data = c;
}
function nitelik(e, ad) {
  const v = e.getAttribute(ad); if (!v) return;
  let k = yazilan.get(e); if (!k) yazilan.set(e, k = {});
  if (k[ad] === v) return;
  k[ad] = cevir(v); if (k[ad] !== v) e.setAttribute(ad, k[ad]);
}
export function cevirAgac(kok) {
  if (kok.nodeType === 3) return metinDugumu(kok);
  if (kok.nodeType !== 1 && kok.nodeType !== 9) return;
  const w = document.createTreeWalker(kok, 5); let n = kok;
  do { if (n.nodeType === 3) metinDugumu(n); else if (n.nodeType === 1) for (const a of NITELIK) if (n.hasAttribute(a)) nitelik(n, a); } while ((n = w.nextNode()));
}
if (dil !== 'tr') {
  cevirAgac(document);
  new MutationObserver((L) => {
    for (const m of L) {
      if (m.type === 'childList') m.addedNodes.forEach(cevirAgac);
      else if (m.type === 'characterData') metinDugumu(m.target);
      else nitelik(m.target, m.attributeName);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: NITELIK });
  // tuvale yazılanlar: ölçü etiketleri, video yazıları
  const P = CanvasRenderingContext2D.prototype;
  for (const f of ['fillText', 'strokeText', 'measureText']) { const o = P[f]; P[f] = function (t, ...a) { return o.call(this, this.cevirme ? t : cevir(String(t)), ...a); }; }
  // sayı ve tarih biçimi
  for (const [K, A] of [[Number, ['toLocaleString']], [Date, ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']]]) {
    for (const f of A) { const o = K.prototype[f]; K.prototype[f] = function (l, ...a) { return o.call(this, l === 'tr-TR' ? YEREL : l, ...a); }; }
  }
}

// ---- "Anlat": İngilizce ve İtalyanca cümle, çözücünün bildiği Türkçe kelimelere döner ----
const SAYI = { en: 'one two three four five six seven eight nine ten eleven twelve', it: 'uno due tre quattro cinque sei sette otto nove dieci undici dodici' };
const GIRDI = {
  en: [
    [/(\d),(\d{3})\b/g, '$1$2'], [/\bdark gr[ae]y\b/g, 'koyu gri'], [/\blight gr[ae]y\b/g, 'açık gri'], [/\b(\d+(?:\.\d+)?) ?(?:percent|per cent|%)/g, 'yüzde $1'], [/ ?\bby\b ?| ?\btimes\b ?/g, ' x '],
    [/(\d+(?:\.\d+)?) ?(?:m|met(?:re|er)s?)? (?:wide|in width)\b/g, 'genişlik $1 metre'], [/(\d+(?:\.\d+)?) ?(?:m|met(?:re|er)s?)? (?:deep|in depth)\b/g, 'derinlik $1 metre'], [/(\d+(?:\.\d+)?) ?(?:m|met(?:re|er)s?)? (?:high|tall|in height)\b/g, 'yükseklik $1 metre'],
    [/\bmet(?:re|er)s?\b/g, 'metre'], [/\bwidth\b/g, 'genişlik'], [/\b(?:depth|projection)\b/g, 'derinlik'], [/\bheight\b/g, 'yükseklik'], [/\bhigh side\b/g, 'yüksek taraf'], [/\blow side\b/g, 'alçak taraf'],
    [/\b(?:no|without) (?:led|lights?|lighting)\b/g, 'aydınlatma yok'], [/\b(?:recessed )?spot ?lights?\b|\bspots\b/g, 'spot'], [/\b(?:lights?|lighting)\b/g, 'ışık'],
    [/\bbioclimatic(?: pergola)?\b|\blouv(?:re|er)(?:ed)?(?: roof)?\b/g, 'bioklimatik'], [/\bfixed glass roof\b/g, 'sabit cam tavan'], [/\b(?:sliding |opening )?glass (?:roof|ceiling)\b/g, 'cam tavan'], [/\b(?:fixed|solid|panel|sandwich) roof\b/g, 'sabit tavan'],
    [/\bwinter garden\b|\b(?:glass )?pavilion\b|\bconservatory\b/g, 'pavyon'], [/\bawning\b/g, 'tente'], [/\bzip ?(?:screens?|blinds?)?\b|\b(?:screens?|blinds?)\b/g, 'zip perde'], [/\bguillotine(?: glass)?\b/g, 'giyotin'], [/\bsliding(?: glass)?\b/g, 'sürme'], [/\b(?:bi-?)?fold(?:ing)?(?: glass)?\b/g, 'katlanır'],
    [/\b(?:sloped|slanted|raked)\b/g, 'eğimli'], [/\btriang(?:le|ular)\b/g, 'üçgen'], [/\balumini?um\b/g, 'alüminyum'], [/\bdoors?\b/g, 'kapı'], [/\bwindows?\b/g, 'pencere'], [/\bfixed glass\b/g, 'sabit cam'], [/\bglass\b/g, 'cam'], [/\bwall[- ]mounted\b|\b(?:attached|fixed) to (?:the |a )?wall\b|\bagainst (?:the |a )?wall\b/g, 'duvara bitişik'], [/\bfree[- ]?standing\b/g, 'serbest'],
    [/\b(?:garden wall|walled garden)\b/g, 'bahçe duvar'], [/\bwall\b/g, 'duvar'], [/\b(?:all|four) (?:the )?sides\b|\ball (?:a)?round\b/g, 'dört taraf'], [/\bthree sides\b/g, 'üç taraf'], [/\b(?:both )?sides\b/g, 'yanlar'], [/\bfront(?: side)?\b/g, 'önü'], [/\b(?:back|rear)(?: side)?\b/g, 'arka'], [/\bleft(?: side)?\b/g, 'sol'], [/\bright(?: side)?\b/g, 'sağ'],
    [/\b(?:open|empty)\b/g, 'boş'], [/\bgable(?:d)?(?: roof)?\b/g, 'beşik'], [/\bflat roof\b/g, 'düz çatı'], [/\bsingle slope\b/g, 'tek eğim'], [/\bpool\b/g, 'havuz'], [/\b(?:car ?park|parking|carport)\b/g, 'otopark'],
    [/\banthracite\b/g, 'antrasit'], [/\bwhite\b/g, 'beyaz'], [/\bblack\b/g, 'siyah'], [/\bgr[ae]y\b/g, 'gri'], [/\bsilver\b/g, 'gümüş'], [/\bbrown\b/g, 'kahverengi'], [/\bbronze\b/g, 'bronz'], [/\bcream\b/g, 'krem'], [/\bgreen\b/g, 'yeşil'],
    [/\binstallation\b/g, 'montaj'], [/\b(?:production|manufacturing|fabrication)\b/g, 'imalat'], [/\bmaterials?(?: cost)?\b/g, 'malzeme'], [/\b(?:profit|margin|markup)\b/g, 'kâr'], [/\b(?:purchase )?discount\b/g, 'iskonto'], [/\b(?:customer|client)\b/g, 'müşteri'], [/\b(?:quote|quotation)\b/g, 'teklif'], [/\bthousand\b/g, 'bin'],
    [/\b(?:with|make it|please|the|a|an|is|of)\b/g, ' '], [/\band\b/g, 've'],
  ],
  it: [
    [/(\d+(?:,\d+)?) ?(?:percento|per cento|%)/g, 'yüzde $1'], [/(\d) ?(?:m|metri)? (?:per|x) (?=\d)/g, '$1 x '],
    [/(\d+(?:,\d+)?) ?(?:m|metri)? di larghezza/g, 'genişlik $1 metre'], [/(\d+(?:,\d+)?) ?(?:m|metri)? di profondità/g, 'derinlik $1 metre'], [/(\d+(?:,\d+)?) ?(?:m|metri)? di altezza/g, 'yükseklik $1 metre'],
    [/\bmetri\b/g, 'metre'], [/\blarghezza\b/g, 'genişlik'], [/profondità|\bsporgenza\b/g, 'derinlik'], [/\baltezza\b/g, 'yükseklik'], [/\blato alto\b/g, 'yüksek taraf'], [/\blato basso\b/g, 'alçak taraf'],
    [/\bsenza (?:led|luci|luce|illuminazione)\b/g, 'aydınlatma yok'], [/\bfarett[oi](?: a incasso)?\b/g, 'spot'], [/\bluc[ei]\b|\billuminazione\b/g, 'ışık'],
    [/\b(?:pergola )?bioclimatic[aheio]+\b|\b(?:a )?lamelle\b/g, 'bioklimatik'], [/\b(?:tetto|copertura) in vetro fiss[oa]\b/g, 'sabit cam tavan'], [/\b(?:tetto|copertura) in vetro(?: (?:apribile|scorrevole))?\b/g, 'cam tavan'], [/\btetto fisso\b/g, 'sabit tavan'],
    [/\bgiardino d'inverno\b|\bpadiglione\b/g, 'pavyon'], [/\b(?:tend[ae] )?zip\b|\btend[ae]\b/g, 'zip perde'], [/\b(?:vetrat[ae] )?(?:a )?ghigliottina\b/g, 'giyotin'], [/\b(?:vetrat[ae] )?scorrevol[ei]\b/g, 'sürme'], [/\b(?:vetrat[ae] )?(?:pieghevol[ei]|a libro)\b/g, 'katlanır'],
    [/\binclinat[oaie]\b/g, 'eğimli'], [/\btriangolar[ei]\b/g, 'üçgen'], [/\balluminio\b/g, 'alüminyum'], [/\bport[ae]\b/g, 'kapı'], [/\bfinestr[ae]\b/g, 'pencere'], [/\bvetr[oi] fiss[oi]\b/g, 'sabit cam'], [/\bvetr(?:o|i|ata|ate)\b/g, 'cam'], [/\baddossat[ao] al muro\b|\ba muro\b/g, 'duvara bitişik'], [/\bautoportante\b/g, 'serbest'], [/\bgiardino recintato\b/g, 'bahçe duvar'], [/\b(?:muro|parete)\b/g, 'duvar'],
    [/\b(?:tutti i|quattro) lati\b/g, 'dört taraf'], [/\btre lati\b/g, 'üç taraf'], [/\b(?:fronte|davanti|lato anteriore)\b/g, 'önü'], [/\b(?:retro|dietro|lato posteriore)\b/g, 'arka'], [/\b(?:lato )?sinistr[oa]\b/g, 'sol'], [/\b(?:lato )?destr[oa]\b/g, 'sağ'], [/\blati\b/g, 'yanlar'],
    [/\b(?:apert[oi]|vuoto)\b/g, 'boş'], [/\b(?:tetto )?a capanna\b/g, 'beşik'], [/\btetto piano\b/g, 'düz çatı'], [/\bfalda unica\b/g, 'tek eğim'], [/\bpiscina\b/g, 'havuz'], [/\bparcheggio\b/g, 'otopark'],
    [/\bantracite\b/g, 'antrasit'], [/\bbianc[oa]\b/g, 'beyaz'], [/\bner[oa]\b/g, 'siyah'], [/\bgrigio scuro\b/g, 'koyu gri'], [/\bgrigio chiaro\b/g, 'açık gri'], [/\bgrigi[oa]\b/g, 'gri'], [/\bargento\b/g, 'gümüş'], [/\bmarrone\b/g, 'kahverengi'], [/\bbronzo\b/g, 'bronz'], [/\bcrema\b/g, 'krem'], [/\bverde\b/g, 'yeşil'],
    [/\bmontaggio\b/g, 'montaj'], [/\bproduzione\b/g, 'imalat'], [/\bmaterial[ei]\b/g, 'malzeme'], [/\b(?:utile|margine|guadagno)\b/g, 'kâr'], [/\bsconto(?: acquisto)?\b/g, 'iskonto'], [/\bcliente\b/g, 'müşteri'], [/\bpreventivo\b/g, 'teklif'], [/\bmila\b/g, ' bin'],
    [/\b(?:con|di|il|la|un|una|colore)\b/g, ' '], [/\be\b/g, 've'],
  ],
};
export function girdiTr(metin) {
  if (!GIRDI[dil]) return metin; // Almanca cümleyi anlat-dil.js çözer
  let t = String(metin || '').replace(/[’`´]/g, "'");
  SAYI[dil].split(' ').forEach((s, i) => { t = t.replace(new RegExp(`\\b${s}\\b(?= ?(?:m\\b|met|by|x|per \\w|times|and a half|wide|deep|high|di ))|(?<=(?:by|x|per) )${s}\\b`, 'gi'), i + 1); });
  // \b yalnız ASCII bilir ("açık" içindeki a'yı ayrı kelime sanır); sınır bütün harflere göre kurulur
  const H = '[\\p{L}\\p{N}]', sinir = `(?:(?<!${H})(?=${H})|(?<=${H})(?!${H}))`;
  for (const [re, y] of GIRDI[dil]) t = t.replace(new RegExp(re.source.replaceAll('\\b', sinir), 'giu'), y);
  return t.replace(/ +/g, ' ').trim();
}
