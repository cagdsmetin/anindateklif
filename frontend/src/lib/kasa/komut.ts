import { adNorm, bugunIso } from './cari';

// Söylenen/yazılan Türkçe cümleyi kasa kaydına ya da soruya çevirir.
// Cihazda çalışır: internet, ücret ve bekleme yok. Sonuç hiçbir zaman
// doğrudan kaydedilmez; ekranda dolu form olarak onaya sunulur.

export type Islem = 'aldim' | 'verdim' | 'alacak' | 'verecek';
export type BilinenKisi = { ad: string; key: string; tedarikci?: boolean };
export type Kayit = {
  tip: 'kayit';
  islem: Islem;
  islemBelli: boolean; // false: yön cümleden anlaşılmadı, kullanıcı seçmeli
  tutar: number; // 0: söylenmedi
  paraBirimi: 'TRY' | 'USD' | 'EUR';
  kisi: string;
  kisiKey: string;
  adaylar: BilinenKisi[]; // birden çok eşleşme: kullanıcı seçer
  kategori: string;
  yontem: string;
  tarih: string;
  vade: string;
  notlar: string;
  cariyeIsle: boolean;
  kisiBelli: boolean; // kişi rehberden ya da açık bir ekten ("Serkan'dan") çıktı
  paraBelli: boolean; // para birimi söylendi
};
export type Soru = { tip: 'soru'; soru: 'bakiye' | 'kisi' | 'bugun' | 'ay' | 'alacak' | 'verecek' | 'geciken'; kisiKey: string; kisi: string };
export type Emir = { tip: 'emir'; emir: 'kaydet' | 'iptal' | 'geriAl' | 'hatirlat'; kisiKey: string; kisi: string };
export type Sonuc = Kayit | Soru | Emir | { tip: 'anlasilmadi' };

const SAYI: Record<string, number> = {
  sıfır: 0, bir: 1, iki: 2, üç: 3, dört: 4, beş: 5, altı: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kırk: 40,
  elli: 50, altmış: 60, yetmiş: 70, seksen: 80, doksan: 90,
};
const AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];
const GUNLER = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'];

const EKLER = new Set(['den', 'dan', 'ten', 'tan', 'e', 'a', 'ye', 'ya', 'ne', 'na', 'in', 'ın', 'un', 'ün', 'nin', 'nın', 'nun', 'nün', 'i', 'ı', 'u', 'ü', 'yi', 'yı', 'yu', 'yü',
  'de', 'da', 'te', 'ta', 'le', 'la', 'yle', 'yla', 'nden', 'ndan', 'lik', 'lık', 'luk', 'lük', 'si', 'sı', 'su', 'sü', 'sine', 'sına', 'ini', 'ını', 'sini', 'sını', 'ler', 'lar', 'leri', 'ları', 'ci', 'cı', 'm', 'im', 'ım']);
// "su" gibi kısa kökler yalnız tam eşleşir; "cam" kökü "Camcı"yı yutmasın.
const kokMu = (tok: string, kok: string) => tok === kok || (kok.length >= 4 && tok.startsWith(kok) && EKLER.has(tok.slice(kok.length)));

const GIDER: [string, string[]][] = [
  ['Kira', ['kira', 'kirası', 'kirasını', 'kirayı']],
  ['Maaş', ['maaş', 'yevmiye', 'işçilik', 'avans', 'prim', 'ikramiye', 'harçlık']],
  ['Fatura', ['fatura', 'elektrik', 'su', 'doğalgaz', 'internet', 'telefon']],
  ['Vergi', ['vergi', 'sgk', 'bağkur', 'kdv', 'stopaj', 'muhasebe', 'muhasebeci']],
  ['Ulaşım', ['yakıt', 'benzin', 'mazot', 'motorin', 'otopark', 'nakliye', 'kargo', 'otobüs', 'taksi', 'köprü', 'hgs', 'ulaşım', 'lastik']],
  ['Malzeme', ['malzeme', 'cam', 'profil', 'alüminyum', 'vida', 'silikon', 'kumaş', 'motor', 'hırdavat', 'parça', 'ürün', 'mal', 'boya', 'demir']],
  ['Diğer Gider', ['yemek', 'çay', 'market', 'kırtasiye', 'temizlik', 'tamir', 'bakım', 'sigorta', 'reklam', 'kahvaltı', 'masraf', 'gider', 'harcama']],
];
const GELIR: [string, string[]][] = [
  ['Servis Geliri', ['servis', 'tamir', 'bakım']],
  ['Hizmet', ['hizmet', 'montaj', 'işçilik', 'keşif']],
  ['Satış', ['satış', 'satıştan', 'kapora', 'peşinat']],
  ['Diğer Gelir', ['gelir', 'kira', 'faiz']],
];
// Kişi gibi işlenmemesi gereken giderler: borcu kapatmaz, doğrudan harcamadır.
const CARI_DISI = new Set(['Kira', 'Maaş', 'Fatura', 'Vergi', 'Ulaşım', 'Diğer Gider']);

const DOLGU = new Set(['lira', 'bana', 'bize', 'benim', 'bizim', 'ben', 'biz', 'ona', 'ondan', 'için', 'diye', 'olarak', 'ile', 've', 'para', 'parası', 'parasını', 'tane', 'bu', 'şu', 'o',
  'var', 'yok', 'kasaya', 'kasadan', 'kasa', 'kayıt', 'kaydet', 'ekle', 'yaz', 'yazar', 'mısın', 'misin', 'et', 'yap', 'yaptım', 'yaptı', 'ettim', 'etti', 'ettik', 'işle', 'gir', 'tutar', 'tutarında', 'toplam',
  'borç', 'borcu', 'borcum', 'borcumuz', 'borcuna', 'borcunu', 'alacak', 'alacağım', 'alacağımız', 'verecek', 'vereceğim', 'veresiye', 'peşin', 'elden', 'vadeli', 'vadeyle', 'vade', 'ödeme', 'ödemesi', 'ödemesini', 'tahsilat', 'tahsil',
  'bey', 'beye', 'beyden', 'hanım', 'hanıma', 'hanımdan', 'abi', 'abiye', 'abiden', 'usta', 'ustaya', 'ustadan', 'hesaba', 'hesabına', 'hesabından', 'hesabıma', 'bankadan', 'bankaya', 'bugün', 'dün', 'az', 'önce', 'şimdi', 'lütfen', 'tamam', 'evet', 'yeni', 'bir', 'miktar', 'kadar', 'daha',
  'olsun', 'olacak', 'değil', 'hayır', 'yanlış', 'düzelt', 'değiştir', 'tutarı', 'tutarını', 'kuruş', 'vardı', 'karşılığı', 'karşılık', 'ücreti', 'ücretini', 'bedeli', 'bedelini']);

const FIIL: [Islem, RegExp][] = [
  ['verecek', /^(borçlandım|borçlandık|borçluyum|borçluyuz|borcum|borcumuz|vereceğim|vereceğiz|ödeyeceğim|ödeyeceğiz|vereceğim|vereceğimiz)$/],
  ['alacak', /^(borçlandı|borçlu|alacağım|alacağız|alacağımız|verecek|ödeyecek|getirecek)$/],
  ['verdim', /^(verdim|verdik|ödedim|ödedik|gönderdim|gönderdik|yolladım|yolladık|yatırdım|yatırdık|harcadım|harcadık|attım|attık|çıktı|çıkış|ödendi|verildi|gider|masraf|harcama)$/],
  ['aldim', /^(aldım|aldık|geldi|girdi|giriş|alındı|ödedi|ödediler|verdi|verdiler|gönderdi|gönderdiler|yatırdı|yatırdılar|attı|yolladı|getirdi|tahsil|tahsilat|sattım|sattık|gelir|kazandım|kazandık)$/],
];
const FIIL_TUM = FIIL.map(([, r]) => r);

type Tok = { ham: string; n: string; kesme: string; kul: boolean }; // kesme: kesme işaretinden sonraki ek

function parcala(metin: string): Tok[] {
  return metin
    .replace(/[’‘`´]/g, "'")
    .replace(/₺/g, ' lira ').replace(/\$/g, ' dolar ').replace(/€/g, ' euro ')
    .replace(/(\d)(?=[a-zçğıöşü])/gi, '$1 ')
    .split(/\s+/)
    .map((h) => h.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}']+$/gu, ''))
    .filter(Boolean)
    .map((h) => {
      const i = h.indexOf("'");
      return { ham: i > 0 ? h.slice(0, i) : h, n: adNorm(i > 0 ? h.slice(0, i) : h), kesme: i > 0 ? adNorm(h.slice(i + 1)) : '', kul: false };
    });
}

/** "5.000" → 5000, "1.250,50" → 1250.5, "2,5" → 2.5; sayı değilse null. */
export function rakam(s: string): number | null {
  if (!/^\d[\d.,]*$/.test(s)) return null;
  let t = s.replace(/[.,]+$/, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else t = t.replace(',', '.');
  const v = Number(t);
  return isFinite(v) ? v : null;
}

const carpan = (n: string) => (/^bin(e|i|lik|lira|den|ini)?$/.test(n) ? 1000 : /^milyon(a|u|luk)?$/.test(n) ? 1e6 : n === 'yüz' ? 100 : 0);
const paraMi = (n: string): '' | 'TRY' | 'USD' | 'EUR' =>
  /^(tl|try|lira|liralık|liraya|lirayı|liradan|lirasını|türklirası)$/.test(n) ? 'TRY' : /^(dolar|dolara|doları|dolarlık|usd)$/.test(n) ? 'USD' : /^(euro|avro|yuro|euroluk|euroya|avroya|eur)$/.test(n) ? 'EUR' : '';

/** i konumundan başlayan sayı öbeğini okur: "5 bin 500", "yüz elli bin", "beş buçuk bin". */
// "5 bin 30 gün vadeli": 30 tutarın devamı değil, vadedir.
const SURE = /^(gün|günlük|güne|günü|hafta|haftalık|haftaya|ay|aylık|aya)$/;
function sureMi(t: Tok[], j: number): boolean {
  let m = j;
  while (t[m] && !t[m].kul && (rakam(t[m].n) != null || SAYI[t[m].n] != null)) m++;
  return m > j && !!t[m] && (SURE.test(t[m].n) || AYLAR.some((a) => kokMu(t[m].n, a)));
}
function sayiOku(t: Tok[], i: number): { deger: number; son: number } | null {
  let toplam = 0, ara = 0, j = i, okundu = false, sonRakam = false;
  for (; j < t.length; j++) {
    if (t[j].kul || (toplam > 0 && ara === 0 && sureMi(t, j))) break;
    const n = t[j].n;
    const r = rakam(n);
    if (r != null) {
      if (sonRakam) break;
      ara += r; okundu = true; sonRakam = true;
    } else if (SAYI[n] != null) {
      if (sonRakam) break;
      ara += SAYI[n]; okundu = true;
    } else if (n === 'buçuk' && okundu) { ara += 0.5; sonRakam = false;
    } else if (n === 'yarım' && carpan(t[j + 1]?.n || '')) { ara += 0.5; okundu = true;
    } else if (carpan(n)) {
      const c = carpan(n);
      if (c === 100) ara = (ara || 1) * 100;
      else { toplam += (ara || 1) * c; ara = 0; }
      okundu = true; sonRakam = false;
    } else break;
    if (t[j].kesme) { j++; break; }
  }
  return okundu ? { deger: Math.round((toplam + ara) * 100) / 100, son: j } : null;
}

const ekle = (d: Date, gun: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + gun);
const ayEkle = (d: Date, ay: number) => {
  const son = new Date(d.getFullYear(), d.getMonth() + ay + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + ay, Math.min(d.getDate(), son));
};
const kul = (t: Tok[], a: number, b: number) => { for (let i = a; i < b; i++) t[i].kul = true; };

/** Tarih sözlerini bulur ve tüketir. ileri: vade; geri: işlem günü; gun: yönü bağlama göre seçilecek açık tarih. */
function tarihBul(t: Tok[], simdi: Date): { ileri: Date | null; geri: Date | null; acik: { ay: number; gun: number; yil: number } | null } {
  let ileri: Date | null = null, geri: Date | null = null, acik: { ay: number; gun: number; yil: number } | null = null;
  for (let i = 0; i < t.length; i++) {
    if (t[i].kul) continue;
    const n = t[i].n, s = t[i + 1]?.n || '';
    const tam = /^(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?$/.exec(n);
    if (tam && (tam[3] || /\//.test(n)) && +tam[1] >= 1 && +tam[1] <= 31 && +tam[2] >= 1 && +tam[2] <= 12) {
      acik = { gun: +tam[1], ay: +tam[2] - 1, yil: tam[3] ? (+tam[3] < 100 ? 2000 + +tam[3] : +tam[3]) : 0 };
      kul(t, i, i + 1); continue;
    }
    if (n === 'bugün') { geri = simdi; kul(t, i, i + 1); continue; }
    if ((n === 'evvelsi' || n === 'evvelki' || n === 'önceki') && s === 'gün') { geri = ekle(simdi, -2); kul(t, i, i + 2); continue; }
    if (n === 'dün') { geri = ekle(simdi, -1); kul(t, i, i + 1); continue; }
    if (/^yarın(a)?$/.test(n)) { ileri = ekle(simdi, 1); kul(t, i, i + 1); continue; }
    if (/^haftaya$/.test(n)) {
      const g = GUNLER.findIndex((x) => kokMu(s, x));
      ileri = ekle(simdi, g >= 0 ? ((g - simdi.getDay() + 7) % 7) + (((g + 6) % 7) >= ((simdi.getDay() + 6) % 7) ? 7 : 0) : 7);
      kul(t, i, i + (g >= 0 ? 2 : 1)); if (t[i + 2]?.n === 'günü' && g >= 0) kul(t, i + 2, i + 3); continue;
    }
    if (/^(gelecek|önümüzdeki)$/.test(n) && /^(ay|aya|hafta|haftaya)$/.test(s)) { ileri = s.startsWith('ay') ? ayEkle(simdi, 1) : ekle(simdi, 7); kul(t, i, i + 2); continue; }
    if (n === 'ay' && /^son(u|una|unda)$/.test(s)) { ileri = new Date(simdi.getFullYear(), simdi.getMonth() + 1, 0); kul(t, i, i + 2); continue; }
    if (n === 'ayın') {
      const r = sayiOku(t, i + 1);
      if (r && r.deger >= 1 && r.deger <= 31) {
        const ay = r.deger >= simdi.getDate() ? simdi : ayEkle(new Date(simdi.getFullYear(), simdi.getMonth(), 1), 1);
        ileri = new Date(ay.getFullYear(), ay.getMonth(), Math.min(r.deger, new Date(ay.getFullYear(), ay.getMonth() + 1, 0).getDate()));
        kul(t, i, r.son); continue;
      }
    }
    const r = sayiOku(t, i);
    if (r) {
      const b = t[r.son]?.n || '', d = t[r.son + 1]?.n || '';
      const birim = /^(gün|günlük|güne)$/.test(b) ? 'g' : /^(hafta|haftalık|haftaya)$/.test(b) ? 'h' : /^(ay|aylık|aya)$/.test(b) ? 'a' : '';
      if (birim && r.deger >= 1 && r.deger <= 365) {
        const k = Math.round(r.deger);
        const once = d === 'önce';
        const yon = once ? -1 : 1;
        const hedef = birim === 'a' ? ayEkle(simdi, yon * k) : ekle(simdi, yon * k * (birim === 'h' ? 7 : 1));
        if (once) geri = hedef; else if (/^(sonra|sonraya|vadeli|vadeyle|vade|içinde)$/.test(d) || /[ea]$|lık$|lik$|lük$/.test(b)) ileri = hedef; else { i = r.son - 1; continue; }
        kul(t, i, r.son + 1); if (/^(önce|sonra|sonraya|vadeli|vadeyle|vade|içinde)$/.test(d)) kul(t, r.son + 1, r.son + 2);
        continue;
      }
      const a = AYLAR.findIndex((x) => kokMu(b, x));
      if (a >= 0 && r.deger >= 1 && r.deger <= 31 && Number.isInteger(r.deger)) {
        const y = rakam(t[r.son + 1]?.n || '');
        const yil = y && y >= 2000 && y < 2100 ? y : 0;
        acik = { gun: r.deger, ay: a, yil };
        kul(t, i, r.son + (yil ? 2 : 1)); continue;
      }
      i = r.son - 1; continue;
    }
    const g = GUNLER.findIndex((x) => kokMu(n, x));
    if (g >= 0 && (s === 'günü' || s === 'gününe' || t[i].kesme || n !== GUNLER[g])) { ileri = ekle(simdi, ((g - simdi.getDay() + 7) % 7) || 7); kul(t, i, i + (s.startsWith('gün') ? 2 : 1)); }
  }
  return { ileri, geri, acik };
}

const GENEL = new Set(['ltd', 'şti', 'aş', 'a.ş', 'san', 'tic', 'ticaret', 'sanayi', 'limited', 'şirketi', 'inşaat', 'yapı', 'cam', 'balkon', 'mimarlık', 'mühendislik', 'bey', 'hanım', 'usta', 'abi', 've']);
const yumusak = (a: string) => a.replace(/t$/, 'd').replace(/p$/, 'b').replace(/ç$/, 'c').replace(/k$/, 'ğ');
function adTokEs(tok: Tok, ad: string): boolean {
  if (tok.n === ad) return true;
  if (tok.kesme || ad.length < 3) return false;
  return [ad, yumusak(ad)].some((x) => tok.n.startsWith(x) && EKLER.has(tok.n.slice(x.length)));
}

// Kişi adından sonra gelip adın parçası olmayan sözler (zaman, yöntem, soru).
const AD_DISI = /^(ne|kaç|nedir|kim|mu|mı|mi|mü|göster|listele|hesab\S*|hesap|durumu|borçlar\S*|hatırlat\S*|mesaj|whatsapp|geri|nakit|nakten|kart\S*|kredi|pos\S*|havale\S*|eft|fast|iban\S*|banka\S*|çek|çekle|senet\S*|yarın\S*|sabah|akşam|öğlen|haftaya|gelecek|önümüzdeki|evvelsi|evvelki|önceki|ayın|son\S*|içinde|artık|yine|tekrar|toplam\S*|gecik\S*|vades\S*|veresiye|vadeli|aradı|geçen|yarım|buçuk)$/;
const UNVAN = new Set(['ltd', 'şti', 'aş', 'a.ş', 'a', 'ş', 'san', 'tic', 'ticaret', 'sanayi', 'limited', 'şirketi', 've']);
const katSozu = (n: string) => [...GIDER, ...GELIR].some(([, l]) => l.some((k) => kokMu(n, k)));
const adSozu = (x?: Tok) => !!x && !x.kul && !DOLGU.has(x.n) && !AD_DISI.test(x.n) && !FIIL_TUM.some((r) => r.test(x.n)) && !paraMi(x.n) && sayiDegil(x.n) && !rakamli(x.n)
  && !SURE.test(x.n) && !AYLAR.some((a) => kokMu(x.n, a)) && !GUNLER.some((g) => kokMu(x.n, g));
const rakamli = (n: string) => /\d/.test(n);

function kisiBul(t: Tok[], bilinen: BilinenKisi[]): { es: BilinenKisi[]; bas: number; son: number } | null {
  let iyi: { es: BilinenKisi[]; bas: number; son: number; puan: number } | null = null;
  for (const k of bilinen) {
    const ad = adNorm(k.ad).split(/[\s.,]+/).filter(Boolean);
    if (!ad.length) continue;
    for (let i = 0; i < t.length; i++) {
      if (t[i].kul || !adTokEs(t[i], ad[0])) continue;
      let u = 1;
      while (u < ad.length && t[i + u] && !t[i + u].kul && adTokEs(t[i + u], ad[u])) u++;
      if (u < ad.length && ad.slice(0, u).every((x) => GENEL.has(x) || kategoriKok(x))) continue;
      // "Ahmet Kaya'dan" derken rehberdeki "Ahmet Yılmaz"a yazma: eşleşen son
      // söz eksizse ve ardından başka bir ad geliyorsa bu yeni bir kişidir.
      const bit = t[i + u - 1], ard = t[i + u];
      const yalin = !bit.kesme && bit.n === ad[u - 1];
      const tamAd = ad.slice(u).every((x) => UNVAN.has(x));
      if (yalin && adSozu(ard) && (ard.kesme || (!tamAd && !katSozu(ard.n)))) continue;
      if (!tamAd && i > 0 && adSozu(t[i - 1]) && !t[i - 1].kesme && !katSozu(t[i - 1].n) && !/(dan|den|tan|ten)$/.test(t[i - 1].n)) continue;
      // Uzun eşleşme kazanır; tam ad, kısmi addan önce gelir.
      const puan = u * 10 + (u === ad.length ? 5 : 0);
      if (!iyi || puan > iyi.puan) iyi = { es: [k], bas: i, son: i + u, puan };
      else if (puan === iyi.puan && !iyi.es.some((x) => x.key === k.key)) iyi.es.push(k);
    }
  }
  return iyi;
}

const kategoriKok = (x: string) => [...GIDER, ...GELIR].some(([, l]) => l.includes(x));
function kategoriBul(t: Tok[], liste: [string, string[]][], ozel: string[]): { kategori: string; i: number } | null {
  for (const o of ozel) {
    const p = adNorm(o).split(' ');
    const i = t.findIndex((x, k) => !x.kul && p.every((w, d) => t[k + d] && (t[k + d].n === w || kokMu(t[k + d].n, w))));
    if (i >= 0) return { kategori: o, i };
  }
  for (const [kategori, kokler] of liste) {
    const i = t.findIndex((x) => !x.kul && kokler.some((k) => kokMu(x.n, k)));
    if (i >= 0) return { kategori, i };
  }
  return null;
}

// Yönelme eki ("Ahmete") atılırken "Ayşe", "Fatma" gibi kendisi e/a ile biten adlar bozulmasın.
const SESLI_AD = new Set(['ayşe', 'fatma', 'emine', 'hatice', 'elife', 'melike', 'merve', 'selma', 'sema', 'seda', 'eda', 'esma', 'esra', 'kübra', 'büşra', 'leyla', 'zehra', 'rabia', 'hülya', 'derya', 'sevda', 'tuğba', 'tuba',
  'mustafa', 'musa', 'isa', 'rıza', 'murtaza', 'kaya', 'tolga', 'arda', 'eda', 'ece', 'gamze', 'nilüfer', 'ebe', 'hale', 'jale', 'lale', 'şule', 'güle', 'nese', 'neşe', 'ayla', 'selda', 'belma', 'sıla', 'asya', 'deniz', 'usta', 'cemre', 'emre', 'yunus emre', 'cüneyt', 'oya', 'suna', 'nalan', 'mine', 'defne']);
function ekAt(tok: Tok, islem: Islem): string {
  if (tok.kesme) return tok.ham;
  const n = tok.n, kes = (k: number) => tok.ham.slice(0, tok.ham.length - k);
  if (/(dan|den|tan|ten)$/.test(n) && n.length > 5) return kes(3);
  if ((islem === 'verdim' || islem === 'verecek') && !SESLI_AD.has(n)) {
    if (/[aıoueiöü]y[ae]$/.test(n) && n.length > 4) return kes(2);
    if (/[^aıoueiöü][ae]$/.test(n) && n.length > 4) return kes(1);
  }
  return tok.ham;
}
const baslik = (s: string) => s.split(' ').map((w) => (w ? w[0].replace('i', 'İ').replace('ı', 'I').toUpperCase() + w.slice(1) : w)).join(' ');

export function komutCoz(metin: string, bilinen: BilinenKisi[] = [], secenek: { simdi?: Date; gelirKategorileri?: string[]; giderKategorileri?: string[] } = {}): Sonuc {
  const simdi = secenek.simdi || new Date();
  const t = parcala(metin.slice(0, 500));
  if (!t.length) return { tip: 'anlasilmadi' };
  const duz = ` ${t.map((x) => x.n).join(' ')} `;

  // --- kısa emirler ---
  if (/^ (kaydet|onayla|onaylıyorum|tamam|evet|tamam kaydet|evet kaydet|doğru) $/.test(duz)) return { tip: 'emir', emir: 'kaydet', kisiKey: '', kisi: '' };
  if (/^ (iptal|iptal et|vazgeç|vazgeçtim|hayır|kapat) $/.test(duz)) return { tip: 'emir', emir: 'iptal', kisiKey: '', kisi: '' };
  if (/ (geri al|son kaydı sil|son işlemi sil|sonuncuyu sil|son kaydı geri al) /.test(duz)) return { tip: 'emir', emir: 'geriAl', kisiKey: '', kisi: '' };

  const kisiOn = kisiBul(t, bilinen);
  const tek = kisiOn?.es.length === 1 ? kisiOn.es[0] : null;
  const kisiAd = tek?.ad || '';
  const kisiKey = tek?.key || '';
  if (/ (hatırlat|hatırlatma|mesaj at|mesaj gönder|whatsapp) /.test(duz)) return { tip: 'emir', emir: 'hatirlat', kisiKey, kisi: kisiAd };

  // --- sorular ---
  const soruVar = /\?/.test(metin) || / (ne kadar|kaç|nedir|kim|kimler|kimin|kimden|kime|göster|listele|ne var|ne oldu|durumu|özet|mu|mı|mi|mü|neler) /.test(duz);
  if (soruVar) {
    const s = (soru: Soru['soru']): Soru => ({ tip: 'soru', soru, kisiKey, kisi: kisiAd });
    if (kisiOn) return s('kisi');
    if (/ (gecik\S*|vadesi geç\S*) /.test(duz)) return s('geciken');
    if (/ (vereceğim|vereceklerim|vereceğimiz|verecek|borcum|borcumuz|borçluyum|borçlarım|kime) /.test(duz)) return s('verecek');
    if (/ (alacağım|alacaklarım|alacağımız|alacak|borçlu|borçlular|borcu|kimden) /.test(duz)) return s('alacak');
    if (/ bugün /.test(duz)) return s('bugun');
    if (/ (bu ay|aylık|harcadım|harcadık|kazandım|kazandık|gider|gelir) /.test(duz)) return s('ay');
    if (/ (kasa|kasada|kasam|kasamda|para|param|bakiye|bakiyem|nakit) /.test(duz)) return s('bakiye');
  }

  // --- kayıt ---
  if (kisiOn) kul(t, kisiOn.bas, kisiOn.son);
  const tarih = tarihBul(t, simdi);

  // Tutar: para birimi sözü yanındaki sayı; yoksa en büyük sayı.
  let tutar = 0, paraBirimi: Kayit['paraBirimi'] = 'TRY', tBas = -1, tSon = -1, paraYaninda = false;
  for (let i = 0; i < t.length; i++) {
    if (t[i].kul) continue;
    const r = sayiOku(t, i);
    if (!r) continue;
    // Kendi başına "bir"/"on" çoğunlukla tutar değildir ("bir montaj").
    const tekBir = r.son === i + 1 && t[i].n === 'bir';
    const p = paraMi(t[r.son]?.n || '');
    if ((!tekBir || p) && (p ? !paraYaninda || r.deger > tutar : !paraYaninda && r.deger > tutar)) {
      tutar = r.deger; tBas = i; tSon = r.son + (p ? 1 : 0);
      paraBirimi = p || 'TRY'; paraYaninda = !!p;
      const kr = p ? sayiOku(t, tSon) : null;
      if (kr && kr.deger < 100 && /^kuruş(a|u|luk)?$/.test(t[kr.son]?.n || '')) { tutar = Math.round((tutar + kr.deger / 100) * 100) / 100; tSon = kr.son + 1; i = kr.son; continue; }
    }
    i = r.son - 1;
  }
  if (tBas >= 0) kul(t, tBas, tSon);
  let paraBelli = paraYaninda;
  if (!paraYaninda) { const p = t.find((x) => !x.kul && paraMi(x.n)); if (p) { paraBirimi = paraMi(p.n) as Kayit['paraBirimi']; p.kul = true; paraBelli = true; } }

  // Yöntem
  let yontem = '';
  t.forEach((x) => {
    if (x.kul) return;
    const y = /^(nakit|nakten|elden)$/.test(x.n) ? 'Nakit' : /^(kart|kartla|karttan|kartıyla|kartından|kredi|pos|postan)$/.test(x.n) ? 'Kart'
      : /^(havale|havaleyle|eft|iban|ibana|fast|bankadan|bankaya|banka)$/.test(x.n) ? 'Havale/EFT' : /^(çek|çekle|senet|senetle)$/.test(x.n) ? 'Çek' : '';
    if (y) { yontem = yontem || y; x.kul = true; }
  });

  // Yön
  const ilk = (islem: Islem) => { const r = FIIL.find(([i]) => i === islem)![1]; return t.findIndex((x) => !x.kul && r.test(x.n)); };
  const ablatif = (kisiOn && /(dan|den|tan|ten)$/.test(t[kisiOn.son - 1].kesme || t[kisiOn.son - 1].n)) || t.some((x) => !x.kul && /^(dan|den|tan|ten)$/.test(x.kesme));
  let islem: Islem = 'aldim', belli = true;
  const veresiye = / (veresiye|vadeli|vadeyle|borca|peşin değil) /.test(duz);
  const giderK = kategoriBul(t, GIDER, secenek.giderKategorileri || []);
  // "borcum için 5 bin ödedim", "borcu var 5 bin ödedi": borç sözü değil ödeme belirler.
  const odeyen = [...t].reverse().find((x) => !x.kul && /^(öde|ver|gönder|yolla|yatır|at)(di|dı|tı|ti)(m|k|ler|lar)?$/.test(x.n));
  let malAldi = false;
  if (odeyen && / (borcum|borcumuz|borcu var|borcu vardı) /.test(duz)) islem = /(m|k)$/.test(odeyen.n) ? 'verdim' : 'aldim';
  else if (/ (borcum|borcumuz) /.test(duz)) islem = 'verecek';
  else if (/ (borcu var|borç yaz|borç ekle|alacak yaz|alacak ekle) /.test(duz)) islem = 'alacak';
  else if (/ (verecek yaz|verecek ekle) /.test(duz)) islem = 'verecek';
  // "borç verdim/aldım" bugünkü para hareketidir; veresiye satış/alış değildir.
  else if (/ borç (verdim|verdik) /.test(duz)) islem = 'verdim';
  else if (/ borç (aldım|aldık) /.test(duz)) islem = 'aldim';
  else {
    const sira = (['verecek', 'alacak', 'verdim', 'aldim'] as Islem[]).map((x) => [x, ilk(x)] as const).filter(([, i]) => i >= 0);
    // Cümlenin yüklemi sondadır: "gider" ya da "tahsilat" adı geçse de son fiil belirler.
    const son = sira.sort((a, b) => b[1] - a[1])[0];
    if (son) islem = son[0];
    else if (giderK) islem = 'verdim';
    else if (veresiye) islem = 'alacak';
    else belli = false;
    const fiil = son ? t[son[1]].n : '';
    if (/^satt/.test(fiil) && !yontem && !/ peşin /.test(duz) && (kisiOn || veresiye || t.some((x) => x.kesme))) islem = 'alacak';
    if (veresiye && /^verdi(m|k)$/.test(fiil)) islem = 'alacak';
    const aldi = /^aldı(m|k)$/.test(fiil);
    const kimden = ablatif || t.some((x) => !x.kul && x.n.length > 5 && /(dan|den|tan|ten)$/.test(x.n) && !DOLGU.has(x.n));
    // "cam parası aldım", "kira aldım": mal değil para alındı.
    if (aldi && !veresiye && (/ (parası|parasını|ücreti|ücretini|bedeli|bedelini|kira|kirası|kirasını|kirayı|para aldım|para aldık) /.test(duz))) islem = 'aldim';
    else if (aldi && !veresiye && kimden && kategoriBul(t, GELIR, [])) belli = false; // "Ahmet'ten tamir aldım": iki anlama da gelir
    else if (aldi && (veresiye || (giderK && giderK.kategori !== 'Maaş'))) {
      // Mal/hizmet alındı. Kişiden ve ödeme sözü yoksa borç, yoksa harcama.
      islem = veresiye ? 'verecek' : ablatif && !yontem && !/ peşin /.test(duz) && giderK?.kategori === 'Malzeme' ? 'verecek' : 'verdim';
      malAldi = islem === 'verdim';
    }
  }

  const para = islem === 'aldim' || islem === 'verdim';
  const kat = islem === 'verdim' ? giderK : islem === 'aldim' ? kategoriBul(t, GELIR, secenek.gelirKategorileri || []) : null;

  // Kişi bilinmiyorsa addan çıkar
  let kisi = kisiAd;
  const anlamli = (x: Tok) => !x.kul && !DOLGU.has(x.n) && !FIIL_TUM.some((r) => r.test(x.n)) && !paraMi(x.n) && sayiDegil(x.n);
  const katTok = (x: Tok) => katSozu(x.n);
  let kisiBelli = !!kisiOn;
  if (!kisiOn) {
    let son = t.findIndex((x) => !x.kul && !!x.kesme && anlamli(x));
    let bas = son;
    if (son >= 0) { while (bas > 0 && anlamli(t[bas - 1]) && !katTok(t[bas - 1])) bas--; }
    else {
      bas = t.findIndex((x) => anlamli(x) && !katTok(x));
      if (bas >= 0) { son = bas; while (t[son + 1] && anlamli(t[son + 1]) && !katTok(t[son + 1]) && ekAt(t[son], islem) === t[son].ham) son++; }
    }
    // Kişisiz giderde ("5 bin yakıt") artan söz kişi değil nottur; ek varsa kişidir.
    if (bas >= 0 && (t[son].kesme || !(kat && para) || ekAt(t[son], islem) !== t[son].ham)) {
      kisi = baslik([...t.slice(bas, son).map((x) => x.ham), ekAt(t[son], islem)].join(' '));
      kisiBelli = !!t[son].kesme || ekAt(t[son], islem) !== t[son].ham;
      kul(t, bas, son + 1);
    }
  }

  const not = t.filter((x) => anlamli(x)).map((x) => x.ham).join(' ');
  const notlar = kat && adNorm(not) === adNorm(kat.kategori) ? '' : not;

  let tarihD = simdi, vade: Date | null = null;
  if (tarih.geri) tarihD = tarih.geri;
  if (tarih.ileri && !para) vade = tarih.ileri;
  if (tarih.acik) {
    const { gun, ay, yil } = tarih.acik;
    const d = new Date(yil || simdi.getFullYear(), ay, gun);
    if (d.getMonth() === ay) {
      const b = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate());
      if (para) { if (!yil && d > b) d.setFullYear(d.getFullYear() - 1); if (d <= b) tarihD = d; }
      else { if (!yil && d < b) d.setFullYear(d.getFullYear() + 1); if (d >= b) vade = d; else tarihD = d; }
    }
  }

  if (!tutar && !kisi && !kisiOn && !kat) return { tip: 'anlasilmadi' };
  if (!tutar && !belli && !kisiOn) return { tip: 'anlasilmadi' };
  return {
    tip: 'kayit', islem, islemBelli: belli, tutar, paraBirimi, kisi, kisiKey, adaylar: kisiOn && !tek ? kisiOn.es.slice(0, 8) : [],
    kategori: kat?.kategori || '', yontem: yontem || 'Nakit', tarih: bugunIso(tarihD), vade: vade ? bugunIso(vade) : '', notlar,
    kisiBelli, paraBelli,
    // Peşin alınan mal kişiyi borçlandırmaz; kira/faiz geliri de borç tahsilatı değildir.
    cariyeIsle: !malAldi && !(islem === 'aldim' && kat?.kategori === 'Diğer Gelir') && !(islem === 'verdim' && kat && CARI_DISI.has(kat.kategori) && !tek?.tedarikci),
  };
}

const sayiDegil = (n: string) => rakam(n) == null && SAYI[n] == null && !carpan(n) && n !== 'buçuk' && n !== 'yarım';
