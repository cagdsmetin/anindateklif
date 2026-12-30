import type { CompanyT, QuoteT, TutanakGirdiT, TutanakKontrolT, TutanakT } from '@/src/lib/api';

// Teslim tutanağı yardımcıları:
//  - KONTROL_LISTELERI: tutanağa isteğe bağlı eklenen teslim kontrol listeleri.
//  - tutanakFromQuote: onaylanan tekliften dolu bir tutanak taslağı üretir.
//  - buildTutanakPdfHtml: tutanağı antetli, kaşe-imza alanlı PDF HTML'ine çevirir.
// Belge Türk hukukuna (TBK, 6502, KVKK) göre yazıldığı için uygulama dili ne
// olursa olsun Türkçe basılır.

export const GARANTI_YIL = 2;

export const KONTROL_LISTELERI: { id: string; baslik: string; maddeler: string[] }[] = [
  {
    id: 'genel', baslik: 'Genel (tüm işler)', maddeler: [
      'Ölçü, model ve renk siparişe uygun',
      'Ankraj ve sabitlemeler tam, taşıyıcı sistem sağlam',
      'Terazi, şakül ve köşe gönyesi uygun',
      'Yüzeylerde çizik, ezik, boya kusuru yok',
      'Silikon, izolasyon ve birleşim yerleri tamam',
      'Elektrik bağlantısı, topraklama ve kablo gizleme uygun',
      'Mevcut yapıda (zemin, cephe, peyzaj) hasar yok',
      'Çalışma alanı temizlendi, atıklar alındı',
    ],
  },
  {
    id: 'bioklimatik', baslik: 'Bioklimatik pergola', maddeler: [
      'Lameller tam açılıp kapanıyor, sürtünme ve ses yok',
      'Kapalı konumda lamel sızdırmazlığı su ile test edildi',
      'Oluk ve kolon içi su tahliyesi çalışıyor',
      'Motor limit ayarları yapıldı',
      'LED aydınlatma ve dimmer çalışıyor',
      'Isıtıcı çalışıyor',
      'Yağmur / rüzgâr sensörü test edildi',
      'Kumanda eşleştirildi, kanallar tanımlandı',
      'Kar ve rüzgâr kullanım sınırı müşteriye anlatıldı',
    ],
  },
  {
    id: 'zip', baslik: 'Zip perde', maddeler: [
      'Kumaş gergin; kırışık, pot, leke ve yırtık yok',
      'Fermuar yan raylarda tam boy sorunsuz hareket ediyor',
      'Alt ve üst limit ayarı yapıldı',
      'Alt baza zemine tam oturuyor',
      'Kasa ve ray sabitlemeleri sağlam',
      'Motor ve kumanda eşleştirildi',
      'Rüzgârda toplama kuralı müşteriye anlatıldı',
    ],
  },
  {
    id: 'giyotin', baslik: 'Giyotin cam / cam balkon', maddeler: [
      'Paneller dengeli ve sessiz hareket ediyor',
      'Motor, zincir / kayış ve limitler ayarlı',
      'Sıkışma emniyeti / engel algılama test edildi',
      'Fitil ve conta sızdırmazlığı uygun',
      'Kilit ve anahtarlar çalışıyor',
      'Camda çizik, kırık yok; temper damgası mevcut',
      'Alt ray su tahliye delikleri açık',
      'Korkuluk / parapet bağlantısı sağlam',
    ],
  },
  {
    id: 'tente', baslik: 'Tente / kış bahçesi / doğrama', maddeler: [
      'Tente kolları dengeli, kumaş düzgün sarıyor, eğim ayarlı',
      'Çatı eğimi ve su tahliyesi uygun',
      'Cam birleşimleri sızdırmaz',
      'Kanatlar sürtmeden açılıp kapanıyor, kilitler ayarlı',
      'Cam, çıta ve aksesuarlar hasarsız ve eksiksiz',
    ],
  },
];

const BAKIM = [
  'Kumaş yılda en az iki kez sabunlu su ve yumuşak fırçayla temizlenir; ıslak veya kirli kumaş uzun süre kapalı bırakılmaz.',
  'Alüminyum yüzeyler ve camlar yılda bir kez nötr deterjanla silinir; basınçlı su ve aşındırıcı madde kullanılmaz.',
  'Raylar, menteşeler ve hareketli parçalar yılda bir kez kontrol edilip yağlanır.',
  'Oluklar ve su tahliye delikleri yaprak dökümünden sonra temizlenir.',
  'Fırtınada zip perde ve tente toplanır; lameller üzerinde kar biriktirilmez.',
];

export function bugunIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** ISO tarihe yıl ekler (29 Şubat → 28 Şubat); okunamazsa boş döner. Sunucudaki _yil_ekle ile aynı kural. */
export function yilEkle(iso: string, yil: number): string {
  const m = (iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  const y = Number(m[1]) + yil;
  const artik = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const gun = m[2] === '02' && m[3] === '29' && !artik ? '28' : m[3];
  return `${y}-${m[2]}-${gun}`;
}

/** ISO (YYYY-AA-GG) → GG.AA.YYYY; ISO değilse metni olduğu gibi bırakır. */
export function trTarih(iso: string): string {
  const m = (iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso || '';
}

/** Teklif kalemlerinin adına bakarak uygun kontrol listelerini önerir. */
export function urunTipleriBul(metinler: string[]): string[] {
  const t = metinler.join(' ').toLocaleLowerCase('tr-TR');
  const out: string[] = [];
  if (/bioklimatik|biyoklimatik|pergola|rolling roof/.test(t)) out.push('bioklimatik');
  if (/zip/.test(t)) out.push('zip');
  if (/giyotin|cam balkon|sürme cam|katlanır cam/.test(t)) out.push('giyotin');
  if (/tente|kış bahçesi|doğrama|pvc/.test(t)) out.push('tente');
  return out;
}

export function bosTutanak(): TutanakGirdiT {
  const bugun = bugunIso();
  return {
    quoteId: '', serviceId: '', teklifNo: '', musFirma: '', musYetkili: '', musTelefon: '', musEmail: '', musTur: '',
    projeAdi: '', montajAdresi: '', montajBaslangic: '', montajBitis: bugun, teslimTarihi: bugun, teslimSaati: '',
    kalemler: [{ urun: '', ozellik: '', adet: '1', seri: '' }], urunTipleri: [], kontroller: {},
    kumandaAdet: '', anahtarAdet: '', kilavuzVerildi: false, garantiBelgesiVerildi: false, egitimVerildi: false, faturaNo: '',
    eksikler: [], notlar: '', gorus: '', fotoRiza: false, garantiYil: GARANTI_YIL,
    teslimEden: '', teslimEdenGorev: '', teslimAlan: '', teslimAlanUnvan: '', imzalandi: false,
  };
}

export function tutanakFromQuote(q: QuoteT): TutanakGirdiT {
  const kalemler = (q.items || []).map((it) => ({
    urun: it.urunAdi || it.sistemTipi || '',
    ozellik: (it.sistemFields || []).filter((f) => f.value).map((f) => `${f.label}: ${f.value}`).join(', ').slice(0, 600),
    adet: `${it.adet ?? ''}`,
    seri: '',
  })).filter((k) => k.urun || k.ozellik);
  return {
    ...bosTutanak(),
    quoteId: q.id, teklifNo: q.teklifNo || '',
    musFirma: q.musFirma || '', musYetkili: q.musYetkili || '', musTelefon: q.musTelefon || '', musEmail: q.musEmail || '',
    projeAdi: q.projeAdi || '', montajAdresi: q.musAdres || '',
    teslimAlan: q.musYetkili || '',
    kalemler: kalemler.length ? kalemler : bosTutanak().kalemler,
    // Kontrol listeleri isteğe bağlı: öneri olarak seçili gelir, kullanıcı kaldırabilir.
    urunTipleri: urunTipleriBul((q.items || []).map((it) => `${it.urunAdi || ''} ${it.sistemTipi || ''}`)),
  };
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Dolu değer ya da elle doldurulacak boş çizgi
const f = (v: unknown, w = '') =>
  v ? `<span class="val"${w ? ` style="min-width:${w}"` : ''}>${esc(v)}</span>`
    : `<span class="blank"${w ? ` style="min-width:${w}"` : ''}></span>`;
const box = (on?: boolean) => `<span class="cb">${on ? '✓' : ''}</span>`;
const row = (label: string, v: unknown) => `<div class="kv"><span class="k">${label}</span>${f(v)}</div>`;

type PdfTutanak = TutanakGirdiT & Partial<Pick<TutanakT, 'tutanakNo'>>;

export function buildTutanakPdfHtml(company: CompanyT, t: PdfTutanak): string {
  const yil = t.garantiYil || GARANTI_YIL;
  const iletisim = [company.telefon, company.email, company.website].filter(Boolean).join(' · ');
  const vergi = [company.vergiDairesi, company.vergiNo].filter(Boolean).join(' V.D. ');
  const servis = [company.telefon, company.email].filter(Boolean).join(' · ');
  const logo = company.logoBase64
    ? `<img src="${esc(company.logoBase64)}"/>`
    : '';

  const kalemler = [...(t.kalemler || [])];
  while (kalemler.length < 4) kalemler.push({ urun: '', ozellik: '', adet: '', seri: '' });
  const eksikler = [...(t.eksikler || [])];
  const eksikVar = eksikler.some((e) => (e.aciklama || '').trim());
  while (eksikler.length < 3) eksikler.push({ aciklama: '', tarih: '' });

  const listeler = KONTROL_LISTELERI.filter((l) => (t.urunTipleri || []).includes(l.id));
  const kontrolVar = listeler.length > 0;
  let no = 0;
  const h2 = (baslik: string, not = '') => `<h2>${++no}. ${baslik}${not ? `<small>${not}</small>` : ''}</h2>`;

  const liste = (l: (typeof KONTROL_LISTELERI)[number]) => `<table class="chk">
    <thead><tr><th>${l.baslik}</th><th>Uygun</th><th>Değil</th><th>Yok</th></tr></thead>
    <tbody>${l.maddeler.map((m, i) => {
      const v: TutanakKontrolT | undefined = t.kontroller?.[`${l.id}-${i}`];
      return `<tr><td>${m}</td><td>${box(v === 'u')}</td><td>${box(v === 'd')}</td><td>${box(v === 'y')}</td></tr>`;
    }).join('')}</tbody></table>`;
  const diger = `<table class="chk">
    <thead><tr><th>Diğer kontroller (elle yazılır)</th><th>Uygun</th><th>Değil</th><th>Yok</th></tr></thead>
    <tbody>${[0, 1, 2].map(() => `<tr><td>&nbsp;</td><td>${box()}</td><td>${box()}</td><td>${box()}</td></tr>`).join('')}</tbody></table>`;
  // İki sütuna sırayla dağıt; "Diğer" kısa kalan sütuna eklenir.
  const sol: string[] = [];
  const sag: string[] = [];
  let solBoy = 0;
  let sagBoy = 0;
  listeler.forEach((l) => {
    if (solBoy <= sagBoy) { sol.push(liste(l)); solBoy += l.maddeler.length + 2; }
    else { sag.push(liste(l)); sagBoy += l.maddeler.length + 2; }
  });
  (solBoy <= sagBoy ? sol : sag).push(diger);

  const ince = `<div class="ince"><b>${esc(company.sirketAdi || '')}</b><span>TESLİM TUTANAĞI${t.tutanakNo ? ` · ${esc(t.tutanakNo)}` : ''}${t.musFirma ? ` · ${esc(t.musFirma)}` : ''}</span></div>`;
  const paraf = '<div class="paraf">Paraf: Firma <i></i> Müşteri <i></i></div>';

  // Bölüm numaraları basım sırasına göre verilir; kontrol listesi eklenmediyse o bölüm hiç yer almaz.
  const sayfa1 = `
  <header>
    <div class="firma">
      <div class="fname">${esc(company.sirketAdi || '')}</div>
      <div>${esc(company.adres || '')}</div>
      <div>${esc(iletisim)}</div>
      <div>${esc(vergi)}</div>
    </div>
    <div class="logo">${logo}</div>
    <div class="belge">
      <div class="title">TESLİM TUTANAĞI</div>
      <div class="sub">İş Teslim ve Kabul Belgesi</div>
      <table class="meta">
        <tr><td>Tutanak No</td><td>${f(t.tutanakNo)}</td></tr>
        <tr><td>Teklif No</td><td>${f(t.teklifNo)}</td></tr>
        <tr><td>Teslim Tarihi</td><td>${f(trTarih(t.teslimTarihi))}</td></tr>
      </table>
    </div>
  </header>

  <div class="two">
    <div>
      <h2 class="plain">Müşteri</h2>
      <div class="card">
        ${row('Ad Soyad / Unvan', t.musFirma)}
        ${row('Yetkili', t.musYetkili)}
        ${row('Telefon', t.musTelefon)}
        ${row('E-posta', t.musEmail)}
        <div class="kv"><span class="k">Müşteri türü</span>
          <span class="opt">${box(t.musTur === 'tuketici')}Bireysel (tüketici)</span>
          <span class="opt">${box(t.musTur === 'isletme')}İşletme (tacir)</span></div>
      </div>
    </div>
    <div>
      <h2 class="plain">Proje</h2>
      <div class="card">
        ${row('Proje adı', t.projeAdi)}
        ${row('Montaj adresi', t.montajAdresi)}
        ${row('Montaj başlangıç', trTarih(t.montajBaslangic))}
        ${row('Montaj bitiş', trTarih(t.montajBitis))}
        ${row('Teslim tarihi / saati', [trTarih(t.teslimTarihi), t.teslimSaati].filter(Boolean).join(' · '))}
      </div>
    </div>
  </div>

  ${h2('Teslim edilen işler', 'Teklifteki kalemlerle birebir')}
  <table class="grid">
    <thead><tr><th style="width:7mm">#</th><th style="width:44mm">Ürün / Sistem</th><th>Model, ölçü, renk, kumaş / cam</th><th style="width:13mm">Adet</th><th style="width:40mm">Motor / kumanda seri no</th></tr></thead>
    <tbody>${kalemler.map((k, i) => `<tr><td class="n">${i + 1}</td><td>${esc(k.urun)}</td><td>${esc(k.ozellik)}</td><td>${esc(k.adet)}</td><td>${esc(k.seri)}</td></tr>`).join('')}</tbody>
  </table>

  ${h2('Müşteriye teslim edilenler')}
  <div class="line">
    <span class="opt">${box(!!t.kumandaAdet)}Kumanda ${f(t.kumandaAdet, '9mm')} adet</span>
    <span class="opt">${box(!!t.anahtarAdet)}Anahtar ${f(t.anahtarAdet, '9mm')} adet</span>
    <span class="opt">${box(t.kilavuzVerildi)}Kullanım ve bakım kılavuzu</span>
    <span class="opt">${box(t.garantiBelgesiVerildi)}Garanti belgesi</span>
    <div style="margin-top:2mm">
      <span class="opt">${box(!!t.faturaNo)}Fatura No ${f(t.faturaNo, '30mm')}</span>
      <span class="opt">${box(t.egitimVerildi)}Kullanım eğitimi verildi; açma-kapama, temizlik ve fırtına / kar uyarıları anlatıldı</span>
    </div>
  </div>

  ${h2('Teslim anında görülen eksik ve kusurlar')}
  <div class="line">
    <span class="opt">${box(!eksikVar && t.imzalandi)}Gözle görülür eksik veya kusur tespit edilmemiştir.</span>
    <span class="opt">${box(eksikVar)}Aşağıdaki eksik / kusurlar tespit edilmiştir.</span>
  </div>
  <table class="grid">
    <thead><tr><th style="width:7mm">#</th><th>Eksik / kusur açıklaması</th><th style="width:38mm">Tamamlanacağı tarih</th></tr></thead>
    <tbody>${eksikler.map((e, i) => `<tr><td class="n">${i + 1}</td><td>${esc(e.aciklama)}</td><td>${esc(trTarih(e.tarih))}</td></tr>`).join('')}</tbody>
  </table>

  ${h2('Notlar', 'Firma veya müşteri tarafından eklenecek açıklamalar')}
  <div class="writebox">${esc(t.notlar)}</div>

  ${h2('Müşterinin görüş ve çekinceleri')}
  <div class="writebox kisa">${esc(t.gorus)}</div>
  <div class="line">
    ${box(t.fotoRiza)}Projeme ait fotoğraf ve videoların, adres ve kimlik bilgim paylaşılmadan firmanın tanıtım mecralarında kullanılmasına izin veriyorum.
    <span style="white-space:nowrap">&nbsp; İmza: <span class="blank" style="min-width:26mm"></span></span>
    <span class="note">(İsteğe bağlıdır; izin vermemek teslimi etkilemez.)</span>
  </div>
  ${paraf}`;

  const sayfaKontrol = kontrolVar ? `
  <div class="yeni">
    ${ince}
    ${h2('Teslim kontrolleri', 'Müşteriyle birlikte, çalıştırılarak yapılır')}
    <div class="cols"><div>${sol.join('')}</div><div>${sag.join('')}</div></div>
    <div class="line ust">
      <div class="kv" style="margin:0"><span class="k">Kontrolü yapan</span>${f(t.teslimEden)}<span class="k" style="flex-basis:14mm;margin-left:4mm">İmza</span><span class="blank"></span></div>
    </div>
    ${paraf}
  </div>` : '';

  const EKSIK_NO = 3; // "Teslim anında görülen eksik ve kusurlar" her zaman 3. bölümdür
  const sayfaSon = `
  <div class="yeni">
    ${ince}
    ${h2('Garanti ve bakım', 'Başlangıç: teslim tarihi')}
    <div class="line">
      <b>Garanti süresi ${yil} yıldır</b> ve teslim tarihinde başlar. Taşıyıcı sistem ve alüminyum profil, motor ve otomasyon, kumaş / cam / panel,
      elektronik donanım (kumanda, sensör, LED, ısıtıcı) ile işçilik ve montaj garanti kapsamındadır. Onarımda geçen süre garanti süresine eklenir.
    </div>
    <div class="line note">
      <b>Garanti kapsamı dışında kalan haller:</b> kullanım kılavuzuna aykırı kullanım; yetkisiz kişilerce yapılan müdahale, söküm veya tadilat;
      kılavuzda belirtilen rüzgâr ve kar yükü sınırlarının aşılması; dış darbe, yangın, sel, deprem gibi mücbir sebepler; şebeke kaynaklı elektrik arızaları.
    </div>
    <div class="line note">
      <b>Bakım talimatı:</b>
      <ul class="bakim">${BAKIM.map((b) => `<li>${b}</li>`).join('')}</ul>
      Servis ve bakım randevusu: ${f(servis, '55mm')}
    </div>
    <div class="line bakimsart">
      <b>Yıllık bakım şartı:</b> Yıllık bakımı yaptırılmayan ürünlerde bakımsızlıktan kaynaklanan arızalar garanti kapsamı dışındadır.
      İşletme müşterilerde yıllık bakımların yaptırılmaması hâlinde ürün garanti kapsamı dışında kalır. Tüketicinin yasal hakları saklıdır.
    </div>

    ${h2('Beyanlar')}
    <ol class="clauses">
      <li>Yukarıda dökümü yapılan iş, belirtilen adreste tamamlanarak çalışır durumda teslim edilmiş; müşteri veya yetkilisi tarafından birlikte kontrol edilerek teslim alınmıştır.</li>
      <li>Teslim anında yapılan kontrolde, ${EKSIK_NO}. bölümde yazılanlar dışında gözle görülür eksik veya kusur tespit edilmemiştir. Bu beyan müşterinin yasal haklarını ortadan kaldırmaz.</li>
      <li>${EKSIK_NO}. bölümde yazılı eksikler, karşılarında belirtilen tarihe kadar ücretsiz tamamlanacak; tamamlandığında bu tutanağa ek tutanak düzenlenecektir.</li>
      <li>Garanti süresi teslim tarihinde başlar. Tüketicinin 6502 sayılı Kanun'dan doğan hakları saklıdır.</li>
      <li>Sonradan fark edilen sorunların gecikmeden servis hattına bildirilmesi rica olunur. İşletme müşteriler, işi teslimden itibaren 8 gün içinde gözden geçirip tespit ettikleri ayıpları yazılı olarak; sonradan ortaya çıkanları ise öğrendiklerinde gecikmeden bildirir (TBK m. 474, 477).</li>
      <li>Teslim alan, müşteri adına teslim almaya yetkili olduğunu beyan eder.</li>
    </ol>

    <div class="sign">
      <div class="sbox">
        <div class="st"><span>TESLİM EDEN</span><small>Firma</small></div>
        <div class="sb">
          ${row('Ad Soyad', t.teslimEden)}
          ${row('Görevi', t.teslimEdenGorev)}
          ${row('Tarih', trTarih(t.teslimTarihi))}
          <div class="stamp">KAŞE · İMZA</div>
        </div>
      </div>
      <div class="sbox">
        <div class="st"><span>TESLİM ALAN</span><small>Müşteri / yetkilisi</small></div>
        <div class="sb">
          ${row('Ad Soyad', t.teslimAlan)}
          ${row('Unvan / yakınlık', t.teslimAlanUnvan)}
          ${row('Tarih', trTarih(t.teslimTarihi))}
          <div class="stamp">İMZA · (işletmelerde KAŞE)</div>
        </div>
      </div>
    </div>

    <div class="line note ust">
      <b>İmzadan kaçınma hâlinde:</b> ${box(false)}Müşteri imzadan imtina etmiştir. Sebep: <span class="blank" style="min-width:48mm"></span>
      &nbsp; Tanık 1: <span class="blank" style="min-width:26mm"></span> &nbsp; Tanık 2: <span class="blank" style="min-width:26mm"></span>
    </div>
    <div class="note alt">
      Bu tutanak iki nüsha düzenlenmiş, bir nüshası müşteriye verilmiştir.
      <b>Kişisel veriler:</b> Bu tutanaktaki kişisel verileriniz sözleşmenin ifası, garanti ve servis hizmetleri ile yasal yükümlülüklerin yerine getirilmesi amacıyla
      6698 sayılı Kanun'a uygun olarak işlenir.${company.website ? ` Ayrıntılı aydınlatma metni: ${esc(company.website)}` : ''}
    </div>
  </div>`;

  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"/>
<style>
  @page { size: A4; margin: 8mm; }
  @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=block');
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { font-family: 'Montserrat', 'Helvetica Neue', Arial, sans-serif; font-size: 8.2pt; line-height: 1.35; color: #0f172a;
         -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  /* Gerçek iç boşluk: webde (html2canvas) @page kenar boşluğu yok sayılır. */
  .sheet { padding: 7mm 8mm 0; }
  .yeni { break-before: page; page-break-before: always; }
  header { display: flex; gap: 6mm; align-items: center; border-bottom: 2px solid #1E293B; padding-bottom: 4mm; }
  .firma { flex: 1; font-size: 7.4pt; color: #475569; }
  .fname { font-size: 10.5pt; font-weight: 700; color: #1E293B; margin-bottom: 1mm; }
  .logo { width: 34mm; height: 22mm; display: flex; align-items: center; justify-content: center; }
  .logo img { max-width: 100%; max-height: 100%; }
  .belge { flex: 1; text-align: right; }
  .title { font-size: 15pt; font-weight: 700; color: #1E293B; letter-spacing: .6px; }
  .sub { font-size: 7.2pt; color: #b08d3c; font-weight: 600; letter-spacing: 1.2px; text-transform: uppercase; margin-bottom: 1.5mm; }
  .ince { display: flex; justify-content: space-between; align-items: baseline; gap: 6mm; border-bottom: 2px solid #1E293B; padding-bottom: 2mm;
          font-size: 7.6pt; color: #475569; }
  .ince b { color: #1E293B; font-size: 9pt; }
  table { border-collapse: collapse; width: 100%; }
  .meta { width: auto; margin-left: auto; font-size: 7.4pt; }
  .meta td { padding: .4mm 0 .4mm 3mm; text-align: right; color: #64748b; }
  .meta td:last-child { min-width: 30mm; }
  .val { color: #1d3a8a; font-weight: 600; display: inline-block; border-bottom: 1px solid #cbd5e1; min-width: 28mm; padding: 0 1mm; text-align: left; }
  .blank { display: inline-block; border-bottom: 1px solid #94a3b8; min-width: 28mm; height: 3.6mm; vertical-align: bottom; }
  h2 { font-size: 8.2pt; font-weight: 700; color: #fff; background: #1E293B; margin: 3.4mm 0 0; padding: 1.2mm 2.5mm;
       letter-spacing: .6px; text-transform: uppercase; display: flex; justify-content: space-between; align-items: center;
       break-after: avoid; page-break-after: avoid; }
  h2 small { font-weight: 500; text-transform: none; letter-spacing: 0; color: #e2c77a; font-size: 7pt; }
  .two { display: flex; gap: 4mm; }
  .two > div { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .card { flex: 1; border: 1px solid #d6dde6; border-top: 0; padding: 2mm 2.5mm 2.5mm; background: #f8fafc; }
  .kv { display: flex; align-items: flex-end; gap: 2mm; margin-top: 1.5mm; }
  .kv .k { color: #64748b; white-space: nowrap; flex: 0 0 26mm; font-size: 7.6pt; }
  .kv .val, .kv .blank { flex: 1; min-width: 0; }
  .cb { display: inline-block; width: 3.3mm; height: 3.3mm; border: 1px solid #475569; background: #fff; vertical-align: -0.6mm;
        text-align: center; font-size: 7.5pt; line-height: 3.1mm; color: #1d3a8a; font-weight: 700; margin-right: 1mm; }
  .opt { margin-right: 4mm; white-space: nowrap; }
  .grid th { background: #eef2f6; color: #1E293B; font-weight: 600; font-size: 7.4pt; text-align: left; padding: 1.3mm 2mm; border: 1px solid #d6dde6; }
  .grid td { border: 1px solid #d6dde6; padding: 1mm 2mm; height: 6.2mm; vertical-align: middle; color: #1d3a8a; font-weight: 600; }
  .grid td.n { color: #64748b; font-weight: 500; text-align: center; width: 7mm; }
  .cols { display: flex; gap: 4mm; margin-top: 3mm; align-items: flex-start; }
  .cols > div { flex: 1; min-width: 0; }
  .chk { margin-bottom: 3mm; }
  .chk th { background: #eef2f6; color: #1E293B; font-weight: 600; font-size: 7.2pt; padding: 1.1mm 1.5mm; border: 1px solid #d6dde6; text-align: center; }
  .chk th:first-child { text-align: left; }
  .chk td { border: 1px solid #d6dde6; padding: 1.05mm 1.5mm; font-size: 7.6pt; text-align: center; width: 10mm; }
  .chk td:first-child { text-align: left; width: auto; }
  .chk .cb { margin: 0; }
  .line { border: 1px solid #d6dde6; border-top: 0; padding: 2mm 2.5mm; }
  .line.ust { border-top: 1px solid #d6dde6; margin-top: 3mm; }
  .bakimsart { background: #fbf6e9; border-left: 3px solid #b08d3c; }
  .bakim { margin: 1mm 0 1.5mm; padding-left: 4.5mm; }
  .clauses { margin: 0; padding: 2mm 2.5mm 2mm 7mm; border: 1px solid #d6dde6; border-top: 0; font-size: 7.6pt; text-align: justify; }
  .clauses li { margin-bottom: 1mm; }
  .note { font-size: 7.2pt; color: #475569; }
  .note.alt { font-size: 6.6pt; margin-top: 3mm; }
  .writebox { border: 1px solid #d6dde6; border-top: 0; min-height: 22mm; padding: 1.5mm 2.5mm; color: #1d3a8a; font-weight: 600; white-space: pre-wrap; }
  .writebox.kisa { min-height: 13mm; }
  .sign { display: flex; gap: 4mm; margin-top: 4mm; break-inside: avoid; page-break-inside: avoid; }
  .sbox { flex: 1; border: 1.2px solid #1E293B; }
  .sbox .st { background: #1E293B; color: #fff; font-weight: 700; padding: 1.3mm 2.5mm; letter-spacing: .6px; font-size: 8pt;
              display: flex; justify-content: space-between; }
  .sbox .st small { color: #e2c77a; font-weight: 500; }
  .sbox .sb { padding: 1mm 2.5mm 2.5mm; }
  .stamp { margin-top: 2.5mm; height: 34mm; border: 1px dashed #94a3b8; border-radius: 1.5mm; display: flex; align-items: flex-end;
           justify-content: center; padding-bottom: 1.2mm; color: #94a3b8; font-size: 7pt; letter-spacing: 1.5px; }
  .paraf { text-align: right; font-size: 6.8pt; color: #64748b; margin-top: 3mm; }
  .paraf i { display: inline-block; width: 12mm; border-bottom: 1px solid #94a3b8; margin: 0 2mm 0 1mm; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  thead { display: table-header-group; }
</style></head><body><div class="sheet">
${sayfa1}
${sayfaKontrol}
${sayfaSon}
</div></body></html>`;
}
