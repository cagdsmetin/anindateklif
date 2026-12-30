import type { ServiceT } from '@/src/lib/api';

// Servis ve Garanti balonlarının ortak hesabı: hem ana ekran hem servis ekranı
// aynı gruplamayı kullanır ki iki yerdeki sayılar birbirini tutsun.

export type ServisGorunum = 'devam' | 'garantiVar' | 'garantiYakin' | 'garantiBitti' | 'tutanak';
export const SERVIS_GORUNUMLERI: ServisGorunum[] = ['devam', 'garantiVar', 'garantiYakin', 'garantiBitti', 'tutanak'];
export const GARANTI_YAKIN_GUN = 30;

/** ISO tarihe kalan gün; geçmişse eksi, tarih yoksa null. */
export function gunKalan(iso: string): number | null {
  const m = (iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const hedef = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const bugun = new Date();
  bugun.setHours(0, 0, 0, 0);
  return Math.round((hedef.getTime() - bugun.getTime()) / 86400000);
}

export const servisAcik = (s: ServiceT) => s.durum === 'Açık' || s.durum === 'Devam ediyor';

export function gorunumde(s: ServiceT, g: ServisGorunum): boolean {
  if (g === 'devam') return servisAcik(s);
  if (g === 'tutanak') return !!s.tutanakId;
  if (s.durum === 'İptal') return false; // iptal edilen işin garantisi izlenmez
  const d = gunKalan(s.garantiBitis);
  if (d === null) return false;
  if (g === 'garantiBitti') return d < 0;
  if (g === 'garantiYakin') return d >= 0 && d <= GARANTI_YAKIN_GUN;
  return d >= 0;
}

/** Balondaki kayıtlar; garantide bitişi en yakın (bitmişse en son biten) önce gelir. */
export function gorunumListesi(services: ServiceT[], g: ServisGorunum): ServiceT[] {
  const list = services.filter((s) => gorunumde(s, g));
  if (g === 'garantiVar' || g === 'garantiYakin') return list.sort((a, b) => a.garantiBitis.localeCompare(b.garantiBitis));
  if (g === 'garantiBitti') return list.sort((a, b) => b.garantiBitis.localeCompare(a.garantiBitis));
  return list;
}
