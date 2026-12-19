import { Linking, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import type { Ionicons } from '@expo/vector-icons';
import { api } from '@/src/lib/api';

export type Platform_ = 'meta' | 'google';
export type Kanal = 'facebook' | 'instagram' | 'google';
export type Amac = 'whatsapp' | 'arama' | 'site' | 'tanitim';

export type HesapDurum = {
  acik: boolean; bagli: boolean; status: string; uyari?: string;
  kisiAdi?: string; hesapId?: string; hesapAdi?: string; paraBirimi?: string;
  sayfaId?: string; sayfaAdi?: string; igId?: string; igAdi?: string; odemeUrl?: string;
  odeme?: { hazir: boolean; kart: string; sorun: string; borc: number };
};
export type ReklamDurum = {
  meta: HesapDurum; google: HesapDurum; yapayZeka: boolean; firma: { telefon: string; site: string };
};
export type Secenekler = {
  hesaplar: { id: string; ad: string; paraBirimi: string; acik: boolean }[];
  sayfalar: { id: string; ad: string; igId: string; igAdi: string }[];
};
export type Plan = {
  ad: string; metinler: { baslik: string; metin: string }[];
  googleBasliklar: string[]; googleAciklamalar: string[];
  anahtarKelimeler: string[]; haricKelimeler: string[];
  metaPayi: number; ozelKategori: string; neden: string; gorselOnerisi: string;
};
export type Ilan = {
  id: string; companyId: string; ad: string; durum: 'taslak' | 'yayinlaniyor' | 'yayinda'; amac: Amac; konu: string; kampanya: string;
  iller: string[]; ilceler?: string[]; ilgiler?: string[]; kelimeler?: string[]; yasMin: number; yasMax: number; kanallar: Kanal[]; telefon: string; site: string;
  gunlukButce: number; gun: number; plan: Plan; seciliMetin: number; gorsel: string;
  paraBirimi: string; toplam: number; dagilim: { meta?: number; google?: number };
  video?: { id: string; sure: number; kesildi: boolean }; videoUrl?: string;
  eksikler: string[]; hatalar: Partial<Record<Platform_, string>>; dis: Partial<Record<Platform_, unknown>>;
};
export type IlanOzet = { id: string; ad: string; durum: string; kanallar: Kanal[]; gorsel: string; toplam: number; gun: number; hatalar: string[] };
export type Kampanya = {
  platform: Platform_; id: string; ad: string; durum: string; acik: boolean; gunlukButce: number; paraBirimi: string;
  harcama: number; gosterim: number; kisi: number; tiklama: number; iletisim: number; gorsel: string;
};
export type Oneri = { tur: 'durdur' | 'yenile' | 'odeme'; platform: Platform_; kampanyaId: string; baslik: string; metin: string };
export type Anlatim = {
  amac: Amac; konu: string; kampanya: string; iller: string[]; ilceler: string[]; onerilenIlceler: string[]; ilgiler: string[]; kelimeler: string[];
  kanallar: Kanal[]; yasMin: number; yasMax: number; gunlukButce: number; gun: number; not: string;
};
export type Rapor = {
  oneriler?: Oneri[];
  gun: number; harcamalar: { paraBirimi: string; harcama: number }[]; kisi: number; gosterim: number; tiklama: number; iletisim: number;
  uyarilar: string[]; gunler: { tarih: string; meta: number; google: number }[]; kampanyalar: Kampanya[];
};

type Ikon = keyof typeof Ionicons.glyphMap;
export const KANAL: Record<Kanal, { ad: string; ikon: Ikon; renk: string }> = {
  facebook: { ad: 'Facebook', ikon: 'logo-facebook', renk: '#1877F2' },
  instagram: { ad: 'Instagram', ikon: 'logo-instagram', renk: '#D62976' },
  google: { ad: 'Google', ikon: 'logo-google', renk: '#1A73E8' },
};
export const AMAC: Record<Amac, { ad: string; alt: string; ikon: Ikon; dugme: string }> = {
  whatsapp: { ad: 'WhatsApp’tan yazsınlar', alt: 'Reklama basan kişi size mesaj atar', ikon: 'logo-whatsapp', dugme: 'WhatsApp’tan yaz' },
  arama: { ad: 'Telefonla arasınlar', alt: 'Reklama basan kişi sizi arar', ikon: 'call', dugme: 'Hemen ara' },
  site: { ad: 'Siteme girsinler', alt: 'Reklama basan kişi web sitenize gider', ikon: 'globe-outline', dugme: 'Daha fazla bilgi' },
  tanitim: { ad: 'Beni tanısınlar', alt: 'Bölgenizde olabildiğince çok kişi görür', ikon: 'people', dugme: 'Daha fazla bilgi' },
};

const SIMGE: Record<string, string> = { TRY: 'TL', USD: '$', EUR: '€', GBP: '£' };
export function para(n: number, birim = 'TRY'): string {
  const k = Number.isInteger(n) ? 0 : 2;
  return `${n.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k })} ${SIMGE[birim] || birim}`;
}
export const sayi = (n: number) => Math.round(n).toLocaleString('tr-TR');

export const BAGLANTI_HATA: Record<string, string> = {
  iptal: 'Bağlantı iptal edildi.',
  izin: 'Bütün izinler açılmadı. Tekrar bağlayıp kutuların hepsini işaretli bırakın.',
  sure: 'Bağlantı süresi doldu, tekrar deneyin.',
  baglanti: 'Hesap bağlanamadı, tekrar deneyin.',
};

/** Platformun kendi giriş sayfasını açar. Web'de sayfa değişir ve null döner;
 *  telefonda pencere kapanınca dönüş parametreleri verilir. */
export async function hesapBagla(platform: Platform_, companyId: string): Promise<{ kod?: string; hata?: string } | null> {
  const redirect = Platform.OS === 'web' ? `${window.location.origin}/ads-intel` : 'anindateklif://ads-intel';
  const { url } = await api.reklam(`${platform}/baslat`, 'POST', { companyId, redirect });
  if (Platform.OS === 'web') { window.location.assign(url); return null; }
  const r = await WebBrowser.openAuthSessionAsync(url, redirect);
  if (r.type !== 'success') return { hata: 'iptal' };
  const q = new URL(r.url.replace('anindateklif://', 'https://x/')).searchParams;
  return { kod: q.get('reklam_kod') || undefined, hata: q.get('reklam_hata') || undefined };
}

export const sayfaAc = (url?: string) => { if (url) Linking.openURL(url).catch(() => {}); };

export const ILLER = 'Adana,Adıyaman,Afyonkarahisar,Ağrı,Aksaray,Amasya,Ankara,Antalya,Ardahan,Artvin,Aydın,Balıkesir,Bartın,Batman,Bayburt,Bilecik,Bingöl,Bitlis,Bolu,Burdur,Bursa,Çanakkale,Çankırı,Çorum,Denizli,Diyarbakır,Düzce,Edirne,Elazığ,Erzincan,Erzurum,Eskişehir,Gaziantep,Giresun,Gümüşhane,Hakkari,Hatay,Iğdır,Isparta,İstanbul,İzmir,Kahramanmaraş,Karabük,Karaman,Kars,Kastamonu,Kayseri,Kilis,Kırıkkale,Kırklareli,Kırşehir,Kocaeli,Konya,Kütahya,Malatya,Manisa,Mardin,Mersin,Muğla,Muş,Nevşehir,Niğde,Ordu,Osmaniye,Rize,Sakarya,Samsun,Siirt,Sinop,Sivas,Şanlıurfa,Şırnak,Tekirdağ,Tokat,Trabzon,Tunceli,Uşak,Van,Yalova,Yozgat,Zonguldak'.split(',');
