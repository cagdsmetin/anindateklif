import { useCallback, useEffect, useRef, useState } from 'react';
import { Tabs, useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { Alert, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@/src/lib/theme';
import { buildNavItems, isNavItemActive, navItemRoute, NavItem } from '@/src/lib/navItems';
import { useOrderedNames } from '@/src/lib/orderPrefs';
import { useAuth } from '@/src/state/AuthContext';
import { useLanguage } from '@/src/lib/i18n';
import { useApp } from '@/src/state/AppContext';
import BlinkingDot from '@/src/components/BlinkingDot';
import SayfaZemin from '@/src/components/asistan-figur/SayfaZemin';
import { AG } from '@/src/components/albert/ag-kit';
import FloatingTabBar from '@/src/components/FloatingTabBar';
import { themedStyles } from '@/src/components/motion';
import { api } from '@/src/lib/api';
import { syncPush } from '@/src/lib/push';
import { useNativeNotificationTaps } from '@/src/lib/nativePush';
import { refreshUnread } from '@/src/lib/notifStore';
import { denemeyiDevral } from '@/src/lib/tasarim3d-deneme';
import { tx } from '@/src/lib/metin';
import { yurtDisi } from '@/src/lib/ulke';

function tabIcon(name: string, color: string) {
  return ({ focused }: { focused: boolean }) => (
    <View
      style={{
        width: 30,
        height: 30,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? color : 'transparent',
      }}
    >
      <Ionicons name={(focused ? name : `${name}-outline`) as any} size={19} color={focused ? '#fff' : theme.colors.textOnDark} />
    </View>
  );
}

// Sidebar shown instead of the bottom tab bar on wide desktop web windows —
// same destinations, same colors, just laid out as a left rail like a
// typical desktop dashboard instead of a phone-style bottom bar. The same
// item list also powers the mobile slide-in drawer (src/components/NavDrawer.tsx).
function Sidebar({ items }: { items: NavItem[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const { teamUnreadTotal } = useApp();
  const { signOut, user } = useAuth();
  const params = useGlobalSearchParams<{ b?: string; f?: string }>();
  const { t } = useLanguage();
  const [reordering, setReordering] = useState(false);
  const { applyOrder, moveUp, moveDown } = useOrderedNames(
    user?.is_platform_admin ? 'sidebarOrder_yonetim_v1' : 'sidebarOrder_v1',
    items.map((it) => it.name)
  );
  const orderedItems = applyOrder(items);

  const confirmSignOut = () => {
    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (window.confirm(t('nav.cikisSorusu'))) signOut();
      return;
    }
    Alert.alert(t('nav.cikisYap'), t('nav.cikisSorusu'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('nav.cikisYap'), style: 'destructive', onPress: () => signOut() },
    ]);
  };

  return (
    <View style={sb.container}>
      <View style={sb.brandRow}>
        <TouchableOpacity style={sb.brand} onPress={() => router.push('/(tabs)')} testID="sidebar-brand">
          <View style={sb.brandIcon}>
            <Ionicons name="flash" size={16} color="#fff" />
          </View>
          <Text style={sb.brandText} numberOfLines={1}>Anında Teklif</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[sb.reorderToggle, reordering && sb.reorderToggleActive]}
          onPress={() => setReordering((v) => !v)}
          testID="sidebar-reorder-toggle"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="swap-vertical" size={16} color={reordering ? '#fff' : theme.colors.textOnDark} />
        </TouchableOpacity>
      </View>
      {reordering && (
        <Text style={sb.reorderHint}>{tx('Oklarla menü sırasını istediğin gibi değiştirebilirsin.')}</Text>
      )}
      <ScrollView style={sb.navList} showsVerticalScrollIndicator={false}>
        {orderedItems.map((it, idx) => {
          const active = isNavItemActive(it, pathname, params);
          return (
            <View key={it.name} style={sb.navItemRow}>
              <TouchableOpacity
                style={[sb.navItem, { flex: 1 }, active && { backgroundColor: it.color }]}
                onPress={() => (reordering ? undefined : router.push(navItemRoute(it) as any))}
                disabled={reordering}
                testID={`sidebar-${it.name}`}
              >
                <Ionicons name={(active ? it.icon : `${it.icon}-outline`) as any} size={18} color={active ? '#fff' : theme.colors.textOnDark} />
                <Text style={[sb.navText, active && sb.navTextActive]} numberOfLines={1}>{it.title}</Text>
                {it.name === 'team-chat' && teamUnreadTotal > 0 ? <BlinkingDot /> : null}
              </TouchableOpacity>
              {reordering && (
                <View style={sb.reorderArrows}>
                  <TouchableOpacity
                    style={[sb.reorderArrowBtn, idx === 0 && sb.reorderArrowBtnDisabled]}
                    disabled={idx === 0}
                    onPress={() => moveUp(it.name)}
                    testID={`sidebar-move-up-${it.name}`}
                  >
                    <Ionicons name="chevron-up" size={16} color={theme.colors.textOnDark} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[sb.reorderArrowBtn, idx === orderedItems.length - 1 && sb.reorderArrowBtnDisabled]}
                    disabled={idx === orderedItems.length - 1}
                    onPress={() => moveDown(it.name)}
                    testID={`sidebar-move-down-${it.name}`}
                  >
                    <Ionicons name="chevron-down" size={16} color={theme.colors.textOnDark} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
      <TouchableOpacity style={sb.signoutItem} onPress={confirmSignOut} testID="sidebar-signout">
        <Ionicons name="log-out-outline" size={18} color={theme.colors.red} />
        <Text style={sb.signoutText} numberOfLines={1}>{t('nav.cikisYap')}</Text>
      </TouchableOpacity>
    </View>
  );
}

// Admin bir müşteri hesabına "Müşteri olarak gir" ile girdiğinde her
// ekranın üstünde sabit kalan uyarı şeridi — hem yanlışlıkla o firma adına
// işlem yapmayı unutmayı önler hem de tek tıkla admin kendi hesabına
// dönebilir. UserT.is_impersonated backend'den (JWT'deki "imp" claim'i
// üzerinden) /auth/me ile geliyor, sayfa yenilense bile kaybolmaz.
function ImpersonationBanner() {
  const { user, returnToOwnAccount } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (!user?.is_impersonated) return null;

  const onReturn = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await returnToOwnAccount();
      router.replace('/(tabs)/yonetim?b=firmalar' as any);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={ib.bar}>
      <Ionicons name="shield-checkmark" size={15} color="#fff" />
      <Text style={ib.text} numberOfLines={1}>
        {tx('Destek modu: {0} hesabını görüntülüyorsun', user.name || user.email)}
      </Text>
      <TouchableOpacity onPress={onReturn} disabled={busy} style={ib.btn}>
        <Text style={ib.btnText}>{busy ? '...' : tx('Kendi hesabına dön')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const ib = themedStyles(() => StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#B45309',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  text: { flex: 1, color: '#fff', fontSize: 12.5, fontWeight: '700' },
  btn: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  btnText: { color: '#fff', fontSize: 11.5, fontWeight: '800' },
}));

// Yapay zekâ ve sesli komut bölümlerinin zemininde insan figürü, öbür sayfalarda
// pergolalı ev durur. Asistan ekranı kendi figürünü çizer, 3B ekranı tam sayfa kaplıdır.
const INSANLI = ['/kasa', '/reklam-olustur', '/ai-baglanti'];
const ZEMINSIZ = ['/assistant', '/tasarim-3d', '/yonetim'];

// Sayfa zemini (SayfaZemin) görünsün diye sekme sahneleri şeffaf. Web'de ise
// react-navigation odakta olmayan sekmeyi gizlemez, yalnız arkaya (zIndex -1)
// atar; şeffaf sahnede o ekran öndekinin içinden görünür ve ikisi karışır.
// visibility kullanılıyor: ekran takılı kalır, form ve kaydırma konumu korunur.
function OdakDisiGizle({ children }: { children: React.ReactNode }) {
  const odakta = useIsFocused();
  if (Platform.OS !== 'web') return <>{children}</>;
  return <View style={[{ flex: 1 }, !odakta && ({ visibility: 'hidden' } as object)]}>{children}</View>;
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const m = theme.colors.modules;
  // "Desktop" here means a wide web browser window (not the phone-sized
  // web view) — swap the bottom tab bar for a left sidebar, the way most
  // desktop business dashboards are laid out.
  const isDesktopWeb = Platform.OS === 'web' && width >= 900;
  const { user } = useAuth();
  const restricted = !!user?.is_staff && user?.staff_role !== 'admin';
  const isOwner = !user?.is_staff;
  const isAdmin = !!user?.is_platform_admin;

  const { t: tNav } = useLanguage();
  const { activeCompany, reloadCompanies } = useApp();
  const navItems: NavItem[] = buildNavItems({ restricted, isOwner, isAdmin, tasarim3d: !!activeCompany?.tasarim3dPaketi, modulSatis: !!activeCompany?.modulSatis, yurtDisi: yurtDisi(user), t: tNav });

  // Bildirimler: izin verilmişse push aboneliğini eşitle; bildirime dokunulunca
  // (telefon) ya da web push'tan ?nid= ile gelince okundu say ve ekrana git.
  const router = useRouter();
  useEffect(() => {
    if (!user) return;
    syncPush();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const nid = new URLSearchParams(window.location.search).get('nid');
      if (nid) api.readNotification(nid).then(refreshUnread).catch(() => {});
    }
  }, [user]);
  // Üye olmadan 3B deneyip üyeliğe geçen ziyaretçi, tasarımının başında açılır.
  const denemeBakildi = useRef(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || !activeCompany || user?.is_staff || denemeBakildi.current) return;
    denemeBakildi.current = true;
    denemeyiDevral(activeCompany.id).then(async (var_) => {
      if (!var_) return;
      await reloadCompanies();
      router.push('/(tabs)/tasarim-3d' as any);
    }).catch(() => {});
  }, [activeCompany, user, reloadCompanies, router]);
  const yol = usePathname();
  // Albert Genau ekranları açık temada da koyudur.
  const koyuSayfa = yol === '/albert-genau';
  const onNotifTap = useCallback((link: string, id: string) => {
    if (id) api.readNotification(id).then(refreshUnread).catch(() => {});
    router.push((link || '/bildirimler') as any);
  }, [router]);
  useNativeNotificationTaps(onNotifTap);

  const tabs = (
    <View style={{ flex: 1, backgroundColor: koyuSayfa ? AG.ink : theme.colors.surfaceSoft }}>
    {!ZEMINSIZ.includes(yol) && <SayfaZemin sekil={INSANLI.includes(yol) ? 'insan' : 'ev'} acik={koyuSayfa ? false : undefined} />}
    <Tabs
      initialRouteName="index"
      screenLayout={({ children }) => <OdakDisiGizle>{children}</OdakDisiGizle>}
      // Masaüstünde alt bar hiç render edilmiyor (sol sidebar var); mobilde
      // ve mobil web'de özel yüzen (floating) pil bar kullanılıyor -- bkz.
      // src/components/FloatingTabBar.tsx.
      tabBar={isDesktopWeb ? () => null : (props) => (['reklam-olustur', 'yonetim'].includes(props.state.routes[props.state.index]?.name) ? null : <FloatingTabBar {...props} />)}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: 'transparent' },
        tabBarShowLabel: false,
        tabBarItemStyle: { paddingHorizontal: 0 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Panel', tabBarIcon: tabIcon('grid', theme.colors.primary) }} />
      <Tabs.Screen name="teklif" options={{ title: tx('Teklif'), tabBarIcon: tabIcon('create', m.teklif) }} />
      <Tabs.Screen name="catalog" options={{ title: 'Katalog', href: null }} />
      <Tabs.Screen name="history" options={{ title: 'Geçmiş', tabBarIcon: tabIcon('time', m.gecmis) }} />
      <Tabs.Screen name="customers" options={{ title: 'Müşteri', tabBarIcon: tabIcon('people', m.musteri) }} />
      <Tabs.Screen name="services" options={{ title: 'Servis', tabBarIcon: tabIcon('construct', m.servis) }} />
      <Tabs.Screen name="campaigns" options={{ title: 'Kampanya', href: null }} />
      <Tabs.Screen name="reminders" options={{ title: 'Hatırlatmalar', tabBarIcon: tabIcon('notifications', m.hatirlatma) }} />
      <Tabs.Screen name="kasa" options={{ title: 'Kasa', tabBarIcon: tabIcon('wallet', m.kasa) }} />
      <Tabs.Screen name="tahsilat" options={{ href: null }} />
      <Tabs.Screen name="company" options={{ title: 'Firma', tabBarIcon: tabIcon('business', m.firma) }} />
      {/* assistant/personel: kendi başlığı ve geri tuşu olan sayfalar -- bottom
          tab bar'da ikon olarak görünmesinler, ama artık (tabs) grubunun içinde
          oldukları için masaüstünde sol sidebar'la birlikte render edilirler. */}
      <Tabs.Screen name="assistant" options={{ href: null }} />
      <Tabs.Screen name="ai-baglanti" options={{ href: null }} />
      <Tabs.Screen name="team-chat" options={{ href: null }} />
      <Tabs.Screen name="personel" options={{ href: null }} />
      <Tabs.Screen name="personel-teklifleri" options={{ href: null }} />
      <Tabs.Screen name="promo-admin" options={{ href: null }} />
      <Tabs.Screen name="albert-genau-admin" options={{ href: null }} />
      <Tabs.Screen name="albert-genau" options={{ href: null }} />
      <Tabs.Screen name="albert-genau-kalemler" options={{ href: null }} />
      <Tabs.Screen name="tasarim-3d" options={{ href: null }} />
      <Tabs.Screen name="zip-perde" options={{ href: null }} />
      <Tabs.Screen name="zip-perde-admin" options={{ href: null }} />
      <Tabs.Screen name="lead-admin" options={{ href: null }} />
      <Tabs.Screen name="leads" options={{ href: null }} />
      <Tabs.Screen name="ads-intel" options={{ href: null }} />
      <Tabs.Screen name="reklam-olustur" options={{ href: null }} />
      <Tabs.Screen name="rakip-reklamlar" options={{ href: null }} />
      <Tabs.Screen name="efatura" options={{ href: null }} />
      <Tabs.Screen name="contracts" options={{ href: null }} />
      <Tabs.Screen name="tutanak" options={{ href: null }} />
      <Tabs.Screen name="kuponlar" options={{ href: null }} />
      <Tabs.Screen name="bildirimler" options={{ href: null }} />
      <Tabs.Screen name="prim" options={{ href: null }} />
      <Tabs.Screen name="yorumlar" options={{ href: null }} />
      <Tabs.Screen name="calendar" options={{ href: null }} />
      <Tabs.Screen name="customer-ledger" options={{ href: null }} />
      <Tabs.Screen name="tedarikciler" options={{ href: null }} />
      <Tabs.Screen name="tedarikci-cari" options={{ href: null }} />
      <Tabs.Screen name="borclu-musteriler" options={{ href: null }} />
      <Tabs.Screen name="subscription" options={{ href: null }} />
      <Tabs.Screen name="moduller" options={{ href: null }} />
      <Tabs.Screen name="paket-3b" options={{ href: null }} />
      <Tabs.Screen name="reports" options={{ href: null }} />
      <Tabs.Screen name="admin-customers" options={{ href: null }} />
      <Tabs.Screen name="yonetim" options={{ href: null }} />
    </Tabs>
    </View>
  );

  if (!isDesktopWeb) {
    return (
      <View style={{ flex: 1 }}>
        <ImpersonationBanner />
        <View style={{ flex: 1 }}>{tabs}</View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ImpersonationBanner />
      <View style={sb.desktopRow}>
        {isAdmin && yol === '/yonetim' ? <View style={{ flex: 1 }}>{tabs}</View> : (
          <>
            <Sidebar items={navItems} />
            <View style={sb.contentOuter}>
              <View style={sb.contentInner}>{tabs}</View>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const sb = themedStyles(() => StyleSheet.create({
  desktopRow: { flex: 1, flexDirection: 'row' },
  container: { width: 232, backgroundColor: theme.colors.navyDark, paddingHorizontal: 12, paddingVertical: 16 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingBottom: 18, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  brandText: { color: '#fff', fontSize: 14, fontWeight: '900', flexShrink: 1 },
  reorderToggle: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  reorderToggleActive: { backgroundColor: theme.colors.primary },
  reorderHint: { fontSize: 10.5, color: theme.colors.textOnDark, opacity: 0.75, paddingHorizontal: 8, marginBottom: 8, lineHeight: 14 },
  navList: { flex: 1 },
  navItemRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10, marginBottom: 4 },
  navText: { fontSize: 13, fontWeight: '700', color: theme.colors.textOnDark },
  navTextActive: { color: '#fff', fontWeight: '900' },
  reorderArrows: { flexDirection: 'column', marginBottom: 4 },
  reorderArrowBtn: { width: 22, height: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 4, marginBottom: 1 },
  reorderArrowBtnDisabled: { opacity: 0.3 },
  signoutItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10, marginTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  signoutText: { fontSize: 13, fontWeight: '800', color: theme.colors.red },
  contentOuter: { flex: 1, backgroundColor: theme.colors.surfaceSoft },
  contentInner: { flex: 1, width: '100%' },
}));
