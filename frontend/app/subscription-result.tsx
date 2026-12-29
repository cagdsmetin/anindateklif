import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { IOS_STORE_MODE } from '@/src/lib/storePolicy';
import { authTheme, authRadius, authSpacing } from '@/src/lib/auth-theme';
import { BrandLogo } from '@/src/components/BrandLogo';
import BlackHoleBackground from '@/src/components/BlackHoleBackground';
import { useAuth } from '@/src/state/AuthContext';
import { tx } from '@/src/lib/metin';

// iyzico ödeme formu bittikten sonra backend /subscription/callback
// kullanıcıyı buraya yönlendirir (?status=success | failed). Abonelik
// backend'de zaten uzatılmış olur; burada yalnızca sonucu gösterip
// kullanıcı bilgisini tazeliyoruz.
// iOS: ödeme sonucu ekranı kullanılmaz (App Store 3.1.1).
export default function SubscriptionResultScreen() {
  if (IOS_STORE_MODE) return <Redirect href="/(tabs)" />;
  return <SubscriptionResultScreenInner />;
}

function SubscriptionResultScreenInner() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const params = useLocalSearchParams<{ status?: string; ek?: string }>();
  const ok = params.status === 'success';
  const ek3b = params.ek === '3b';
  const modul = params.ek === 'modul';
  const { width } = useWindowDimensions();
  const wide = Platform.OS === 'web' && width >= 900;
  const [refreshing, setRefreshing] = useState(ok && !!user);

  useEffect(() => {
    if (!ok || !user) return;
    refreshUser()
      .catch(() => {})
      .finally(() => setRefreshing(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok]);

  const goApp = () => router.replace(user ? (ok && ek3b ? '/(tabs)/tasarim-3d' : '/(tabs)') as any : '/login');
  const goSubscription = () => router.replace(user ? (ek3b ? '/(tabs)/paket-3b' : modul ? '/(tabs)/moduller' : '/(tabs)/subscription') as any : '/login');

  return (
    <SafeAreaView style={s.container} edges={['top', 'bottom']}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <BlackHoleBackground centerX={0.5} spread={1.4} />
      </View>
      <View style={[s.card, wide && s.cardWide]}>
        <View style={s.logoWrap}>
          <BrandLogo size={64} />
        </View>
        <View style={[s.iconWrap, { backgroundColor: ok ? authTheme.success : authTheme.danger }]}>
          <Ionicons name={ok ? 'checkmark' : 'close'} size={34} color="#fff" />
        </View>
        <Text style={s.title}>{ok ? tx('Ödemeniz alındı') : tx('Ödeme tamamlanamadı')}</Text>
        <Text style={s.subtitle}>
          {ok
            ? ek3b ? tx('3B Tasarım firmanızda 1 yıl açıldı. Teşekkür ederiz!') : modul ? tx('Modülleriniz açıldı. Teşekkür ederiz!') : tx('Aboneliğiniz hesabınıza tanımlandı. Teşekkür ederiz!')
            : tx('Kartınızdan para çekilmedi. Bilgileri kontrol edip tekrar deneyebilirsiniz.')}
        </Text>

        {refreshing ? (
          <ActivityIndicator color={authTheme.primary} style={{ marginTop: authSpacing.xl }} />
        ) : ok ? (
          <TouchableOpacity style={s.primary} onPress={goApp} testID="subscription-result-continue">
            <Text style={s.primaryText}>{tx('Uygulamaya geç')}</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity style={s.primary} onPress={goSubscription} testID="subscription-result-retry">
              <Text style={s.primaryText}>{tx('Tekrar dene')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.secondary} onPress={goApp}>
              <Text style={s.secondaryText}>{tx('Uygulamaya dön')}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: authTheme.bg, alignItems: 'center', justifyContent: 'center' },
  card: { width: '100%', maxWidth: 480, paddingHorizontal: authSpacing.xl, paddingVertical: authSpacing.xxl },
  cardWide: { backgroundColor: 'rgba(17,26,46,0.85)', borderRadius: authRadius.xl, borderWidth: 1, borderColor: authTheme.cardBorder },
  logoWrap: { alignItems: 'center', marginBottom: authSpacing.lg },
  iconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: authSpacing.lg },
  title: { color: authTheme.text, fontSize: 28, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: authTheme.textSoft, fontSize: 15, textAlign: 'center', marginTop: authSpacing.sm, marginBottom: authSpacing.xl, lineHeight: 22 },
  primary: { backgroundColor: authTheme.primaryBg, borderRadius: authRadius.md, paddingVertical: 15, alignItems: 'center' },
  primaryText: { color: authTheme.primaryText, fontWeight: '700', fontSize: 16 },
  secondary: { paddingVertical: 14, alignItems: 'center' },
  secondaryText: { color: authTheme.link, fontWeight: '600', fontSize: 15 },
});
