import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { themedStyles } from '@/src/components/motion';
import { modulKapali } from '@/src/lib/moduller';
import { tx } from '@/src/lib/metin';
import { useApp } from '@/src/state/AppContext';
import { useAuth } from '@/src/state/AuthContext';

// Kapalı modülün ekranındaki şerit. Satın alma düğmesi webde ve iPhone'da firma
// sahibinde çıkar; Android'de mağaza kuralları gereği yönlendirme yapılmaz.
export default function ModulKilit({ modul }: { modul: 'kasa' | 'reklam' }) {
  const { activeCompany } = useApp();
  const { user } = useAuth();
  const router = useRouter();
  if (!modulKapali(activeCompany, modul)) return null;
  return (
    <View style={s.serit} testID={`modul-kilit-${modul}`}>
      <Ionicons name="lock-closed-outline" size={20} color={theme.colors.goldText} />
      <View style={{ flex: 1, minWidth: 180 }}>
        <Text style={s.bas}>{modul === 'kasa' ? tx('Kasa & Cari modülü kapalı') : tx('Reklam Merkezi modülü kapalı')}</Text>
        <Text style={s.alt}>{modul === 'kasa' ? tx('Kayıtlarınız duruyor. Yeni kayıt eklemek için modülü açın.') : tx('Raporları görebilir, yayındaki reklamı durdurabilirsiniz. Yeni reklam için modülü açın.')}</Text>
      </View>
      {Platform.OS !== 'android' && !user?.is_staff ? (
        <TouchableOpacity style={s.btn} onPress={() => router.push(`/(tabs)/moduller?ek=${modul}` as any)} testID={`modul-kilit-ac-${modul}`}>
          <Text style={s.btnYazi}>{tx('Modülü aç')}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  serit: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginHorizontal: 14, marginTop: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.goldBorder, backgroundColor: theme.colors.goldSoft },
  bas: { fontSize: 14, fontWeight: '800', color: theme.colors.goldText },
  alt: { fontSize: 13, lineHeight: 18, color: theme.colors.goldText, marginTop: 2 },
  btn: { minHeight: 44, paddingHorizontal: 18, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1E293B' },
  btnYazi: { color: '#fff', fontSize: 14, fontWeight: '800' },
}));
