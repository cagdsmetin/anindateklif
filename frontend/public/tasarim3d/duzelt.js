// Telefonun yanlış yazdığı ürün adlarını düzeltir: "biyo klima tik" → "bioklimatik", "sip perde" → "zip perde".
// Önce bilinen yanlışlar, sonra ses benzerliği. Müşteri adı ve sayılar değişmez.
const BILINEN = [
  [/(?<![a-zçğıöşü])b[iı] y?o(?= ?k)/g, 'bio'],
  [/(?:(?:bi|pi|vi)[a-zçğıöşü]{0,3}|bu|büyük|video|diyo|radyo|bilo[kg]|beyo)[ -]?k[ıil]{1,2}[ıi]?ma(?:[ -]?(?:t[iı][kgğp]|tek|dik|lı|li))?(?![a-zçğıöşü])/g, 'bioklimatik'],
  [/(?<![a-zçğıöşü])klima(?:[ -]?t[iı][kgğ]|tek)?/g, 'bioklimatik'],
  [/biyo(?:kimya|lojik|metrik|klinik|nik)[a-zçğıöşü]*(?= ?(?:pergola|tavan|[,.]|$))/g, 'bioklimatik'],
  [/(?<![a-zçğıöşü])(?:[zsjcdtş]i[pb][sp]?|zil|zipp?[oıi]|ziper|zipper|zi)[ -]?(?:perde|berde|terde|parde)/g, 'zip perde'],
  [/(?<![a-zçğıöşü])(?:zipper|ziper) de(?![a-zçğıöşü])/g, 'zip perde'],
  [/(?<![a-zçğıöşü])(?:[gkcjn][iuüıy]+[ -]?[yv]?[oöeu]|j[oö])[ -]?t[iı]n/g, 'giyotin'],
  [/(?<![a-zçğıöşü])per ?(?:gola|kola|gula|gole|golla)/g, 'pergola'],
  [/(?<![a-zçğıöşü])an[td][ -]?[rl]?[ae][ -]?[sz]it/g, 'antrasit'],
  [/(?<![a-zçğıöşü])c(?:e|em)? ?(?:altmış|atmış)(?![a-zçğıöşü])/g, 'c60'],
];
const SOZLUK = ['bioklimatik', 'pergola', 'giyotin', 'antrasit', 'katlanır', 'kompozit', 'sandviç panel', 'alüminyum', 'aldoks', 'eloksal', 'kavisli', 'pavyon', 'aydınlatma', 'otopark'];
// ses sınıfı: benzer duyulan harfler aynı sayılır
const ses = (m) => m.toLocaleLowerCase('tr').replace(/[^a-zçğıöşü]/g, '').replace(/[ıy]/g, 'i').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/[şzj]/g, 's').replace(/ç/g, 'c').replace(/[ğgq]/g, 'k').replace(/b/g, 'p').replace(/d/g, 't').replace(/[wv]/g, 'f').replace(/h/g, '').replace(/x/g, 'ks').replace(/(.)\1+/g, '$1');
const HEDEF = SOZLUK.map((k) => [k, ses(k)]);
const KORU = /^(?:[\d.,'x×]+.*|metre\S*|santim\S*|cm|mm|önü?|arka\S*|sol\S*|sağ\S*|yan\S*|ve|ile|cam|cama|camlı|tavan\S*|duvar\S*|sabit|sürme|renk\S*|rengi|olsun|olacak|yap|çiz|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|kapı\S*|pencere\S*|beyaz|siyah|gri|krem|kahve\S*|led|ışık\S*|en|eni|boy|boyu|derinlik|genişlik|yükseklik|serbest|montaj|imalat|kâr|teklif)$/;
function uzaklik(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const s = [i]; for (let j = 1; j <= b.length; j++) s[j] = Math.min(p[j] + 1, s[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = s; }
  return p[b.length];
}
function enYakin(m) {
  const s = ses(m); if (s.length < 5) return null;
  let en = null;
  for (const [k, h] of HEDEF) {
    if (Math.abs(h.length - s.length) > 3) continue;
    const o = 1 - uzaklik(s, h) / Math.max(s.length, h.length);
    if (o >= (h.length >= 8 ? 0.7 : 0.78) && (!en || o > en.o)) en = { k, o };
  }
  return en;
}
// Değişmeyen sözcükler yazıldığı gibi kalır (müşteri adı büyük harfini kaybetmesin); arama küçük harfli eşinde yapılır.
function degistir(S, re, y) {
  let a = '', k = '', b = 0;
  for (const m of S.k.matchAll(re)) { a += S.a.slice(b, m.index) + y; k += S.k.slice(b, m.index) + y; b = m.index + m[0].length; }
  S.a = a + S.a.slice(b); S.k = k + S.k.slice(b);
}
const hazirMi = (x) => HEDEF.some(([k]) => x.startsWith(k));
function parca(t) {
  const S = { a: t, k: t.toLocaleLowerCase('tr') }; if (S.a.length !== S.k.length) S.a = S.k;
  for (const [re, y] of BILINEN) degistir(S, re, y);
  const A = [], K = S.k.split(/(\s+|[,.;]+)/); let n0 = 0; // sözcük ve ayırıcı sırayla
  for (const x of K) { A.push(S.a.slice(n0, n0 + x.length)); n0 += x.length; }
  const L = []; K.forEach((x, i) => { if (x && !/^[\s,.;]+$/.test(x)) L.push(i); });
  for (let a = 0; a < L.length; a++) {
    if (KORU.test(K[L[a]]) || hazirMi(K[L[a]])) continue;
    for (let n = 3; n > 0; n--) {
      const P = L.slice(a, a + n); if (P.length < n || P.some((i) => KORU.test(K[i]) || hazirMi(K[i]))) continue;
      if (/[,.;]/.test(K.slice(P[0], P[n - 1]).filter((_, i) => i % 2).join(''))) continue;
      const y = enYakin(P.map((i) => K[i]).join('')); if (!y) continue;
      A[P[0]] = y.k; for (let i = P[0] + 1; i <= P[n - 1]; i++) A[i] = '';
      a += n - 1; break;
    }
  }
  return A.join('');
}
/** Söylenen cümleyi düzeltir. "müşteri …" sonrası ad olduğu için dokunulmaz. */
export function duzelt(metin) {
  const m = String(metin || ''), i = m.toLocaleLowerCase('tr').search(/müşteri/);
  return i < 0 ? parca(m) : parca(m.slice(0, i)) + m.slice(i);
}
