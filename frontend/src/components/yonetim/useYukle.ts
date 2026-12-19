import { useCallback, useEffect, useRef, useState } from 'react';
import { hataMetni } from './ui';

// Veri çekme: ilk yükleme + elle yenileme + hata metni.
export function useYukle<T>(cek: () => Promise<T>) {
  const ref = useRef(cek);
  ref.current = cek;
  const [veri, setVeri] = useState<T | null>(null);
  const [hata, setHata] = useState('');
  const yenile = useCallback(async () => {
    try { setVeri(await ref.current()); setHata(''); } catch (e) { setHata(hataMetni(e)); }
  }, []);
  useEffect(() => { yenile(); }, [yenile]);
  return { veri, setVeri, hata, yenile, yukleniyor: !veri && !hata };
}
