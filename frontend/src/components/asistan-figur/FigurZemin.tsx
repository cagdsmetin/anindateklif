import React, { useEffect } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { runOnJS, useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import type { ScrollScene } from '@/src/components/motion';
import { getThemeMode } from '@/src/lib/theme';
import { nabiz } from './nabiz';
import ParticleAgent from './ParticleAgent';
import { useGorunur } from './useGorunur';

/**
 * Sayfanın zemininde, kaydırılan içeriğin arkasında sabit duran figür.
 * Veri akışı boştayken yavaştır; kaydırma, dokunma ve yazmayla hızlanır.
 */
export default function FigurZemin({ scene }: { scene: ScrollScene }) {
  const { kutu, kurulu } = useGorunur();
  const { width, height } = useWindowDimensions();
  const boy = Math.round(Math.min(width * 1.2, height * 0.7, 780));
  const acik = getThemeMode() !== 'dark';

  // En çok 120 ms'de bir haber verilir; her karede köprü geçilmez.
  const sonY = useSharedValue(0);
  const sonAn = useSharedValue(0);
  useAnimatedReaction(
    () => scene.scrollY.value,
    (y) => {
      const an = Date.now();
      if (Math.abs(y - sonY.value) < 24 || an - sonAn.value < 120) return;
      sonY.value = y;
      sonAn.value = an;
      runOnJS(nabiz)(0.22);
    }
  );

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const dokun = () => nabiz(0.45);
    window.addEventListener('pointerdown', dokun, { passive: true });
    window.addEventListener('keydown', dokun);
    return () => {
      window.removeEventListener('pointerdown', dokun);
      window.removeEventListener('keydown', dokun);
    };
  }, []);

  return (
    <View style={s.kap} pointerEvents="none" testID="figur-zemin">
      <View ref={kutu} collapsable={false} style={{ height: boy, opacity: acik ? 0.7 : 0.85 }}>
        {kurulu && <ParticleAgent key={acik ? 'acik' : 'koyu'} state="flow" height={boy} followCursor={false} saydam zemin acik={acik} />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  kap: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', overflow: 'hidden' },
});
