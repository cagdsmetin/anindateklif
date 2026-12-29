import React from 'react';
import { Switch } from 'react-native';
import { theme } from '@/src/lib/theme';
import { api, AdminModulT } from '@/src/lib/api';
import { MODUL_ADI } from './ui';

// Ek modül anahtarı: firma detayı ve Bayilikler aynı uçları kullanır.
export const MODUL_UCU: Record<AdminModulT, (id: string, on: boolean) => Promise<any>> = {
  albertGenauEnabled: api.adminSetAlbertGenauEnabled, zipPerdeEnabled: api.adminSetZipPerdeEnabled,
  asistanPaketi: api.adminSetAsistanPaketi, tasarim3dPaketi: api.adminSetTasarim3dPaketi,
  kasaPaketi: (id, on) => api.adminSetModul(id, 'kasa', on), reklamPaketi: (id, on) => api.adminSetModul(id, 'reklam', on),
};

export function ModulAnahtar({ m, acik, disabled, degis, testID, firma }: { m: AdminModulT; acik: boolean; disabled: boolean; degis: (v: boolean) => void; testID?: string; firma?: string }) {
  return (
    <Switch value={acik} disabled={disabled} onValueChange={degis} trackColor={{ false: theme.colors.lineDark, true: theme.colors.primary }} thumbColor="#fff"
      {...({ activeThumbColor: '#fff' } as object)} testID={testID} accessibilityLabel={firma ? `${firma}: ${MODUL_ADI[m]}` : MODUL_ADI[m]} />
  );
}
