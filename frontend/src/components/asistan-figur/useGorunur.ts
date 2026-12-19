import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Platform, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Kutu ekrana yaklaşınca `kurulu`, ekrandayken `gorunur` olur. Telefonda figür
 * ayrı bir WebView'dir ve kendisi ekran dışında olduğunu bilmez; uzaklaşınca kaldırılır.
 */
export function useGorunur() {
  const kutu = useRef<View>(null);
  const [kurulu, setKurulu] = useState(false);
  const [gorunur, setGorunur] = useState(false);

  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'web') return;
    const bak = () => kutu.current?.measureInWindow((_x, y, _w, h) => {
      const ekran = Dimensions.get('window').height;
      setKurulu(h > 0 && y < ekran + 300 && y + h > -300);
      setGorunur(h > 0 && y < ekran - h * 0.35 && y + h > h * 0.35);
    });
    bak();
    const z = setInterval(bak, 400);
    return () => { clearInterval(z); setKurulu(false); setGorunur(false); };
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

  return { kutu, kurulu, gorunur };
}
