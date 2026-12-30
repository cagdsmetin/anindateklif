import { useCallback, useEffect, useRef, useState } from 'react';
import { hataMetni } from './ui';

// Veri çekme: ilk yükleme + elle yenileme + hata metni.
// `tetik` değişince (yan pencerede bir işlem yapılıp kapatılınca) liste arkada tazelenir.
export function useYukle<T>(cek: () => Promise<T>, tetik = 0) {
  const ref = useRef(cek);
  ref.current = cek;
  const [veri, setVeri] = useState<T | null>(null);
  const [hata, setHata] = useState('');
  const yenile = useCallback(async () => {
    try { setVeri(await ref.current()); setHata(''); } catch (e) { setHata(hataMetni(e)); }
  }, []);
  useEffect(() => { yenile(); }, [yenile, tetik]);
  return { veri, setVeri, hata, yenile, yukleniyor: !veri && !hata };
}
