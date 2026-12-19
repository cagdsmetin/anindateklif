import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { authRadius, authTheme } from '@/src/lib/auth-theme';
import { useLanguage } from '@/src/lib/i18n';
import ParticleAgent from './ParticleAgent';
import type { ParticleAgentState } from './types';

// Tanıtım sayfasındaki örnek sohbet: figür isteği dinler, düşünür, hesaplar,
// teklifi yazar ve sonucu söyler; balonlar ve durum yazısı onunla birlikte akar.
const ADIM: { state: ParticleAgentState; key: string; ms: number }[] = [
  { state: 'listening', key: 'landing.s084', ms: 3200 },
  { state: 'thinking', key: 'landing.s085', ms: 3200 },
  { state: 'analyse', key: 'landing.s086', ms: 3000 },
  { state: 'review', key: 'landing.s087', ms: 3600 },
  { state: 'speaking', key: 'landing.s064', ms: 5200 },
];
const SON = ADIM.length - 1;

export default function LandingAsistan({ isDesktop }: { isDesktop: boolean }) {
  const { t } = useLanguage();
  const kutu = useRef<View>(null);
  const [adim, setAdim] = useState(SON);
  /** Bölüme yaklaşılınca kurulur: ilk açılışa yük bindirmesin. */
  const [kurulu, setKurulu] = useState(false);
  const [gorunur, setGorunur] = useState(false);
  const reduced = useReducedMotion();

  // Uygulamada giriş ekranına geçilince tanıtım bellekte kalır; figür dursun.
  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'web') return;
    setKurulu(true);
    setGorunur(true);
    return () => { setKurulu(false); setGorunur(false); };
  }, []));

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = kutu.current as unknown as Element | null;
    if (!el) return;
    const yakin = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setKurulu(true); yakin.disconnect(); } }, { rootMargin: '300px' });
    const icinde = new IntersectionObserver(([e]) => setGorunur(e.isIntersecting), { threshold: 0.35 });
    yakin.observe(el);
    icinde.observe(el);
    return () => { yakin.disconnect(); icinde.disconnect(); };
  }, []);

  useEffect(() => {
    if (!gorunur || reduced) return;
    let i = 0;
    let zaman: ReturnType<typeof setTimeout>;
    const ilerle = () => {
      setAdim(i);
      zaman = setTimeout(() => { i = (i + 1) % ADIM.length; ilerle(); }, ADIM[i].ms);
    };
    ilerle();
    return () => clearTimeout(zaman);
  }, [gorunur, reduced]);

  const bitti = adim === SON;
  const boy = isDesktop ? 320 : 250;

  return (
    <View ref={kutu} style={s.wrap} testID="landing-asistan">
      <View style={[s.sahne, { height: boy }]}>
        {kurulu && (
          <ParticleAgent state={ADIM[adim].state} height={boy} fallback={<Ionicons name="sparkles" size={44} color={authTheme.primary} style={{ alignSelf: 'center' }} />} />
        )}
      </View>
      <View style={s.kullanici}>
        <Text style={s.kullaniciYazi}>{t('landing.s063')}</Text>
      </View>
      {/* Balon aynı boyda kalır: iş sürerken durumu, bitince teklifi yazar. */}
      <View style={s.cevap}>
        <View style={s.cevapSatir}>
          {bitti ? <Ionicons name="checkmark-circle" size={16} color={authTheme.success} /> : <View style={s.nokta} />}
          <Text style={s.cevapBaslik} testID="landing-asistan-durum">{bitti ? t('landing.s064') : `${t(ADIM[adim].key)}…`}</Text>
        </View>
        <View>
          <Text style={[s.cevapYazi, !bitti && s.gizli]}>{t('landing.s065')}</Text>
          {!bitti && <View style={s.iskelet} />}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 12 },
  sahne: {
    borderRadius: authRadius.xl, overflow: 'hidden', backgroundColor: authTheme.bg,
    borderWidth: 1, borderColor: authTheme.line, justifyContent: 'center',
  },
  nokta: { width: 8, height: 8, borderRadius: 4, marginHorizontal: 4, backgroundColor: authTheme.gold },
  kullanici: {
    alignSelf: 'flex-end', maxWidth: '90%', backgroundColor: authTheme.primaryBg,
    borderRadius: authRadius.lg, borderBottomRightRadius: 4, padding: 12,
  },
  kullaniciYazi: { color: '#fff', fontSize: 13.5, lineHeight: 19, fontWeight: '600' },
  cevap: {
    alignSelf: 'flex-start', maxWidth: '90%', backgroundColor: authTheme.bg, borderWidth: 1, borderColor: authTheme.line,
    borderRadius: authRadius.lg, borderBottomLeftRadius: 4, padding: 12, gap: 6,
  },
  gizli: { opacity: 0 },
  iskelet: { position: 'absolute', top: 6, left: 0, width: '72%', height: 8, borderRadius: 4, backgroundColor: authTheme.cardBorder },
  cevapSatir: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cevapBaslik: { color: authTheme.text, fontSize: 13.5, fontWeight: '800' },
  cevapYazi: { color: authTheme.textMuted, fontSize: 13, lineHeight: 19 },
});
