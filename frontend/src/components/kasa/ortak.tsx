import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { readableOn, themedStyles } from '@/src/components/motion';
import { useLanguage } from '@/src/lib/i18n';
import type { Bakiye } from '@/src/lib/kasa/cari';
import type { Islem } from '@/src/lib/kasa/komut';

export const ISLEMLER: { key: Islem; ikon: keyof typeof Ionicons.glyphMap; giris: boolean }[] = [
  { key: 'aldim', ikon: 'arrow-down', giris: true },
  { key: 'verdim', ikon: 'arrow-up', giris: false },
  { key: 'alacak', ikon: 'person-add', giris: true },
  { key: 'verecek', ikon: 'time', giris: false },
];
export const islemRenk = (i: Islem) => {
  const giris = i === 'aldim' || i === 'alacak';
  return { ana: giris ? theme.colors.green : theme.colors.red, zemin: giris ? theme.colors.greenSoft : theme.colors.redSoft, yazi: giris ? theme.colors.greenText : theme.colors.redText };
};

export function para(n: number, cur = 'TRY') {
  const a = Math.abs(n || 0);
  const s = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: Number.isInteger(a) ? 0 : 2, maximumFractionDigits: 2 }).format(a);
  return `${cur === 'USD' ? '$' : cur === 'EUR' ? '€' : '₺'}${s}`;
}
export const paralar = (l: Bakiye[]) => l.map((b) => para(b.tutar, b.paraBirimi)).join(' + ');
export const trGun = (iso: string) => (iso ? iso.slice(0, 10).split('-').reverse().join('.') : '');
/** "5.1.2027" ya da "05/01/2027" → "2027-01-05"; geçersizse ''. */
export function isoGun(s: string): string {
  const m = /^\s*(\d{1,2})[./-](\d{1,2})[./-](\d{4})\s*$/.exec(s);
  if (!m) return '';
  const d = new Date(+m[3], +m[2] - 1, +m[1]);
  if (d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[1]) return '';
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

/** İki dokunuşlu silme: ilki sorar, ikincisi siler; 3 saniyede vazgeçer. */
export function SilDugme({ onSil, testID }: { onSil: () => Promise<void> | void; testID?: string }) {
  const { t } = useLanguage();
  const [sor, setSor] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  useEffect(() => { if (!sor) return; const id = setTimeout(() => setSor(false), 3000); return () => clearTimeout(id); }, [sor]);
  return (
    <TouchableOpacity
      disabled={mesgul}
      style={[s.sil, sor && s.silSor]}
      onPress={async () => { if (!sor) { setSor(true); return; } setMesgul(true); try { await onSil(); } finally { setMesgul(false); setSor(false); } }}
      accessibilityRole="button" accessibilityLabel={t('kc.silEmin')} testID={testID}
    >
      {sor ? <Text style={s.silYazi}>{t('kc.silEmin')}</Text> : <Ionicons name="trash-outline" size={17} color={theme.colors.textMuted} />}
    </TouchableOpacity>
  );
}

export function Cip({ ad, secili, onPress, testID, renk }: { ad: string; secili?: boolean; onPress: () => void; testID?: string; renk?: string }) {
  const c = renk || theme.colors.modules.kasa;
  return (
    <TouchableOpacity style={[s.cip, secili && { backgroundColor: c, borderColor: c }]} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!secili }} testID={testID}>
      <Text style={[s.cipYazi, secili && { color: readableOn(c) }]} numberOfLines={1}>{ad}</Text>
    </TouchableOpacity>
  );
}

const s = themedStyles(() => StyleSheet.create({
  sil: { minWidth: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  silSor: { backgroundColor: '#DC2626', paddingHorizontal: 10 },
  silYazi: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
  cip: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 19, borderWidth: 1, borderColor: theme.colors.lineDark, backgroundColor: theme.colors.surface, maxWidth: 240 },
  cipYazi: { fontSize: 13, fontWeight: '700', color: theme.colors.textSoft },
}));
