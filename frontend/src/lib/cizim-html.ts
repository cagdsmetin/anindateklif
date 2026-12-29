import type { CizimModeli } from '@/src/components/albert/Cizim';
import { belgeTarih } from './belge-dili';
import type { CompanyT, QuoteT } from './api';
import { guvenliJpeg, svgResim, type Tasarim3dModeli } from './tasarim3d';
import { zipDokumSatirlari, zipTeknikSvg } from './zip-cizim';
import { tx } from '@/src/lib/metin';
import { agModulSvg, agModulDetay, agEkCoz, type AgModulEk } from './ag-modul-cizim';

// ============================================================================
// Teklif PDF'indeki teknik çizim sayfası
// ----------------------------------------------------------------------------
// Ekrandaki çizim (Cizim.tsx) ile BU sayfa aynı modelden beslenir
// (backend/ag_geometry.py). İki ayrı renderer var çünkü ekran React Native
// View'ları, PDF ise HTML/SVG istiyor; ama bölünmeyi ikisi de hesaplamıyor --
// sadece çiziyor. Bayinin ekranda gördüğü kanat sayısıyla müşteriye giden
// PDF'teki kanat sayısı bu yüzden birbirinden kayamaz.
//
// Renkler kasıtlı olarak koyu-üstüne-açık: teklif PDF'i beyaz kâğıda basılıyor
// ve çoğu bayi siyah-beyaz yazıcı kullanıyor. Dolgular gri tonlarında,
// ayrım çizgiyle yapılıyor.
// ============================================================================

const CIZGI = '#0f172a';
const CAM = '#e8eef3';
const CAM_SABIT = '#d4dae0';
const SOLUK = '#64748b';

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const mm = (n: number) => Math.round(n).toLocaleString('tr-TR');

/** Kanat tipine göre PDF'te görünen işaret. Ekrandaki okların yazıcı dostu
 *  karşılığı -- kapı kanadı (ilk açılır) dolu üçgenle ayrışır. */
function kanatIsareti(tip: string): string {
  switch (tip) {
    case 'sola_acilir':
      return '&#9664;';
    case 'saga_acilir':
      return '&#9654;';
    case 'sola_kayar':
      return '&#8592;';
    case 'saga_kayar':
      return '&#8594;';
    case 'dograma':
      return '&#9645;';
    default:
      return '';
  }
}

const TOPLANMA_ETIKET: Record<string, string> = {
  sola: 'Sola topla',
  saga: 'Sağa topla',
  sagavesola: 'Sağa ve sola',
  sola_kaydir: 'Sola kaydır',
  saga_kaydir: 'Sağa kaydır',
  sabit: 'Sabit',
};

// --- bioklimatik pergola modülleri -----------------------------------------

// --- giyotin (VERTIFLEX) ----------------------------------------------------

function giyotinSvg(model: Extract<CizimModeli, { kind: 'giyotin' }>): string {
  const W = 1000;
  const ALT = 34;
  const UST = 10;
  const maxH = 420;

  const oran = model.genislikMm / Math.max(model.yukseklikMm, 1);
  let h = maxH;
  let w = h * oran;
  const maxW = W - 60;
  if (w > maxW) {
    w = maxW;
    h = w / oran;
  }
  const x = (W - w) / 2;
  const H = h + UST + ALT;

  const parcalar: string[] = [
    `<rect x="${x}" y="${UST}" width="${w}" height="${h}" fill="${CAM}" stroke="${CIZGI}" stroke-width="2"/>`,
  ];
  const panelH = h / model.paneller.length;
  model.paneller.forEach((p, i) => {
    const py = UST + i * panelH;
    if (!p.hareketli) {
      parcalar.push(`<rect x="${x}" y="${py}" width="${w}" height="${panelH}" fill="${CAM_SABIT}"/>`);
    }
    if (i > 0) {
      parcalar.push(
        `<line x1="${x}" y1="${py}" x2="${x + w}" y2="${py}" stroke="${CIZGI}" stroke-width="1"/>`
      );
    }
    parcalar.push(
      `<text x="${x + 14}" y="${py + panelH / 2 + 5}" font-size="12" fill="${SOLUK}">${p.sira}</text>`,
      `<text x="${x + w / 2}" y="${py + panelH / 2 + 6}" font-size="16" fill="${CIZGI}" text-anchor="middle">${
        p.hareketli ? (p.yon === 'yukari' ? '&#8593;' : '&#8595;') : 'SABİT'
      }</text>`,
      `<text x="${x + w - 14}" y="${py + panelH / 2 + 5}" font-size="11" fill="${SOLUK}" text-anchor="end">${mm(
        p.yukseklikMm
      )}</text>`
    );
  });
  parcalar.push(
    `<text x="${W / 2}" y="${UST + h + 22}" font-size="13" fill="${CIZGI}" text-anchor="middle">${mm(
      model.genislikMm
    )} × ${mm(model.yukseklikMm)}</text>`
  );

  return `<svg viewBox="0 0 ${W} ${Math.round(H)}" xmlns="http://www.w3.org/2000/svg" width="100%">${parcalar.join(
    ''
  )}</svg>`;
}

// --- cephe detay sayfası (katlanır / sürme cam) -----------------------------
// Her cephe kendi sayfasında: ölçülü önden görünüş + teknik bilgi tablosu.

/** viewBox sabit: dar-uzun ölçüler sayfaya taşıp boş sayfa üretmesin. */
function cepheDetaySvg(c: Extract<CizimModeli, { kind: 'cephe' }>['cepheler'][number]): string {
  const W = 1000;
  const H = 540;
  const olcek = Math.min(820 / c.genislikMm, 420 / c.yukseklikMm);
  const w = c.genislikMm * olcek;
  const h = c.yukseklikMm * olcek;
  const x = (900 - w) / 2 + 20;
  const y = (460 - h) / 2 + 10;
  const n = c.kanatlar.length;
  const kw = w / n;
  const p: string[] = [`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="${CIZGI}" stroke-width="8"/>`];
  c.kanatlar.forEach((k, i) => {
    const kx = x + i * kw;
    const orta = kx + kw / 2;
    p.push(
      `<rect x="${kx + 7}" y="${y + 7}" width="${Math.max(kw - 14, 2)}" height="${Math.max(h - 14, 2)}" fill="${
        k.tip === 'sabit' ? CAM_SABIT : CAM
      }" stroke="${CIZGI}" stroke-width="2"/>`,
      `<text x="${orta}" y="${y + h / 2}" font-size="18" fill="${CIZGI}" text-anchor="middle">${i + 1}</text>`,
      `<text x="${orta}" y="${y + h / 2 + 24}" font-size="18" fill="${SOLUK}" text-anchor="middle">${kanatIsareti(k.tip)}</text>`
    );
  });
  const oy = y + h + 30;
  const ox = x + w + 30;
  const cizgi = (x1: number, y1: number, x2: number, y2: number) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${CIZGI}" stroke-width="1.5"/>`;
  p.push(
    cizgi(x, oy, x + w, oy), cizgi(x, oy - 8, x, oy + 8), cizgi(x + w, oy - 8, x + w, oy + 8),
    `<text x="${x + w / 2}" y="${oy + 28}" font-size="19" fill="${CIZGI}" text-anchor="middle">${mm(c.genislikMm)} mm</text>`,
    cizgi(ox, y, ox, y + h), cizgi(ox - 8, y, ox + 8, y), cizgi(ox - 8, y + h, ox + 8, y + h),
    `<text x="${ox + 24}" y="${y + h / 2}" font-size="19" fill="${CIZGI}" text-anchor="middle" transform="rotate(-90 ${ox + 24} ${y + h / 2})">${mm(c.yukseklikMm)} mm</text>`
  );
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" width="100%">${p.join('')}</svg>`;
}

function cepheDetayTablo(
  model: Extract<CizimModeli, { kind: 'cephe' }>,
  c: Extract<CizimModeli, { kind: 'cephe' }>['cepheler'][number],
  it: QuoteT['items'][number]
): string {
  const adet = (it.adet || 1) * (c.adet || 1);
  const say = (f: (t: string) => boolean) => c.kanatlar.filter((k) => f(k.tip)).length;
  const mekanizma = [
    [say((t) => t.endsWith('_kayar')), 'hareketli'],
    [say((t) => t.endsWith('_acilir')), 'menteşeli (kapı)'],
    [say((t) => t === 'sabit'), 'sabit'],
    [say((t) => t === 'dograma'), 'doğrama'],
  ]
    .filter(([s]) => s)
    .map(([s, ad]) => `${s} ${ad}`)
    .join(' + ');
  const m2 = (n: number) => `${n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m²`;
  const alan = (c.genislikMm * c.yukseklikMm) / 1e6;
  const cam = c.kanatlar[0];

  const bilgi: [string, string, boolean?][] = [
    ['Ölçü (en × boy)', `${mm(c.genislikMm)} × ${mm(c.yukseklikMm)} mm`],
    ['ADET', String(adet), true],
    ['Sistem', it.sistemTipi || it.urunAdi || ''],
    ['Mekanizma', mekanizma],
    ['Kanat sayısı', String(c.kanatSayisi)],
    ['Kanat genişliği (yaklaşık)', `${mm(c.genislikMm / Math.max(c.kanatSayisi, 1))} mm`],
    ['Toplanma', TOPLANMA_ETIKET[c.toplanmaYonu] || c.toplanmaYonu],
    ['Toplam kanat', String(c.kanatSayisi * adet)],
    ['Alan (birim / toplam)', `${m2(alan)} / ${m2(alan * adet)}`],
  ];
  if (cam?.camGenislikMm != null && cam.camYukseklikMm != null) {
    bilgi.push(['Cam ölçüsü (kanat)', `${mm(cam.camGenislikMm)} × ${mm(cam.camYukseklikMm)} mm`]);
  }
  if (model.cepheler.length > 1) {
    bilgi.push(['Sağ açı', c.sagAci === 'duvar' ? 'Duvar' : `${c.sagAci}°`]);
  }
  // Cam, renk, montaj gibi bilgiler yalnız kalemde yazılıysa -- uydurulmaz.
  for (const f of it.sistemFields || []) if (f.label && f.value) bilgi.push([f.label, f.value]);
  for (const f of it.customFields || []) if (f.key && f.value) bilgi.push([f.key, f.value]);

  const hucre = ([k, v, buyuk]: [string, string, boolean?]) =>
    `<th style="width:20%">${esc(k)}</th><td style="width:30%${buyuk ? ';font-size:16px;font-weight:800' : ''}">${esc(v)}</td>`;
  const satirlar: string[] = [];
  for (let i = 0; i < bilgi.length; i += 2) {
    satirlar.push(`<tr>${hucre(bilgi[i])}${bilgi[i + 1] ? hucre(bilgi[i + 1]) : '<th></th><td></td>'}</tr>`);
  }
  return `<table class="cz-tbl"><tbody>${satirlar.join('')}</tbody></table>
    <div class="cz-not">Şematik önden görünüş; kanatlar eşit genişlikte çizilmiştir, imalat çizimi değildir. Menteşe tarafı ve açılım yönü teyit edilmelidir.</div>`;
}

// --- döküm tablosu ----------------------------------------------------------

type DigerModel = Exclude<CizimModeli, Tasarim3dModeli | { kind: 'cephe' }>;

function dokumHtml(model: DigerModel, ek: AgModulEk = {}): string {
  if (model.kind === 'zip') {
    const satirlar = zipDokumSatirlari(model)
      .map(([k, v]) => `<tr><th style="width:38%">${esc(k)}</th><td>${esc(v)}</td></tr>`)
      .join('');
    return `<table class="cz-tbl"><tbody>${satirlar}</tbody></table>`;
  }
  if (model.kind === 'modul') {
    const satirlar = model.moduller
      .map((m) => `<tr><td>M${m.sira}</td><td>${mm(m.genislikMm)} mm</td><td>${mm(m.derinlikMm)} mm</td><td>${((m.genislikMm * m.derinlikMm) / 1e6).toFixed(2).replace('.', ',')} m²</td><td>${m.lamelSayisi}</td></tr>`)
      .join('');
    const detay = agModulDetay(model, ek).map(([k, v]) => `<tr><th style="width:26%">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
    return `<table class="cz-tbl">
      <thead><tr><th>Modül</th><th>Genişlik</th><th>Derinlik</th><th>Alan</th><th>Lamel</th></tr></thead>
      <tbody>${satirlar}</tbody>
    </table>
    <div class="cz-bas" style="margin-top:10px">TEKNİK DETAYLAR</div>
    <table class="cz-tbl" style="margin-top:4px"><tbody>${detay}</tbody></table>
    <div class="cz-not">Profil ölçüleri Albert Genau BIOFLEX kataloğundandır. Ön tasarım çizimidir; kesin ölçü yerinde alınır.</div>`;
  }

  const satirlar = model.paneller
    .map(
      (p) =>
        `<tr><td>${p.sira}</td><td>${mm(p.genislikMm)} × ${mm(p.yukseklikMm)} mm</td><td>${
          p.hareketli ? `Hareketli (${p.yon === 'yukari' ? 'yukarı' : 'aşağı'})` : 'Sabit'
        }</td></tr>`
    )
    .join('');
  return `<table class="cz-tbl">
    <thead><tr><th>Panel</th><th>Ölçü</th><th>Durum</th></tr></thead>
    <tbody>${satirlar}</tbody>
  </table>
  <div class="cz-ozet">${model.panelSayisi} panel · ${
    model.hareketGrubu === 2 ? 'çift' : 'tek'
  } hareket grubu · ${model.toplamAlanM2} m²</div>`;
}

function svgFor(model: DigerModel, ek: AgModulEk = {}): string {
  if (model.kind === 'zip') return zipTeknikSvg(model);
  if (model.kind === 'modul') return agModulSvg(model, ek);
  return giyotinSvg(model);
}

/** Çizim sayfalarının stil bloğu -- şablonun kendi CSS'iyle çakışmasın diye
 *  tüm seçiciler `cz-` ön ekiyle. */
export const CIZIM_CSS = `
  .cz-page { page-break-before: always; break-before: page; padding: 10mm; }
  .cz-hdr { display:flex; justify-content:space-between; align-items:flex-end;
            border-bottom:2px solid ${CIZGI}; padding-bottom:6px; margin-bottom:10px; }
  .cz-brand { font-weight:800; font-size:13px; color:${CIZGI}; }
  .cz-meta { font-size:10px; color:${SOLUK}; }
  .cz-title { font-size:15px; font-weight:800; color:${CIZGI}; margin:0 0 2px; }
  .cz-sub { font-size:10.5px; color:${SOLUK}; margin:0 0 12px; }
  .cz-draw { border:1px solid #cbd5e1; border-radius:4px; padding:10px; background:#fff; }
  .cz-tbl { width:100%; border-collapse:collapse; margin-top:12px; font-size:10px; }
  .cz-tbl th { background:#f1f5f9; color:${CIZGI}; text-align:left; padding:5px 7px;
               border:1px solid #cbd5e1; font-weight:700; }
  .cz-tbl td { padding:5px 7px; border:1px solid #e2e8f0; color:${CIZGI}; }
  .cz-ozet { margin-top:8px; font-size:11px; font-weight:700; color:${CIZGI}; }
  /* object-fit kullanma: web PDF'i üreten html2canvas desteklemez, resmi esnetir. */
  .cz-foto { display:block; width:auto; height:auto; max-width:100%; max-height:412px; margin:0 auto 8px; }
  .cz-3lu { display:block; width:auto; height:auto; max-width:100%; max-height:250px; margin:0 auto; }
  .cz-cift { width:100%; border-collapse:collapse; } .cz-cift td { width:50%; vertical-align:top; padding:0 4px; }
  .cz-bas { font-size:10px; font-weight:800; color:${CIZGI}; margin:8px 0 2px; }
  .cz-aci { width:100%; max-height:95mm; object-fit:contain; display:block; }
  .cz-pafta { width:100%; border-collapse:collapse; } .cz-pafta td { width:50%; vertical-align:top; padding:2px 4px 6px; border:1px solid #e2e8f0; text-align:center; }
  .cz-pafta .cz-bas { text-align:left; }
  .cz-p1 { display:block; width:auto; height:auto; max-width:100%; max-height:235px; margin:0 auto; }
  .cz-p2 { display:block; width:auto; height:auto; max-width:100%; max-height:175px; margin:0 auto; }
  .cz-p3 { display:block; width:auto; height:auto; max-width:100%; max-height:300px; margin:0 auto; }
  .cz-alt { width:100%; border-collapse:collapse; margin-top:8px; } .cz-alt td { vertical-align:top; }
  .cz-alt-sol { padding-right:8px; } .cz-alt-sag { width:42%; }
  .cz-sik { margin-top:2px; font-size:8px; } .cz-sik th, .cz-sik td { padding:2px 5px; } .cz-sik th { width:34%; }
  .cz-antet { width:100%; border-collapse:collapse; border:1.5px solid ${CIZGI}; font-size:8.5px; color:${CIZGI}; }
  .cz-antet th { text-align:left; padding:3px 6px; border:1px solid #94a3b8; width:30%; background:#f1f5f9; font-weight:700; letter-spacing:.04em; }
  .cz-antet td { padding:3px 6px; border:1px solid #94a3b8; }
  .cz-antet-firma { font-size:12px; font-weight:800; padding:6px !important; }
  .cz-antet-no { font-size:12px; font-weight:800; }
  .cz-antet-uyari { text-align:center; font-weight:800; font-size:8px; letter-spacing:.06em; background:${CIZGI}; color:#fff; }
  .cz-not { margin-top:6px; font-size:9.5px; color:${SOLUK}; line-height:1.5; }
`;

const trTarih = (iso: string) => belgeTarih(iso, '.');

/** Pafta antedi (mimari çizimlerdeki başlık kutusu): her 3B paftanın altında. */
function antet(company: CompanyT, quote: QuoteT, baslik: string, pafta: string): string {
  const satir = (k: string, v: string) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`;
  const musteri = [quote.musFirma, quote.musYetkili].filter(Boolean).join(' / ');
  return `<table class="cz-antet"><tbody>
    <tr><td colspan="2" class="cz-antet-firma">${esc(company.sirketAdi || '')}</td></tr>
    ${satir('PROJE', quote.projeAdi || baslik)}${musteri ? satir('MÜŞTERİ', musteri) : ''}
    ${satir('KALEM', baslik)}${satir('TEKLİF NO', quote.teklifNo || '')}${satir('TARİH', trTarih(quote.tarih))}
    ${satir('ÖLÇEK', 'Ölçeksiz · ölçüler mm')}
    <tr><th>PAFTA</th><td class="cz-antet-no">${esc(pafta)}</td></tr>
    <tr><td colspan="2" class="cz-antet-uyari">ÖN TASARIM · İMALAT ÇİZİMİ DEĞİLDİR</td></tr>
  </tbody></table>`;
}

/** 3B tasarım = tek antetli pafta (görsel + plan + iki cephe + teknik bilgi);
 *  yerinde görünüm ve açı görselleri varsa ikinci paftada 2×2 toplanır. */
function tasarim3dSayfalari(model: Tasarim3dModeli, ust: string, ant: (p: string) => string, no: number, toplam: number): string {
  const img = (src: string | null, sinif: string) => (src ? `<img class="${sinif}" src="${src}"/>` : '');
  const hucre = (ad: string, src: string | null, sinif: string) => `<td>${src ? `<div class="cz-bas">${ad}</div>${img(src, sinif)}` : ''}</td>`;
  const svg = (x: unknown) => svgResim(x);
  const satirlar = (model.satirlar || []).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  const duvar = model.svg?.duvar ? svg(model.svg.duvar) : null; // boşluklu duvarların görünüşü (varsa 2. sayfada)
  const gorseller = [
    ...(duvar ? [{ ad: 'DUVAR BOŞLUKLARI', src: duvar }] : []),
    ...(guvenliJpeg(model.render) ? [{ ad: 'YERİNDE GÖRÜNÜM', src: guvenliJpeg(model.render) as string }] : []),
    ...(Array.isArray(model.acilar) ? model.acilar : [])
      .map((a) => ({ ad: String(a?.ad || tx('Görünüm')).slice(0, 60).toLocaleUpperCase('tr'), src: guvenliJpeg(a?.src) }))
      .filter((a): a is { ad: string; src: string } => !!a.src),
  ].slice(0, 4);
  const kod = (h: string) => `3B-${String(no).padStart(2, '0')}${h} · ${no}/${toplam}`;
  let html = `
  <div class="cz-page">${ust}
    ${guvenliJpeg(model.gorsel) ? `<table class="cz-pafta"><tr>${hucre('3B TASARIM', guvenliJpeg(model.gorsel), 'cz-p1')}${hucre('KAT PLANI', svg(model.svg?.plan), 'cz-p1')}</tr>
    <tr>${hucre('ÖN CEPHE', svg(model.svg?.on), 'cz-p2')}${hucre('YAN CEPHE', svg(model.svg?.yan), 'cz-p2')}</tr></table>` : ''}
    <table class="cz-alt"><tr><td class="cz-alt-sol"><div class="cz-bas">TEKNİK BİLGİLER</div><table class="cz-tbl cz-sik"><tbody>${satirlar}</tbody></table>
      <div class="cz-not">Ölçü, kesit, ankraj ve cam seçimi yerinde ölçü ve statik kontrol sonrası kesinleşir.</div></td>
    <td class="cz-alt-sag">${ant(kod(gorseller.length ? 'A' : ''))}</td></tr></table>
  </div>`;
  if (gorseller.length) {
    const h = (g?: { ad: string; src: string }) => (g ? hucre(g.ad, g.src, 'cz-p3') : '<td></td>');
    html += `
  <div class="cz-page">${ust}
    <table class="cz-pafta"><tr>${h(gorseller[0])}${h(gorseller[1])}</tr>${gorseller.length > 2 ? `<tr>${h(gorseller[2])}${h(gorseller[3])}</tr>` : ''}</table>
    <table class="cz-alt"><tr><td class="cz-alt-sol"></td><td class="cz-alt-sag">${ant(kod('B'))}</td></tr></table>
  </div>`;
  }
  return html;
}

/** Teklifteki çizimli kalemler için sayfa üretir. Çizimi olmayan kalem
 *  atlanır -- eski teklifler ve elle girilen kalemler etkilenmez. */
export function buildCizimPagesHtml(company: CompanyT, quote: QuoteT): string {
  const kalemler = (quote.items || []).filter((it) => !!it.agCizim);
  if (!kalemler.length) return '';
  const uc = kalemler.filter((it) => (it.agCizim as CizimModeli).kind === '3d');

  return kalemler
    .map((it, i) => {
      const model = it.agCizim as CizimModeli;
      const baslik = it.urunAdi || it.sistemTipi || tx('Teknik çizim');
      const notlar = (model.uyarilar || [])
        .map((u) => `<div class="cz-not">${esc(u)}</div>`)
        .join('');
      const ust = `
    <div class="cz-hdr">
      <div class="cz-brand">${esc(company.sirketAdi || '')}</div>
      <div class="cz-meta">Teklif No: <b>${esc(quote.teklifNo)}</b> · Teknik Çizim ${i + 1}/${
        kalemler.length
      }</div>
    </div>
    <div class="cz-title">${esc(baslik)}</div>
    <div class="cz-sub">${esc(it.aciklama || '')}</div>`;
      if (model.kind === '3d') return tasarim3dSayfalari(model, ust, (p) => antet(company, quote, baslik, p), uc.indexOf(it) + 1, uc.length);
      if (model.kind === 'cephe') {
        return model.cepheler
          .map((c) => `
  <div class="cz-page">${ust}
    ${model.cepheler.length > 1 ? `<div class="cz-bas">${c.sira}. cephe / ${model.cepheler.length}</div>` : ''}
    <div class="cz-draw">${cepheDetaySvg(c)}</div>
    ${cepheDetayTablo(model, c, it)}
    ${notlar}
  </div>`)
          .join('');
      }
      return `
  <div class="cz-page">${ust}
    <div class="cz-draw">${svgFor(model, agEkCoz(it.aciklama, baslik))}</div>
    ${dokumHtml(model, agEkCoz(it.aciklama, baslik))}
    ${notlar}
  </div>`;
    })
    .join('');
}
