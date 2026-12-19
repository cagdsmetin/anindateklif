import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/state/AppContext';
import { theme } from '@/src/lib/theme';
import Tasarim3D, { type Tasarim3dSonuc } from '@/src/components/tasarim/Tasarim3D';

export default function Tasarim3dScreen() {
  const router = useRouter();
  const { activeCompany, addPendingAlbertGenauItem, showToast } = useApp();
  // Sekmeler bellekte kalır; ekrandan çıkınca WebGL bağlamı bırakılsın.
  const [odakta, setOdakta] = useState(false);
  useFocusEffect(useCallback(() => { setOdakta(true); return () => setOdakta(false); }, []));

  const onEkle = useCallback(({ cizim, kalem }: Tasarim3dSonuc) => {
    addPendingAlbertGenauItem({ urunAdi: kalem.urunAdi, aciklama: kalem.aciklama, birimFiyat: kalem.birimFiyat || 0, agMaliyet: kalem.maliyet, agMontajBedeli: kalem.montaj, agCizim: cizim });
    router.navigate('/(tabs)/teklif' as any);
  }, [addPendingAlbertGenauItem, router]);

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.headerBtn} accessibilityRole="button" accessibilityLabel="Geri" hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={s.title}>3B Tasarım</Text>
        <TouchableOpacity onPress={() => router.push('/(tabs)/ai-baglanti' as any)} style={s.headerBtn} accessibilityRole="button" accessibilityLabel="Claude ile çizdir" testID="tasarim3d-claude" hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Ionicons name="sparkles-outline" size={20} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>
      {!activeCompany?.tasarim3dPaketi ? (
        <View style={s.center}>
          <Ionicons name="lock-closed-outline" size={28} color={theme.colors.textMuted} />
          <Text style={s.muted}>3B Tasarım bu firma için açık değil.</Text>
        </View>
      ) : odakta ? (
        <Tasarim3D firma={activeCompany.sirketAdi} logo={activeCompany.logoBase64} onEkle={onEkle} onHata={showToast} />
      ) : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surfaceSoft },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  headerBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: theme.colors.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  muted: { color: theme.colors.textMuted, fontSize: 14, textAlign: 'center' },
});
