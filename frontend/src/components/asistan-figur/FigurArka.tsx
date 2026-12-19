import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import ParticleAgent from './ParticleAgent';
import { useGorunur } from './useGorunur';

/** Bir kutunun arkasında duran süs figürü: beyinden kalbe turuncu veri akar. */
export default function FigurArka({ height, style }: { height: number; style?: StyleProp<ViewStyle> }) {
  const { kutu, kurulu } = useGorunur();
  return (
    <View ref={kutu} style={[{ height }, style]} pointerEvents="none" testID="figur-arka">
      {kurulu && <ParticleAgent state="flow" height={height} followCursor={false} saydam />}
    </View>
  );
}
