// Çalıştırma: npx tsx --test src/lib/kasa/__test__/kasa.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { komutCoz } from '../komut';
import { kisileriHesapla, toplamlar } from '../cari';

const simdi = new Date(2026, 11, 20, 1, 30); // Pazar, gece 01:30
const B = [
  { ad: 'Ahmet Yılmaz', key: 'ay' }, { ad: 'Mehmet Demir', key: 'md' }, { ad: 'Mehmet Kaya', key: 'mk' },
  { ad: 'Yıldız Cam Ltd. Şti.', key: 'yc', tedarikci: true }, { ad: 'Fatma', key: 'f' }, { ad: 'Murat', key: 'mu' },
];
const c = (m: string) => komutCoz(m, B, { simdi, giderKategorileri: ['Fuar'] }) as any;
const kayitlar: [string, Record<string, unknown>][] = [
  ["Ahmet'ten 5 bin lira nakit aldım", { islem: 'aldim', tutar: 5000, kisiKey: 'ay', yontem: 'Nakit', cariyeIsle: true }],
  ['ahmetten beş bin beş yüz aldım', { islem: 'aldim', tutar: 5500, kisiKey: 'ay' }],
  ['Ahmet Yılmaz 12.500,50 TL havale gönderdi', { islem: 'aldim', tutar: 12500.5, kisiKey: 'ay', yontem: 'Havale/EFT' }],
  ['ahmet 3000 verdi', { islem: 'aldim', tutar: 3000, kisiKey: 'ay' }],
  ["Ahmet'e 3000 verdim", { islem: 'verdim', tutar: 3000, kisiKey: 'ay' }],
  ['yıldız cama 20 bin ödedim kartla', { islem: 'verdim', tutar: 20000, kisiKey: 'yc', yontem: 'Kart' }],
  ['Murada 2 bin verdim', { islem: 'verdim', tutar: 2000, kisiKey: 'mu' }],
  ['kira 15 bin ödedim', { islem: 'verdim', tutar: 15000, kategori: 'Kira', kisi: '' }],
  ['1500 lira yakıt', { islem: 'verdim', tutar: 1500, kategori: 'Ulaşım', kisi: '' }],
  ['yakıt aldım 1.500', { islem: 'verdim', tutar: 1500, kategori: 'Ulaşım', kisi: '' }],
  ['elektrik faturası 2 bin 340 lira ödedim', { islem: 'verdim', tutar: 2340, kategori: 'Fatura', kisi: '' }],
  ['fuar için 4 bin harcadım', { islem: 'verdim', tutar: 4000, kategori: 'Fuar', kisi: '' }],
  ['ahmete maaş 25 bin verdim', { islem: 'verdim', kategori: 'Maaş', kisiKey: 'ay', cariyeIsle: false }],
  ['Ahmet 10 bin borçlandı 30 gün vadeli', { islem: 'alacak', tutar: 10000, vade: '2027-01-19', kisiKey: 'ay' }],
  ['Fatma bana 4 bin verecek haftaya', { islem: 'alacak', tutar: 4000, vade: '2026-12-27', kisiKey: 'f' }],
  ["Ahmet'in 7 bin 250 lira borcu var 15 ocakta", { islem: 'alacak', tutar: 7250, vade: '2027-01-15' }],
  ['ahmete veresiye 800 lira yaz', { islem: 'alacak', tutar: 800, kisiKey: 'ay' }],
  ['Yıldız cama 40 bin borcum var ay sonu', { islem: 'verecek', tutar: 40000, vade: '2026-12-31', kisiKey: 'yc' }],
  ['yıldız camdan 18 bin malzeme aldım', { islem: 'verecek', tutar: 18000, kisiKey: 'yc' }],
  ['yıldız camdan 18 bin malzeme aldım nakit', { islem: 'verdim', tutar: 18000, kisiKey: 'yc', kategori: 'Malzeme', cariyeIsle: false }],
  ['dün ahmetten 2 bin dolar aldım', { islem: 'aldim', tutar: 2000, paraBirimi: 'USD', tarih: '2026-12-19' }],
  ['500 euro geldi', { islem: 'aldim', tutar: 500, paraBirimi: 'EUR', kisi: '' }],
  ['bir buçuk milyon aldım', { islem: 'aldim', tutar: 1500000 }],
  ['yüz elli bin tl ahmet yılmazdan geldi', { islem: 'aldim', tutar: 150000, kisiKey: 'ay' }],
  ["Serkan'dan 5 bin aldım", { islem: 'aldim', kisi: 'Serkan', kisiKey: '' }],
  ['serkandan 5 bin aldım', { islem: 'aldim', kisi: 'Serkan' }],
  ["Ali Veli'ye 900 lira verdim", { islem: 'verdim', kisi: 'Ali Veli', tutar: 900 }],
  ['ayşe 750 lira ödedi', { islem: 'aldim', kisi: 'Ayşe', tutar: 750 }],
  ['ahmetten borç 5 bin aldım', { islem: 'aldim', tutar: 5000 }],
  ['ahmet 5 bin', { islemBelli: false, tutar: 5000, kisiKey: 'ay' }],
  ['Ahmet 5 bin 30 gün vadeli borçlandı', { islem: 'alacak', tutar: 5000, vade: '2027-01-19', kisiKey: 'ay' }],
  ['Ahmet 5 bin 10 gün sonra verecek', { islem: 'alacak', tutar: 5000, vade: '2026-12-30' }],
  ['Ahmet 5 bin 15 ocakta verecek', { islem: 'alacak', tutar: 5000, vade: '2027-01-15' }],
  ['Ahmet beş bin otuz gün vadeli borçlandı', { tutar: 5000, vade: '2027-01-19' }],
  ['150 lira 50 kuruş aldım', { islem: 'aldim', tutar: 150.5, kisi: '' }],
  ['Ahmetten cam parası 5 bin aldım', { islem: 'aldim', tutar: 5000, kisiKey: 'ay' }],
  ['Ahmetten cam parası 5 bin nakit aldım', { islem: 'aldim', tutar: 5000, kisiKey: 'ay' }],
  ['Ahmetten kira aldım 5 bin', { islem: 'aldim', kisiKey: 'ay', cariyeIsle: false }],
  ['Ahmetten tamir parası aldım 5 bin', { islem: 'aldim', kisiKey: 'ay', cariyeIsle: true }],
  ['Ahmetten bakım ücreti aldım 5 bin', { islem: 'aldim', kisiKey: 'ay' }],
  ['Ahmetten bakım aldım 5 bin', { islemBelli: false, kisiKey: 'ay' }],
  ["Ahmet'e borcum için 5 bin ödedim", { islem: 'verdim', tutar: 5000, kisiKey: 'ay' }],
  ["Ahmet'e borcum vardı 5 bin ödedim", { islem: 'verdim', tutar: 5000 }],
  ["5 bin ödedim Ahmet'e borcum için", { islem: 'verdim', tutar: 5000 }],
  ['Ahmetin borcu var 5 bin ödedi', { islem: 'aldim', tutar: 5000, kisiKey: 'ay' }],
  ["Ahmet Kaya'dan 5 bin aldım", { islem: 'aldim', kisi: 'Ahmet Kaya', kisiKey: '' }],
  ['Ahmet Kaya 5 bin verdi', { islem: 'aldim', kisi: 'Ahmet Kaya', kisiKey: '' }],
  ["Murat Kaya'dan 5 bin aldım", { kisi: 'Murat Kaya', kisiKey: '' }],
  ["Yıldız İnşaat'tan 5 bin aldım", { kisi: 'Yıldız İnşaat', kisiKey: '' }],
  ["Mehmet Yıldız'dan 5 bin aldım", { kisi: 'Mehmet Yıldız', kisiKey: '' }],
  ['Ahmet nakit 5 bin verdi', { kisiKey: 'ay', yontem: 'Nakit' }],
  ['Ahmet dün kartla 5 bin ödedi', { kisiKey: 'ay', yontem: 'Kart' }],
  ['Ahmet yarın 5 bin verecek', { kisiKey: 'ay', islem: 'alacak', vade: '2026-12-21' }],
  ['Ahmet maaş 5 bin verdim', { kisiKey: 'ay', islem: 'verdim', kategori: 'Maaş' }],
  ['8 bin olsun', { tutar: 8000, kisi: '', islemBelli: false, paraBelli: false }],
  ['tutarı 8 bin yap', { tutar: 8000, kisi: '' }],
  ['hayır 8 bin olacak', { tutar: 8000, kisi: '' }],
  ['ahmetten para aldım', { islem: 'aldim', tutar: 0, kisiKey: 'ay' }],
];
for (const [m, b] of kayitlar) test(m, () => { const r = c(m); assert.equal(r.tip, 'kayit'); for (const k in b) assert.deepEqual(r[k], b[k], `${k}: ${JSON.stringify(r)}`); });

test('aynı ada iki kişi: aday listesi', () => { const r = c('mehmetten 100 aldım'); assert.equal(r.kisiKey, ''); assert.deepEqual(r.adaylar.map((x: any) => x.key).sort(), ['md', 'mk']); });
test('soyadı ayırır', () => assert.equal(c('mehmet kayadan 100 aldım').kisiKey, 'mk'));
test('varsayılan tarih yerel gün', () => assert.equal(c('100 lira aldım').tarih, '2026-12-20'));
for (const [m, s] of [['kasada ne kadar var', 'bakiye'], ['Ahmet ne kadar borçlu', 'kisi'], ['kim borçlu', 'alacak'], ['kime borcum var?', 'verecek'], ['gecikenler kim', 'geciken'], ['bugün ne kadar girdi', 'bugun'], ['bu ay ne kadar harcadım', 'ay']])
  test(m, () => { const r = c(m); assert.equal(r.tip, 'soru'); assert.equal(r.soru, s); });
for (const [m, s] of [['kaydet', 'kaydet'], ['iptal', 'iptal'], ['son kaydı sil', 'geriAl'], ["Ahmet'e hatırlat", 'hatirlat']]) test(m, () => assert.equal(c(m).emir, s));
for (const m of ['', 'merhaba nasılsın', 'hava güzel']) test(`anlaşılmadı: ${m}`, () => assert.equal(c(m).tip, 'anlasilmadi'));

const T = (id: string, tur: string, tutar: number, o: any = {}) => ({ id, tur, tutar, paraBirimi: 'TRY', musteriAdi: 'Ahmet', customerId: '', tarih: '2026-12-01', vadeTarihi: '', ...o }) as any;
test('müşteri ve tedarikçi aynı kişide netleşir', () => {
  const k = kisileriHesapla([T('1', 'borc', 100), T('2', 'tahsilat', 30)], [{ id: 't', firma: 'AHMET' } as any], [{ id: 'h', tedarikciId: 't', tur: 'alis', tutar: 100, paraBirimi: 'TRY', tarih: '2026-12-02' } as any], [], '2026-12-20');
  assert.equal(k.length, 1); assert.deepEqual(k[0].bakiyeler, [{ paraBirimi: 'TRY', tutar: -30 }]);
  assert.deepEqual(toplamlar(k), { alacak: [], verecek: [{ paraBirimi: 'TRY', tutar: 30 }] });
});
test('ödenmiş eski vade gecikmiş sayılmaz', () => {
  const k = kisileriHesapla([T('1', 'borc', 100, { vadeTarihi: '2026-12-05' }), T('2', 'tahsilat', 100), T('3', 'borc', 50, { vadeTarihi: '2027-01-05' })], [], [], [], '2026-12-20');
  assert.deepEqual(k[0].geciken, []); assert.equal(k[0].sonrakiVade, '2027-01-05');
  const g = kisileriHesapla([T('1', 'borc', 100, { vadeTarihi: '2026-12-05' }), T('2', 'tahsilat', 40)], [], [], [], '2026-12-20');
  assert.deepEqual(g[0].geciken, [{ paraBirimi: 'TRY', tutar: 60 }]);
});
test('aynı adlı iki müşteri karışmaz, dövizler toplanmaz', () => {
  const k = kisileriHesapla([T('1', 'borc', 100, { customerId: 'a' }), T('2', 'borc', 5, { customerId: 'b', paraBirimi: 'USD' })], [], [], [], '2026-12-20');
  assert.equal(k.length, 2);
});
test('adaş müşterinin tedarikçi hesabı o müşteride netleşir', () => {
  const k = kisileriHesapla([T('1', 'borc', 100, { customerId: 'm1' })], [{ id: 't', firma: 'Ahmet', customerId: 'm2' } as any],
    [{ id: 'h', tedarikciId: 't', tur: 'alis', tutar: 40, paraBirimi: 'TRY', tarih: '2026-12-02' } as any], [], '2026-12-20');
  assert.deepEqual(k.map((x) => [x.customerId, x.bakiyeler[0].tutar]), [['m1', 100], ['m2', -40]]);
});
