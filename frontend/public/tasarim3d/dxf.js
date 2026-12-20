// Teknik çizimi AutoCAD'in açtığı DXF'e (R12, düz metin) çevirir. Çizgiler SVG ile aynı kaynaktan gelir; 1 birim = 1 mm.
import { teknikCizimler, NOT_METNI } from './cizim.js';
import { cevir } from './dil.js';

const KAT = { YAPI: 7, TASIYICI: 5, CAM: 4, DUVAR: 8, AYIRIM: 9, ISARET: 3, OLCU: 1, YAZI: 7, KUNYE: 7 };
const s3 = (v) => String(Math.round(v * 1000) / 1000 || 0);
// Türkçe harfler \U+XXXX ile yazılır: dosya düz ASCII kalır, hangi dilde AutoCAD olursa olsun doğru okunur
const metin = (t) => cevir(String(t ?? '')).replace(/[\r\n]+/g, ' ').replace(/[^\x20-\x7e]/g, (c) => (c.charCodeAt(0) < 32 ? ' ' : `\\U+${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`));

export function dxfUret({ spec, bilgi, satir = [], baslik = '', firma = '', tarih = '' }) {
  const E = []; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const gor = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
  const cizgi = (k, a, b, c, d, kesik) => { gor(a, b); gor(c, d); E.push('0', 'LINE', '8', k, ...(kesik ? ['6', 'DASHED'] : []), '10', s3(a), '20', s3(b), '30', '0', '11', s3(c), '21', s3(d), '31', '0'); };
  const cokgen = (k, p) => { E.push('0', 'POLYLINE', '8', k, '66', '1', '10', '0', '20', '0', '30', '0', '70', '1'); for (const [x, y] of p) { gor(x, y); E.push('0', 'VERTEX', '8', k, '10', s3(x), '20', s3(y), '30', '0'); } E.push('0', 'SEQEND', '8', k); };
  const yazi = (k, x, y, h, t, hiza = 0, aci = 0) => { gor(x, y); E.push('0', 'TEXT', '8', k, '10', s3(x), '20', s3(y), '30', '0', '40', s3(h), '1', metin(t), '7', 'YAZI', ...(aci ? ['50', s3(aci)] : []), ...(hiza ? ['72', String(hiza), '11', s3(x), '21', s3(y), '31', '0'] : [])); };

  const svg = teknikCizimler(spec, bilgi, true);
  let sag = 0, alt = 0;
  for (const [ad, baslikG] of [['plan', 'KAT PLANI'], ['on', spec.sistem === 'duvar' ? 'DUVAR GÖRÜNÜŞÜ' : 'ÖN CEPHE'], ['yan', spec.sistem === 'duvar' ? 'DUVAR KESİTİ' : 'YAN CEPHE'], ...(svg.duvar ? [['duvar', 'DUVAR BOŞLUKLARI']] : [])]) {
    const kok = new DOMParser().parseFromString(svg[ad], 'image/svg+xml').documentElement;
    const o = +kok.dataset.o / 1000, sx = +kok.dataset.x, sy = +kok.dataset.y; // sx, sy: yapının sol alt köşesi (px)
    const gen = +kok.getAttribute('width'), boy = +kok.getAttribute('height');
    const kay = sag + sx / o, X = (v) => (v - sx) / o + kay, Y = (v) => (sy - v) / o;
    for (const e of kok.querySelectorAll('line,rect,polygon,text')) {
      const A = (n) => +e.getAttribute(n) || 0, kat = e.closest('[data-k]')?.dataset.k;
      if (e.parentNode === kok && e === kok.firstElementChild) continue; // beyaz zemin
      const dr = e.closest('[data-r]')?.dataset.r.split(' ').map(Number), ra = dr ? (dr[0] * Math.PI) / 180 : 0; // dönmüş modül
      const N = (x, y) => { if (dr) { const u = x - dr[1], v = y - dr[2]; x = dr[1] + u * Math.cos(ra) - v * Math.sin(ra); y = dr[2] + u * Math.sin(ra) + v * Math.cos(ra); } return [X(x), Y(y)]; };
      if (e.tagName === 'line') cizgi(kat || { '#14808a': 'ISARET', '#5b7280': 'AYIRIM', '#172f42': 'YAPI' }[e.getAttribute('stroke')] || 'AYIRIM', ...N(A('x1'), A('y1')), ...N(A('x2'), A('y2')), e.hasAttribute('stroke-dasharray'));
      else if (e.tagName === 'text') {
        const r = /rotate\((-?\d+)/.exec(e.getAttribute('transform') || ''), h = (A('font-size') * 0.72) / o;
        yazi(kat || 'YAZI', ...N(A('x'), A('y')), h, e.textContent, { middle: 1, end: 2 }[e.getAttribute('text-anchor')] || 0, (r ? -r[1] : 0) - (dr ? dr[0] : 0));
      } else {
        const f = e.getAttribute('fill'), k = kat || { '#172f42': 'TASIYICI', '#e0f0f3': 'CAM', '#d5d0c6': 'DUVAR' }[f] || 'YAPI';
        const p = e.tagName === 'rect' ? [[A('x'), A('y')], [A('x') + A('width'), A('y')], [A('x') + A('width'), A('y') + A('height')], [A('x'), A('y') + A('height')]]
          : e.getAttribute('points').trim().split(/\s+/).map((q) => q.split(',').map(Number));
        cokgen(k, p.map(([x, y]) => N(x, y)));
      }
    }
    const th = 14 / o;
    yazi('KUNYE', kay, Y(sy) + (sy + 10) / o, th, baslikG);
    sag = kay + (gen - sx) / o; alt = Math.min(alt, -(boy - sy) / o);
  }
  // künye
  const h = Math.max(60, sag / 170), L = [baslik, firma, spec.musteri && `Müşteri: ${spec.musteri}`, tarih && `Tarih: ${tarih}`, 'Birim: mm (1:1) · ÖN TASARIM, İMALAT ÇİZİMİ DEĞİLDİR', ...satir.map(([a, b]) => `${a}: ${b}`), NOT_METNI].filter(Boolean);
  let y = alt - h * 3;
  L.forEach((t, i) => { const b = i === 0 ? h * 1.6 : h; yazi('KUNYE', 0, y, b, t); y -= h * 1.9; });

  const tablo = (ad, sat) => ['0', 'TABLE', '2', ad, '70', String(sat.length), ...sat.flat(), '0', 'ENDTAB'];
  const D = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$DWGCODEPAGE', '3', 'ANSI_1254', '9', '$EXTMIN', '10', s3(x0), '20', s3(y0), '30', '0', '9', '$EXTMAX', '10', s3(x1), '20', s3(y1), '30', '0', '9', '$LTSCALE', '40', '10', '0', 'ENDSEC',
    '0', 'SECTION', '2', 'TABLES',
    ...tablo('LTYPE', [['0', 'LTYPE', '2', 'CONTINUOUS', '70', '0', '3', 'Solid line', '72', '65', '73', '0', '40', '0'], ['0', 'LTYPE', '2', 'DASHED', '70', '0', '3', '__ __ __', '72', '65', '73', '2', '40', '15', '49', '10', '49', '-5']]),
    ...tablo('LAYER', [['0', 'LAYER', '2', '0', '70', '0', '62', '7', '6', 'CONTINUOUS'], ...Object.entries(KAT).map(([k, r]) => ['0', 'LAYER', '2', k, '70', '0', '62', String(r), '6', 'CONTINUOUS'])]),
    ...tablo('STYLE', [['0', 'STYLE', '2', 'STANDARD', '70', '0', '40', '0', '41', '1', '50', '0', '71', '0', '42', '2.5', '3', 'txt', '4', ''], ['0', 'STYLE', '2', 'YAZI', '70', '0', '40', '0', '41', '1', '50', '0', '71', '0', '42', '2.5', '3', 'arial.ttf', '4', '']]),
    '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES', ...E, '0', 'ENDSEC', '0', 'EOF'];
  return D.join('\r\n') + '\r\n';
}
