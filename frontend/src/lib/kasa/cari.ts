import type { KasaEntryT, TahsilatEntryT, TedarikciHareketT, TedarikciT } from '../api';

// Alacak/verecek tek kişi listesi: müşteri defteri (tahsilat) ile tedarikçi
// defterini aynı kişide birleştirir. Bakiye > 0: kişi bize borçlu (alacağımız),
// < 0: biz ona borçluyuz. Para birimleri birbirine karıştırılmaz.

export type Hareket = {
  id: string;
  defter: 'tahsilat' | 'tedarikci';
  islem: 'aldim' | 'verdim' | 'alacak' | 'verecek';
  isaret: 1 | -1; // bakiyeye etkisi
  tutar: number;
  paraBirimi: string;
  tarih: string;
  vade: string;
  yontem: string;
  notlar: string;
  otomatik: boolean; // onaylanan tekliften geldi
  sira: string;
  tahsilat?: TahsilatEntryT;
};

export type Bakiye = { paraBirimi: string; tutar: number };

export type Kisi = {
  key: string;
  ad: string;
  telefon: string;
  customerId: string;
  tedarikciId: string;
  bakiyeler: Bakiye[]; // sıfır olmayanlar
  geciken: Bakiye[]; // vadesi geçmiş ve hâlâ ödenmemiş kısım (işaretli)
  sonrakiVade: string;
  sonTarih: string;
  hareketler: Hareket[]; // yeniden eskiye
};

/** Türkçe harf duyarlı, boşluk farkını yok sayan ad anahtarı. */
export function adNorm(s: string): string {
  return (s || '').replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().trim().replace(/\s+/g, ' ');
}

/** Cihazın yerel günü; UTC alınsaydı gece 00-03 arası kayıt dünün tarihine düşerdi. */
export function bugunIso(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const yuvarla = (n: number) => Math.round(n * 100) / 100;

export function kisileriHesapla(
  tahsilat: TahsilatEntryT[],
  tedarikciler: TedarikciT[],
  hareketler: TedarikciHareketT[],
  kasa: Pick<KasaEntryT, 'tahsilatId' | 'tedarikciHareketId'>[],
  bugun: string = bugunIso(),
): Kisi[] {
  const paraT = new Set(kasa.map((k) => k.tahsilatId).filter(Boolean));
  const paraH = new Set(kasa.map((k) => k.tedarikciHareketId).filter(Boolean));

  // Aynı adda birden çok kayıtlı müşteri varsa adla birleştirmek iki ayrı
  // kişinin hesabını karıştırır; o adlar müşteri id'siyle ayrı tutulur.
  const idler: Record<string, Set<string>> = {};
  tahsilat.forEach((x) => { if (x.customerId) (idler[adNorm(x.musteriAdi)] ||= new Set()).add(x.customerId); });
  const cakisan = (ad: string) => (idler[ad]?.size || 0) > 1;

  const map = new Map<string, Kisi>();
  const al = (key: string, ad: string): Kisi => {
    let k = map.get(key);
    if (!k) {
      k = { key, ad, telefon: '', customerId: '', tedarikciId: '', bakiyeler: [], geciken: [], sonrakiVade: '', sonTarih: '', hareketler: [] };
      map.set(key, k);
    }
    return k;
  };

  // Müşteri adı sonradan değişmiş olabilir: aynı customerId tek kişidir.
  const idKey: Record<string, string> = {};
  tahsilat.forEach((x) => {
    const n = adNorm(x.musteriAdi);
    const key = x.customerId ? (idKey[x.customerId] ||= cakisan(n) ? `id:${x.customerId}` : `ad:${n}`) : `ad:${n}`;
    const k = al(key, x.musteriAdi.trim());
    if (x.musteriTelefon) k.telefon = x.musteriTelefon;
    if (x.customerId) k.customerId = x.customerId;
    const borc = x.tur === 'borc';
    k.hareketler.push({
      id: x.id, defter: 'tahsilat', islem: borc ? (paraT.has(x.id) ? 'verdim' : 'alacak') : 'aldim', isaret: borc ? 1 : -1,
      tutar: x.tutar || 0, paraBirimi: x.paraBirimi || 'TRY', tarih: x.tarih || '', vade: borc ? x.vadeTarihi || '' : '', yontem: x.yontem || '',
      notlar: x.notlar || '', otomatik: !!x.quoteId, sira: (x as any).createdAt || '', tahsilat: x,
    });
  });

  const tedKey: Record<string, string> = {};
  tedarikciler.forEach((d) => {
    const n = adNorm(d.firma);
    const key = d.customerId ? (idKey[d.customerId] ||= `id:${d.customerId}`) : cakisan(n) ? `ted:${d.id}` : `ad:${n}`;
    tedKey[d.id] = key;
    const k = al(key, d.firma.trim());
    k.tedarikciId = d.id;
    if (d.customerId) k.customerId = d.customerId;
    if (!k.telefon) k.telefon = d.telefon || '';
  });
  hareketler.forEach((h) => {
    const k = tedKey[h.tedarikciId] && map.get(tedKey[h.tedarikciId]);
    if (!k) return;
    const alis = h.tur === 'alis';
    k.hareketler.push({
      id: h.id, defter: 'tedarikci', islem: alis ? (paraH.has(h.id) ? 'aldim' : 'verecek') : 'verdim', isaret: alis ? -1 : 1,
      tutar: h.tutar || 0, paraBirimi: h.paraBirimi || 'TRY', tarih: h.tarih || '', vade: alis ? h.vadeTarihi || '' : '', yontem: h.yontem || '',
      notlar: h.notlar || '', otomatik: false, sira: h.createdAt || '',
    });
  });

  map.forEach((k) => {
    k.hareketler.sort((a, b) => b.tarih.localeCompare(a.tarih) || b.sira.localeCompare(a.sira));
    k.sonTarih = k.hareketler[0]?.tarih || '';
    const top: Record<string, number> = {};
    k.hareketler.forEach((h) => { top[h.paraBirimi] = (top[h.paraBirimi] || 0) + h.isaret * h.tutar; });
    Object.entries(top).forEach(([paraBirimi, t]) => {
      const tutar = yuvarla(t);
      if (Math.abs(tutar) < 0.01) return;
      k.bakiyeler.push({ paraBirimi, tutar });
      // Ödemeler önce en eski borcu kapatır: kalan bakiye en yeni borçlara ait.
      // Böylece eski vadesi geçmiş ama ödenmiş borç "gecikti" diye görünmez.
      const yon = tutar > 0 ? 1 : -1;
      let kalan = Math.abs(tutar);
      let gec = 0;
      k.hareketler
        .filter((h) => h.paraBirimi === paraBirimi && h.isaret === yon)
        .sort((a, b) => (b.vade || b.tarih).localeCompare(a.vade || a.tarih))
        .forEach((h) => {
          const pay = Math.min(kalan, h.tutar);
          if (pay <= 0.004) return;
          kalan -= pay;
          if (!h.vade) return;
          if (h.vade < bugun) gec += pay;
          else if (!k.sonrakiVade || h.vade < k.sonrakiVade) k.sonrakiVade = h.vade;
        });
      if (gec >= 0.01) k.geciken.push({ paraBirimi, tutar: yuvarla(gec * yon) });
    });
    k.bakiyeler.sort((a, b) => Math.abs(b.tutar) - Math.abs(a.tutar));
  });
  return Array.from(map.values());
}

/** Kişiler genelinde alacak ve verecek toplamı, para birimi bazında. */
export function toplamlar(kisiler: Kisi[]): { alacak: Bakiye[]; verecek: Bakiye[] } {
  const a: Record<string, number> = {}, v: Record<string, number> = {};
  kisiler.forEach((k) => k.bakiyeler.forEach((b) => {
    const m = b.tutar > 0 ? a : v;
    m[b.paraBirimi] = (m[b.paraBirimi] || 0) + Math.abs(b.tutar);
  }));
  const dizi = (m: Record<string, number>) => Object.entries(m).map(([paraBirimi, t]) => ({ paraBirimi, tutar: yuvarla(t) }));
  return { alacak: dizi(a), verecek: dizi(v) };
}
