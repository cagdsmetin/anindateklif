import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cb, cbStyles, golgePop, WEB } from './cb';

// Sağdan açılan yan pencere: firma detayı, ayarlar ve bekleyen işler bunun içinde açılır.
// Arkadaki liste yerinde kalır; kapatınca kaldığın yere dönersin.
export default function Pencere({ baslik, kapat, children, alt, testID }: { baslik: string; kapat: () => void; children: React.ReactNode; alt?: React.ReactNode; testID?: string }) {
  const { width } = useWindowDimensions();
  const kenar = useSafeAreaInsets();
  const dar = width <= 640;
  const a = useRef(new Animated.Value(0)).current;
  const kapatRef = useRef(kapat);
  kapatRef.current = kapat;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 550, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: !WEB }).start();
  }, [a]);
  useEffect(() => {
    if (!WEB) return;
    const tus = (e: KeyboardEvent) => { if (e.key === 'Escape') kapatRef.current(); };
    window.addEventListener('keydown', tus);
    return () => window.removeEventListener('keydown', tus);
  }, []);
  const en = dar ? width : Math.min(520, width - 24);
  return (
    <View style={s.per} testID={testID}>
      <Animated.View style={[s.perde, { opacity: a }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={kapat} accessibilityLabel="Pencereyi kapat" />
      </Animated.View>
      <Animated.View
        style={[s.cek, golgePop(), dar ? { left: 0, top: 0, right: 0, bottom: 0, borderRadius: 0, paddingTop: kenar.top } : { width: en }, { transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [en + 24, 0] }) }] }]}
        accessibilityViewIsModal {...(WEB ? ({ role: 'dialog', 'aria-modal': true, 'aria-label': baslik } as object) : {})}
      >
        <View style={s.bas}>
          <Text style={s.baslik} accessibilityRole="header">{baslik}</Text>
          <TouchableOpacity style={s.x} onPress={kapat} accessibilityRole="button" accessibilityLabel="Kapat" testID="pencere-kapat">
            <Ionicons name="close" size={20} color={cb().text} />
          </TouchableOpacity>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={s.ici} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        {alt ? <View style={[s.alt, { paddingBottom: 14 + (dar ? kenar.bottom : 0) }]}>{alt}</View> : null}
      </Animated.View>
    </View>
  );
}

const s = cbStyles(() => {
  const c = cb();
  return StyleSheet.create({
    per: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 70 },
    perde: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(14,14,14,0.42)' },
    cek: { position: 'absolute', top: 12, right: 12, bottom: 12, borderRadius: 28, overflow: 'hidden', backgroundColor: c.float, borderWidth: 1, borderColor: c.line },
    bas: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingLeft: 22, paddingRight: 14, borderBottomWidth: 1, borderBottomColor: c.line },
    baslik: { flex: 1, fontSize: 22, fontWeight: '700', letterSpacing: -0.4, color: c.text },
    x: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    ici: { padding: 22, gap: 18 },
    alt: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, paddingTop: 14, paddingHorizontal: 22, borderTopWidth: 1, borderTopColor: c.line },
  });
});
