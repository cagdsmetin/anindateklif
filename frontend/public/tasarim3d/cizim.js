// Ölçülü teknik çizimler (SVG) ve A4 teknik föy. Sayılar modelle aynı kaynaktan (bilgi) gelir.
import { ustYuk } from './bosluk.js';
import { catiH, moduller, kapsam, ortaklar, serbestler, yuzNokta, doluTavan, aksSayisi, kavisIz, yalnizMi, bostaMi, duvarListe, duvarUc, coz, koseIsin } from './model.js';

const K = '#172f42', G = '#5b7280', T = '#14808a', C = '#e0f0f3';
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mm = (v) => Math.round(v * 1000).toLocaleString('tr-TR').replace(/[.,]/g, ' ');
const n = (v) => Math.round(v * 1000) / 1000;
let hassas = false; // DXF: küçük ölçekte okunsun diye kalınlaştırma yapılmaz, parça gerçek ölçüsünde kalır
const enAz = (v, g) => (hassas ? g : Math.max(v, g));
const ln = (x1, y1, x2, y2, c = K, w = 1, ek = '') => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${c}" stroke-width="${w}" ${ek}/>`;
const yz = (x, y, t, o = {}) => `<text x="${n(x)}" y="${n(y)}" font-family="Helvetica,Arial,sans-serif" font-size="${o.s || 11}" font-weight="${o.b ? 700 : 400}" fill="${o.c || K}" text-anchor="${o.a || 'middle'}"${o.r ? ` transform="rotate(${o.r} ${n(x)} ${n(y)})"` : ''}>${esc(t)}</text>`;
const pg = (pts, f = C) => `<polygon points="${pts.map((p) => p.map(n).join(',')).join(' ')}" fill="${f}" stroke="${K}" stroke-width="1.3"/>`;
function ok(x1, y1, x2, y2, c = T) {
  const a = Math.atan2(y2 - y1, x2 - x1), u = 6;
  const k = (d) => ln(x2, y2, x2 - u * Math.cos(a + d), y2 - u * Math.sin(a + d), c, 1.2);
  return ln(x1, y1, x2, y2, c, 1.2) + k(0.5) + k(-0.5);
}
const grup = (k, g) => `<g data-k="${k}">${g}</g>`;
const olcuY = (x1, x2, y, t) => grup('OLCU', ok((x1 + x2) / 2, y, x1, y, G) + ok((x1 + x2) / 2, y, x2, y, G) + yz((x1 + x2) / 2, y - 5, t, { b: 1, c: G }));
const olcuD = (x, y1, y2, t, yan = -1) => grup('OLCU', ok(x, (y1 + y2) / 2, x, y1, G) + ok(x, (y1 + y2) / 2, x, y2, G) + yz(x + yan * 7, (y1 + y2) / 2, t, { b: 1, c: G, r: -90 }));
const svg = (w, h, g, o, x, y) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${Math.round(h)}" width="${w}" height="${Math.round(h)}" data-o="${o}" data-x="${x}" data-y="${y}"><rect width="${w}" height="${Math.round(h)}" fill="#fff"/>${g}</svg>`;

const TUR_ = { bos: 'AÇIK', sabit: 'SABİT CAM', surme: 'SÜRME', giyotin: 'GİYOTİN', katlanir: 'KATLANIR', zip: 'ZİP PERDE', kavis: 'KAVİSLİ CAM', egik: 'EĞİMLİ SABİT CAM', ucgen: 'ÜÇGEN SABİT', c60sabit: 'C60 SABİT', c60kapi: 'C60 KAPI', c60dograma: 'C60 DOĞRAMA', aldox: 'ALDOX DOĞRAMA', alukapi: 'ALÜMİNYUM KAPI', alupencere: 'ALÜMİNYUM PENCERE', duvar: 'MEVCUT DUVAR' };
const TUR = new Proxy(TUR_, { get: (o, k) => String(k).split('+').map((t) => o[t] || t).join(' + ') });
const yanYazi = (s, k) => (k === 'arka' && s.montaj === 'duvar' ? 'MEVCUT DUVAR' : TUR[s.cephe[k]]);
const KOYU = '#4d5862'; // dolu (sandviç / kompozit) tavan

function plan(s, b) {
  if (s.aci && !s.ekler?.length) { const m = moduller(s)[0]; b = { ...b, dikmeler: b.dikmeler.map((p) => coz(m, p)) }; s = { ...s, aci: 0 }; } // tek modül kendi ekseninde çizilir
  const mods = moduller(s), k = kapsam(s), cok = mods.length > 1;
  const bom = (f) => (s.kavis?.ic ? 0 : Math.max(0, ...mods.filter((m) => m.cephe[f] === 'kavis').map((m) => { const L = f === 'on' || f === 'arka' ? m.en : m.derinlik; return ((s.kavis?.oran ?? 0.2) * L) / aksSayisi({ ...m, maxAks: s.maxAks }, f, L); }))), [bO, bA, bL, bR] = ['on', 'arka', 'sol', 'sag'].map(bom); // kavisli camın dışa taşması
  const W = 560, sol = 70, ust = 44, o = Math.min((W - 140) / (k.W + bL + bR), 300 / (k.D + bO + bA));
  const w = k.W * o, d = k.D * o, x = sol + (W - 140 - w - (bL + bR) * o) / 2 + bL * o, y = ust + bA * o;
  const X = (wx) => x + (k.x1 - wx) * o, Y = (wz) => y + (k.z1 - wz) * o; // dıştan bakışa göre aynalı, ön altta
  let g = '';
  for (const md of mods) {
    const dolu = doluTavan(md.ortu), dr = md.aci && [-md.aci, X(md.x + md.en / 2), Y(md.z + md.derinlik / 2)].map((v) => +v.toFixed(2));
    if (dr) g += `<g data-r="${dr.join(' ')}" transform="rotate(${dr.join(' ')})">`;
    const rx = X(md.x + md.en), ry = Y(md.z + md.derinlik), rw = md.en * o, rh = md.derinlik * o;
    g += `<rect x="${n(rx)}" y="${n(ry)}" width="${n(rw)}" height="${n(rh)}" fill="${dolu ? KOYU : '#fff'}" stroke="${K}" stroke-width="1.3"/>`;
    if (md.ortu === 'lamel') { const nl = b.moduller?.[md.i]?.lamel?.nl || Math.max(4, Math.round((md.yon === 'x' ? md.en : md.derinlik) / 0.23)); for (let i = 1; i < nl; i++) g += md.yon === 'x' ? ln(rx + (rw * i) / nl, ry + 6, rx + (rw * i) / nl, ry + rh - 6, '#b9cfd6', 0.8) : ln(rx + 6, ry + (rh * i) / nl, rx + rw - 6, ry + (rh * i) / nl, '#b9cfd6', 0.8); }
    if (md.ortu === 'lamel') { const nb = b.moduller?.[md.i]?.lamel?.nb || 1; for (let i = 1; i < nb; i++) g += md.yon === 'x' ? ln(rx, ry + (rh * i) / nb, rx + rw, ry + (rh * i) / nb, K, 1.2) : ln(rx + (rw * i) / nb, ry, rx + (rw * i) / nb, ry + rh, K, 1.2); }
    if (md.cati === 'kose') { const { tepe, P, hip } = koseIsin(md); P.forEach((u, i) => { if (i && i < P.length - 1) g += ln(X(tepe[0]), Y(tepe[1]), X(u[0]), Y(u[1]), dolu ? '#7d8992' : i === hip ? K : '#b9cfd6', i === hip ? 1.6 : 0.8); }); }
    else if (dolu) { const nd = Math.max(1, Math.round(md.en / (md.ortu === 'kompozit' ? 1.25 : 1))); for (let i = 1; i < nd; i++) g += ln(rx + (rw * i) / nd, ry, rx + (rw * i) / nd, ry + rh, '#7d8992', 0.7); }
    const yc = dolu ? '#fff' : T;
    if (md.cati === 'besik') g += ln(rx, ry + rh / 2, rx + rw, ry + rh / 2, yc, 1.1, 'stroke-dasharray="6 4"') + yz(rx + rw / 2, ry + rh / 2 - 7, 'MAHYA', { b: 1, c: yc, s: 10 });
    if (md.cati === 'tek' && md.h2 > md.h1) g += ok(rx + rw / 2, ry + rh * 0.3, rx + rw / 2, ry + rh * 0.62, yc) + (cok ? '' : yz(rx + rw / 2 + 8, ry + rh * 0.48, 'EĞİM YÖNÜ', { c: yc, b: 1, s: 10, a: 'start' }));
    if (cok) g += yz(rx + rw / 2, ry + rh / 2 + (md.cati === 'tek' || md.cati === 'kose' ? rh * 0.3 : 4), `M${md.i + 1} • ${mm(md.en)}×${mm(md.derinlik)}`, { b: 1, c: yc, s: 9.5 });
    else if (md.cati === 'duz') g += yz(rx + rw / 2, ry + rh / 2 + 4, md.ortu === 'lamel' ? 'DÖNER LAMEL' : dolu ? (md.ortu === 'panel' ? 'SANDVİÇ PANEL' : 'KOMPOZİT PANEL') : ['camSabit', 'camSurme'].includes(md.ortu) ? 'TEMPERLİ LAMİNE CAM TAVAN' : 'TAVAN', { b: 1, c: yc });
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
        } else if (tip === 'kavis') {
          for (const Y_ of kavisIz([ax, az], [bx, bz], [dis[0], -dis[1]], aksSayisi({ ...md, maxAks: s.maxAks }, f, c - a), s.kavis)) for (let i = 1; i < Y_.length; i++) for (const w of [5, 2.4]) g += ln(X(Y_[i - 1][0]), Y(Y_[i - 1][1]), X(Y_[i][0]), Y(Y_[i][1]), w === 5 ? K : C, w);
        } else if (tip !== 'bos') {
          const t = 5, bx0 = yatay ? x0 : dis[0] < 0 ? x0 : x0 - t, by0 = yatay ? (dis[1] > 0 ? y0 - t : y0) : y0;
          g += `<rect x="${n(bx0)}" y="${n(by0)}" width="${n(yatay ? x1 - x0 : t)}" height="${n(yatay ? t : y1 - y0)}" fill="${tip.includes('zip') ? '#9aa6ad' : C}" stroke="${K}" stroke-width="1"/>`;
        }
      }
    }
    if (dr) g += '</g>';
  }
  // dikmeler: modeldeki gerçek konumlar
  const q = enAz(5, b.P * o);
  for (const [px, pz] of b.dikmeler) g += `<rect x="${n(X(px) - q / 2)}" y="${n(Y(pz) - q / 2)}" width="${n(q)}" height="${n(q)}" fill="${K}"/>`;
  if (!cok) {
    g += yz(x + w / 2, y - 18 - bA * o, 'ARKA • ' + yanYazi(s, 'arka'), { b: 1, c: T, s: 10 });
    g += yz(x + w / 2, y + d + 46 + bO * o, 'ÖN • ' + yanYazi(s, 'on'), { b: 1, c: T, s: 10 });
    g += yz(x + w + 18 + bR * o, y + d / 2, 'SAĞ • ' + yanYazi(s, 'sag'), { b: 1, c: T, s: 10, r: 90 });
    g += yz(x - 12 - bL * o, y + d / 2, 'SOL • ' + yanYazi(s, 'sol'), { b: 1, c: T, s: 10, r: -90 });
  } else g += yz(x + w / 2, y + d + 46 + bO * o, 'ÖN', { b: 1, c: T, s: 10 });
  g += olcuY(x, x + w, y + d + 28 + bO * o, mm(k.W) + ' mm') + olcuD(x - 34 - bL * o, y, y + d, mm(k.D) + ' mm');
  return svg(W, y + d + 60 + bO * o, g, o, x, y + d);
}

// parçalı dolgu (doğrama, kapı, eğimli cam): gerçek cam ve kanat çokgenleri; kesik çizgi menteşe tarafını gösterir
function parcaCiz(L, X, Y) {
  let g = '';
  for (const c of L) {
    g += pg(c.p.map(([x, y]) => [X(x), Y(y)]));
    if (c.tip === 'sabit' || c.p.length !== 4) continue;
    const [a, b, , d] = c.p, men = c.sol ? a[0] : b[0], kol = c.sol ? b[0] : a[0], my = (a[1] + d[1]) / 2;
    g += ln(X(kol), Y(a[1]), X(men), Y(my), T, 0.8, 'stroke-dasharray="4 3"') + ln(X(kol), Y(d[1]), X(men), Y(my), T, 0.8, 'stroke-dasharray="4 3"');
  }
  return g;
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
        g += ln(a, y + h, c, y, T, 0.8, 'stroke-dasharray="4 3"') + (j + 1 < k ? ln(c, y, e, y + h, T, 0.8, 'stroke-dasharray="4 3"') : ''); // tek sayıda kanatta son çizgi taşmasın
      }
    }
    if (cb.cita) { // cam çıtaları: giyotinde paneller üst üste, diğerlerinde yan yana
      const ky = tip === 'giyotin' ? k : 1, kx = tip === 'giyotin' ? 1 : k, ph = h / ky, pw = aw / kx;
      for (let a = 0; a < ky; a++) for (let i = 1; i <= cb.cita.y; i++) { const yy = y + a * ph + (ph * i) / (cb.cita.y + 1); g += ln(ax, yy, ax + aw, yy, G, 1.1); }
      for (let a = 0; a < kx; a++) for (let i = 1; i <= cb.cita.d; i++) { const xx = ax + a * pw + (pw * i) / (cb.cita.d + 1); g += ln(xx, y, xx, y + h, G, 1.1); }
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
  if (b.cepheBilgi.on?.parca) g += parcaCiz(b.cepheBilgi.on.parca, (u) => x + w - u * o, (v) => y0 - v * o);
  else g += dolgu(s.cephe.on, x, yS + bh, w, s.h1 * o - bh, b.cepheBilgi.on);
  g += `<rect x="${n(x)}" y="${n(yS)}" width="${n(w)}" height="${n(bh)}" fill="${K}"/>`;
  const q = enAz(3, b.P * o);
  for (let i = 0; i <= b.aks.on; i++) {
    const cx = Math.min(x + w - q / 2, Math.max(x + q / 2, x + (w * i) / b.aks.on));
    g += `<rect x="${n(cx - q / 2)}" y="${n(yS)}" width="${n(q)}" height="${n(s.h1 * o)}" fill="${K}"/>`;
  }
  g += ln(x - 20, y0, x + w + 20, y0, K, 1.6);
  g += olcuD(x - 22, yS, y0, mm(s.h1)) + olcuY(x, x + w, y0 + 26, mm(s.en) + ' mm');
  if (tepe - s.h1 > 0.01) g += olcuD(x + w + 24, yT, y0, mm(tepe), 1.9);
  g += yz(x + w / 2, y0 + 44, `${b.aks.on ? `${b.aks.on} aks • ` : ''}${TUR[s.cephe.on]}`, { c: G, s: 10 });
  return svg(W, y0 + 54, g, o, x, y0);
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
    if (cb.parca) g += parcaCiz(cb.parca, (u) => (b.cepheBilgi.sag ? x + w - u * o : x + u * o), (v) => y0 - v * o);
    else g += dolgu(tip, x, yh, w, cb.H * o, cb);
  }
  g += `<polygon points="${[...kes.map((z) => [X(z), Y(z)]), ...[...kes].reverse().map((z) => [X(z), Y(z) + bh])].map((p) => p.map(n).join(',')).join(' ')}" fill="${K}"/>`;
  const q = enAz(3, b.P * o);
  g += `<rect x="${n(x)}" y="${n(Y(0))}" width="${n(q)}" height="${n(y0 - Y(0))}" fill="${K}"/>`;
  if (s.montaj === 'duvar') g += `<rect x="${n(x + w)}" y="${n(Math.max(2, Y(D) - 14))}" width="14" height="${n(y0 - Math.max(2, Y(D) - 14))}" fill="#d5d0c6" stroke="${K}"/>`;
  else g += `<rect x="${n(x + w - q)}" y="${n(Y(D))}" width="${n(q)}" height="${n(y0 - Y(D))}" fill="${K}"/>`;
  g += ln(x - 20, y0, x + w + 20, y0, K, 1.6);
  g += olcuD(x - 22, Y(0), y0, mm(s.h1)) + olcuY(x, x + w, y0 + 26, mm(D) + ' mm');
  if (tepe - s.h1 > 0.01) g += olcuD(x + w + 30, y0 - tepe * o, y0, mm(tepe), 1.9);
  g += yz(x + w / 2, y0 + 44, `Sol: ${TUR[s.cephe.sol]} • Sağ: ${TUR[s.cephe.sag]}`, { c: G, s: 10 });
  return svg(W, y0 + 54, g, o, x, y0);
}


// ---------- çok modüllü cepheler: her modül kendi yüksekliğinde (yüksek olan arkada, alçak önde) ----------
const sirala = (mods) => [...mods].filter((m) => !m.gizli).sort((a, c) => Math.max(c.h1, c.h2) - Math.max(a.h1, a.h2));
function onCok(s, b) {
  const mods = moduller(s), k = kapsam(s), W = 560, sol = 70, tepe = k.H, o = Math.min((W - 140) / k.W, 210 / tepe);
  const w = k.W * o, x = sol + (W - 140 - w) / 2, y0 = 26 + tepe * o, X = (wx) => x + (k.x1 - wx) * o, V = (h) => y0 - h * o, bh = b.BH * o, q = enAz(3, b.P * o);
  let g = '', zincir = new Set([0, k.W]);
  for (const m of sirala(mods)) {
    const xa = X(m.x + m.en), xb = X(m.x), hOn = catiH(m, 0, m.en / 2), hT = Math.max(m.h1, m.h2), dolu = doluTavan(m.ortu), onde = Math.abs(m.z - k.z0) < 0.02;
    zincir.add(n(m.x - k.x0)); zincir.add(n(m.x + m.en - k.x0));
    if (hT - hOn > 0.01) { g += pg([[xa, V(hOn)], [xb, V(hOn)], [xb, V(hT)], [xa, V(hT)]], dolu ? KOYU : C); const nr = Math.max(2, Math.ceil(m.en / 0.75)); for (let i = 1; i < nr; i++) g += ln(xa + ((xb - xa) * i) / nr, V(hOn), xa + ((xb - xa) * i) / nr, V(hT), G, 0.7); }
    const tip = m.cephe.on;
    const j = mods.indexOf(m), cb = b.moduller?.[j]?.cepheBilgi?.on;
    if (onde && cb?.parca) g += parcaCiz(cb.parca, (u) => xb - u * o, (v) => y0 - v * o);
    else if (onde && cb && tip !== 'bos' && tip !== 'duvar') g += dolgu(tip, xa, y0 - cb.H * o, xb - xa, cb.H * o, cb);
    else if (onde && tip !== 'bos' && tip !== 'duvar') { g += `<rect x="${n(xa)}" y="${n(V(hOn) + bh)}" width="${n(xb - xa)}" height="${n(y0 - V(hOn) - bh)}" fill="${tip.includes('zip') ? '#d8dde0' : C}" stroke="${K}" stroke-width="1"/>`; g += yz((xa + xb) / 2, (V(hOn) + y0) / 2 + 4, TUR[tip], { s: 8.5, c: G, b: 1 }); }
    else if (!onde) g += `<rect x="${n(xa)}" y="${n(V(hOn) + bh)}" width="${n(xb - xa)}" height="${n(y0 - V(hOn) - bh)}" fill="#f4f7f8" stroke="#b8c4c8" stroke-width="0.8" stroke-dasharray="3 3"/>`;
    g += `<rect x="${n(xa)}" y="${n(V(hOn))}" width="${n(xb - xa)}" height="${n(bh)}" fill="${K}"/>`;
    for (const px of [xa, xb - q]) g += `<rect x="${n(px)}" y="${n(V(hOn))}" width="${n(q)}" height="${n(y0 - V(hOn))}" fill="${K}"/>`;
    g += grup('OLCU', yz((xa + xb) / 2, V(hT) - 5, `M${m.i + 1} · ${mm(hT)}`, { s: 8.5, b: 1, c: T }));
  }
  g += ln(x - 20, y0, x + w + 20, y0, K, 1.6);
  const z = [...zincir].sort((a, c) => a - c);
  for (let i = 1; i < z.length; i++) if (z[i] - z[i - 1] > 0.05) g += olcuY(X(k.x0 + z[i]), X(k.x0 + z[i - 1]), y0 + 18, mm(z[i] - z[i - 1]));
  g += olcuY(x, x + w, y0 + 40, mm(k.W) + ' mm') + olcuD(x - 22, V(tepe), y0, mm(tepe));
  return svg(W, y0 + 52, g, o, x, y0);
}
function yanCok(s, b) {
  const mods = moduller(s), k = kapsam(s), W = 560, sol = 70, tepe = k.H, o = Math.min((W - 140) / k.D, 210 / tepe);
  const w = k.D * o, x = sol + (W - 140 - w) / 2, y0 = 26 + tepe * o, X = (wz) => x + (wz - k.z0) * o, V = (h) => y0 - h * o, bh = b.BH * o, q = enAz(3, b.P * o);
  let g = '';
  for (const m of sirala(mods)) {
    const kes = m.cati === 'besik' ? [0, m.derinlik / 2, m.derinlik] : [0, m.derinlik], P = kes.map((zz) => [X(m.z + zz), V(catiH(m, zz, m.en / 2))]), dolu = doluTavan(m.ortu), tT = Math.max(2, 0.04 * o);
    g += `<polygon points="${[...P, ...[...P].reverse().map(([a, c]) => [a, c - tT])].map((p) => p.map(n).join(',')).join(' ')}" fill="${dolu ? KOYU : C}" stroke="${K}" stroke-width="0.8"/>`;
    g += `<polygon points="${[...P, ...[...P].reverse().map(([a, c]) => [a, c + bh])].map((p) => p.map(n).join(',')).join(' ')}" fill="${K}"/>`;
    const arkaDuvar = m.cephe.arka === 'duvar' || (m.i === 0 && s.montaj === 'duvar');
    g += `<rect x="${n(P[0][0])}" y="${n(P[0][1])}" width="${n(q)}" height="${n(y0 - P[0][1])}" fill="${K}"/>`;
    const son = P[P.length - 1];
    if (arkaDuvar) g += `<rect x="${n(son[0])}" y="${n(Math.max(2, son[1] - 14))}" width="12" height="${n(y0 - Math.max(2, son[1] - 14))}" fill="#d5d0c6" stroke="${K}"/>`;
    else g += `<rect x="${n(son[0] - q)}" y="${n(son[1])}" width="${n(q)}" height="${n(y0 - son[1])}" fill="${K}"/>`;
    const hT = Math.max(m.h1, m.h2), hA = Math.min(m.h1, m.h2);
    g += grup('OLCU', yz(X(m.z + m.derinlik * 0.5), V(catiH(m, m.derinlik * 0.5, m.en / 2)) - tT - 5, `M${m.i + 1} · ${hA !== hT ? `${mm(hA)} / ${mm(hT)}` : mm(hT)}`, { s: 8.5, b: 1, c: T }));
  }
  g += ln(x - 20, y0, x + w + 20, y0, K, 1.6) + olcuY(x, x + w, y0 + 26, mm(k.D) + ' mm') + olcuD(x - 22, V(tepe), y0, mm(tepe));
  g += yz(x + w / 2, y0 + 44, 'Her modül kendi yüksekliğinde · yüksek modül arkada', { c: G, s: 9.5 });
  return svg(W, y0 + 54, g, o, x, y0);
}

// ---------- A-A kesiti: dikme, kiriş, tavan örtüsü, oluk, taban; profil ölçüleri ----------
const ORTU_AD = { lamel: 'Döner alüminyum lamel', camSurme: 'Açılır temperli lamine cam', camSabit: 'Sabit temperli lamine cam', panel: 'Sandviç panel', kompozit: 'Kompozit panel', kumas: 'Kumaş örtü', tente: 'Kasetli mafsallı tente' };
function kesit(s, b) {
  const W = 560, D = s.derinlik, tepe = Math.max(s.h1, s.h2), o = Math.min((W - 270) / D, 230 / tepe), x = 150, y0 = 30 + tepe * o;
  const X = (z) => x + z * o, Y = (z) => y0 - catiH(s, z, s.en / 2) * o, P = Math.max(5, b.P * o), bh = Math.max(5, b.BH * o), kes = s.cati === 'besik' ? [0, D / 2, D] : [0, D];
  let g = '';
  // zemin + taban betonu
  g += `<rect x="${n(x - 40)}" y="${n(y0)}" width="${n(D * o + 80)}" height="14" fill="#ece8e0" stroke="${K}" stroke-width="0.8"/>`;
  for (let i = x - 36; i < x + D * o + 36; i += 10) g += ln(i, y0 + 14, i + 8, y0 + 2, G, 0.5);
  // taban plakaları ve ankraj
  const plaka = (cx) => `<rect x="${n(cx - P * 0.9)}" y="${n(y0 - 3)}" width="${n(P * 1.8)}" height="3" fill="${K}"/>` + ln(cx - P * 0.55, y0, cx - P * 0.55, y0 + 11, K, 1) + ln(cx + P * 0.55, y0, cx + P * 0.55, y0 + 11, K, 1);
  // dikmeler (iç boşluklu kesit)
  const dikme = (z0) => `<rect x="${n(X(z0))}" y="${n(Y(z0) + bh)}" width="${n(P)}" height="${n(y0 - Y(z0) - bh)}" fill="#fff" stroke="${K}" stroke-width="1.2"/>` + ln(X(z0) + P * 0.2, Y(z0) + bh, X(z0) + P * 0.2, y0, G, 0.5) + ln(X(z0) + P * 0.8, Y(z0) + bh, X(z0) + P * 0.8, y0, G, 0.5) + plaka(X(z0) + P / 2);
  g += dikme(0);
  if (s.montaj === 'duvar') { const yd = Math.max(4, Y(D) - 30); g += `<rect x="${n(X(D))}" y="${n(yd)}" width="22" height="${n(y0 - yd)}" fill="#d5d0c6" stroke="${K}"/>`; for (let i = yd + 6; i < y0 - 4; i += 10) g += ln(X(D), i + 8, X(D) + 22, i, G, 0.5); g += `<rect x="${n(X(D) - 6)}" y="${n(Y(D))}" width="6" height="${n(bh)}" fill="${G}"/>`; }
  else g += dikme(D - b.P);
  // kiriş (eğimli) ve örtü
  const ust = kes.map((z) => [X(z), Y(z)]), alt = [...ust].reverse().map(([a, c]) => [a, c + bh]);
  g += `<polygon points="${[...ust, ...alt].map((p) => p.map(n).join(',')).join(' ')}" fill="#fff" stroke="${K}" stroke-width="1.3"/>`;
  g += `<polyline points="${ust.map(([a, c]) => `${n(a)},${n(c + bh * 0.5)}`).join(' ')}" fill="none" stroke="${G}" stroke-width="0.6" stroke-dasharray="3 2"/>`;
  if (s.ortu === 'lamel') { const nl = Math.max(4, Math.round((D - 0.4) / 0.23)); for (let i = 0; i < nl; i++) { const z = 0.2 + ((D - 0.4) * (i + 0.5)) / nl, cx = X(z), cy = Y(z) + bh * 0.35, lw = 0.27 * o * 0.5; g += `<rect x="${n(cx - lw)}" y="${n(cy - 1.6)}" width="${n(lw * 2)}" height="3.2" fill="${C}" stroke="${K}" stroke-width="0.7" transform="rotate(-8 ${n(cx)} ${n(cy)})"/>`; } }
  else { const t = doluTavan(s.ortu) ? Math.max(3, 0.06 * o) : 3, f = doluTavan(s.ortu) ? KOYU : C; g += `<polygon points="${[...ust.map(([a, c]) => [a - 4, c]), ...[...ust].reverse().map(([a, c]) => [a - 4, c - t])].map((p) => p.map(n).join(',')).join(' ')}" fill="${f}" stroke="${K}" stroke-width="0.9"/>`; }
  // oluk (ön)
  const ox = X(0) - 10, oy = Y(0) + bh * 0.2; g += `<path d="M${n(ox)} ${n(oy)} v${n(bh * 0.6)} h10" fill="none" stroke="${K}" stroke-width="1.6"/>`;
  // etiketler
  const et = (px, py, tx, ty, t) => ln(px, py, tx, ty, T, 0.8) + `<circle cx="${n(px)}" cy="${n(py)}" r="1.8" fill="${T}"/>` + yz(tx + (tx > px ? 3 : -3), ty + 3, t, { s: 8.5, c: K, a: tx > px ? 'start' : 'end', b: 1 });
  const zm = D * 0.55;
  g += et(X(zm), Y(zm) - 2, X(zm) + 40, Y(zm) - 34, `${ORTU_AD[s.ortu] || 'Tavan örtüsü'}`);
  g += et(X(D * 0.3), Y(D * 0.3) + bh * 0.6, X(D * 0.3) + 50, Y(D * 0.3) + bh + 34, `Taşıyıcı kiriş · h ${mm(b.BH)} mm`);
  g += et(X(0) + P / 2, (Y(0) + y0) * 0.45, X(0) + P + 34, (Y(0) + y0) * 0.45, `Dikme ${mm(b.P)}×${mm(b.P)} mm`);
  g += et(ox, oy + bh * 0.4, ox - 28, oy - 14, 'Oluk + iç iniş');
  g += et(X(0) + P / 2, y0 + 6, X(0) + P + 40, y0 + 22, 'Taban plakası + ankraj');
  // ölçüler
  g += olcuY(X(0), X(D), y0 + 46, mm(D) + ' mm') + olcuD(X(0) - 18, Y(0), y0, mm(catiH(s, 0, s.en / 2)));
  if (tepe - s.h1 > 0.01) { g += olcuD(X(D) + 40, y0 - tepe * o, y0, mm(tepe), 1.9); const run = s.cati === 'besik' ? D / 2 : D, f = tepe - s.h1; g += yz(X(D / 2), Y(D / 2) - 44, `Eğim %${(f / run * 100).toFixed(1).replace('.', ',')} · ${((Math.atan(f / run) * 180) / Math.PI).toFixed(1).replace('.', ',')}°`, { s: 9.5, b: 1, c: T }); }
  g += yz(W / 2, y0 + 66, 'A-A KESİTİ · ölçüler mm · profil ölçüleri sistem kataloğundan', { s: 9.5, c: G });
  return svg(W, y0 + 76, g, o, x, y0);
}

const YUZ_AD = { on: 'Ön', arka: 'Arka', sol: 'Sol', sag: 'Sağ', pah: 'Açılı köşe' };
const CATI_AD = { duz: 'Düz', tek: 'Tek eğimli', besik: 'Beşik (çift eğim)', kose: 'Köşe (kırma)' };
const KAPI_AD = { oto: 'otomatik kanat', tek: 'tek kanat', cift: 'çift kanat' };
/** Çizimlerin altına konan teknik detay satırları: [başlık, değer]. Sayılar modelle aynı kaynaktan. */
export function teknikDetay(s, b) {
  const mods = moduller(s).filter((m) => !m.gizli), R = [], cok = mods.length > 1;
  if (yalnizMi(s)) return R;
  let alan = 0;
  mods.forEach((m, j) => {
    const ad = cok ? `M${m.i + 1}` : 'Modül', mb = b.moduller?.[j], D = m.derinlik, hA = Math.min(m.h1, m.h2), hT = Math.max(m.h1, m.h2);
    const run = m.cati === 'besik' ? D / 2 : D, f = m.cati === 'duz' ? 0 : hT - hA; alan += m.en * D;
    R.push([`${ad} · ölçü`, `${mm(m.en)} × ${mm(D)} mm · ${(m.en * D).toFixed(2).replace('.', ',')} m²`]);
    R.push([`${ad} · tavan`, `${ORTU_AD[m.ortu] || m.ortu} · ${CATI_AD[m.cati] || m.cati}`]);
    R.push([`${ad} · yükseklik`, f > 0.005 ? `${mm(hA)} / ${mm(hT)} mm · eğim %${((f / run) * 100).toFixed(1).replace('.', ',')} (${((Math.atan(f / run) * 180) / Math.PI).toFixed(1).replace('.', ',')}°)` : `${mm(hT)} mm`]);
    const lm = mb?.lamel;
    if (m.ortu === 'lamel' && lm) { const adim = lm.nl > 1 ? (D - 0.681) / (lm.nl - 1) : 0; R.push([`${ad} · lamel`, `${lm.nl * lm.nb} adet (${lm.nb} göz × ${lm.nl}) · 270 mm lamel · adım ${mm(adim)} mm · boy ${mm(m.en / lm.nb - 0.3)} mm`]); }
    else if (['camSurme', 'camSabit'].includes(m.ortu) && m.cati !== 'kose') { const nr = Math.max(2, Math.ceil(m.en / 0.75)); R.push([`${ad} · tavan camı`, `Temperli lamine · ${nr * (m.cati === 'besik' ? 2 : 1) * (m.ortu === 'camSurme' ? 3 : 1)} adet · ${nr} sıra, ara ${mm(m.en / nr)} mm`]); }
    else if (doluTavan(m.ortu)) { const nd = Math.max(1, Math.round(m.en / (m.ortu === 'kompozit' ? 1.25 : 1))); R.push([`${ad} · panel`, `${nd} adet · ${mm(m.en / nd)} × ${mm(Math.hypot(run, f) * (m.cati === 'besik' ? 2 : 1))} mm`]); }
    if (m.tavanZip) R.push([`${ad} · tavan zip`, `${mm(m.en)} × ${mm(D)} mm, motorlu`]);
    for (const y of ['on', 'arka', 'sol', 'sag']) {
      const tip = m.cephe?.[y] || 'bos'; if (tip === 'bos') continue;
      const cb = mb?.cepheBilgi?.[y], L = y === 'on' || y === 'arka' ? m.en : D, kp = m.kapi?.[y];
      const ek = [cb?.H ? `${mm(L)} × ${mm(cb.H)} mm` : `${mm(L)} mm`, cb?.aks ? `${cb.aks} aks` : '', cb?.kanat && !['duvar', 'sabit'].includes(tip) ? `${cb.kanat} kanat` : '', kp ? `${KAPI_AD[kp.kanat] || ''}, menteşe ${kp.yon === 'sag' ? 'sağ' : 'sol'}, ${kp.acilis === 'dis' ? 'dışa' : 'içe'} açılır, kapı ${mm(kp.h)} mm` : ''].filter(Boolean).join(' · ');
      R.push([`${ad} · ${YUZ_AD[y]} cephe`, `${TUR[tip]} · ${ek}`]);
    }
  });
  if (cok) R.push(['Toplam alan', `${alan.toFixed(2).replace('.', ',')} m² · ${mods.length} modül`]);
  const dk = b.dikmeler || [], on = b.aks?.on;
  if (s.ortu === 'tente') { const kol = Math.max(2, Math.ceil(s.en / 3.5) + (s.en > 6 ? 1 : 0)); R.push(['Mafsallı kol', `${kol} adet · açılım ${mm(s.derinlik)} mm · duvar konsollu kaset`]); return R; }
  R.push(['Dikme', `${dk.length} adet · ${mm(b.P)}×${mm(b.P)} mm${on ? ` · ön aks aralığı ≈ ${mm(s.en / on)} mm` : ''}`]);
  R.push(['Kiriş', `yükseklik ${mm(b.BH)} mm`]);
  for (const u of b.ustDolgu || []) R.push([`Üçgen dolgu · M${u.i + 1} ${YUZ_AD[u.yuz]}`, `${u.tip === 'cam' ? 'Sabit temperli cam' : 'Kompozit'} · ${u.profil === 'aldox' ? 'Aldox' : 'C60'} kasa · ${mm(u.L)} mm, en yüksek ${mm(u.hMax)} mm · ${u.alan.toFixed(2).replace('.', ',')} m²`]);
  if (b.isik?.spot) R.push(['Parmak spot', `${b.isik.spot} adet${s.dimmer ? ` · dimmer %${Math.round(s.dimmer * 100)}` : ' · dimmerli'}`]);
  if (b.isik?.metre) R.push(['LED şerit', `${b.isik.metre.toFixed(1).replace('.', ',')} m`]);
  return R;
}

// yalnız duvar tasarımının planı: duvarlar, boşluklar ve duvar numaraları
function planDuvar(s, b) {
  const k = kapsam(s), W = 560, pay = 70, o = Math.min((W - 2 * pay) / Math.max(k.W, 0.5), 300 / Math.max(k.D, 0.5)), w = k.W * o, d = k.D * o, x = (W - w) / 2, y = 68;
  const X = (v) => x + (k.x1 - v) * o, Y = (v) => y + (k.z1 - v) * o, cx = (k.x0 + k.x1) / 2, cz = (k.z0 + k.z1) / 2;
  let g = '';
  s.duvarlar.forEach((v, i) => {
    const L = Math.hypot(v.x2 - v.x1, v.z2 - v.z1) || 1, ux = (v.x2 - v.x1) / L, uz = (v.z2 - v.z1) / L, t = v.k / 2;
    const P = (u, n_) => [v.x1 + ux * u + uz * n_, v.z1 + uz * u - ux * n_], S = (u, n_) => { const [a, c] = P(u, n_); return [X(a), Y(c)]; };
    const B = [...(v.bosluk || [])].sort((a, c) => a.u - c.u); const [e0, e1] = duvarUc(s, v); let bas = -e0;
    const dolu = (a, c) => { if (c - a > 0.005) g += pg([S(a, t), S(c, t), S(c, -t), S(a, -t)], '#d5d0c6'); };
    for (const q of B) {
      dolu(bas, q.u); bas = Math.max(bas, q.u + q.en);
      for (const n_ of [t, -t]) g += ln(...S(q.u, n_), ...S(q.u + q.en, n_), G, 0.7); // eşik / denizlik
      if (q.dolgu === 'kavis') { for (const L_ of kavisIz(P(q.u, 0), P(q.u + q.en, 0), [uz, -ux], Math.max(1, Math.ceil(q.en / s.maxAks - 1e-6)), s.kavis)) for (let j = 1; j < L_.length; j++) g += ln(X(L_[j - 1][0]), Y(L_[j - 1][1]), X(L_[j][0]), Y(L_[j][1]), K, 2.4); }
      else if (q.dolgu !== 'bos') g += ln(...S(q.u, 0), ...S(q.u + q.en, 0), q.dolgu === 'zip' ? '#9aa6ad' : K, 2.4);
    }
    dolu(bas, L + e1);
    let yon = uz * ((v.x1 + v.x2) / 2 - cx) - ux * ((v.z1 + v.z2) / 2 - cz); yon = Math.abs(yon) < 0.01 ? (ux >= 0 ? 1 : -1) : Math.sign(yon); // ölçü dış tarafta
    const u_ = (px, n_) => { const [a, c] = S(px, yon * t); return [a - uz * yon * n_, c + ux * yon * n_]; }, a = u_(0, 22), c = u_(L, 22), e = u_(L / 2, 22);
    let aci = (Math.atan2(c[1] - a[1], c[0] - a[0]) * 180) / Math.PI; if (aci > 89.5) aci -= 180; if (aci < -90.5) aci += 180;
    const r = (aci * Math.PI) / 180;
    g += grup('OLCU', ok(...e, ...a, G) + ok(...e, ...c, G) + yz(e[0] + 5 * Math.sin(r), e[1] - 5 * Math.cos(r), mm(L), { b: 1, c: G, r: Math.round(aci) }));
    const m_ = u_(L / 2, 53); g += `<circle cx="${n(m_[0])}" cy="${n(m_[1])}" r="9" fill="#fff" stroke="${T}" stroke-width="1.2"/>` + yz(m_[0], m_[1] + 3.6, String(i + 1), { s: 10, b: 1, c: T });
  });
  g += yz(W / 2, y + d + 80, 'ÖN', { b: 1, c: T, s: 10 });
  return svg(W, y + d + 90, g, o, x, y + d);
}
// yalnız duvar: kalınlık ve yükseklik kesiti (aynı ölçüdeki duvarlar bir kez)
function duvarKesit(liste, bosta = false) {
  const g_ = new Map(); for (let d of liste) { if (bosta) d = { ...d, k: 0.1 }; const a = `${mm(d.k)}x${mm(d.duv)}`; if (g_.has(a)) g_.get(a).no.push(d.ad.slice(6)); else g_.set(a, { ...d, no: [d.ad.slice(6)] }); }
  const L = [...g_.values()].slice(0, 4), W = 560, ara = (W - 60) / L.length, o = 210 / Math.max(...L.map((d) => d.duv)), y0 = 230;
  let g = '';
  L.forEach((d, i) => {
    const x = 30 + ara * (i + 0.5) - (d.k * o) / 2, w = d.k * o, h = d.duv * o;
    g += `<rect x="${n(x)}" y="${n(y0 - h)}" width="${n(w)}" height="${n(h)}" fill="${bosta ? C : '#d5d0c6'}" stroke="${K}" stroke-width="1.3"/>` + olcuD(x - 20, y0 - h, y0, mm(d.duv)) + grup('OLCU', yz(x + w / 2, y0 + 18, mm(d.k), { b: 1, c: G }));
    if (!bosta) g += yz(x + w / 2, y0 + 36, `Duvar ${d.no.join('+')}`, { c: G, s: 10, b: 1 });
  });
  return svg(W, y0 + 48, g + ln(20, y0, W - 20, y0, K, 1.6), o, 30 + ara / 2 - (L[0].k * o) / 2, y0);
}

// boşluklu duvarların önden görünüşü: ölçü zinciri, yerden yükseklik, içindeki ürün. hep: yalnız duvar tasarımında bütün duvarlar, üçerli sıralar
function duvarGorunus(b, hep, bosta = false) {
  const duv = hep || [...new Set(b.bosluklar.map((x) => x.ad))].map((ad) => { const L = b.bosluklar.filter((x) => x.ad === ad); return { ...L[0], ad, L }; });
  const sira = []; for (let i = 0; i < duv.length; i += hep ? 3 : 99) sira.push(duv.slice(i, i + (hep ? 3 : 99)));
  const ara = 1.2, boyu = (S) => S.reduce((t, d) => t + d.boy, 0) + ara * (S.length - 1), top = Math.max(...sira.map(boyu)), yuk = Math.max(...duv.map((d) => d.duv));
  const W = 560, sol = 70, o = Math.min((W - 140) / top, 200 / yuk), x0 = sol + (W - 140 - top * o) / 2, ilk = 20 + yuk * o; let y0 = ilk;
  let g = '', no = 0; const liste = [];
  sira.forEach((S, si) => { let kay = x0; if (si) y0 += 60 + yuk * o;
  for (const { L, boy, duv: H, solda0, ad } of S) {
    const bx = kay, X = (u) => (solda0 ? bx + u * o : bx + (boy - u) * o), Y = (v) => y0 - v * o;
    g += `<rect x="${n(bx)}" y="${n(Y(H))}" width="${n(boy * o)}" height="${n(H * o)}" fill="#d5d0c6" stroke="${K}" stroke-width="1.3"/>`;
    const uc = new Set([0, boy]);
    for (const x of L) {
      const { u, en, alt, h, h2 = h } = x.b; uc.add(u); uc.add(u + en);
      const yay = x.b.kemer ? Array.from({ length: 25 }, (_, i) => { const a = (en / 2) * (1 + Math.cos((Math.PI * i) / 24)); return [X(u + a), Y(ustYuk(x.b, a))]; }) : [[X(u + en), Y(alt + h2)], [X(u), Y(alt + h)]];
      g += pg([[X(u), Y(alt)], [X(u + en), Y(alt)], ...yay], '#fff');
      if (x.parca.length) g += parcaCiz(x.parca, (a) => X(u + 0.005 + a), (v) => Y(alt + v));
      else if (x.dolgu !== 'bos') g += dolgu(x.dolgu, Math.min(X(u), X(u + en)), Y(alt + x.H), en * o, x.H * o, x);
      if (x.ust) g += parcaCiz(x.ust, (a) => X(u + 0.005 + a), (v) => Y(alt + v));
      const orta = X(u + en / 2); no++;
      const oy = Y(alt + Math.max(0.3, Math.min(h, h2)) / 2), sl = solda0 ? u : boy - u - en;
      g += `<rect x="${n(orta - 8)}" y="${n(oy - 8)}" width="16" height="16" rx="8" fill="#fff" stroke="${K}" stroke-width="1"/>` + yz(orta, oy + 3.4, String(no), { s: 10, b: 1 });
      liste.push([bosta ? `${no} • ${TUR_[x.dolgu]}` : `${no} • ${ad} • ${TUR_[x.dolgu]}`, `${mm(en)} × ${h2 !== h ? `${mm(solda0 ? h : h2)} / ${mm(solda0 ? h2 : h)}` : mm(h)}${x.b.kemer ? ` • kemer ${mm(x.b.kemer)}` : ''} • soldan ${mm(sl)}${alt > 0.02 ? ` • yerden ${mm(alt)}` : ''}`]);
    }
    const us = [...uc].sort((p, q) => p - q);
    for (let i = 1; i < us.length; i++) if (us[i] - us[i - 1] > 0.02) { const a = X(us[i - 1]), c = X(us[i]), p = Math.min(a, c), q = Math.max(a, c); g += grup('OLCU', ln(p, y0 + 8, p, y0 + 18, G, 0.8) + ln(q, y0 + 8, q, y0 + 18, G, 0.8) + ln(p, y0 + 13, q, y0 + 13, G, 0.8) + (q - p > 22 ? yz((p + q) / 2, y0 + 27, mm(us[i] - us[i - 1]), { s: 8.5, c: G }) : '')); }
    g += yz(bx + (boy * o) / 2, y0 + 44, bosta ? `${mm(boy)} × ${mm(H)}` : hep ? `${ad} • ${mm(H)}` : ad, { c: G, s: 10, b: 1 });
    kay += (boy + ara) * o;
  }
  g += ln(x0 - 16, y0, x0 + boyu(S) * o + 16, y0, K, 1.6) + olcuD(x0 - 22, y0 - S[0].duv * o, y0, mm(S[0].duv)); });
  liste.forEach(([a, b], i) => { g += yz(20, y0 + 70 + i * 15, a, { s: 10, a: 'start', b: 1 }) + yz(W - 20, y0 + 70 + i * 15, b, { s: 10, a: 'end', c: G }); });
  return svg(W, y0 + 66 + liste.length * 15, g, o, x0, ilk);
}

export function teknikCizimler(s, b, gercek = false) {
  hassas = gercek;
  try { if (yalnizMi(s)) { const L = duvarListe(s, b); return { plan: planDuvar(s, b), on: duvarGorunus(b, L, bostaMi(s)), yan: duvarKesit(L, bostaMi(s)) }; } const cok = moduller(s).filter((m) => !m.gizli).length > 1; return { plan: plan(s, b), on: cok ? onCok(s, b) : onGorunus(s, b), yan: cok ? yanCok(s, b) : yanGorunus(s, b), kesit: kesit(s, b), ...(b.bosluklar?.length ? { duvar: duvarGorunus(b) } : {}) }; } finally { hassas = false; }
}

export const NOT_METNI = 'Ön tasarım çizimidir, imalat çizimi değildir. Ölçü, kesit, ankraj ve cam seçimi yerinde ölçü ve statik kontrol sonrası kesinleşir.';

export function teknikFoy({ spec: s, baslik, satir, svg: c, gorsel, render, acilar = [], firma, logo, tarih, detay = [] }) {
  // toplu proje paftası: A4 yatay; solda görsel + plan + iki cephe, sağda teknik bilgi ve antet.
  // Yerinde görünüm ve açı görselleri varsa ikinci paftada 2×2 toplanır (sayfa sayısı en çok 2).
  const tablo = satir.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  const dTablo = detay.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  const G4 = [c.kesit && { ad: 'A-A KESİTİ', svg: c.kesit }, c.duvar && { ad: 'DUVAR BOŞLUKLARI', svg: c.duvar }, render && { ad: 'YERİNDE GÖRÜNÜM', src: render }, ...acilar.map((a) => ({ ad: String(a.ad || 'Görünüm').toLocaleUpperCase('tr'), src: a.src }))].filter(Boolean).slice(0, 4);
  const n = G4.length ? 2 : 1, proje = s.ad || baslik;
  const antet = (i) => `<table class="ant"><tr><td colspan="2" class="af">${logo ? `<img src="${esc(logo)}">` : ''}<b translate="no">${esc(firma || '')}</b></td></tr>
    <tr><th>PROJE</th><td${s.ad ? ' translate="no"' : ''}>${esc(proje)}</td></tr>${s.musteri ? `<tr><th>MÜŞTERİ</th><td translate="no">${esc(s.musteri)}</td></tr>` : ''}
    <tr><th>ÖLÇÜ</th><td>${esc(satir[0]?.[1] || '')}</td></tr><tr><th>TARİH</th><td>${esc(tarih)}</td></tr>
    <tr><th>ÖLÇEK</th><td>Ölçeksiz · ölçüler mm</td></tr><tr><th>PAFTA</th><td class="no">3B-${String(i).padStart(2, '0')} · ${i}/${n}</td></tr>
    <tr><td colspan="2" class="uy">ÖN TASARIM · İMALAT ÇİZİMİ DEĞİLDİR</td></tr></table>`;
  const hucre = (no, ad, ic) => `<section><h2><i>${no}</i>${ad}</h2><div class="c">${ic}</div></section>`;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(proje + ' teknik çizim')}</title><style>
  @page{size:A4 landscape;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{margin:0;font-family:Helvetica,Arial,sans-serif;color:${K};background:#fff}
  .s{width:297mm;height:209mm;padding:6mm;page-break-after:always;overflow:hidden}.s:last-child{page-break-after:auto}
  .cer{height:100%;border:.5mm solid ${K};display:grid;grid-template-columns:1fr 74mm}
  .sol{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;border-right:.5mm solid ${K}}
  section{border-right:.2mm solid #b8c4c8;border-bottom:.2mm solid #b8c4c8;padding:2.5mm 3mm;display:flex;flex-direction:column;min-height:0}
  section:nth-child(2n){border-right:0}section:nth-child(n+3){border-bottom:0}
  h2{font-size:8pt;letter-spacing:.06em;margin:0 0 1.5mm;display:flex;gap:2mm;align-items:center}h2 i{font-style:normal;background:${K};color:#fff;border-radius:50%;width:5mm;height:5mm;display:grid;place-items:center;font-size:6.5pt}
  .c{flex:1;min-height:0;display:flex;justify-content:center;align-items:center}.c svg{width:100%;height:100%}.c img{max-width:100%;max-height:100%;object-fit:contain}
  .sag{display:flex;flex-direction:column;min-height:0}
  .bilgi{flex:1;min-height:0;overflow:hidden;padding:3mm}.bilgi h2{border-bottom:.2mm solid #b8c4c8;padding-bottom:1.2mm}
  .bilgi table{width:100%;border-collapse:collapse;font-size:6.8pt}.bilgi th,.bilgi td{text-align:left;padding:.9mm 1.2mm;vertical-align:top}.bilgi th{width:36%;font-weight:700}.bilgi tr:nth-child(odd){background:#eff4f5}
  .bilgi .dt{font-size:6.1pt}.bilgi .dt th{width:34%}.bilgi .dt td,.bilgi .dt th{padding:.6mm 1mm}
  .not{font-size:6pt;color:${G};margin-top:2mm;line-height:1.35}
  .ant{width:100%;border-collapse:collapse;font-size:7pt;border-top:.5mm solid ${K}}.ant th,.ant td{border-bottom:.2mm solid #b8c4c8;padding:1.3mm 2mm;text-align:left;vertical-align:top}.ant th{width:24mm;font-size:6.3pt;letter-spacing:.05em;color:${G}}
  .ant .af{padding:2.5mm 2mm;font-size:10.5pt}.ant .af img{max-height:9mm;max-width:40mm;display:block;margin-bottom:1.5mm}.ant .no{font-size:10pt;font-weight:800}
  .ant .uy{background:${K};color:#fff;text-align:center;font-weight:800;font-size:6.3pt;letter-spacing:.08em;border:0}
  </style></head><body>
  <div class="s"><div class="cer"><div class="sol">${hucre(1, '3B TASARIM', gorsel ? `<img src="${gorsel}">` : '')}${hucre(2, 'KAT PLANI', c.plan)}${hucre(3, yalnizMi(s) && !bostaMi(s) ? 'DUVAR GÖRÜNÜŞÜ' : 'ÖN CEPHE', c.on)}${hucre(4, bostaMi(s) ? 'PROFİL KESİTİ' : yalnizMi(s) ? 'DUVAR KESİTİ' : 'YAN CEPHE', c.yan)}</div>
    <div class="sag"><div class="bilgi"><h2>TEKNİK BİLGİLER</h2><table>${tablo}</table><div class="not">${esc(NOT_METNI)}</div></div>${antet(1)}</div></div></div>
  ${G4.length ? `<div class="s"><div class="cer"><div class="sol">${G4.map((g, i) => hucre(i + 5, g.ad, g.svg || `<img src="${g.src}">`).replace('<section>', G4.length === 1 ? '<section style="grid-column:1/-1;grid-row:1/-1;border:0">' : G4.length === 2 ? `<section style="grid-column:1/-1;border-right:0${i ? ';border-bottom:0' : ''}">` : G4.length === 3 && i === 2 ? '<section style="grid-column:1/-1;border-bottom:0">' : '<section>')).join('')}${G4.length === 4 ? '' : ''}</div>
    <div class="sag"><div class="bilgi">${dTablo ? `<h2>TEKNİK DETAY</h2><table class="dt">${dTablo}</table>` : '<h2>GÖRSELLER</h2>'}<div class="not">Tavan camları temperli lamine camdır. Görseller temsilidir; renk ve doku ekran ve baskıya göre farklı görünebilir.</div></div>${antet(2)}</div></div></div>` : ''}
  </body></html>`;
}
