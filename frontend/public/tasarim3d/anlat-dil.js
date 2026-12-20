// "Anlat, biz çizelim" ve hızlı teklif: Almanca ve İngilizce cümle çözücü. Çıktısı anlat.js / gider.js ile aynı yapıdadır.
// Örnek: "Lamellendach 6 x 4 m, vorne Zip-Screen, anthrazit" · "6 by 4 metre louvred pergola, zip screens at the front"
import { DOLGULAR } from './model.js';
import { RAL } from './renkler.js';
import { DIL } from './dil.js';

const H = 'a-zäöüß', SON = `(?![${H}])`, ONCE = `(?<![${H}])`;
const SAY = {
  de: { ein: 1, eine: 1, einen: 1, eins: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 },
  en: { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 },
};
const CARP = { hundert: 100, tausend: 1000, million: 1e6, millionen: 1e6, hundred: 100, thousand: 1000, grand: 1000 };
const de2 = (w) => { // "fünfundzwanzig", "zweitausendfünfhundert", "viereinhalb"
  const S = SAY.de; if (w in S) return S[w]; if (w === 'anderthalb' || w === 'eineinhalb') return 1.5;
  let m;
  if ((m = w.match(/^(.*)millionen?(.*)$/))) { const a = m[1] ? de2(m[1]) : 1, b = m[2] ? de2(m[2]) : 0; return a == null || b == null ? null : a * 1e6 + b; }
  if ((m = w.match(/^(.*?)tausend(.*)$/))) { const a = m[1] ? de2(m[1]) : 1, b = m[2] ? de2(m[2]) : 0; return a == null || b == null ? null : a * 1000 + b; }
  if ((m = w.match(/^(.*?)hundert(?:und)?(.*)$/))) { const a = m[1] ? de2(m[1]) : 1, b = m[2] ? de2(m[2]) : 0; return a == null || b == null ? null : a * 100 + b; }
  if ((m = w.match(/^(.+)einhalb$/))) { const a = de2(m[1]); return a == null ? null : a + 0.5; }
  if ((m = w.match(/^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(.+)$/)) && S[m[2]] >= 20) return S[m[1]] + S[m[2]];
  return null;
};
// yazıyla söylenen sayılar → rakam. "ein/one" tek başına tanımlık olabilir; yalnız birim ya da çarpan önünde sayılır.
function sayilastir(t, dil) {
  const deg = (w) => (dil === 'de' ? de2(w) : SAY.en[w] ?? null);
  const L = t.split(/(\s+|[,;:()“”„"€$£%])/); // boşluk ve noktalama korunur
  const c = []; let i = 0;
  const ileri = (j) => { while (j < L.length && /^\s*$/.test(L[j])) j++; return j; };
  while (i < L.length) {
    const m = L[i].match(/^([a-zäöüß]+)(?:-([a-z]+))?([.!?]?)$/);
    let v = m ? (m[2] ? (deg(m[1]) != null && deg(m[2]) != null ? deg(m[1]) + deg(m[2]) : null) : deg(m[1])) : null;
    const j = ileri(i + 1), tek = v === 1 && m && !/^(eins)$/.test(m[1]);
    if (v == null || (tek && !/^(hundert|tausend|hundred|thousand|million|meter|metre|metres|meters|m)\b/.test(L[j] || '')) || (m[1] === 'acht' && /^(auf|darauf)$/.test(L[j] || ''))) { c.push(L[i++]); continue; }
    let k = j, son = i; // "twenty five", "two hundred"
    if (dil === 'en' && v >= 20 && v < 100 && SAY.en[L[k]] < 10) { v += SAY.en[L[k]]; son = k; k = ileri(k + 1); }
    c.push(String(v)); i = son + 1;
  }
  t = c.join('');
  t = t.replace(/(\d+(?:[.,]\d+)?) ?(?:and a half|einhalb|und ein halb(?:er|es|e)?)/g, (_, n) => String(ond(n) + 0.5)).replace(/(\d+) (?:komma|point|punkt) (\d+)/g, '$1.$2');
  for (let n = 0; n < 3; n++) t = t.replace(/(\d+(?:[.,]\d+)*) ?(hundert|tausend|millionen|million|hundred|thousand|grand|k)(?![a-zäöüß])(?: (?:and |und )?(\d{1,3})(?![\d.,]| ?(?:m|cm|mm|x|%|percent|prozent|metres?|meters?|tausend|hundert|thousand|hundred|k)(?![a-z])))?/g, (_, a, b, d) => String(para(a, dil) * (b === 'k' ? 1000 : CARP[b]) + (d ? +d : 0)));
  return t;
}
const ond = (s) => Number(String(s).replace(',', '.'));
// para: de 15.000,50 · en 15,000.50
const para = (s, dil) => { s = String(s); if (dil === 'de') return /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? Number(s.replace(/\./g, '').replace(',', '.')) : ond(s); return /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? Number(s.replace(/,/g, '')) : ond(s); };

const SISTEM = [ // güçlü: cümlenin her yerinde sistem adıdır
  ['duvar', /(?:nur|only|just)(?: eine?| a)? (?:wand|mauer|wall)(?![a-zäöüß])|(?:wand|mauer|wall) only/],
  ['lkose', /(?:eck|ecke)[a-zäöüß-]*(?:dach|überdachung|verglasung)|über(?:s| das)? eck|(?:^|[^a-z])l-?(?:form|förmig|shaped?)|corner (?:glass )?(?:roof|veranda|canopy)|around the corner/],
  ['pergolaKompozit', /pergola (?:mit|with)(?: a| an| einem)? (?:verbund|composite|compositedach)|(?:composite|verbund)[a-z-]* ?pergola/],
  ['pergolaCam', /pergola (?:mit|with)(?: a| einem)? gla(?:s|ss)(?:dach| roof)|gla(?:s|ss) ?(?:roof )?pergola/],
  ['sabitCamTavan', /fest(?:es|e|er)? (?:glasdach|terrassendach)|glasdach fest|fixed glass roof/],
  ['camTavan', /glasdach|glass (?:roof|veranda|canopy)|terrassendach|terrassenüberdachung|veranda|patio (?:roof|cover)|glazed roof/],
  ['bioklimatik', /lamell?en|bioklimati|louv(?:er|re)|lourve|bioclimatic|adjustable slats?/],
  ['pavyon', /wintergarten|glaspavillon|glashaus|sommergarten|winter ?garden|conservatory|sun ?room|glass ?(?:room|house|pavilion)|garden room/],
  ['sabitTavan', /fest(?:es|e|er)? dach|sandwich ?(?:paneel|panel|dach|element)?|verbundplatte|solid roof|insulated (?:panel|roof)|composite (?:panel|roof)/],
  ['pergola', /pergola|markise|textildach|stoffdach|awning|retractable (?:fabric )?roof|fabric roof/],
];
const ZAYIF = [ // yalnız yön söylenmeyen cümlecikte sistemdir
  ['giyotin', /vertikal(?:es|e|er)? ?-?schiebe|vertikalschiebe|hebe-?schiebe ?fenster|guillotin|schiebefenster|vertical(?:ly)? sliding/],
  ['katlanir', /falt(?:wand|wände|anlage|tür|elemente?|verglasung)|glasfalt|bi-?fold|folding/],
  ['surme', /schiebe(?:wand|wände|anlage|tür|türen|elemente?|verglasung|system|glas)|glasschiebe|sliding/],
  ['zip', /zip|senkrechtmarkise|screen|roller blind|blind/],
];
const DOG = [
  ['c60sabit', /c ?-?60 ?-?(?:fest|fixed)/], ['c60kapi', /c ?-?60 ?-?(?:tür|door)/], ['c60dograma', /c ?-?60/], ['aldox', /aldox/],
  ['kavis', /curved|bent glass|gebogen|rundglas|curv[oaie]/], ['ucgen', /dreieck|triang/], ['egik', /(?:schräge?s?|geneigte?s?) ?(?:fest|glas|verglas)|schrägverglas|(?:sloped|slanted|raked) (?:fixed |glass)|trapez/],
];
const DOG_GENEL = [['alukapi', /(?<!schiebe|falt)tür(?!kis)|\bdoors?\b/], ['alupencere', /fenster|\bwindows?\b/]];
const CAM = [...DOG, ...ZAYIF.slice(0, 3), ...DOG_GENEL, ['sabit', /fest(?:e|es|er)? ?(?:glas|verglas|scheibe)|festverglas|fixed|verglas|\bglas\b|glasscheib|glasfront|glas(?:wand|wände)|\bglass\b|glazed|glazing|\bverglast\b/]];
const YAN = {
  de: [
    [['on', 'sol', 'sag', 'arka'], /(?:alle|allen|aller|vier|4|sämtliche[nr]?) (?:vier |4 )?seiten|rundum|ringsum|rundherum|überall/],
    [['on', 'sol', 'sag'], /(?:drei|3) seiten|dreiseitig/],
    [['sol', 'sag'], /links und rechts|rechts und links|(?:beide|beiden|zwei|2) (?:seiten|seitenwände)|beidseitig|seitlich|an den seiten|seitenwände|die seiten|seiten(?! ?teil)/],
    [['on'], /vorder(?:seite|front)|frontseite|vorne|vorn|front(?:al)?(?![a-zäöü])/],
    [['arka'], /rück(?:seite|wand)|hinterseite|hinten/],
    [['sol'], /linke[rn]? seite|links|linke[rn]?/], [['sag'], /rechte[rn]? seite|rechts|rechte[rn]?/],
  ],
  en: [
    [['on', 'sol', 'sag', 'arka'], /(?:all|every|on all|4) (?:four |4 |the )?(?:sides?|round|around)|all (?:a)?round|everywhere/],
    [['on', 'sol', 'sag'], /(?:three|3) sides/],
    [['sol', 'sag'], /left and (?:the )?right(?: sides?| hand sides?)?|right and (?:the )?left(?: sides?)?|(?:both|two|2) (?:the )?sides|(?:on |at |to )?(?:the )?sides|either side/],
    [['on'], /(?:at |on |to |in )?(?:the )?front(?: side| elevation)?(?! of)/],
    [['arka'], /(?:at |on |to |in )?(?:the )?(?:back|rear)(?: side| elevation| wall)?/],
    [['sol'], /(?:at |on |to )?(?:the )?left(?:[- ]hand)?(?: side)?/], [['sag'], /(?:at |on |to )?(?:the )?right(?:[- ]hand)?(?: side)?/],
  ],
};
const RENK = [
  ['7021', /dunkelgrau|dark gr[ea]y|charcoal/], ['7035', /hellgrau|light gr[ea]y|lichtgrau/], ['7016', /anthra[zc]it|anthracite/], ['9006', /silber|silver|weißaluminium|metallic/], ['9010', /reinweiß|pure white/],
  ['9016', /weiß|weiss|white/], ['9005', /schwarz|black/], ['8019', /bronze/], ['8017', /braun|brown|schoko|chocolate/], ['1015', /elfenbein|ivory/], ['1013', /perlweiß|creme|cream|oyster/], ['6005', /moosgrün|grün|green/], ['7022', /grau|gr[ea]y/],
];
const CEVRE = [['villa', /villa|vor dem haus|in front of (?:the|a|my|our) house/], ['havuz', /\bpool|am pool|poolside/], ['bahce', /gartenmauer|garten mit mauer|garden wall|walled garden/], ['otopark', /carport|stellplatz|parkplatz|car ?park|parking|driveway/]];

const N = '(\\d+(?:[.,]\\d+)?)', B = `\\s*(millimeter|millimetres?|millimeters?|mm|zentimeter|centimet(?:re|er)s?|cm|meters?|metres?|metern|m|feet|foot|ft|')?(?!(?!x\\s*\\d)[${H}])`;
const metre = (v, b = '') => (/^mm|milli/.test(b) ? v / 1000 : /^cm|zenti|centi/.test(b) ? v / 100 : /^f|'/.test(b) ? Math.round(v * 30.48) / 100 : b ? v : v >= 1000 ? v / 1000 : v >= 60 ? v / 100 : v);

export function anlatDil(metin, dil) {
  const gd = giderDil(metin, dil);
  let t = ` ${gd.kalan.replace(/[’`´]/g, "'")} `.replace(/\s+/g, ' ');
  const r = { olcu: {}, cephe: {}, ozet: [], gider: gd.gider, musteri: gd.musteri, teklif: gd.teklif, yabanci: gd.yabanci };
  // ölçüler
  const al = (re) => { const m = t.match(re); if (m) t = t.replace(m[0], ' , '); return m; };
  const ral = t.match(/ral\s*-?(\d{4})/); if (ral) t = t.replace(ral[0], ' ');
  let m = al(new RegExp(`${N}${B}\\s*(?:(?:breite?|wide|width|lang|long)\\s*)?(?:x|×|\\*|mal|auf|by|times)\\s*${N}${B}(?:\\s*(?:x|×|\\*|mal|by)\\s*${N}${B})?`));
  if (m) { const b = m[2] || m[4] || m[6]; r.olcu.en = metre(ond(m[1]), m[2] || b); r.olcu.derinlik = metre(ond(m[3]), m[4] || b); if (m[5]) r.olcu.h = metre(ond(m[5]), m[6] || b); }
  const olc = (kel) => { // "6 m breit" ya da "Breite 6 m"
    const a = al(new RegExp(`${ONCE}(?:${kel})${SON}\\s*(?:von|of|is|ist|:|=|about|ca\\.?|etwa)?\\s*${N}${B}`)) || al(new RegExp(`${N}${B}\\s*(?:in )?(?:${kel})${SON}`)); return a && metre(ond(a[1]), a[2]);
  };
  const h1 = olc('niedrige seite|höhe vorne|vordere höhe|traufhöhe|traufe|low side|front height|eaves(?: height)?'), h2 = olc('hohe seite|höhe hinten|hintere höhe|wandhöhe|firsthöhe|high side|back height|rear height|ridge(?: height)?');
  const en = olc('breite?|width|wide'), de = olc('tiefe?|ausladung|depth|deep|projection'), h = olc('höhe|hoch|height|high|tall');
  if (en) r.olcu.en = en; if (de) r.olcu.derinlik = de; if (h) r.olcu.h = h; if (h1) r.olcu.h1 = h1; if (h2) r.olcu.h2 = h2;

  // renk, ışık, montaj, çatı, çevre
  const renk = ral ? RAL.find((x) => x.kod === ral[1]) : (() => { for (const [k, re] of RENK) if (re.test(t)) return RAL.find((x) => x.kod === k); })();
  if (renk) r.renk = renk;
  if (/(?:ohne|keine?) (?:licht|beleuchtung|led)|unbeleuchtet|(?:no|without) (?:any )?(?:lights?|lighting|led)/.test(t)) r.isik = 'yok';
  else { const s = /spot|strahler|downlight/.test(t), l = /led|lichtband|lichtstreifen|beleuchtung|\blicht|lights?(?! gr[ea]y| ivory)\b|lighting|strip/.test(t); if (s || l) r.isik = s && /streifen|strip|band/.test(t) ? 'serit+spot' : s ? 'spot' : 'serit'; }
  if (/frei ?stehend|free-?\s?standing|stand-?alone/.test(t)) r.montaj = 'serbest';
  else if (/wandmontage|an (?:der|die) (?:haus)?wand|an(?:s| das| dem|m) haus|wandanschluss|angebaut|wall[- ]mounted|(?:against|to|on) (?:the|a) (?:wall|house)|attached|lean-?to/.test(t)) r.montaj = 'duvar';
  if (/satteldach|giebel|gable|pitched both/.test(t)) r.cati = 'besik'; else if (/flachdach|flat roof/.test(t)) r.cati = 'duz'; else if (/pultdach|mono-?\s?pitch|single slope/.test(t)) r.cati = 'tek';
  for (const [k, re] of CEVRE) if (re.test(t)) { r.cevre = k; break; }

  // güçlü sistem adı; metinden çıkarılır ki "Glasdach" cephe camı sanılmasın
  t = t.replace(/screens?(?= (?:and|und) ?zip)/g, '');
  for (const [k, re] of SISTEM) if (re.test(t)) { r.sistem = k; break; }
  for (const [, re] of SISTEM) t = t.replace(new RegExp(`(?:retractable |sliding |opening |festes )?(?:${re.source})[a-zäöüß]*`, 'g'), ' ');

  // cepheler: cümlecik cümlecik; dolgusu söylenmeyen yön önceki cümleciğin dolgusunu alır ("vorne und links Zip-Screen")
  const dolgu = (p) => {
    const cam = CAM.find(([, re]) => re.test(p))?.[0], zip = /zip|senkrechtmarkise|screen|blind|shade/.test(p);
    if (cam && zip) return DOLGULAR[`${cam}+zip`] ? `${cam}+zip` : cam;
    if (zip) return 'zip'; if (cam) return cam;
    if (/\bmauer|\bwand\b|\bwall\b/.test(p)) return 'duvar';
    if (/offen|\bopen\b|\bleer|empty|\bnichts|nothing/.test(p)) return 'bos';
    return null;
  };
  const parca = [];
  for (const c of t.split(/[,.;]|(?:\s(?:sowie|while|whereas|plus)\s)/)) { // bir cümlecikte birden çok yön varsa yönlere göre bölünür
    const yer = [];
    for (const [k, re] of YAN[dil]) { const g = new RegExp(`${ONCE}(?:${re.source})${SON}`, 'g'); let x; while ((x = g.exec(c))) { const b = x.index, s = b + x[0].length; if (!x[0].trim() || yer.some((y) => b < y.s && s > y.b)) continue; yer.push({ k, b, s }); } }
    yer.sort((a, b) => a.b - b.b);
    if (!yer.length) { parca.push({ y: [], p: c }); continue; }
    const once = !!dolgu(c.slice(0, yer[0].b)); // "zip screens at the front" (dolgu önce) ya da "vorne Zip-Screen" (yön önce)
    yer.forEach((y, i) => parca.push({ y: y.k, p: once ? c.slice(i ? yer[i - 1].s : 0, y.b) : c.slice(y.s, yer[i + 1]?.b ?? c.length) }));
  }
  let sonDolgu = null, bekle = [];
  for (const { y, p } of parca) {
    const d = dolgu(p);
    if (!y.length) { if (d && bekle.length) { for (const k of bekle) r.cephe[k] = d; bekle = []; } else if (!r.sistem) { const z = ZAYIF.find(([, re]) => re.test(p)); if (z) r.sistem = z[0]; } if (d && !bekle.length && d !== 'duvar') sonDolgu = null; continue; }
    if (d) { for (const k of [...bekle, ...y]) r.cephe[k] = d; bekle = []; sonDolgu = d; } else if (sonDolgu) for (const k of y) r.cephe[k] = sonDolgu; else bekle.push(...y);
  }
  if (r.cephe.arka === 'duvar') { r.montaj ||= 'duvar'; delete r.cephe.arka; }
  if (!Object.keys(r.cephe).length) r.dolgu = dolgu(t);
  if (r.sistem === 'duvar' && !r.olcu.en) { const u = t.match(new RegExp(`${N}\\s*(mm|cm|meters?|metres?|m)(?![a-zäöüß])`)); if (u) r.olcu.en = metre(ond(u[1]), u[2]); }
  return r;
}

// ---------- gider ve kâr: "Montage 1.500, Fertigung 2.000, Marge 25 Prozent, Kunde Anna Berger" ----------
const KEL = {
  de: { montaj: 'montage(?:kosten)?|einbau|aufbau', imalat: 'fertigung(?:skosten)?|herstellung|produktion|arbeitslohn|lohn(?:kosten)?', maliyet: '(?:zusatz)?material(?:ien|kosten|preis)?|warenkosten|einkaufspreis|(?:selbst|gesamt)?kosten', kar: 'marge|gewinn(?:marge|aufschlag)?|aufschlag', iskonto: '(?:einkaufs)?rabatt|nachlass', musteri: 'kundin|kunden?|für (?:herrn|frau|firma|familie)', teklif: /angebot|preis|kalkulier|berechne/ },
  en: { montaj: 'installation|install|fitting|assembly', imalat: 'fabrication|manufacturing|manufacture|production|labou?r', maliyet: '(?:extra )?materials?(?: costs?)?|purchase price|(?:total )?costs?', kar: 'margin|profit|mark-?up', iskonto: '(?:purchase )?discount', musteri: 'customer|client|for (?:mr|mrs|ms|messrs)\\.?', teklif: /quot(?:e|ation)|price|estimate|calculate/ },
};
const PARALAR = [['EUR', '€|euros?|eur'], ['CHF', 'chf|sfr|(?:schweizer )?franken|(?:swiss )?francs?'], ['GBP', '£|(?:britische )?pfund|pounds?(?: sterling)?|quid|gbp'], ['CAD', 'ca?\\$|cad|canadian dollars?'], ['AUD', 'au?\\$|aud|australian dollars?'],
  ['USD', '(?:us)?\\$|(?:us[- ]?)?dollars?|bucks|usd'], ['TRY', '₺|tl|try|(?:türkische |turkish )?lira'], ['PLN', 'pln|zł|złoty|zloty'], ['SEK', 'sek'], ['NOK', 'nok'], ['DKK', 'dkk'], ['CZK', 'czk'], ['AED', 'aed|dirhams?']];
const PARA_RE = PARALAR.map(([k, re]) => [k, new RegExp(`(?<![${H}])(?:${re})(?![${H}])`, 'i')]), PARA_HEP = PARALAR.map(([, re]) => re).join('|');
/** Tutarın yanında çalışılan para biriminden başka bir birim yazıyorsa onun kodu. */
export function yabanciPara(metin, pb) {
  let t = String(metin || '').replace(/(\d)(?=[a-zł$€£₺])/gi, '$1 ');
  for (const [k, re] of PARA_RE) if (re.test(t)) { if (k !== pb) return k; t = t.replace(new RegExp(re.source, 'gi'), ' '); }
  return null;
}
export function giderDil(metin, dil) {
  const ham = String(metin || '').replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim(), K = KEL[dil], g = {}, r = { gider: g, musteri: '', teklif: false };
  const DUR = new RegExp(`^(?:und|and|mit|with|bitte|please|für|for|als|as|${K.montaj}|${K.imalat}|${K.maliyet}|${K.kar}|${K.iskonto}|angebot|quote|preis|price|breite|width|lamellendach|pergola|zip.*|ral)$`, 'i');
  let govde = ham;
  const m = ham.match(new RegExp(`(?:^|[\\s,;.])((?:${K.musteri})(?:\\s+(?:name|heißt|ist|is|called))?\\s*[:=]?\\s+)([^,;]+)`, 'i'));
  if (m) {
    const w = []; for (const x of m[2].split(' ')) { if (/\d/.test(x) || DUR.test(x.replace(/[.:]+$/, '')) || w.length >= 5) break; w.push(x); if (/[a-zäöüß]{3,}\.$/i.test(x)) break; }
    r.musteri = w.join(' ').replace(/[.]$/, ''); const unvan = m[1].match(/(herrn|frau|firma|familie|mrs|mr|ms|messrs)\.?\s*$/i);
    if (r.musteri) { govde = ham.replace(m[1] + w.join(' '), ' , '); if (unvan) r.musteri = `${/herrn/i.test(unvan[1]) ? 'Herr' : unvan[1]} ${r.musteri}`; }
  }
  let t = ` ${sayilastir(govde.toLocaleLowerCase(dil), dil)} `;
  const ral = t.match(/ral\s*-?\d{4}/)?.[0]; if (ral) t = t.replace(ral, ' ');
  const SAYI = '(\\d+(?:[.,]\\d+)*)', PB = `\\s*(?:(?:${PARA_HEP})(?![${H}]))?`, PBO = `(?:(?<![${H}])(?:${PARA_HEP}))?\\s*`, YUZ = '\\s*(?:%|prozent|percent|per cent)';
  const ARA = '(?:kosten|costs?|is|are|ist|sind|beträgt|betragen|von|of|at|bei|mit|with|[:=]|\\s)*', OLCU = `(?!\\s*(?:m|cm|mm|meters?|metres?|x|×|by|ft|feet|wide|breit|deep|tief|high|hoch)(?![a-z]))(?![\\d])`;
  const tut = (k, kel) => {
    let x = t.match(new RegExp(`${ONCE}(?:${kel})${SON}${ARA}${PBO}${SAYI}${OLCU}(${YUZ})?${PB}`));
    const ters = t.match(new RegExp(`${PBO}${SAYI}(${YUZ})?${PB}\\s*(?:for |für |of |als )?(?:the |die |den )?${ONCE}(?:${kel})${SON}`));
    if (ters && (!x || ters.index < x.index)) x = ters;
    if (!x) { if (new RegExp(`(?:ohne|keine?|no|without|excluding) (?:${kel})${SON}`).test(t) && k !== 'kar') g[k] = 0; return; }
    const v = para(x[1], dil); if (!Number.isFinite(v) || v >= 1e10) return;
    const tutar = k === 'kar' && !x[2] && PARA_RE.some(([, re]) => re.test(x[0].replace(/(\d)(?=\D)/g, '$1 '))); // "Gewinn 200 €" yüzde değildir
    if (k === 'kar' || k === 'iskonto') { if (!tutar && (x[2] || v <= (k === 'kar' ? 300 : 100))) { if (v <= (k === 'kar' ? 1000 : 100)) g[k] = v; } else if (k === 'kar') g.karTl = v; else return; } else if (x[2]) return; else g[k] = v;
    t = t.replace(x[0], ' , ');
  };
  for (const k of ['kar', 'iskonto', 'montaj', 'imalat', 'maliyet']) tut(k, K[k]);
  if (['montaj', 'imalat', 'maliyet', 'karTl'].some((k) => g[k] > 0)) r.yabanci = yabanciPara(ham, DIL.pb);
  r.teklif = K.teklif.test(t) || Object.keys(g).length > 0;
  r.kalan = t + (ral ? ` , ${ral} ` : '');
  return r;
}

export const ORNEK_DIL = {
  de: ['Lamellendach 6 x 4 m, vorne Zip-Screen, anthrazit, mit LED', 'Glasdach 5 mal 3 Meter, Wandmontage, seitlich Festverglasung, weiß', 'Vertikales Schiebefenster 7 x 3,5 m, Höhe 2,6 m', 'Farbe schwarz, 8 m breit', 'Montage 1500, Fertigung 2000, Marge 25 Prozent, Kunde Anna Berger'],
  en: ['6 by 4 metre louvred pergola, zip screens at the front, anthracite, with LED', 'Glass roof 5 x 3 m, wall-mounted, fixed glass on the sides, white', 'Guillotine glass 7 x 3.5 m, height 2.6 m', 'Make it black, 8 metres wide', 'Installation 1500, fabrication 2000, margin 25 percent, customer Anna Baker'],
};
