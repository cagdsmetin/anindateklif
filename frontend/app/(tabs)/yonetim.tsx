import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { api } from '@/src/lib/api';
import { useAuth } from '@/src/state/AuthContext';
import { useAppTheme } from '@/src/lib/theme-context';
import { storage } from '@/src/utils/storage';
import { cssGradient } from '@/src/components/motion';
import Ozet, { Bekleyenler, bekleyenSayisi } from '@/src/components/yonetim/Ozet';
import Firmalar from '@/src/components/yonetim/Firmalar';
import FirmaDetay from '@/src/components/yonetim/FirmaDetay';
import Odemeler from '@/src/components/yonetim/Odemeler';
import Kodlar from '@/src/components/yonetim/Kodlar';
import Sistem from '@/src/components/yonetim/Sistem';
import Kayitlar from '@/src/components/yonetim/Kayitlar';
import BroadcastCard from '@/src/components/BroadcastCard';
import Bayilikler from '@/src/components/yonetim/Bayilikler';
import Pencere from '@/src/components/yonetim/Pencere';
import { Dugme, Durum, Ikon, Uyari, hataMetni, onayla, sayi, u } from '@/src/components/yonetim/ui';
import { useYukle } from '@/src/components/yonetim/useYukle';
import { BOLUMLER, aktifBolum } from '@/src/components/yonetim/bolumler';
import { cb, cbStyles, koyuMu, paletAl, paletKoy, PALETLER, PALET_ANAHTARI, WEB, web } from '@/src/components/yonetim/cb';

// Yönetim Paneli: yalnız platform yöneticisi. Görünürlük is_platform_admin ile,
// asıl yetki her uçta backend'de (_require_admin) denetlenir.
// Tasarım Demonte Zip Perde mağazasının yönetim panosuyla aynı: solda yuvarlak menü, cam kartlar,
// ayrıntılar sağdan açılan yan pencerede.
export default function YonetimScreen() {
  const { user } = useAuth();
  if (!user?.is_platform_admin) {
    return (
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <Text style={{ color: theme.colors.textMuted, textAlign: 'center', marginTop: 80 }}>Bu ekrana erişim yetkiniz yok.</Text>
      </SafeAreaView>
    );
  }
  return <Panel />;
}

function Zemin() {
  const { width, height } = useWindowDimensions();
  const c = cb(), v = Math.max(width, height);
  const leke = (renk: string, boy: number, yer: object) => (
    <View style={[{ position: 'absolute', width: boy * v, height: boy * v, borderRadius: boy * v }, yer, cssGradient(`radial-gradient(closest-side, ${renk}, transparent)`), web({ filter: 'blur(60px)' })]} />
  );
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      {leke(c.meshA, 0.62, { left: -0.18 * v, top: -0.24 * v })}
      {leke(c.meshB, 0.7, { right: -0.24 * v, bottom: -0.3 * v })}
      {leke(c.meshC, 0.46, { right: 0.08 * v, top: -0.16 * v })}
    </View>
  );
}

function DockDugme({ ad, ikon, secili, n, onPress, genis, testID }: { ad: string; ikon: Ikon; secili?: boolean; n?: number; onPress: () => void; genis: boolean; testID?: string }) {
  const c = cb();
  return (
    <Pressable onPress={onPress} testID={testID} accessibilityRole="button" accessibilityLabel={n ? `${ad}, ${n}` : ad} accessibilityState={{ selected: !!secili }}
      style={({ hovered }: { hovered?: boolean }) => [s.dockD, (hovered || secili) && { opacity: 1, backgroundColor: 'rgba(255,255,255,0.13)' }]}>
      {({ hovered }: { hovered?: boolean }) => (
        <>
          <Ionicons name={ikon} size={18} color={c.onDock} />
          {n ? <View style={[s.say, { backgroundColor: c.coral }]}><Text style={s.sayT}>{n > 99 ? '99+' : n}</Text></View> : null}
          {secili ? <View style={[s.dockN, genis ? { right: 3, top: 19.5 } : { bottom: 3, left: 19.5 }, { backgroundColor: c.koyuSky ? '#fff' : c.mint }]} /> : null}
          {genis && hovered ? <View style={[s.dockIpucu, { backgroundColor: c.float }, web({ boxShadow: `0 24px 60px -18px ${c.golgePop}` })]} pointerEvents="none"><Text style={s.dockIpucuT} numberOfLines={1}>{ad}</Text></View> : null}
        </>
      )}
    </Pressable>
  );
}

function Ayarlar({ hedef, kaydedildi, paletDegisti }: { hedef: number; kaydedildi: () => void; paletDegisti: () => void }) {
  const router = useRouter();
  const { signOut } = useAuth();
  const c = cb();
  const [h, setH] = useState(hedef ? String(hedef) : '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; metin: string } | null>(null);
  const kaydet = async () => {
    setBusy(true); setMsg(null);
    try { await api.adminSetTarget(Number(h || 0)); setMsg({ ok: true, metin: Number(h || 0) ? 'Hedef kaydedildi' : 'Hedef kaldırıldı' }); kaydedildi(); } catch (e) { setMsg({ ok: false, metin: hataMetni(e) }); } finally { setBusy(false); }
  };
  const cik = async () => { if (await onayla('Çıkış yap', 'Yönetim panelinden çıkılacak.', 'Çıkış yap', true)) signOut(); };
  return (
    <>
      <View style={{ gap: 10 }}>
        {msg ? <Uyari metin={msg.metin} ton={msg.ok ? 'yesil' : 'kirmizi'} /> : null}
        <Text style={u.etiket}>Ücretli abone hedefi (firma sayısı)</Text>
        <TextInput style={u.giris} value={h} onChangeText={(v) => setH(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="Örneğin 100" placeholderTextColor={c.faint} testID="hedef-giris" accessibilityLabel="Ücretli abone hedefi" />
        <Text style={u.alt}>Panodaki gösterge bu sayıya göre dolar. Boş bırakırsan hedef kalkar.</Text>
        <View style={{ alignItems: 'flex-start' }}><Dugme ad="Hedefi kaydet" busy={busy} disabled={Number(h || 0) === hedef} onPress={kaydet} testID="hedef-kaydet" /></View>
      </View>
      <View style={s.bolme}>
        <Text style={u.kartT}>Renk</Text>
        <View style={s.renkler}>
          {PALETLER.map(([k, ad, renk]) => (
            <TouchableOpacity key={k} style={[s.renk, { borderColor: paletAl() === k ? c.text : c.line2, borderWidth: paletAl() === k ? 2 : 1 }]} accessibilityRole="button" accessibilityState={{ selected: paletAl() === k }} testID={`palet-${k}`}
              onPress={() => { paletKoy(k); storage.setItem(PALET_ANAHTARI, k); paletDegisti(); }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: renk }} />
              <Text style={s.renkT}>{ad}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <View style={s.bolme}>
        <Text style={u.kartT}>Hesap</Text>
        <View style={u.grup}>
          <Dugme ad="Teklif ekranlarına git" ikon="create-outline" tur="ikincil" onPress={() => router.replace('/(tabs)')} testID="teklif-ekranlari" />
          <Dugme ad="Çıkış yap" ikon="log-out-outline" tur="ikincil" onPress={cik} testID="panel-cikis" />
        </View>
      </View>
    </>
  );
}

function Panel() {
  const router = useRouter();
  const { mode, setMode } = useAppTheme();
  const p = useLocalSearchParams<{ b?: string; firma?: string; f?: string }>();
  const { width, height } = useWindowDimensions();
  const kenar = useSafeAreaInsets();
  const [, ciz] = useState(0);
  const [acik, setAcik] = useState<'' | 'ayar' | 'bekleyen'>('');
  const [tetik, setTetik] = useState(0);
  const [firmaAdi, setFirmaAdi] = useState('');
  const ozet = useYukle(api.adminOverview, tetik);
  const aktif = aktifBolum(p);
  const bolum = aktif.b;
  const genis = width >= 1024;
  const firma = (Array.isArray(p.firma) ? p.firma[0] : p.firma) || '';
  const c = cb();

  useEffect(() => {
    storage.getItem<string>(PALET_ANAHTARI, '').then((v) => { if (v && v !== paletAl()) { paletKoy(v); ciz((n) => n + 1); } });
  }, []);
  // Yanıp sönen halka: bekleyen iş varken dikkat çeker.
  const nabiz = useRef(new Animated.Value(0)).current;
  const bekleyen = bekleyenSayisi(ozet.veri);
  useEffect(() => {
    if (!bekleyen) return;
    const d = Animated.loop(Animated.timing(nabiz, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: !WEB }));
    d.start();
    return () => d.stop();
  }, [bekleyen, nabiz]);

  const git = (b: string, f = '') => { setAcik(''); router.setParams({ b, f, firma: '' } as any); };
  const firmaAc = (id: string) => { setAcik(''); setFirmaAdi(''); router.setParams({ firma: id } as any); };
  const firmaKapat = (degisti?: boolean) => { router.setParams({ firma: '' } as any); if (degisti) setTetik((n) => n + 1); };
  const rozet: Record<string, number | undefined> = { aboneler: ozet.veri?.bitiyor.length, bayilikler: ozet.veri?.agBekleyen.length, odemeler: ozet.veri?.havaleBekleyen };
  const koyu = koyuMu();

  const dugmeler = (
    <>
      {BOLUMLER.map((x) => (
        <DockDugme key={x.key} ad={x.ad} ikon={`${x.ikon}-outline` as Ikon} secili={x.key === aktif.key} n={rozet[x.key]} genis={genis} onPress={() => git(x.b, x.f)} testID={`yonetim-${x.key}`} />
      ))}
      <View style={[s.dockCizgi, genis ? { width: 24, height: 1, marginVertical: 4 } : { width: 1, height: 24, marginHorizontal: 4 }]} />
      <DockDugme ad="Ayarlar" ikon="options-outline" genis={genis} onPress={() => setAcik('ayar')} testID="yonetim-ayarlar" />
      <DockDugme ad={koyu ? 'Açık tema' : 'Koyu tema'} ikon={koyu ? 'sunny-outline' : 'moon-outline'} genis={genis} onPress={() => setMode(mode === 'dark' ? 'light' : 'dark')} testID="yonetim-tema" />
    </>
  );
  const dockStil = [s.dock, { backgroundColor: c.dock }, koyu && { borderWidth: 1, borderColor: c.line }, web({ boxShadow: '0 20px 40px -18px rgba(10,20,30,0.5)' })];

  return (
    <View style={[s.kok, { backgroundColor: c.bg }]} testID="yonetim-paneli">
      <Zemin />
      <ScrollView key={aktif.key} contentContainerStyle={[s.kab, genis ? { paddingTop: 22, paddingRight: 28, paddingLeft: 104, paddingBottom: 48 } : { paddingTop: kenar.top + 16, paddingHorizontal: width <= 640 ? 16 : 24, paddingBottom: 120 + kenar.bottom }]} keyboardShouldPersistTaps="handled">
        <View style={s.marka}>
          <View style={[s.markaI, { backgroundColor: c.pill }]}><Ionicons name="flash" size={18} color={c.onPill} /></View>
          <Text style={s.markaT}>Anında Teklif</Text>
          <Text style={[u.alt, { paddingBottom: 3 }]}>Yönetim paneli</Text>
        </View>
        <View style={s.ust}>
          <Text style={[s.h1, { fontSize: Math.max(26, Math.min(34, width * 0.03)) }]} accessibilityRole="header">{aktif.ad}</Text>
          <TouchableOpacity style={s.canli} onPress={() => setAcik('bekleyen')} accessibilityRole="button" testID="bekleyen-ac">
            <View style={[s.canliN, { backgroundColor: c.text }]}>
              {bekleyen ? <Animated.View style={[s.canliH, { borderColor: c.text, opacity: nabiz.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.9, 0, 0] }), transform: [{ scale: nabiz.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0.4, 1.5, 1.5] }) }] }]} /> : null}
            </View>
            <Text style={s.canliT}>{sayi(bekleyen)} bekleyen iş</Text>
          </TouchableOpacity>
        </View>

        {bolum === 'ozet' ? (ozet.veri ? <Ozet o={ozet.veri} git={git} firmaAc={firmaAc} hedefAc={() => setAcik('ayar')} yenile={ozet.yenile} /> : <Durum yukleniyor={ozet.yukleniyor} hata={ozet.hata} tekrar={ozet.yenile} />) : null}
        {bolum === 'firmalar' ? <Firmalar ilkFiltre={p.f} firmaAc={firmaAc} filtreDegisti={(f) => router.setParams({ f } as any)} tetik={tetik} /> : null}
        {bolum === 'bayilikler' ? <Bayilikler firmaAc={firmaAc} tetik={tetik} /> : null}
        {bolum === 'odemeler' ? <Odemeler firmaAc={firmaAc} /> : null}
        {bolum === 'kodlar' ? <Kodlar /> : null}
        {bolum === 'duyuru' ? <View style={{ maxWidth: 720, width: '100%' }}><BroadcastCard /></View> : null}
        {bolum === 'sistem' ? <Sistem /> : null}
        {bolum === 'kayitlar' ? <Kayitlar firmaAc={firmaAc} tetik={tetik} /> : null}
      </ScrollView>

      {genis ? (
        <View style={s.dockYer} pointerEvents="box-none">
          {height < 660
            ? <ScrollView style={[dockStil, { maxHeight: height - 32, flexGrow: 0 }]} contentContainerStyle={{ gap: 4, alignItems: 'center' }} showsVerticalScrollIndicator={false} accessibilityRole="menu">{dugmeler}</ScrollView>
            : <View style={[dockStil, { gap: 4, alignItems: 'center' }]} accessibilityRole="menu">{dugmeler}</View>}
        </View>
      ) : (
        <View style={[s.dockAlt, { bottom: Math.max(12, kenar.bottom) }]} pointerEvents="box-none">
          <ScrollView horizontal style={[dockStil, { padding: 6, maxWidth: width - 24, flexGrow: 0 }]} contentContainerStyle={{ gap: 4, alignItems: 'center' }} showsHorizontalScrollIndicator={false} accessibilityRole="menu">{dugmeler}</ScrollView>
        </View>
      )}

      {firma ? (
        <Pencere key={firma} baslik={firmaAdi || 'Firma'} kapat={() => firmaKapat(true)} testID="firma-pencere">
          <FirmaDetay id={firma} kapat={firmaKapat} adKoy={setFirmaAdi} />
        </Pencere>
      ) : acik === 'ayar' ? (
        <Pencere baslik="Ayarlar" kapat={() => setAcik('')} testID="ayar-pencere">
          <Ayarlar hedef={ozet.veri?.hedef || 0} kaydedildi={ozet.yenile} paletDegisti={() => ciz((n) => n + 1)} />
        </Pencere>
      ) : acik === 'bekleyen' ? (
        <Pencere baslik="Bekleyen işler" kapat={() => setAcik('')} testID="bekleyen-pencere">
          {ozet.veri ? <Bekleyenler o={ozet.veri} git={git} firmaAc={firmaAc} /> : <Durum yukleniyor={ozet.yukleniyor} hata={ozet.hata} tekrar={ozet.yenile} />}
        </Pencere>
      ) : null}
    </View>
  );
}

const s = cbStyles(() => {
  const c = cb();
  return StyleSheet.create({
    kok: { flex: 1, overflow: 'hidden' },
    kab: { width: '100%', maxWidth: 1600, alignSelf: 'center' },
    marka: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 12, rowGap: 4, marginBottom: 22 },
    markaI: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    markaT: { fontSize: 24, fontWeight: '700', letterSpacing: -0.8, color: c.text, lineHeight: 34 },
    ust: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 22 },
    h1: { flex: 1, fontWeight: '600', letterSpacing: -1, color: c.text },
    canli: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: c.glass2, borderWidth: 1, borderColor: c.line },
    canliN: { width: 7, height: 7, borderRadius: 4 },
    canliH: { position: 'absolute', left: -4, top: -4, width: 15, height: 15, borderRadius: 8, borderWidth: 1.5 },
    canliT: { fontSize: 14, fontWeight: '600', color: c.text },
    dockYer: { position: 'absolute', left: 20, top: 0, bottom: 0, justifyContent: 'center', zIndex: 40 },
    dockAlt: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 40 },
    dock: { padding: 8, borderRadius: 999 },
    dockD: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: 0.74, ...web({ transitionProperty: 'opacity, background-color', transitionDuration: '200ms', outlineOffset: 2 }) },
    dockN: { position: 'absolute', width: 5, height: 5, borderRadius: 3 },
    dockCizgi: { backgroundColor: 'rgba(255,255,255,0.18)' },
    dockIpucu: { position: 'absolute', left: 58, top: 8, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10 },
    dockIpucuT: { fontSize: 12.5, fontWeight: '600', color: c.text, ...web({ whiteSpace: 'nowrap' }) },
    say: { position: 'absolute', right: 0, top: 1, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    sayT: { fontSize: 11, fontWeight: '700', color: '#14202a' },
    bolme: { gap: 12, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 18 },
    renkler: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    renk: { flexGrow: 1, flexBasis: 96, alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 14 },
    renkT: { fontSize: 12.5, fontWeight: '600', color: c.text },
  });
});
