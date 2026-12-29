import type { CompanyT, ModulDonem, ModulKey, ModullerT } from '@/src/lib/api';

export const MODUL_SIRA: ModulKey[] = ['tasarim3d', 'teklif', 'kasa', 'reklam'];

/** Sunucudaki _sepet_tutari ile aynı kural (3B, Teklif'i içerir); tutmazsa sunucu 409 döner. */
export function sepetTutari(d: ModullerT, secim: ModulKey[], donem: ModulDonem): number {
  const s = secim.includes('tasarim3d') ? secim.filter((k) => k !== 'teklif') : secim;
  let t = s.reduce((x, k) => x + d.fiyat[donem][k], 0);
  if (s.includes('teklif') && s.includes('kasa')) t -= d.ikili_indirim / (donem === 'yillik' ? 1 : 10);
  return Math.round(t * 100) / 100;
}

/** Eski sunucu alanı göndermez: tanımsız = açık. */
export function modulKapali(c: CompanyT | null | undefined, modul: 'kasa' | 'reklam'): boolean {
  return !!c?.modulSatis && (modul === 'kasa' ? c.kasaPaketi : c.reklamPaketi) === false;
}
