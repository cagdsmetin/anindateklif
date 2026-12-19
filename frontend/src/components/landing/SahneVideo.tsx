import React, { useCallback, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { WebView } from 'react-native-webview';
import { authTheme } from '@/src/lib/auth-theme';
import { SITE_URL } from '@/src/lib/site';
import { SAHNE_MASKE, SAHNE_MP4, SAHNE_POSTER, type SahneVideoProps } from './types';

export type { SahneVideoRef } from './types';

// Telefon uygulaması: projede yerel video modülü yok (eklemek yeni mağaza
// derlemesi ister); video küçük bir WebView içinde sessiz döngüyle oynar.
const HTML = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:${authTheme.bg};overflow:hidden}
video{width:100%;height:100%;object-fit:cover;display:block;-webkit-mask-image:${SAHNE_MASKE};mask-image:${SAHNE_MASKE}}</style>
<video src="${SITE_URL}${SAHNE_MP4}" poster="${SITE_URL}${SAHNE_POSTER}" muted loop playsinline preload="auto"></video>
<script>
var v=document.querySelector('video');
function oyna(){var p=v.play();if(p)p.catch(function(){})}
window.sar=function(s){v.currentTime=s+0.05;oyna()};
v.addEventListener('timeupdate',function(){window.ReactNativeWebView.postMessage(String(v.currentTime))});
if(!matchMedia('(prefers-reduced-motion: reduce)').matches)oyna();
</script>`;

export default function SahneVideo({ ref, onZaman, etiket }: SahneVideoProps) {
  const web = useRef<WebView>(null);
  // Giriş ekranına geçilince tanıtım bellekte kalır; video arkada oynamasın.
  const [odakta, setOdakta] = useState(true);
  useFocusEffect(useCallback(() => { setOdakta(true); return () => setOdakta(false); }, []));

  useImperativeHandle(ref, () => ({
    sar: (sn) => web.current?.injectJavaScript(`window.sar(${sn}); true;`),
  }), []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible accessibilityLabel={etiket}>
      {odakta && (
        <WebView
          ref={web}
          source={{ html: HTML, baseUrl: SITE_URL }}
          originWhitelist={['*']}
          style={{ flex: 1, backgroundColor: authTheme.bg }}
          scrollEnabled={false}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          onMessage={(e) => onZaman(Number(e.nativeEvent.data) || 0)}
        />
      )}
    </View>
  );
}
