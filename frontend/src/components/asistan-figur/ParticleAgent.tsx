import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { SITE_URL } from '@/src/lib/site';
import { nabizDinle } from './nabiz';
import type { ParticleAgentProps } from './types';

// Telefon uygulaması: aynı motor, sitedeki küçük sayfadan (public/asistan-figur)
// WebView içinde çalışır. İnternet yoksa yedek öğe çizilir.
export default function ParticleAgent({ state = 'idle', height, saydam = false, zemin = false, acik = false, sekil = 'insan', fallback = null }: ParticleAgentProps) {
  const web = useRef<WebView>(null);
  const [ilk] = useState(state);
  const [failed, setFailed] = useState(false);
  // Sistem arka planda WebView sürecini kapatırsa figür yeniden kurulur.
  const [tur, setTur] = useState(0);
  const yenile = () => setTur((n) => n + 1);

  const gonder = () => web.current?.injectJavaScript(`window.durum && window.durum(${JSON.stringify(state)}); true;`);
  useEffect(gonder, [state]);
  useEffect(() => (zemin ? nabizDinle((guc) => web.current?.injectJavaScript(`window.hareket && window.hareket(${guc}); true;`)) : undefined), [zemin]);

  const ayar = [saydam && 'saydam', zemin && 'zemin', acik && 'acik', sekil === 'ev' && 'ev'].filter(Boolean).join('&');

  if (failed) return <>{fallback}</>;
  return (
    <View style={{ width: '100%', height }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        key={tur}
        ref={web}
        source={{ uri: `${SITE_URL}/asistan-figur/index.html${ayar ? `?${ayar}` : ''}#${ilk}` }}
        style={{ flex: 1, backgroundColor: saydam ? 'transparent' : '#0B1220' }}
        originWhitelist={['https://*']}
        scrollEnabled={false}
        onLoadEnd={gonder}
        onContentProcessDidTerminate={yenile}
        onRenderProcessGone={yenile}
        onError={() => setFailed(true)}
        onHttpError={() => setFailed(true)}
        onMessage={() => setFailed(true)}
      />
    </View>
  );
}
