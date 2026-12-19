import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { useAuth } from '@/src/state/AuthContext';
import { themedStyles } from '@/src/components/motion';
import Ozet from '@/src/components/yonetim/Ozet';
import Firmalar from '@/src/components/yonetim/Firmalar';
import FirmaDetay from '@/src/components/yonetim/FirmaDetay';
import Odemeler from '@/src/components/yonetim/Odemeler';
import Kodlar from '@/src/components/yonetim/Kodlar';
import Sistem from '@/src/components/yonetim/Sistem';
import Kayitlar from '@/src/components/yonetim/Kayitlar';
import BroadcastCard from '@/src/components/BroadcastCard';
import { Ikon } from '@/src/components/yonetim/ui';

// Yönetim Paneli: yalnız platform yöneticisi. Görünürlük is_platform_admin ile,
// asıl yetki her uçta backend'de (_require_admin) denetlenir.
const BOLUMLER: { key: string; ad: string; ikon: Ikon }[] = [
  { key: 'ozet', ad: 'Genel Bakış', ikon: 'speedometer-outline' },
  { key: 'firmalar', ad: 'Firmalar', ikon: 'business-outline' },
  { key: 'odemeler', ad: 'Ödemeler', ikon: 'card-outline' },
  { key: 'kodlar', ad: 'Kodlar', ikon: 'gift-outline' },
  { key: 'duyuru', ad: 'Duyuru', ikon: 'megaphone-outline' },
  { key: 'sistem', ad: 'Sistem', ikon: 'server-outline' },
  { key: 'kayitlar', ad: 'İşlem Kaydı', ikon: 'list-outline' },
];

export default function YonetimScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const p = useLocalSearchParams<{ b?: string; firma?: string; f?: string }>();
  const bolum = BOLUMLER.some((x) => x.key === p.b) ? (p.b as string) : 'ozet';
  const git = (b: string, f = '', firma = '') => router.setParams({ b, f, firma } as any);
  const firmaAc = (id: string) => git('firmalar', p.f || '', id);

  if (!user?.is_platform_admin) {
    return (
      <SafeAreaView style={s.container} edges={['top']}>
        <Text style={s.yok}>Bu ekrana erişim yetkiniz yok.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.bas}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={s.geri} accessibilityLabel="Panele dön">
          <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={s.baslik} accessibilityRole="header">Yönetim Paneli</Text>
      </View>
      <View style={s.menuDis}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.menu}>
          {BOLUMLER.map((x) => {
            const a = x.key === bolum;
            return (
              <TouchableOpacity key={x.key} style={[s.sekme, a && s.sekmeA]} onPress={() => git(x.key)} testID={`yonetim-${x.key}`}
                accessibilityRole="tab" accessibilityState={{ selected: a }}>
                <Ionicons name={x.ikon} size={16} color={a ? theme.colors.primary : theme.colors.textMuted} />
                <Text style={[s.sekmeT, a && { color: theme.colors.primary }]}>{x.ad}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
      <ScrollView key={`${bolum}${p.firma || ''}`} contentContainerStyle={s.icerik} keyboardShouldPersistTaps="handled">
        {bolum === 'ozet' ? <Ozet git={git} firmaAc={firmaAc} /> : null}
        {bolum === 'firmalar' ? (p.firma
          ? <FirmaDetay id={p.firma} kapat={() => git('firmalar', p.f || '')} />
          : <Firmalar ilkFiltre={p.f} firmaAc={firmaAc} filtreDegisti={(f) => router.setParams({ f } as any)} />) : null}
        {bolum === 'odemeler' ? <Odemeler firmaAc={firmaAc} /> : null}
        {bolum === 'kodlar' ? <Kodlar /> : null}
        {bolum === 'duyuru' ? <View style={{ maxWidth: 720, width: '100%' }}><BroadcastCard /></View> : null}
        {bolum === 'sistem' ? <Sistem /> : null}
        {bolum === 'kayitlar' ? <Kayitlar firmaAc={firmaAc} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surfaceSoft },
  yok: { color: theme.colors.textMuted, textAlign: 'center', marginTop: 80 },
  bas: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4 },
  geri: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  baslik: { fontSize: 20, fontWeight: '800', color: theme.colors.text },
  menuDis: { borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  menu: { paddingHorizontal: 16, gap: 4 },
  sekme: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 46, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  sekmeA: { borderBottomColor: theme.colors.primary },
  sekmeT: { fontSize: 13, fontWeight: '700', color: theme.colors.textMuted },
  icerik: { padding: 16, paddingBottom: 120, width: '100%', maxWidth: 1240, alignSelf: 'center' },
}));
