// Türkiye dışındaki hesapların varsayılanları: vergi oranı, para birimi, menşei.
// Türkiye'de (ve ülkesi boş eski hesaplarda) hiçbir varsayılan değişmez.
type Kullanici = { country?: string | null; currency?: string | null } | null | undefined;

// Standart oranlar. Eyalete göre değişen satış vergisi (US, CA) elle girilir.
const ORAN: Record<string, number> = { DE: 19, AT: 20, CH: 8.1, IT: 22, GB: 20, IE: 23, US: 0, AU: 10, CA: 0 };
const TELEFON: Record<string, string> = { DE: '+49', AT: '+43', CH: '+41', IT: '+39', GB: '+44', IE: '+353', US: '+1', CA: '+1', AU: '+61' };
const MENSEI: Record<string, { de: string; en: string }> = {
  DE: { de: 'DEUTSCHLAND', en: 'GERMANY' }, AT: { de: 'ÖSTERREICH', en: 'AUSTRIA' }, CH: { de: 'SCHWEIZ', en: 'SWITZERLAND' },
  IT: { de: 'ITALIEN', en: 'ITALY' }, GB: { de: 'VEREINIGTES KÖNIGREICH', en: 'UNITED KINGDOM' }, IE: { de: 'IRLAND', en: 'IRELAND' },
  US: { de: 'USA', en: 'USA' }, AU: { de: 'AUSTRALIEN', en: 'AUSTRALIA' }, CA: { de: 'KANADA', en: 'CANADA' },
};

export const yurtDisi = (u: Kullanici): boolean => !!u?.country && u.country !== 'TR';
export const telefonOrnek = (kod?: string | null): string => `${TELEFON[kod || ''] || '+90'} ...`;

export function ulkeVarsayilan(u: Kullanici, lang: string): { kdv: string; paraBirimi: string; mensei: string } | null {
  if (!yurtDisi(u)) return null;
  const c = u!.country!;
  const m = MENSEI[c];
  return {
    kdv: String(ORAN[c] ?? 0),
    // Teklifler yalnız USD/EUR/TRY tutar; £, CHF, A$ ve C$ hesapları € / $ ile başlar.
    paraBirimi: u!.currency === 'EUR' || c === 'CH' || c === 'GB' ? 'EUR' : 'USD',
    mensei: lang === 'it' && c === 'IT' ? 'ITALIA' : (lang === 'de' ? m?.de : m?.en) || '',
  };
}
