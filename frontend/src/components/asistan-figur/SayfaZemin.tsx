import React, { useEffect } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { getThemeMode } from '@/src/lib/theme';
import { nabiz } from './nabiz';
import ParticleAgent from './ParticleAgent';
import type { ZeminSekli } from './types';
import { useGorunur } from './useGorunur';

/**
 * Sayfa içeriğinin arkasında sabit duran şekil; kapsayan kutunun ilk çocuğu olur.
 * Veri akışı boştayken yavaştır; kaydırma, dokunma ve yazmayla hızlanır
 * (telefonda dokunmayı app/_layout.tsx bildirir).
 */
export default function SayfaZemin({ sekil = 'ev', acik = getThemeMode() !== 'dark' }: { sekil?: ZeminSekli; acik?: boolean }) {
  const { kutu, kurulu } = useGorunur();
  const { width, height } = useWindowDimensions();
  const boy = Math.round(Math.min(width * 1.2, height * 0.7, 780));

  // Ev, kartsız yazıların da arkasına denk gelir; okumayı bozmayacak kadar soluktur.
  const gorunurluk = sekil === 'ev' ? (acik ? 0.5 : 0.55) : (acik ? 0.7 : 0.85);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const dokun = () => nabiz(0.45);
    let son = 0;
    const kaydir = () => {
      const an = Date.now();
      if (an - son < 120) return;
      son = an;
      nabiz(0.22);
    };
    window.addEventListener('pointerdown', dokun, { passive: true });
    window.addEventListener('keydown', dokun);
    // Sayfalar pencereyi değil kendi listelerini kaydırır; olay yakalama aşamasında görülür.
    window.addEventListener('scroll', kaydir, { passive: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', dokun);
      window.removeEventListener('keydown', dokun);
      window.removeEventListener('scroll', kaydir, { capture: true });
    };
  }, []);

  return (
    <View style={s.kap} pointerEvents="none" testID={`sayfa-zemin-${sekil}`}>
      <View ref={kutu} collapsable={false} style={{ height: boy, opacity: gorunurluk }}>
        {kurulu && <ParticleAgent key={`${sekil}-${acik}`} state="flow" sekil={sekil} height={boy} followCursor={false} saydam zemin acik={acik} />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  kap: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', overflow: 'hidden' },
});
