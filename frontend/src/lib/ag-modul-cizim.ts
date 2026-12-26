// ============================================================================
// Albert Genau bioklimatik (BIOFLEX) teknik çizimi: plan + ön görünüş + yan
// kesit, ölçü zincirleri ve teknik detay tablosu. Ekran (web) ve teklif PDF'i
// aynı SVG'yi kullanır. Bölünme (modül / lamel sayısı) backend'den gelir;
// burada yalnız çizilir. Profil ölçüleri Albert Genau kataloğundaki BIOFLEX
// kesitleridir (değiştirilmez, yalnız yazılır).
// ============================================================================

export type AgModulModeli = {
  kind: 'modul';
  moduller: { sira: number; genislikMm: number; derinlikMm: number; lamelSayisi: number }[];
  modulSayisi: number;
  lamelSayisiToplam: number;
  lamelSayisiModul: number;
  genislikMm: number;
  derinlikMm: number;
  derinlikGirilenMm?: number;
  derinlikSnapMm?: number;
  toplamAlanM2: number;
  uyarilar: string[];
};
export type AgModulEk = { yukseklikMm?: number | null; ayak?: number | null; renk?: string | null; montaj?: 'serbest' | 'duvar' | null };

/** BIOFLEX profil ölçüleri, mm (Albert Genau kesitleri). */
export const BIOFLEX_PROFIL = { dikme: 160, kirisH: 227, kirisB: 59, lamelB: 270, lamelH: 46, oluk: '178 × 106' };

const K = '#0f172a';
const S = '#64748b';
const V = '#0e7490';
const CAM = '#eef3f6';
const n = (v: number) => Math.round(v * 100) / 100;
const mm = (v: number) => Math.round(v).toLocaleString('tr-TR');
const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ln = (x1: number, y1: number, x2: number, y2: number, c = K, w = 1, ek = '') =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${c}" stroke-width="${w}" ${ek}/>`;
const yz = (x: number, y: number, t: string, o: { s?: number; b?: boolean; c?: string; a?: string; r?: number } = {}) =>
  `<text x="${n(x)}" y="${n(y)}" font-family="Helvetica,Arial,sans-serif" font-size="${o.s || 12}" font-weight="${o.b ? 700 : 400}" fill="${o.c || K}" text-anchor="${o.a || 'middle'}"${
    o.r ? ` transform="rotate(${o.r} ${n(x)} ${n(y)})"` : ''
  }>${esc(t)}</text>`;
const rect = (x: number, y: number, w: number, h: number, f = 'none', c = K, sw = 1.2) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${f}" stroke="${c}" stroke-width="${sw}"/>`;
function ok(x1: number, y1: number, x2: number, y2: number) {
  // mimari ölçü işareti: eğik çentik
  return ln(x1, y1, x2, y2, S, 0.9) + ln(x1 - 4, y1 + 4, x1 + 4, y1 - 4, S, 1.3) + ln(x2 - 4, y2 + 4, x2 + 4, y2 - 4, S, 1.3);
}
const olcuY = (x1: number, x2: number, y: number, t: string, uzat = 0) =>
  ok(x1, y, x2, y) + (uzat ? ln(x1, y - uzat, x1, y + 4, S, 0.6) + ln(x2, y - uzat, x2, y + 4, S, 0.6) : '') + yz((x1 + x2) / 2, y - 5, t, { s: 11, b: true, c: S });
const olcuD = (x: number, y1: number, y2: number, t: string, uzat = 0) =>
  ok(x, y1, x, y2) + (uzat ? ln(x - 4, y1, x + uzat, y1, S, 0.6) + ln(x - 4, y2, x + uzat, y2, S, 0.6) : '') + yz(x - 6, (y1 + y2) / 2, t, { s: 11, b: true, c: S, r: -90 });
const baslik = (x: number, y: number, t: string, alt: string) =>
  `<circle cx="${n(x + 9)}" cy="${n(y - 4)}" r="9" fill="${K}"/>` + yz(x + 9, y, t, { s: 10, b: true, c: '#fff' }) + yz(x + 24, y, alt, { s: 11.5, b: true, a: 'start' });

/** Ayak sayısı: girilmediyse modül başına köşelerde (ortaklar paylaşılır). */
export const agAyak = (m: AgModulModeli, ek?: AgModulEk) => ek?.ayak || (ek?.montaj === 'duvar' ? m.modulSayisi + 1 : (m.modulSayisi + 1) * 2);

/** Teknik çizim SVG'si: üstte plan, altta ön görünüş ve yan kesit. */
export function agModulSvg(m: AgModulModeli, ek: AgModulEk = {}): string {
  const W = 1000, G = m.genislikMm, D = m.derinlikMm, H = ek.yukseklikMm && ek.yukseklikMm > 500 ? ek.yukseklikMm : 0;
  const P = BIOFLEX_PROFIL;
  let g = '';
  // ---------- 1) PLAN ----------
  const pX = 90, pY = 40, pW = W - 180, o = Math.min(pW / G, 300 / D), w = G * o, d = D * o, x0 = pX + (pW - w) / 2, y0 = pY + (m.modulSayisi > 1 ? 30 : 12);
  g += baslik(30, 28, '1', 'PLAN · kuşbakışı');
  const kb = Math.max(3, P.kirisB * o * 1.4);
  g += rect(x0, y0, w, d, '#fff', K, 1.6) + rect(x0 + kb, y0 + kb, w - 2 * kb, d - 2 * kb, CAM, K, 0.9);
  const mw = w / m.modulSayisi;
  m.moduller.forEach((md, i) => {
    const mx = x0 + i * mw;
    if (i) g += rect(mx - kb / 2, y0, kb, d, '#fff', K, 0.9); // ara kiriş (sırt sırta iki kiriş)
    const nl = md.lamelSayisi, ic = kb + 2;
    for (let k = 1; k < nl; k++) {
      const ly = y0 + ic + ((d - 2 * ic) * k) / nl;
      g += ln(mx + (i ? kb / 2 : kb) + 2, ly, mx + mw - (i < m.modulSayisi - 1 ? kb / 2 : kb) - 2, ly, '#94a3b8', 0.8);
    }
    g += yz(mx + mw / 2, y0 + d / 2 - 2, `M${md.sira}`, { s: 15, b: true });
    g += yz(mx + mw / 2, y0 + d / 2 + 14, `${nl} lamel · ${mm(md.genislikMm)} × ${mm(md.derinlikMm)}`, { s: 10, c: S });
  });
  // dikmeler
  const q = Math.max(9, P.dikme * o);
  const dikX = Array.from({ length: m.modulSayisi + 1 }, (_, i) => x0 + i * mw);
  for (const dx of dikX) for (const dy of ek.montaj === 'duvar' ? [y0 + d] : [y0, y0 + d]) g += `<rect x="${n(Math.min(Math.max(dx - q / 2, x0 - q / 2), x0 + w - q / 2))}" y="${n(dy - q / 2)}" width="${n(q)}" height="${n(q)}" fill="${K}"/>`;
  if (ek.montaj === 'duvar') { g += `<rect x="${n(x0 - 10)}" y="${n(y0 - 12)}" width="${n(w + 20)}" height="10" fill="#e7e2d8" stroke="${K}" stroke-width="0.8"/>`; }
  // motor tarafı ve lamel ekseni işaretleri
  g += yz(x0 + w + 12, y0 + 12, 'motor', { s: 9, c: S, a: 'start' }) + ln(x0 + w + 4, y0 + 8, x0 + w + 10, y0 + 8, S, 0.8);
  // ölçüler: üstte modül zinciri, altta toplam, solda derinlik
  if (m.modulSayisi > 1) m.moduller.forEach((md, i) => (g += olcuY(x0 + i * mw, x0 + (i + 1) * mw, y0 - 14, mm(md.genislikMm), 8)));
  g += olcuY(x0, x0 + w, y0 + d + 26, `${mm(G)} mm`, 20) + olcuD(x0 - 26, y0, y0 + d, `${mm(D)} mm`, 20);
  g += yz(x0 + w / 2, y0 + d + 46, 'ÖN', { s: 11, b: true, c: V });
  // ---------- 2) ÖN GÖRÜNÜŞ ----------
  const eY = y0 + d + 90, eH = 170, hh = H || 2800, oe = Math.min((W / 2 - 120) / G, eH / hh), ew = G * oe, eh = hh * oe, ex = 80 + (W / 2 - 120 - ew) / 2, ezem = eY + 26 + eh;
  g += baslik(30, eY, '2', 'ÖN GÖRÜNÜŞ');
  const kh = Math.max(5, P.kirisH * oe), dq = Math.max(5, P.dikme * oe);
  g += rect(ex, ezem - eh, ew, kh, K, K, 0);
  for (const i of Array.from({ length: m.modulSayisi + 1 }, (_, k) => k)) { const dx = Math.min(Math.max(ex + i * (ew / m.modulSayisi) - dq / 2, ex), ex + ew - dq); g += rect(dx, ezem - eh + kh, dq, eh - kh, '#fff', K, 1.1); }
  g += ln(ex - 18, ezem, ex + ew + 18, ezem, K, 1.6);
  for (let i = ex - 14; i < ex + ew + 14; i += 9) g += ln(i, ezem + 6, i + 6, ezem, S, 0.5);
  g += olcuY(ex, ex + ew, ezem + 24, `${mm(G)}`, 0) + olcuD(ex - 18, ezem - eh, ezem, H ? mm(H) : 'Y ?') + olcuD(ex + ew + 30, ezem - eh, ezem - eh + kh, mm(P.kirisH));
  // ---------- 3) YAN KESİT (lameller) ----------
  const sx0 = W / 2 + 40, sw = W / 2 - 110, os = Math.min(sw / D, eH / hh), swd = D * os, sh = hh * os, sx = sx0 + (sw - swd) / 2, szem = ezem;
  g += baslik(W / 2 + 10, eY, '3', 'YAN KESİT · lameller');
  const skh = Math.max(5, P.kirisH * os), sdq = Math.max(5, P.dikme * os);
  g += rect(sx, szem - sh, swd, skh, '#fff', K, 1.2);
  const nl = m.lamelSayisiModul > 40 ? 40 : m.moduller[0]?.lamelSayisi || m.lamelSayisiModul, lw = Math.max(4, P.lamelB * os * 0.92);
  for (let k = 0; k < nl; k++) { const cx = sx + sdq + ((swd - 2 * sdq) * (k + 0.5)) / nl, cy = szem - sh + skh * 0.42; g += `<rect x="${n(cx - lw / 2)}" y="${n(cy - 2)}" width="${n(lw)}" height="4" fill="${CAM}" stroke="${K}" stroke-width="0.7" transform="rotate(-12 ${n(cx)} ${n(cy)})"/>`; }
  for (const dx of ek.montaj === 'duvar' ? [sx] : [sx, sx + swd - sdq]) g += rect(dx, szem - sh + skh, sdq, sh - skh, '#fff', K, 1.1);
  if (ek.montaj === 'duvar') g += `<rect x="${n(sx + swd)}" y="${n(szem - sh - 16)}" width="12" height="${n(sh + 16)}" fill="#e7e2d8" stroke="${K}" stroke-width="0.8"/>`;
  g += ln(sx - 18, szem, sx + swd + 18, szem, K, 1.6);
  for (let i = sx - 14; i < sx + swd + 14; i += 9) g += ln(i, szem + 6, i + 6, szem, S, 0.5);
  g += olcuY(sx, sx + swd, szem + 24, `${mm(D)}`, 0) + yz(sx + swd / 2, szem - sh - 8, `${m.lamelSayisiModul} lamel / modül · ${P.lamelB} × ${P.lamelH} mm`, { s: 10, c: V, b: true });
  const Ht = ezem + 50;
  return `<svg viewBox="0 0 ${W} ${Math.round(Ht)}" xmlns="http://www.w3.org/2000/svg" width="100%"><rect width="${W}" height="${Math.round(Ht)}" fill="#fff"/>${g}</svg>`;
}

/** Çizimin altındaki teknik detay satırları. */
export function agModulDetay(m: AgModulModeli, ek: AgModulEk = {}): [string, string][] {
  const P = BIOFLEX_PROFIL, mg = m.genislikMm / m.modulSayisi, nl = m.lamelSayisiModul;
  const adim = nl > 1 ? (m.derinlikMm - 411 - P.lamelB) / (nl - 1) : 0;
  const R: [string, string][] = [
    ['Toplam ölçü', `${mm(m.genislikMm)} × ${mm(m.derinlikMm)} mm${ek.yukseklikMm ? ` · yükseklik ${mm(ek.yukseklikMm)} mm` : ''}`],
    ['Alan', `${String(m.toplamAlanM2).replace('.', ',')} m²`],
    ['Modül', `${m.modulSayisi} adet · modül genişliği ${mm(mg)} mm · modül alanı ${((mg * m.derinlikMm) / 1e6).toFixed(2).replace('.', ',')} m²`],
    ['Lamel', `toplam ${m.lamelSayisiToplam} adet · modül başına ${nl} · lamel ${P.lamelB} × ${P.lamelH} mm${adim > 0 ? ` · adım ≈ ${mm(adim)} mm` : ''}`],
    ['Lamel boyu', `≈ ${mm(mg - 300)} mm (modül içi)`],
    ['Dikme', `${agAyak(m, ek)} adet · ${P.dikme} × ${P.dikme} mm${m.modulSayisi > 1 ? ` · aks aralığı ${mm(mg)} mm` : ''}`],
    ['Kiriş', `${P.kirisB} × ${P.kirisH} mm çevre kirişi${m.modulSayisi > 1 ? ` · ${m.modulSayisi - 1} ara kiriş (sırt sırta)` : ''}`],
    ['Oluk', `${P.oluk} mm oluk profili`],
  ];
  if (mg > 3500) R.push(['Orta destek', mg > 5500 ? 'orta destek + yardımcı dikme' : 'lamel altı orta destek']);
  if (m.derinlikSnapMm != null && m.derinlikGirilenMm != null && Math.abs(m.derinlikSnapMm - m.derinlikGirilenMm) > 0.5)
    R.push(['Derinlik', `girilen ${mm(m.derinlikGirilenMm)} mm → standart ${mm(m.derinlikSnapMm)} mm`]);
  if (ek.renk) R.push(['Renk', ek.renk]);
  return R;
}

/** Teklif kaleminin yazılarından ek bilgiler: "Y:3000mm", "4 Ayak", renk. */
export function agEkCoz(aciklama?: string | null, ad?: string | null): AgModulEk {
  const a = `${ad || ''} ${aciklama || ''}`;
  const y = a.match(/Y\s*[:=]\s*([\d.]+)\s*mm/i), ay = a.match(/(\d+)\s*Ayak/i), r = (aciklama || '').split(',').map((t) => t.trim()).pop();
  return { yukseklikMm: y ? +y[1].replace(/\./g, '') : null, ayak: ay ? +ay[1] : null, renk: r && !/mm|modül/i.test(r) ? r : null, montaj: /duvar/i.test(a) ? 'duvar' : null };
}
