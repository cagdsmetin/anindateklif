import type { QuoteItemT } from '@/src/lib/api';
import { convertBetween, type RatesLike } from '@/src/lib/tahsilat-utils';

/** Kalemdeki, teklifin para biriminde tutulan bütün tutarlar. */
const ALANLAR = ['birimFiyat', 'agMaliyet', 'agMontajBedeli', 'agImalatBedeli', 'alisBirimFiyat'] as const;

export function tutarVar(items: QuoteItemT[]): boolean {
  return items.some((it) => ALANLAR.some((k) => !!it[k]));
}

/** Teklifin para birimi değişince kalem tutarlarını güncel kurla çevirir.
 *  Elle girilen, katalog, Albert Genau ve Zip Perde kalemleri aynı kurala
 *  uyar. Tek bir tutar bile çevrilemiyorsa null döner: yarısı çevrilmiş ya da
 *  yalnız işareti değişmiş bir teklif, sessizce yanlış fiyat demektir. */
export function kalemleriCevir(items: QuoteItemT[], from: string, to: string, rates: RatesLike): QuoteItemT[] | null {
  const f = from === 'TL' ? 'TRY' : from;
  const t = to === 'TL' ? 'TRY' : to;
  if (f === t) return items;
  let eksik = false;
  const sonuc = items.map((it) => {
    const yeni: QuoteItemT = { ...it };
    for (const k of ALANLAR) {
      const v = it[k];
      if (!v) continue;
      const c = convertBetween(v, f, t, rates);
      if (c == null) eksik = true;
      else yeni[k] = Math.round(c * 100) / 100;
    }
    return yeni;
  });
  return eksik ? null : sonuc;
}
