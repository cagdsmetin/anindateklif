import { nabiz } from '@/src/components/asistan-figur/nabiz';
import { Stack, useRouter, useSegments, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ActivityIndicator, LogBox, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useIconFonts } from '@/src/hooks/use-icon-fonts';
import { useBrandFonts } from '@/src/hooks/use-brand-fonts';
import { AuthProvider, useAuth } from '@/src/state/AuthContext';
import { AppProvider } from '@/src/state/AppContext';
import { LanguageProvider } from '@/src/lib/i18n';
import { ThemeProvider } from '@/src/lib/theme-context';
import { authTheme } from '@/src/lib/auth-theme';
import SupportBubble from '@/src/components/SupportBubble';
import { theme } from '@/src/lib/theme';
import { peekMcpRequest, rememberQuoteLink, takeQuoteLink } from '@/src/lib/mcp-return';
import { denemeyiAdrestenAl } from '@/src/lib/tasarim3d-deneme';

if (Platform.OS === 'web') denemeyiAdrestenAl();
LogBox.ignoreAllLogs(true);
SplashScreen.preventAutoHideAsync();

// Web: "Ana Ekrana Ekle" ile uygulama gibi açılabilsin (iPhone'da web push
// için şart). Web çıktısı "single" olduğu için +html.tsx kullanılmıyor;
// etiketleri açılışta ekliyoruz.
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.querySelector('link[rel="manifest"]')) {
  const add = (tag: string, attrs: Record<string, string>) => {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    document.head.appendChild(el);
  };
  add('link', { rel: 'manifest', href: '/manifest.json' });
  add('link', { rel: 'apple-touch-icon', href: '/icon-192.png' });
  add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'apple-mobile-web-app-title', content: 'Anında Teklif' });
  add('meta', { name: 'theme-color', content: '#2563EB' });
}

// Yalnız uygulamayı işleten admin hesabının görebileceği ekranlar: menüde görünmüyor, ama adres
// yazılarak açılırsa ekran hiç çizilmesin (sunucuya 403'lü istek gitmesin), panele dönülsün.
const ADMIN_ONLY = ['yonetim', 'admin-customers', 'promo-admin', 'lead-admin', 'albert-genau-admin', 'zip-perde-admin'];
function adminOnlyBlocked(segments: string[], isAdmin?: boolean) {
  return ADMIN_ONLY.includes(segments[1]) && !isAdmin;
}

// Yönetici hesabı uygulamayı açınca Yönetim Paneli'ne düşer; sonradan menüden
// "Teklif Ekranları"na geçebilsin diye yalnız açılışta bir kez yönlendirilir.
let acilisYapildi = false;

function RouteGuard({ children }: { children: React.ReactNode }) {
  const { loading, user } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    const g = segments[0] as string | undefined;
    const inAuth = g === '(auth)';
    const inSetup = g === '(setup)';
    const isPublic = g === 'privacy' || g === '+not-found' || g === 'join' || g === 'verify-email' || g === 'hediye' || g === 'subscription-result' || g === 'mcp-onay'; // Play/App Store review + Data Safety form, the staff-invite join page, and the e-mail verification link must all load without login

    if (isPublic) return;

    // Yalnız uygulamayı işleten admin hesabının görebileceği ekranlar: menüde görünmüyor,
    // ama adres yazılarak açılırsa sunucuya 403'lü istekler gitmesin, panele dönsün.
    if (user && adminOnlyBlocked(segments as string[], user.is_platform_admin)) {
      router.replace('/(tabs)');
      return;
    }

    if (!user) {
      // Not authenticated → force auth group. Web'de de uygulamada da tanıtım
      // (landing) sayfası açılır; iPhone'da kayıt ve fiyat kısımları gizlidir.
      if (Platform.OS === 'web' && g === 'preview') { rememberQuoteLink(window.location.pathname + window.location.search); router.replace('/login'); return; }
      // Fiyat sayfasındaki "Satın al": üyelikten sonra 3B paket ekranına dönülür.
      if (Platform.OS === 'web' && pathname === '/paket-3b') { rememberQuoteLink('/paket-3b'); router.replace('/register'); return; }
      if (!inAuth) router.replace('/landing');
      return;
    }

    // Authenticated
    // E-postasını doğrulamamış yeni hesap başka hiçbir ekrana geçemez.
    if (user.email_verification_pending) {
      if (g !== 'email-dogrula') router.replace('/email-dogrula' as any);
      return;
    }
    if (g === 'email-dogrula') {
      router.replace(user.onboarding_completed ? '/(tabs)' : '/wizard');
      return;
    }

    if (!user.onboarding_completed) {
      if (!inSetup) router.replace('/wizard');
      return;
    }

    // Fully onboarded — redirect out of auth/setup groups
    if (inAuth || inSetup) {
      const mcpReq = peekMcpRequest();
      router.replace(mcpReq ? (`/mcp-onay?req=${encodeURIComponent(mcpReq)}` as any) : ((takeQuoteLink() || (user.is_platform_admin ? '/(tabs)/yonetim' : '/(tabs)')) as any));
    } else if (!acilisYapildi && user.is_platform_admin && pathname === '/') {
      router.replace('/(tabs)/yonetim' as any);
    }
    acilisYapildi = true;
  }, [loading, user, segments, router, pathname]);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: authTheme.bg }}>
        <ActivityIndicator size="large" color={authTheme.primary} />
      </View>
    );
  }
  // Destek baloncuğu tek bir yerden, tüm ekranların üstünde render edilir --
  // sadece giriş yapmış ve kurulumu tamamlamış kullanıcılar için (splash,
  // giriş, kurulum sihirbazı, gizlilik/davet sayfalarında gösterilmez).
  // AI Asistan ve Ekip Sohbeti ekranlarında da gizleniyor: bu sayfaların
  // kendi mesaj gönderme çubuğu aynı sağ-alt köşede duruyor ve sabit
  // baloncuk üstüne binip gönder butonunu görünmez/tıklanamaz hale
  // getiriyordu (kullanıcı raporu: "gönder tuşu yok").
  const bubbleHiddenRoutes = ['/assistant', '/team-chat', '/mcp-onay', '/tasarim-3d', '/paket-3b', '/moduller', '/reklam-olustur'];
  const showSupportBubble = !!user && !user.email_verification_pending && user.onboarding_completed && !bubbleHiddenRoutes.includes(pathname);
  if (user && adminOnlyBlocked(segments as string[], user.is_platform_admin)) return null;
  return (
    <>
      {children}
      {showSupportBubble && <SupportBubble />}
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useIconFonts();
  // Marka yazı tipi (Plus Jakarta Sans). Yüklenmesi beklenmez: hazır
  // olduğunda kendiliğinden yeniden çizilir, o ana kadar sistem fontu
  // kullanılır -- açılış hiç gecikmez, font gelmezse uygulama yine çalışır.
  useBrandFonts();

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider>
          <LanguageProvider>
            <AppProvider>
              <RouteGuard>
                {/* Telefonda her dokunuş zemindeki veri akışını hızlandırır; web'de SayfaZemin dinler. */}
                <View style={{ flex: 1 }} onTouchStart={Platform.OS === 'web' ? undefined : () => nabiz(0.5)}>
                  <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.surface } }} />
                </View>
              </RouteGuard>
            </AppProvider>
          </LanguageProvider>
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
