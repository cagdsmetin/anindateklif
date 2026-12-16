// Ölçülü teknik çizimler (SVG) ve A4 teknik föy. Sayılar modelle aynı kaynaktan (bilgi) gelir.
import { catiH, moduller, kapsam, ortaklar, serbestler, yuzNokta, doluTavan } from './model.js';

const K = '#172f42', G = '#5b7280', T = '#14808a', C = '#e0f0f3';
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mm = (v) => Math.round(v * 1000).toLocaleString('tr-TR').replace(/\./g, ' ');
const n = (v) => Math.round(v * 100) / 100;
const ln = (x1, y1, x2, y2, c = K, w = 1, ek = '') => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${c}" stroke-width="${w}" ${ek}/>`;
const yz = (x, y, t, o = {}) => `<text x="${n(x)}" y="${n(y)}" font-family="Helvetica,Arial,sans-serif" font-size="${o.s || 11}" font-weight="${o.b ? 700 : 400}" fill="${o.c || K}" text-anchor="${o.a || 'middle'}"${o.r ? ` transform="rotate(${o.r} ${n(x)} ${n(y)})"` : ''}>${esc(t)}</text>`;
const pg = (pts, f = C) => `<polygon points="${pts.map((p) => p.map(n).join(',')).join(' ')}" fill="${f}" stroke="${K}" stroke-width="1.3"/>`;
function ok(x1, y1, x2, y2, c = T) {
  const a = Math.atan2(y2 - y1, x2 - x1), u = 6;
  const k = (d) => ln(x2, y2, x2 - u * Math.cos(a + d), y2 - u * Math.sin(a + d), c, 1.2);
  return ln(x1, y1, x2, y2, c, 1.2) + k(0.5) + k(-0.5);
}
const olcuY = (x1, x2, y, t) => ok((x1 + x2) / 2, y, x1, y, G) + ok((x1 + x2) / 2, y, x2, y, G) + yz((x1 + x2) / 2, y - 5, t, { b: 1, c: G });
const olcuD = (x, y1, y2, t, yan = -1) => ok(x, (y1 + y2) / 2, x, y1, G) + ok(x, (y1 + y2) / 2, x, y2, G) + yz(x + yan * 7, (y1 + y2) / 2, t, { b: 1, c: G, r: -90 });
const svg = (w, h, g) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${Math.round(h)}" width="${w}" height="${Math.round(h)}"><rect width="${w}" height="${Math.round(h)}" fill="#fff"/>${g}</svg>`;

const TUR_ = { bos: 'AÇIK', sabit: 'SABİT CAM', surme: 'SÜRME', giyotin: 'GİYOTİN', katlanir: 'KATLANIR', zip: 'ZİP PERDE', duvar: 'MEVCUT DUVAR' };
const TUR = new Proxy(TUR_, { get: (o, k) => String(k).split('+').map((t) => o[t] || t).join(' + ') });
const yanYazi = (s, k) => (k === 'arka' && s.montaj === 'duvar' ? 'MEVCUT DUVAR' : TUR[s.cephe[k]]);
const KOYU = '#4d5862'; // dolu (sandviç / kompozit) tavan

function plan(s, b) {
  const mods = moduller(s), k = kapsam(s), cok = mods.length > 1;
  const W = 560, sol = 70, ust = 44, o = Math.min((W - 140) / k.W, 300 / k.D);
  const w = k.W * o, d = k.D * o, x = sol + (W - 140 - w) / 2, y = ust;
  const X = (wx) => x + (k.x1 - wx) * o, Y = (wz) => y + (k.z1 - wz) * o; // dıştan bakışa göre aynalı, ön altta
  let g = '';
  for (const md of mods) {
    const dolu = doluTavan(md.ortu);
    const rx = X(md.x + md.en), ry = Y(md.z + md.derinlik), rw = md.en * o, rh = md.derinlik * o;
    g += `<rect x="${n(rx)}" y="${n(ry)}" width="${n(rw)}" height="${n(rh)}" fill="${dolu ? KOYU : '#fff'}" stroke="${K}" stroke-width="1.3"/>`;
    if (md.ortu === 'lamel') { const nl = Math.max(4, Math.round((md.yon === 'x' ? md.en : md.derinlik) / 0.23)); for (let i = 1; i < nl; i++) g += md.yon === 'x' ? ln(rx + (rw * i) / nl, ry + 6, rx + (rw * i) / nl, ry + rh - 6, '#b9cfd6', 0.8) : ln(rx + 6, ry + (rh * i) / nl, rx + rw - 6, ry + (rh * i) / nl, '#b9cfd6', 0.8); }
    if (dolu) { const nd = Math.max(1, Math.round(md.en / (md.ortu === 'kompozit' ? 1.25 : 1))); for (let i = 1; i < nd; i++) g += ln(rx + (rw * i) / nd, ry, rx + (rw * i) / nd, ry + rh, '#7d8992', 0.7); }
    const yc = dolu ? '#fff' : T;
    if (md.cati === 'besik') g += ln(rx, ry + rh / 2, rx + rw, ry + rh / 2, yc, 1.1, 'stroke-dasharray="6 4"') + yz(rx + rw / 2, ry + rh / 2 - 7, 'MAHYA', { b: 1, c: yc, s: 10 });
    if (md.cati === 'tek' && md.h2 > md.h1) g += ok(rx + rw / 2, ry + rh * 0.3, rx + rw / 2, ry + rh * 0.62, yc) + (cok ? '' : yz(rx + rw / 2 + 8, ry + rh * 0.48, 'EĞİM YÖNÜ', { c: yc, b: 1, s: 10, a: 'start' }));
    if (cok) g += yz(rx + rw / 2, ry + rh / 2 + (md.cati === 'tek' ? rh * 0.3 : 4), `M${md.i + 1} • ${mm(md.en)}×${mm(md.derinlik)}`, { b: 1, c: yc, s: 9.5 });
    else if (md.cati === 'duz') g += yz(rx + rw / 2, ry + rh / 2 + 4, md.ortu === 'lamel' ? 'DÖNER LAMEL' : dolu ? (md.ortu === 'panel' ? 'SANDVİÇ PANEL' : 'KOMPOZİT PANEL') : 'TAVAN', { b: 1, c: yc });
    // cephe bantları ve duvarlar (yalnız bitişik olmayan kısımlar)
    for (const f of ['on', 'arka', 'sol', 'sag']) {
      const L = f === 'on' || f === 'arka' ? md.en : md.derinlik, tip = md.cephe[f];
      for (const [a, c] of serbestler(L, ortaklar(mods, md, f))) {
        const [ax, az] = yuzNokta(md, f, a), [bx, bz] = yuzNokta(md, f, c);
        const x0 = Math.min(X(ax), X(bx)), x1 = Math.max(X(ax), X(bx)), y0 = Math.min(Y(az), Y(bz)), y1 = Math.max(Y(az), Y(bz));
        const yatay = f === 'on' || f === 'arka', dis = { on: [0, 1], arka: [0, -1], sol: [-1, 0], sag: [1, 0] }[f];
        if (tip === 'duvar') {
          const t = 12, bx0 = yatay ? x0 - (cok ? 0 : 14) : dis[0] < 0 ? x0 - t : x0, by0 = yatay ? (dis[1] < 0 ? y0 - t : y0) : y0 - (cok ? 0 : 14);
          const bw = yatay ? x1 - x0 + (cok ? 0 : 28) : t, bh = yatay ? t : y1 - y0 + (cok ? 0 : 28);
          g += `<rect x="${n(bx0)}" y="${n(by0)}" width="${n(bw)}" height="${n(bh)}" fill="#d5d0c6" stroke="${K}" stroke-width="1"/>`;
          if (yatay) for (let i = bx0 + 6; i < bx0 + bw - 4; i += 12) g += ln(i, by0 + t, i + 8, by0, G, 0.6);
          else for (let i = by0 + 6; i < by0 + bh - 4; i += 12) g += ln(bx0, i + 8, bx0 + t, i, G, 0.6);
        } else if (tip !== 'bos') {
          const t = 5, bx0 = yatay ? x0 : dis[0] < 0 ? x0 : x0 - t, by0 = yatay ? (dis[1] > 0 ? y0 - t : y0) : y0;
          g += `<rect x="${n(bx0)}" y="${n(by0)}" width="${n(yatay ? x1 - x0 : t)}" height="${n(yatay ? t : y1 - y0)}" fill="${tip.includes('zip') ? '#9aa6ad' : C}" stroke="${K}" stroke-width="1"/>`;
        }
      }
    }
  }
  // dikmeler: modeldeki gerçek konumlar
  const q = Math.max(5, b.P * o);
  for (const [px, pz] of b.dikmeler) g += `<rect x="${n(X(px) - q / 2)}" y="${n(Y(pz) - q / 2)}" width="${n(q)}" height="${n(q)}" fill="${K}"/>`;
  if (!cok) {
    g += yz(x + w / 2, y - 18, 'ARKA • ' + yanYazi(s, 'arka'), { b: 1, c: T, s: 10 });
    g += yz(x + w / 2, y + d + 46, 'ÖN • ' + yanYazi(s, 'on'), { b: 1, c: T, s: 10 });
    g += yz(x + w + 18, y + d / 2, 'SAĞ • ' + yanYazi(s, 'sag'), { b: 1, c: T, s: 10, r: 90 });
    g += yz(x - 12, y + d / 2, 'SOL • ' + yanYazi(s, 'sol'), { b: 1, c: T, s: 10, r: -90 });
  } else g += yz(x + w / 2, y + d + 46, 'ÖN', { b: 1, c: T, s: 10 });
  g += olcuY(x, x + w, y + d + 28, mm(k.W) + ' mm') + olcuD(x - 34, y, y + d, mm(k.D) + ' mm');
  return svg(W, y + d + 60, g);
}

function dolgu(tipT, x, y, w, h, cb) {
  if (tipT === 'bos' || tipT === 'duvar' || !cb) return '';
  const [tip, ek] = tipT.split('+');
  let g = '';
  const aw = w / cb.aks, k = cb.kanat / cb.aks;
  for (let i = 0; i < cb.aks; i++) {
    const ax = x + i * aw;
    g += `<rect x="${n(ax)}" y="${n(y)}" width="${n(aw)}" height="${n(h)}" fill="${tip === 'zip' ? '#d8dde0' : C}" stroke="${K}" stroke-width="1.2"/>`;
    if (tip === 'giyotin') {
      for (let j = 1; j < k; j++) g += ln(ax, y + (h * j) / k, ax + aw, y + (h * j) / k, K, 0.9);
      g += ok(ax + aw / 2, y + h * 0.2, ax + aw / 2, y + h * 0.76); // paneller aşağı toplanır
    } else if (tip === 'zip') {
      g += `<rect x="${n(ax)}" y="${n(y)}" width="${n(aw)}" height="6" fill="${K}"/>` + ok(ax + aw / 2, y + h * 0.25, ax + aw / 2, y + h * 0.75);
    } else {
      for (let j = 1; j < k; j++) g += ln(ax + (aw * j) / k, y, ax + (aw * j) / k, y + h, G, 0.8);
      if (tip === 'surme') g += ok(ax + aw * 0.2, y + h / 2, ax + aw * 0.8, y + h / 2);
      if (tip === 'katlanir') for (let j = 0; j < k; j += 2) {
        const a = ax + (aw * j) / k, c = ax + (aw * (j + 1)) / k, e = ax + (aw * (j + 2)) / k;
        g += ln(a, y + h, c, y, T, 0.8, 'stroke-dasharray="4 3"') + ln(c, y, e, y + h, T, 0.8, 'stroke-dasharray="4 3"');
      }
    }
    if (ek === 'zip') g += `<rect x="${n(ax)}" y="${n(y)}" width="${n(aw)}" height="6" fill="${K}"/>` + ln(ax + 3, y + 6, ax + 3, y + h, K, 1.4) + ln(ax + aw - 3, y + 6, ax + aw - 3, y + h, K, 1.4);
  }
  return g;
}

function onGorunus(s, b) {
  const W = 560, sol = 70, tepe = Math.max(s.h1, s.h2), o = Math.min((W - 140) / s.en, 210 / tepe);
  const w = s.en * o, x = sol + (W - 140 - w) / 2, y0 = 20 + tepe * o, yS = y0 - s.h1 * o, yT = y0 - tepe * o;
  let g = '';
  if (yS - yT > 1) {
    g += pg([[x, yS], [x + w, yS], [x + w, yT], [x, yT]], doluTavan(s.ortu) ? KOYU : C);
    const nr = s.ortu === 'kumas' ? 6 : Math.max(2, Math.ceil(s.en / 0.75));
    for (let i = 1; i < nr; i++) g += ln(x + (w * i) / nr, yS, x + (w * i) / nr, yT, G, 0.8);
  }
  const bh = b.BH * o;
  g += dolgu(s.cephe.on, x, yS + bh, w, s.h1 * o - bh, b.cepheBilgi.on);
  g += `<rect x="${n(x)}" y="${n(yS)}" width="${n(w)}" height="${n(bh)}" fill="${K}"/>`;
  const q = Math.max(3, b.P * o);
  for (let i = 0; i <= b.aks.on; i++) {
    const cx = Math.min(x + w - q / 2, Math.max(x + q / 2, x + (w * i) / b.aks.on));
    g += `<rect x="${n(cx - q / 2)}" y="${n(yS)}" width="${n(q)}" height="${n(s.h1 * o)}" fill="${K}"/>`;
  }
  g += ln(x - 20, y0, x + w + 20, y0, K, 1.6);
  g += olcuD(x - 22, yS, y0, mm(s.h1)) + olcuY(x, x + w, y0 + 26, mm(s.en) + ' mm');
  if (tepe - s.h1 > 0.01) g += olcuD(x + w + 24, yT, y0, mm(tepe), 1.9);
  g += yz(x + w / 2, y0 + 44, `${b.aks.on} aks • ${TUR[s.cephe.on]}`, { c: G, s: 10 });
  return svg(W, y0 + 54, g);
}

function yanGorunus(s, b) {
  const W = 560, sol = 70, D = s.derinlik, tepe = Math.max(s.h1, s.h2), o = Math.min((W - 140) / D, 210 / tepe);
  const w = D * o, x = sol + (W - 140 - w) / 2, y0 = 20 + tepe * o;
  const Y = (z) => y0 - catiH(s, z) * o, X = (z) => x + z * o;
  const kes = s.cati === 'besik' ? [0, D / 2, D] : [0, D];
  let g = '';
  // sağ yandan bakış: ön cephe solda, arka/duvar sağda
  const tip = s.cephe.sag !== 'bos' ? s.cephe.sag : s.cephe.sol, cb = b.cepheBilgi.sag || b.cepheBilgi.sol;
  const bh = b.BH * o;
  if (cb) {
    const yh = y0 - cb.H * o;
    if (cb.ucgen) g += pg([[x, yh], ...kes.map((z) => [X(z), Y(z) + bh]), [x + w, yh]]);
    for (let i = 1; cb.ucgen && i < cb.aks; i++) g += ln(X((D * i) / cb.aks), yh, X((D * i) / cb.aks), Y((D * i) / cb.aks) + bh, G, 0.9);
    g += dolgu(tip, x, yh, w, cb.H * o, cb);
  }
  g += `<polygon points="${[...kes.map((z) => [X(z), Y(z)]), ...[...kes].reverse().map((z) => [X(z), Y(z) + bh])].map((p) => p.map(n).join(',')).join(' ')}" fill="${K}"/>`;
  const q = Math.max(3, b.P * o);
  g += `<rect x="${n(x)}" y="${n(Y(0))}" width="${n(q)}" height="${n(y0 - Y(0))}" fill="${K}"/>`;
  if (s.montaj === 'duvar') g += `<rect x="${n(x + w)}" y="${n(Math.max(2, Y(D) - 14))}" width="14" height="${n(y0 - Math.max(2, Y(D) - 14))}" fill="#d5d0c6" stroke="${K}"/>`;
  else g += `<rect x="${n(x + w - q)}" y="${n(Y(D))}" width="${n(q)}" height="${n(y0 - Y(D))}" fill="${K}"/>`;
  g += ln(x - 20, y0, x + w + 20, y0, K, 1.6);
  g += olcuD(x - 22, Y(0), y0, mm(s.h1)) + olcuY(x, x + w, y0 + 26, mm(D) + ' mm');
  if (tepe - s.h1 > 0.01) g += olcuD(x + w + 30, y0 - tepe * o, y0, mm(tepe), 1.9);
  g += yz(x + w / 2, y0 + 44, `Sol: ${TUR[s.cephe.sol]} • Sağ: ${TUR[s.cephe.sag]}`, { c: G, s: 10 });
  return svg(W, y0 + 54, g);
}

export const teknikCizimler = (s, b) => ({ plan: plan(s, b), on: onGorunus(s, b), yan: yanGorunus(s, b) });

export const NOT_METNI = 'Ön tasarım çizimidir, imalat çizimi değildir. Ölçü, kesit, ankraj ve cam seçimi yerinde ölçü ve statik kontrol sonrası kesinleşir.';

export function teknikFoy({ spec: s, baslik, satir, svg: c, gorsel, render, firma, logo, tarih }) {
  const tablo = satir.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  const sayfalar = [gorsel, render].filter(Boolean), n = sayfalar.length + 1;
  const bas = () => `<header><div><small>${esc([firma, s.musteri].filter(Boolean).join('  /  '))}</small><h1>${esc(s.ad || baslik)}</h1></div>
    <div class="r">${logo ? `<img src="${esc(logo)}">` : ''}<small>${esc(tarih)}</small><b>${esc(satir[0][1])}</b></div></header>`;
  const alt = (i, t) => `<footer><div><b>ÖN TASARIM • İMALAT ÇİZİMİ DEĞİLDİR</b><br>${esc(NOT_METNI)}</div><b>${i} / ${t}</b></footer>`;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc((s.ad || baslik) + ' teknik çizim')}</title><style>
  @page{size:A4 landscape;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{margin:0;font-family:Helvetica,Arial,sans-serif;color:${K};background:#fff}
  .s{width:297mm;height:209mm;position:relative;overflow:hidden;page-break-after:always}.s:last-child{page-break-after:auto}
  header{background:${K};color:#fff;display:flex;justify-content:space-between;align-items:center;padding:5mm 9mm;height:25mm}
  h1{margin:1mm 0 0;font-size:21pt}header small{font-size:9pt;font-weight:700}.r{text-align:right;display:grid;gap:1mm}.r b{font-size:13pt}.r img{max-height:8mm;max-width:40mm;justify-self:end}
  .g{display:grid;grid-template-columns:1fr 1fr;gap:3mm 9mm;padding:5mm 9mm}h2{font-size:10.5pt;margin:0 0 2mm;padding-bottom:1.5mm;border-bottom:1px solid #d4dcdf}
  .c{height:66mm;display:flex;justify-content:center}.c svg{width:100%;height:100%}
  table{width:100%;border-collapse:collapse;font-size:8pt}th,td{text-align:left;padding:1.6mm 2mm;vertical-align:top}th{width:24%}tr:nth-child(odd){background:#eff4f5}
  footer{position:absolute;left:9mm;right:9mm;bottom:5mm;border-top:1px solid #d4dcdf;padding-top:2mm;display:flex;justify-content:space-between;font-size:7.5pt;color:${G}}footer b{color:${K}}
  .b{padding:6mm 9mm;height:162mm;display:grid;gap:5mm;grid-auto-flow:column;grid-auto-columns:1fr}.b img{width:100%;height:100%;min-height:0;object-fit:contain}
  </style></head><body><div class="s">${bas()}<div class="g">
  <section><h2>01 / KAT PLANI</h2><div class="c">${c.plan}</div></section><section><h2>02 / ÖN CEPHE</h2><div class="c">${c.on}</div></section>
  <section><h2>03 / YAN CEPHE</h2><div class="c">${c.yan}</div></section><section><h2>04 / TEKNİK BİLGİLER</h2><table>${tablo}</table></section></div>${alt(1, n)}</div>${sayfalar.map((g, i) => `<div class="s">${bas()}<div class="b"><img src="${g}"></div>${alt(i + 2, n)}</div>`).join('')}</body></html>`;
}
