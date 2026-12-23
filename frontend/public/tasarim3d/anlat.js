// "Anlat, biz çizelim": Türkçe cümleyi (sesli ya da yazılı) tasarım değişikliğine çevirir.
// Kural tabanlıdır, internet ve yapay zekâ gerektirmez; ücretsizdir ve cihazda çalışır.
// Örnek: "6'ya 4 bioklimatik pergola, önü zip perde, yanları sabit cam, antrasit, LED olsun"
import { SISTEMLER, DOLGULAR, DOGRAMALAR, yalnizMi, duvarKur, duvarBosluk, duvarBoy } from './model.js';
import { BOSLUK_DOLGU, yerBul } from './bosluk.js';
import { RAL } from './renkler.js';
import { giderCoz, giderOzet } from './gider.js';
import { anlatDil, ORNEK_DIL } from './anlat-dil.js';
import { DIL, girdiTr } from './dil.js';
import { duzelt } from './duzelt.js';

const SAYI = { bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30 };
const SAYI_RE = Object.keys(SAYI).join('|');

// sistem: önce uzun/özgül ifadeler
const SISTEM_KELIME = [
  ['duvar', /(?:yaln[ıi]z(?:ca)?|sadece|tek|d[üu]z) (?:bir )?duvar(?![a-zçğıöşü]| kenar| dib| bitiş| üst| önü)|duvar tasar[ıi]m/],
  ['lkose', /k[öo][şs]e(?:yi|li|den)? d[öo]n|k[öo][şs]eli (?:sabit |a[çc][ıi]l[ıi]r )?(?:cam )?(?:tavan|pergola)|(?<![a-zçğıöşü])l (?:[şs]ekl[a-zıi]* |tipi |bi[çc]im[a-zıi]* |k[öo][şs]e )?(?:cam )?tavan|evin k[öo][şs]esi/],
  ['pergolaKompozit', /kompozit (?:tavanl[ıi] )?pergola|pergola[^,]{0,12} kompozit/],
  ['pergolaCam', /(?<![a-zçğıöşü])cam (?:tavanl[ıi] )?pergola|pergola[^,]{0,12} cam tavan/],
  ['bioklimatik', /bi(y?o|yo?)klimatik|lamel|panjur|a[çc][ıi]l[ıi]r(?: kapan[ıi]r)? (?:pergola|tavan)/],
  ['pavyon', /pavyon|be[şs]ik (?:[çc]at[ıi]l[ıi] )?cam|cam tavan[^,]{0,8} be[şs]ik|k[ıi]ş bah[çc]esi|kis bahcesi/],
  ['sabitCamTavan', /sabit cam tavan/],
  ['camTavan', /(a[çc][ıi]l[ıi]r|kayar|s[üu]rme|hareketli)? ?cam tavan|cam [çc]at[ıi]/],
  ['sabitTavan', /sabit tavan|panel tavan|sandvi[çc]|kompozit|kapal[ıi] tavan/],
  ['zip', /zip perde ?(sistemi)?$|^zip|zip perde sistemi|zip sistem/],
  ['pergola', /pergola|tente/],
  ['giyotin', /giyotin/],
  ['katlanir', /katlan[ıi]r|katlanan|akordeon/],
  ['surme', /s[üu]rme/],
];
const DOLGU_KELIME = [
  // doğrama ailesi önce bakılır: "C60 sabit cam" düz sabit cam sayılmaz
  ['c60sabit', /c ?-?60 sabit/],
  ['c60kapi', /c ?-?60 kap[ıi]/],
  ['c60dograma', /c ?-?60/],
  ['aldox', /aldo(?:x|ks)/],
  ['alukapi', /al[üu]minyum kap[ıi](?!l[ıi])|(?<![a-zçğıöşü])kap[ıi](?!l[ıi])/],
  ['alupencere', /pencere/],
  ['kavis', /kavisli|bombeli|b[üu]kme cam|yuvarlak cam|oval cam/],
  ['ucgen', /[üu][çc]gen/],
  ['egik', /e[ğg]imli (?:sabit|cam)|e[ğg]ik cam|trapez/],
  ['zip', /zip|perde|stor/],
  ['surme', /s[üu]rme|kayar/],
  ['katlanir', /katlan[ıi]r|katlanan|akordeon/],
  ['giyotin', /giyotin/],
  ['sabit', /sabit|cam/],
  ['duvar', /duvar/],
  ['bos', /a[çc][ıi]k|bo[şs]|hi[çc]bir şey|kapal[ıi] olmas[ıi]n|olmas[ıi]n/],
];
const YAN = [
  [['on', 'sol', 'sag', 'arka'], /(d[öo]rt|4|her|t[üu]m|b[üu]t[üu]n) ?(taraf|cephe|yan|kenar)[a-zıiçşğüö]*|etraf[ıi]|[çc]evres[iı]|her yer[ia]?/],
  [['on', 'sol', 'sag'], /([üu][çc]|3) ?(taraf|cephe|kenar)[a-zıiçşğüö]*/],
  [['sol', 'sag'], /(iki |2 )?yan(lar[ıi]?|lar[a-zıiçşğüö]*|taraflar[a-zıiçşğüö]*|cepheler[a-zıiçşğüö]*)|her iki yan[a-zıiçşğüö]*|iki yan[a-zıiçşğüö]*/],
  [['on'], /[öo]n(ü|u|e|de|den|[üu]ne| cephe[a-zıiçşğüö]*| taraf[a-zıiçşğüö]*)?(?![a-zıiçşğüö])/],
  [['arka'], /arka(s[ıi]|ya|da|dan| cephe[a-zıiçşğüö]*| taraf[a-zıiçşğüö]*)?(?![a-zıiçşğüö])/],
  [['sol'], /sol(u|a|da|dan| cephe[a-zıiçşğüö]*| taraf[a-zıiçşğüö]*)?(?![a-zıiçşğüö])/],
  [['sag'], /sa[ğg](ı|i|a|da|dan| cephe[a-zıiçşğüö]*| taraf[a-zıiçşğüö]*)?(?![a-zıiçşğüö])/],
];
const RENK_KELIME = [
  ['7016', /antrasit|f[üu]me/], ['9016', /beyaz/], ['9005', /siyah|kara/], ['7035', /a[çc][ıi]k gri/], ['7021', /koyu gri/],
  ['9006', /g[üu]m[üu][şs]|metalik|al[üu]minyum rengi|eloksal/], ['8017', /kahve|kahverengi|[çc]ikolata/], ['8019', /bronz/],
  ['1015', /krem/], ['1013', /kirli beyaz|istiridye/], ['6005', /ye[şs]il/], ['7022', /gri/],
];
const CEVRE = [['villa', /villa|ev [öo]n[üu]|evin [öo]n[üu]/], ['havuz', /havuz/], ['bahce', /bah[çc]e duvar|duvarl[ıi] bah[çc]e/], ['otopark', /otopark|araba|ara[çc] park|carport/]];
const YAZI = { on: 'Ön', arka: 'Arka', sol: 'Sol', sag: 'Sağ' };

const ondalik = (t) => Number(String(t).replace(',', '.'));
function metre(v, birim) {
  if (/mm|milim/.test(birim || '')) return v / 1000;
  if (/cm|santim|santi/.test(birim || '') || v >= 60) return v / 100; // 600 → 6 m
  return v;
}
// "altı buçuk" → 6,5 ; "beş metre" → 5 metre (yalnız ölçü bağlamında; "on" ön ile karışmasın)
function sayilastir(t) {
  return t
    .replace(new RegExp(`\\b(${SAYI_RE})( buçuk)?(?= ?(metre|m\\b|mt|'?y?[ea]\\b|ye|ya|x|×|çarpı|buçuk|santim|cm|olsun|yap))`, 'g'), (_, s, b) => String(SAYI[s] + (b ? 0.5 : 0)))
    // "altıya dört", "beş metreye üç", "6 çarpı dört": ikinci ölçü yazıyla söylenmişse
    .replace(new RegExp(`(\\d ?(?:metre|mt|m|santim|cm)?(?:'?y?[ea]|,? ?(?:x|×|çarpı))) (${SAYI_RE})( buçuk)?(?![a-zçğıöşü])(?! ?(?:taraf|cephe|yan|kenar))`, 'g'), (_, o, n, b) => `${o} ${SAYI[n] + (b ? 0.5 : 0)}`)
    .replace(/(\d+(?:[.,]\d+)?) buçuk/g, (_, n) => String(ondalik(n) + 0.5));
}
const N = '(\\d+(?:[.,]\\d+)?)', B = '\\s*(mm|milim(?:etre)?|cm|santim(?:etre)?|santi|metre(?:lik)?|mt|m)?';

/** metni çözer: { sistem, olcu:{en,derinlik,h1,h2}, cephe:{}, renk, isik, montaj, cati, cevre, ozet:[], bos } */
export function anlat(metin, mevcut) { // mevcut: açık tasarımın sistemi
  if (DIL.soz) { const r = ozetle(duvarSoz(anlatDil(metin, DIL.kod), mevcut)); if (!r.bos) return r; } // anlaşılmazsa Türkçe karşılığıyla denenir
  const gd = giderCoz(girdiTr(metin)); // montaj, imalat, kâr ve müşteri önce ayıklanır
  let t = ' ' + sayilastir((DIL.tr ? duzelt(gd.kalan) : gd.kalan).toLocaleLowerCase('tr').replace(/[’`´]/g, "'").replace(/\s+/g, ' ')) + ' ';
  const r = { olcu: {}, cephe: {}, ozet: [], gider: gd.gider, musteri: gd.musteri, teklif: gd.teklif }, duyulan = t.trim();

  // ölçüler
  let m = t.match(new RegExp(`${N}${B}\\s*(?:x|×|\\*|çarpı|'?y?[ea](?![a-zçğıöşü])|e|a)\\s*${N}${B}`));
  if (m) { r.olcu.en = metre(ondalik(m[1]), m[2] || m[4]); r.olcu.derinlik = metre(ondalik(m[3]), m[4] || m[2]); t = t.replace(m[0], ' '); }
  const anahtar = (re) => { const k = t.match(new RegExp(`(?:${re})[a-zçğıöşü]*\\s*(?:de|da|si|sı|ı|i|:|=)?\\s*${N}${B}`)); if (k) t = t.replace(k[0], ' '); return k && metre(ondalik(k[1]), k[2]); };
  const h2 = anahtar('y[üu]ksek taraf|arka y[üu]kseklik|duvar taraf|[üu]st kot'), h1 = anahtar('al[çc]ak taraf|[öo]n y[üu]kseklik|alt kot');
  const h = anahtar('y[üu]kseklik|y[üu]ksekli[ğg]i|boyu y[üu]ksek|tavan y[üu]ksekli');
  const en = anahtar('geni[şs]lik|eni(?![a-zçğıöşü])|en(?![a-zçğıöşü])'), de = anahtar('derinlik|derinli[ğg]i|[çc][ıi]kma|[çc][ıi]kmas[ıi]|boy(?![a-zçğıöşü])|boyu(?![a-zçğıöşü])');
  if (en) r.olcu.en = en; if (de) r.olcu.derinlik = de;
  if (h) r.olcu.h = h; if (h1) r.olcu.h1 = h1; if (h2) r.olcu.h2 = h2;

  // yan (cephe) ifadeleri ve aralarındaki dolgu kelimeleri
  const yanlar = [];
  for (const [k, re] of YAN) {
    const g = new RegExp(re.source, 'g'); let x;
    while ((x = g.exec(t))) {
      const bas = x.index, son = bas + x[0].length;
      if (x[0].length < 2 || yanlar.some((y) => bas < y.son && son > y.bas)) continue;
      if (/^[öo]n/.test(x[0]) && /\d\s*$/.test(t.slice(0, bas))) continue; // "5 on" sayıdır
      yanlar.push({ k, bas, son });
    }
  }
  yanlar.sort((a, b) => a.bas - b.bas);
  const bas0 = yanlar.length ? yanlar[0].bas : t.length;
  const dolguBul = (p) => {
    p = p.replace(/cam tavan|tavan|renk\w*|ral \d{4}/g, ' ');
    const var_ = (k) => DOLGU_KELIME.find(([d]) => d === k)[1].test(p);
    const camli = ['giyotin', 'surme', 'katlanir', 'sabit'].find((k) => k !== 'sabit' ? var_(k) : /sabit/.test(p) || (/cam/.test(p) && !/zip|perde/.test(p)));
    const zip = var_('zip');
    const dog = [...DOGRAMALAR, 'kavis', 'ucgen', 'egik'].filter(var_).sort((a, b) => DOLGU_KELIME.findIndex(([d]) => d === a) - DOLGU_KELIME.findIndex(([d]) => d === b))[0];
    const hareketli = ['giyotin', 'surme', 'katlanir'].includes(camli); // "sürme kapı" sürmedir
    if (dog && !zip && !(hareketli && ['alukapi', 'alupencere'].includes(dog))) return dog;
    if (camli && zip && DOLGULAR[`${camli}+zip`]) return `${camli}+zip`;
    if (zip) return 'zip';
    if (camli) return camli;
    if (var_('duvar')) return 'duvar';
    if (var_('bos')) return 'bos';
    return null;
  };
  yanlar.forEach((y, i) => {
    const sonraki = yanlar[i + 1]?.bas ?? t.length, onceki = i ? yanlar[i - 1].son : bas0;
    let d = dolguBul(t.slice(y.son, sonraki).split(/[,.;]| ve (?=[a-zçğıöşü]+ (?:taraf|cephe))/)[0]);
    if (!d && i) d = dolguBul(t.slice(onceki, y.bas));
    if (d) for (const k of y.k) r.cephe[k] = d;
  });

  // sistem: yalnız ilk yan ifadesinden önceki kısımda aranır ("önü zip" sistemi zip yapmaz)
  const bas = t.slice(0, bas0);
  for (const [k, re] of SISTEM_KELIME) if (re.test(bas.trim())) { r.sistem = k; break; }
  if (!r.sistem && /zip perde/.test(bas)) r.sistem = 'zip';

  // renk
  const ral = t.match(/ral\s*(\d{4})/);
  const renk = ral ? RAL.find((x) => x.kod === ral[1]) : (() => { for (const [kod, re] of RENK_KELIME) if (re.test(t)) return RAL.find((x) => x.kod === kod); })();
  if (renk) r.renk = renk;

  // ışık, montaj, çatı, çevre
  if (/ı[şs][ıi]ks[ıi]z|ayd[ıi]nlatma (yok|olmas[ıi]n)|led (yok|olmas[ıi]n)/.test(t)) r.isik = 'yok';
  else { const s = /spot/.test(t), l = /led|[şs]erit|ayd[ıi]nlatma|ı[şs][ıi]k/.test(t); if (s || l) r.isik = s && l && /led|[şs]erit/.test(t) ? 'serit+spot' : s ? 'spot' : 'serit'; }
  if (/serbest|ba[ğg][ıi]ms[ıi]z|ayakl[ıi]|ortas[ıi]nda|tek ba[şs][ıi]na/.test(t)) r.montaj = 'serbest';
  else if (/duvara|duvar dibi|duvar [öo]n[üu]|binaya|eve (biti[şs]ik|yasl[ıi])|cepheye/.test(t) || r.cephe.arka === 'duvar') r.montaj = 'duvar';
  if (r.cephe.arka === 'duvar') delete r.cephe.arka;
  if (/be[şs]ik/.test(t)) r.cati = 'besik'; else if (/d[üu]z [çc]at[ıi]|e[ğg]imsiz/.test(t)) r.cati = 'duz'; else if (/tek e[ğg]im|e[ğg]imli/.test(t)) r.cati = 'tek';
  for (const [k, re] of CEVRE) if (re.test(t)) { r.cevre = k; break; }

  if (!yanlar.length) r.dolgu = dolguBul(t.replace(/duvar[a-zçğıöşü]*/g, ' '));
  // "duvar 5 metre": başka bir tavan sistemi söylenmediyse duvarın kendisidir
  if ((!r.sistem || ['giyotin', 'surme', 'katlanir', 'zip'].includes(r.sistem)) && /(?:^\s*|(?:metre(?:lik)?|\dm?) )duvar(?![a-zçğıöşü]| kenar| dib| bitiş| üst| önü)/.test(duyulan)) { if (r.sistem) r.dolgu ||= r.sistem; r.sistem = 'duvar'; }
  const duvarda = r.sistem === 'duvar' || (mevcut === 'duvar' && !r.sistem);
  if (duvarda && r.olcu.derinlik && !r.olcu.en && /boy|uzunlu/.test(duyulan)) { r.olcu.en = r.olcu.derinlik; delete r.olcu.derinlik; } // duvarın boyu uzunluğudur
  if (!r.olcu.en && (r.sistem === 'duvar' || (duvarda && /uzunlu/.test(duyulan)))) { const u = t.match(new RegExp(`${N}\\s*(mm|cm|santim|metre(?:lik)?|mt|m)(?![a-zçğıöşü])`)); if (u) r.olcu.en = metre(ondalik(u[1]), u[2]); }
  return ozetle(duvarSoz(r, mevcut));
}
/** yalnız duvar tasarımında cümle: boy, yükseklik ve duvara konacak ürün */
function duvarSoz(r, mevcut) {
  if (mevcut === 'duvar' && ['giyotin', 'surme', 'katlanir', 'zip'].includes(r.sistem) && !(r.olcu.en && r.olcu.derinlik)) { r.dolgu ||= r.sistem; delete r.sistem; } // "sürme ekle" duvara eklenir
  const duvar = r.sistem === 'duvar' || (!r.sistem && mevcut === 'duvar');
  if (!duvar) { delete r.dolgu; return r; }
  r.dolgu ||= Object.values(r.cephe)[0];
  if (r.olcu.derinlik) { if (!r.olcu.h && r.olcu.derinlik <= 8) r.olcu.h = r.olcu.derinlik; delete r.olcu.derinlik; } // "5'e 2,7 duvar"
  r.dolgu = String(r.dolgu || '').split('+')[0];
  if (!BOSLUK_DOLGU.includes(r.dolgu) || r.dolgu === 'bos') delete r.dolgu;
  r.cephe = {}; for (const k of ['montaj', 'cati', 'isik']) delete r[k];
  return r;
}

/** anlaşılanların özeti: ekrandaki çipler (Türkçe yazılır, dil.js çevirir) */
function ozetle(r) {
  if (r.sistem) r.ozet.push(SISTEMLER[r.sistem].ad);
  const f = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  if (r.olcu.en && r.olcu.derinlik) r.ozet.push(`${f(r.olcu.en)} × ${f(r.olcu.derinlik)} m`);
  else { if (r.olcu.en) r.ozet.push(`En ${f(r.olcu.en)} m`); if (r.olcu.derinlik) r.ozet.push(`Derinlik ${f(r.olcu.derinlik)} m`); }
  if (r.olcu.h) r.ozet.push(`Yükseklik ${f(r.olcu.h)} m`);
  if (r.olcu.h1) r.ozet.push(`Alçak taraf ${f(r.olcu.h1)} m`); if (r.olcu.h2) r.ozet.push(`Yüksek taraf ${f(r.olcu.h2)} m`);
  for (const k of ['on', 'sol', 'sag', 'arka']) if (r.cephe[k]) r.ozet.push(`${YAZI[k]}: ${DOLGULAR[r.cephe[k]]}`);
  if (r.dolgu) r.ozet.push(DOLGULAR[r.dolgu]);
  if (r.renk) r.ozet.push(r.renk.ad);
  if (r.isik) r.ozet.push({ yok: 'Aydınlatma yok', serit: 'LED şerit', spot: 'Gömme spot', 'serit+spot': 'LED şerit + spot' }[r.isik]);
  if (r.montaj) r.ozet.push(r.montaj === 'duvar' ? 'Duvara bitişik' : 'Serbest duran');
  if (r.cati) r.ozet.push({ besik: 'Beşik çatı', duz: 'Düz çatı', tek: 'Tek eğim' }[r.cati]);
  if (r.cevre) r.ozet.push({ villa: 'Villa önü', havuz: 'Havuz başı', bahce: 'Bahçe duvarlı', otopark: 'Otopark' }[r.cevre]);
  r.cizim = !!r.ozet.length; // yalnız gider söylendiyse çizim değişmez
  r.ozet.push(...giderOzet(r));
  r.bos = !r.ozet.length;
  return r;
}

/** çözülen sonucu spec'e uygular (yeni sistem söylendiyse sıfırdan kurar) */
export function anlatUygula(r, spec, hazirSpec, yeni = false) { // yeni: açık çizime bakmadan boş sayfadan
  if (yeni || spec.bos) spec = hazirSpec(r.sistem && r.sistem !== 'duvar' ? r.sistem : 'bioklimatik', { musteri: spec.musteri });
  let s = spec;
  if (r.sistem === 'duvar' || (!r.sistem && yalnizMi(spec))) {
    if (yalnizMi(spec)) {
      s = structuredClone(spec); const d = s.duvarlar[0], L = duvarBoy(d);
      if (r.olcu.en) { d.x2 = d.x1 + ((d.x2 - d.x1) * r.olcu.en) / L; d.z2 = d.z1 + ((d.z2 - d.z1) * r.olcu.en) / L; }
      if (r.olcu.h) for (const w of s.duvarlar) w.h = r.olcu.h;
      if (r.dolgu) { // ilk boş yere konur; geniş ürün sığmazsa daralır, hiç yer yoksa son duvar uzar
        const yer = (w, en) => { const L_ = duvarBoy(w), b = duvarBosluk(r.dolgu, L_, w.h); b.en = Math.min(b.en, en); const u = yerBul(w.bosluk || [], L_, b.en, b.alt, b.h); if (u == null) return false; w.bosluk = [...(w.bosluk || []), { ...b, u }]; return true; };
        if (![9, 2.4, 1.8].some((en) => s.duvarlar.some((w) => yer(w, en)))) {
          const w = s.duvarlar[s.duvarlar.length - 1], L_ = duvarBoy(w), b = duvarBosluk(r.dolgu, 9, w.h), y = L_ + b.en + 0.6;
          w.x2 = w.x1 + ((w.x2 - w.x1) * y) / L_; w.z2 = w.z1 + ((w.z2 - w.z1) * y) / L_; w.bosluk = [...(w.bosluk || []), { ...b, u: L_ + 0.3 }];
        }
      }
    } else s = hazirSpec('duvar', { musteri: spec.musteri, ad: spec.ad, duvarlar: [duvarKur(r.olcu.en, r.olcu.h, r.dolgu)] });
    if (r.renk) { s.renk = r.renk.hex; s.renkAd = r.renk.ad; }
    return s;
  }
  if (r.sistem && r.sistem !== spec.sistem) s = hazirSpec(r.sistem, { musteri: spec.musteri, ad: spec.ad, ekler: [] });
  else s = structuredClone(spec);
  if (r.olcu.en) s.en = r.olcu.en; if (r.olcu.derinlik) s.derinlik = r.olcu.derinlik;
  if (r.olcu.h) { const fark = Math.max(0, s.h2 - s.h1); s.h1 = r.olcu.h; s.h2 = r.olcu.h + fark; }
  if (r.olcu.h1) s.h1 = r.olcu.h1; if (r.olcu.h2) s.h2 = r.olcu.h2;
  if (r.montaj) s.montaj = r.montaj;
  if (r.cati) s.cati = r.cati;
  s.cephe = { ...s.cephe, ...r.cephe };
  if (s.montaj === 'duvar' && s.cephe.arka && s.cephe.arka !== 'bos' && !r.cephe.arka) s.cephe.arka = 'bos';
  if (r.renk) { s.renk = r.renk.hex; s.renkAd = r.renk.ad; }
  if (r.isik) s.isik = r.isik;
  if (r.sistem === 'lkose' && !s.ekler.length) { const { ekler, ...a } = s; return hazirSpec('lkose', a); } // kanat ve köşe son ölçülerle kurulur
  return s;
}

export const ORNEKLER = ORNEK_DIL[DIL.kod] || [
  "6'ya 4 bioklimatik pergola, önü zip perde, antrasit, LED olsun",
  '5 metreye 3 cam tavan, duvara bitişik, yanları sabit cam, beyaz',
  'Giyotin cam 7 x 3,5 yükseklik 2,6, önü giyotin ve zip',
  'Yalnız duvar 5 metre, C60 kapı',
  'Rengi siyah olsun, eni 8 metre',
  'Montaj 15 bin, imalat 20 bin, kâr yüzde 25, müşteri Ahmet Yılmaz',
];
