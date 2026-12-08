import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { authTheme, authRadius } from '@/src/lib/auth-theme';
import { BrandLogo } from '@/src/components/BrandLogo';
import { BorderBeam, themedStyles } from '@/src/components/motion';

// Tek mesajlık ekranlar (e-posta doğrulama gibi) için küçük, ortalanmış kart:
// zıplayarak gelen simge, yayılan halkalar, başarıda konfeti.

const native = Platform.OS !== 'web';
const CONFETTI = ['#3B82F6', '#22C55E', '#DA7756', '#E8977C', '#A855F7'];

export type StatusTone = 'info' | 'success' | 'error';

function StatusIcon({ icon, tone }: { icon: keyof typeof Ionicons.glyphMap; tone: StatusTone }) {
  const color = tone === 'success' ? authTheme.success : tone === 'error' ? authTheme.danger : authTheme.primary;
  const pop = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (!alive) return;
      if (reduce) { pop.setValue(1); return; }
      pop.setValue(0);
      burst.setValue(0);
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, useNativeDriver: native }).start();
      loop = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: native }));
      loop.start();
      if (tone === 'success') {
        Animated.timing(burst, { toValue: 1, duration: 900, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
      }
    });
    return () => { alive = false; loop?.stop(); };
  }, [icon, tone, pop, ring, burst]);

  return (
    <View style={s.iconArea}>
      {[0, 1].map((i) => (
        <Animated.View
          key={i}
          style={[s.ring, {
            borderColor: color,
            opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [i ? 0.25 : 0.5, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, i ? 1.9 : 1.5] }) }],
          }]}
        />
      ))}
      {tone === 'success' ? Array.from({ length: 14 }, (_, i) => {
        const angle = (i / 14) * Math.PI * 2;
        const dist = i % 2 ? 62 : 48;
        return (
          <Animated.View
            key={i}
            style={[s.dot, {
              backgroundColor: CONFETTI[i % CONFETTI.length],
              opacity: burst.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * dist] }) },
                { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * dist] }) },
              ],
            }]}
          />
        );
      }) : null}
      <Animated.View style={[s.badge, { borderColor: color, transform: [{ scale: pop }] }]}>
        <Ionicons name={icon} size={30} color={color} />
      </Animated.View>
    </View>
  );
}

export function PillButton({ label, onPress, disabled, testID }: { label: string; onPress: () => void; disabled?: boolean; testID?: string }) {
  return (
    <TouchableOpacity style={[s.pill, disabled && { opacity: 0.55 }]} onPress={onPress} disabled={disabled} activeOpacity={0.85} testID={testID}>
      <Text style={s.pillText}>{label}</Text>
      <Ionicons name="arrow-forward" size={15} color="#fff" />
    </TouchableOpacity>
  );
}

export function TextLink({ label, onPress, disabled, testID }: { label: string; onPress: () => void; disabled?: boolean; testID?: string }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} testID={testID} hitSlop={{ top: 6, bottom: 6, left: 10, right: 10 }}>
      <Text style={s.link}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function StatusCard({ icon, tone = 'info', title, children }: {
  icon: keyof typeof Ionicons.glyphMap;
  tone?: StatusTone;
  title: string;
  children?: React.ReactNode;
}) {
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [enter]);

  return (
    <SafeAreaView style={s.container} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.brandRow}>
          <BrandLogo size={24} />
          <Text style={s.brand}>Anında <Text style={{ color: authTheme.primary }}>Teklif</Text></Text>
        </View>
        <Animated.View style={[s.wrap, {
          opacity: enter,
          transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
        }]}>
          <BorderBeam radius={22} width={1.5} background={authTheme.bgSoft} baseBorder={authTheme.cardBorder}>
            <View style={s.card}>
              <StatusIcon icon={icon} tone={tone} />
              <Text style={s.title}>{title}</Text>
              {children}
            </View>
          </BorderBeam>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: authTheme.bg },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 18 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brand: { color: '#fff', fontSize: 15, fontWeight: '900' },
  wrap: { width: '100%', maxWidth: 360 },
  card: { alignItems: 'center', gap: 10, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 22 },
  iconArea: { width: 130, height: 120, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 64, height: 64, borderRadius: 32, borderWidth: 1.5 },
  dot: { position: 'absolute', width: 6, height: 6, borderRadius: 3 },
  badge: {
    width: 64, height: 64, borderRadius: 32, borderWidth: 2, backgroundColor: authTheme.card,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { color: authTheme.text, fontSize: 19, fontWeight: '900', textAlign: 'center' },
  pill: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 7, marginTop: 6,
    backgroundColor: authTheme.primaryBg, borderRadius: authRadius.pill, paddingVertical: 11, paddingHorizontal: 22,
  },
  pillText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  link: { color: authTheme.link, fontSize: 13, fontWeight: '700', textAlign: 'center', paddingVertical: 3 },
}));
