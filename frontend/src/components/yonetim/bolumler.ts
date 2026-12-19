// Yönetim Paneli bölümleri: panelin sekmeleri ve yöneticinin sol menüsü aynı listeden üretilir.
// `f`: Firmalar listesinin hazır süzgeci ("Aboneler" ayrı ekran değil, süzülmüş firma listesidir).
export type BolumT = { key: string; ad: string; ikon: string; b: string; f?: string };
export const BOLUMLER: BolumT[] = [
  { key: 'ozet', ad: 'Genel Bakış', ikon: 'speedometer', b: 'ozet' },
  { key: 'firmalar', ad: 'Firmalar', ikon: 'business', b: 'firmalar' },
  { key: 'aboneler', ad: 'Aboneler', ikon: 'ribbon', b: 'firmalar', f: 'aboneler' },
  { key: 'bayilikler', ad: 'Ek Modüller', ikon: 'cube', b: 'bayilikler' },
  { key: 'kodlar', ad: 'Hediye Kodları', ikon: 'gift', b: 'kodlar' },
  { key: 'odemeler', ad: 'Ödemeler', ikon: 'card', b: 'odemeler' },
  { key: 'duyuru', ad: 'Duyuru', ikon: 'megaphone', b: 'duyuru' },
  { key: 'sistem', ad: 'Sistem', ikon: 'server', b: 'sistem' },
  { key: 'kayitlar', ad: 'İşlem Kaydı', ikon: 'list', b: 'kayitlar' },
];

const tek = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) || '';
export function aktifBolum(p: { b?: string | string[]; f?: string | string[] }): BolumT {
  const b = tek(p.b), f = tek(p.f);
  return BOLUMLER.find((x) => x.b === b && x.f && x.f === f) || BOLUMLER.find((x) => x.b === b && !x.f) || BOLUMLER[0];
}
export const bolumYolu = (x: BolumT) => `/(tabs)/yonetim?b=${x.b}&f=${x.f || ''}&firma=`;
