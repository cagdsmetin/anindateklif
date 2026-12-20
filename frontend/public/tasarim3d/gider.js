// "montaj 15 bin, imalat yirmi bin, kâr yüzde 25, müşteri Ahmet Yılmaz" → { gider, musteri, teklif, kalan }
// Kural tabanlıdır, cihazda çalışır. kalan: para ve müşteri ifadeleri ayıklanmış metin (ölçü/renk çözümü karışmasın).
import { giderDil } from './anlat-dil.js';
import { DIL, girdiTr } from './dil.js';

const BIR = { sıfır: 0, bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kırk: 40, elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90 };
const H = 'a-zçğıöşüâîû', SON = `(?![${H}])`;
const KEL = `(?:${[...Object.keys(BIR), 'yüz', 'bin', 'milyon', 'buçuk'].sort((a, b) => b.length - a.length).join('|')})${SON}`;
// rakamın ardından ölçü birimi geliyorsa o sayı ölçüdür, paraya katılmaz
const RAK = `\\d+(?:[.,]\\d+)*(?![\\d])(?!\\s*(?:m|mt|cm|mm|metre[${H}]*|santim[${H}]*|x|×|'?y?[ea])${SON})`;
const NUM = `(?:${RAK}|${KEL})(?:\\s*(?:${RAK}|${KEL}))*`;
const rakam = (s) => Number(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.'));
export function sayiOku(s) {
  let top = 0, c = 0, var_ = false;
  for (const p of String(s).match(/\d+(?:[.,]\d+)*|[a-zçğıöşü]+/g) || []) {
    if (/^\d/.test(p)) { c += rakam(p); var_ = true; }
    else if (p in BIR) { c += BIR[p]; var_ = true; }
    else if (p === 'yüz') { c = (c || 1) * 100; var_ = true; }
    else if (p === 'buçuk') c += 0.5;
    else if (p === 'bin' || p === 'milyon') { top += (c || 1) * (p === 'bin' ? 1e3 : 1e6); c = 0; var_ = true; }
    else break;
  }
  return var_ && Number.isFinite(top + c) ? top + c : null;
}
const ARA = `(?:\\s*(?:gider|masraf|bedel|ücret|fiyat|maliyet|tutar|para|marj|oran|pay)[${H}]*|\\s*(?:için|olarak|olsun|da|de|ise|toplam|[:=]))*\\s*`;
const PARA = `\\s*(?:lira[${H}]*|tl|₺)?`, YUZDE = '(?:%|yüzde)\\s*';
const ONCE = `(^|[^${H}])`;
const ANAHTAR = [
  ['montaj', `montaj[${H}]*`], ['imalat', `(?:imalat|üretim|işçilik)[${H}]*`],
  ['maliyet', `(?:ek malzeme|malzeme|ürün|mal)[${H}]*(?:\\s+(?:maliyet|fiyat|gider|bedel)[${H}]*)?|(?:maliyet|alış fiyat)[${H}]*`],
];
const ADLAR = 'montaj|imalat|üretim|işçilik|malzeme|maliyet|k[aâ]r|iskonto|indirim|yüzde|teklif|fiyat|bioklimatik|biyoklimatik|pergola|cam|zip|renk|ral|önü|eni|derinlik|yükseklik|olsun|için|ve|hazırla|yap|çiz|kaydet|adı|ismi';

export function giderCoz(metin) {
  if (DIL.soz) { const x = giderDil(metin, DIL.kod); if (x.musteri || Object.keys(x.gider).length) return x; }
  metin = girdiTr(metin);
  const ham = String(metin || '').replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
  let t = ' ' + ham.toLocaleLowerCase('tr') + ' ';
  const g = {}, r = { gider: g, musteri: '', teklif: false };
  const al = (re) => { const m = t.match(new RegExp(re)); if (m) t = t.replace(m[0], ` ${m[1] && !/\s/.test(m[1]) ? m[1] : ''} , `); return m; };

  // müşteri adı: özgün yazımıyla alınır
  const AD = "[A-Za-zÇĞİÖŞÜçğıöşüâîû.&-]+";
  const durak = new RegExp(`^(?:${ADLAR})$`);
  const topla = (parca, geri) => {
    const w = parca.trim().split(' ').filter(Boolean), c = [];
    for (const k of geri ? w.reverse() : w) { const s = k.replace(/[,;:]+$/, ''), kok = s.toLocaleLowerCase('tr'); if (!s || /\d/.test(s) || durak.test(kok) || c.length >= 4 || (geri && s === kok)) break; c.push(s); if (!geri && s !== k) break; }
    return (geri ? c.reverse() : c).join(' ');
  };
  let m = ham.match(new RegExp(`(?:^|[\\s,])m[üÜ][şŞ]ter[iİ](?:m[iı]z|nin|si)?(?:\\s+(?:ad[ıi]|ismi))?\\s*[:=]?\\s+((?:${AD}[,;]?\\s*){1,5})`, 'i'));
  if (m) r.musteri = topla(m[1]);
  if (!r.musteri) { m = ham.match(new RegExp(`((?:${AD}\\s+){0,3}${AD})(?:'?y?[ea]|\\s+(?:için|adına|firmasına))\\s+(?:bir\\s+)?teklif`)); if (m) r.musteri = topla(m[1], true); }
  if (r.musteri) t = t.replace(r.musteri.toLocaleLowerCase('tr'), ' , ').replace(/müşteri[a-zçğıöşü]*(\s+(adı|ismi))?/, ' ');

  const ral = t.match(/ral\s*\d{4}/)?.[0]; if (ral) t = t.replace(ral, ' '); // renk kodu tutar sanılmasın

  // yüzdeler: "kâr yüzde 25", "%25 kârla", "kâr 25"
  const yuzde = (k, kel) => {
    const a = al(`${ONCE}(?:${kel})${SON}${ARA}${YUZDE}(${NUM})`), x = a || al(`${ONCE}${YUZDE}(${NUM})\\s*(?:${kel})${SON}`);
    let v = x && sayiOku(x[2]);
    if (v == null) { const b = t.match(new RegExp(`${ONCE}(?:${kel})${SON}${ARA}(${NUM})(${PARA})`)), n = b && sayiOku(b[2]);
      if (n != null) { if (k === 'kar' && (n > 300 || b[3].trim())) g.karTl = n; else if (n <= 300) v = n; else return; t = t.replace(b[0], ` , `); } }
    if (v != null && v >= 0 && v <= (k === 'kar' ? 1000 : 100)) g[k] = v;
  };
  yuzde('kar', `k[aâ]r(?:ı|ımız|ım|ımı|la|lı|ını)?`);
  yuzde('iskonto', `(?:alış )?iskonto[${H}]*`);

  // tutarlar: ilk anahtar kelimenin hemen önünde tutar varsa "15 bin montaj" düzeni, yoksa "montaj 15 bin"
  const hep = ANAHTAR.map(([, k]) => k).join('|');
  const ters = new RegExp(`${ONCE}(${NUM})${PARA}\\s*(?:${hep})${SON}`).exec(t), duz = new RegExp(`${ONCE}(?:${hep})${SON}${ARA}(${NUM})`).exec(t);
  const tersMi = !!ters && (!duz || ters.index < duz.index) && (sayiOku(ters[2]) >= 1000 || /lira|tl|₺/.test(ters[0]));
  for (const [k, kel] of ANAHTAR) {
    const x = al(tersMi ? `${ONCE}(${NUM})${PARA}\\s*(?:${kel})${SON}` : `${ONCE}(?:${kel})${SON}${ARA}(${NUM})${PARA}`);
    const v = x && sayiOku(x[2]); if (v != null && v < 1e10) g[k] = v;
    else if (new RegExp(`${ONCE}(?:${kel})${SON}${ARA}(?:yok|olmasın|hariç)|${kel}s[ıi]z`).test(t)) g[k] = 0;
  }
  r.teklif = /teklif|fiyat|hesapla/.test(t) || Object.keys(g).length > 0;
  r.kalan = t.replace(/teklif[a-zçğıöşü]*|hesapla[a-zçğıöşü]*/g, ' ') + (ral ? ` , ${ral} ` : '');
  return r;
}
const p = (v) => `${v.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}`;
export const giderOzet = ({ gider: g, musteri, yabanci }) => (!DIL.tr ? [
  ...[['maliyet', 'Malzeme'], ['montaj', 'Montaj'], ['imalat', 'İmalat'], ['karTl', 'Kâr']].filter(([k]) => g[k] != null).map(([k, ad]) => `${ad}: ${DIL.para(p(g[k]))}`),
  ...(g.kar != null ? [`Kâr %${p(g.kar)}`] : []), ...(g.iskonto != null ? [`Alış iskontosu %${p(g.iskonto)}`] : []), ...(musteri ? [`Müşteri: ${musteri}`] : []), ...(yabanci ? [yabanciNot(yabanci)] : []),
] : [
  ...(g.maliyet != null ? [`Malzeme ${p(g.maliyet)} ₺`] : []), ...(g.montaj != null ? [`Montaj ${p(g.montaj)} ₺`] : []), ...(g.imalat != null ? [`İmalat ${p(g.imalat)} ₺`] : []),
  ...(g.kar != null ? [`Kâr %${p(g.kar)}`] : g.karTl != null ? [`Kâr ${p(g.karTl)} ₺`] : []), ...(g.iskonto != null ? [`Alış iskontosu %${p(g.iskonto)}`] : []), ...(musteri ? [`Müşteri: ${musteri}`] : []),
]);
export const yabanciNot = (k) => `${k} tutarlar çevrilmez; ${DIL.pb} olarak alındı.`;
