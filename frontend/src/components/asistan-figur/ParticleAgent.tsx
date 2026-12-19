import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { SITE_URL } from '@/src/lib/site';
import type { ParticleAgentProps } from './types';

// Telefon uygulaması: aynı motor, sitedeki küçük sayfadan (public/asistan-figur)
// WebView içinde çalışır. İnternet yoksa yedek öğe çizilir.
export default function ParticleAgent({ state = 'idle', height, saydam = false, fallback = null }: ParticleAgentProps) {
  const web = useRef<WebView>(null);
  const [ilk] = useState(state);
  const [failed, setFailed] = useState(false);

  const gonder = () => web.current?.injectJavaScript(`window.durum && window.durum(${JSON.stringify(state)}); true;`);
  useEffect(gonder, [state]);

  if (failed) return <>{fallback}</>;
  return (
    <View style={{ width: '100%', height }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        ref={web}
        source={{ uri: `${SITE_URL}/asistan-figur/index.html${saydam ? '?saydam' : ''}#${ilk}` }}
        style={{ flex: 1, backgroundColor: saydam ? 'transparent' : '#0B1220' }}
        originWhitelist={['https://*']}
        scrollEnabled={false}
        onLoadEnd={gonder}
        onError={() => setFailed(true)}
        onHttpError={() => setFailed(true)}
        onMessage={() => setFailed(true)}
      />
    </View>
  );
}
