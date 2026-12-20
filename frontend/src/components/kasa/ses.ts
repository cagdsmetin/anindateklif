import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { SES_HATA, sesVar, Tanima } from '@/src/lib/tanima';

// Tek cümlelik ses dinleme: konuşma bitince sonucu bir kez verir.
export { sesVar };

export function useSes(onSonuc: (metin: string) => void, onHata: (m: string) => void) {
  const [acik, setAcik] = useState(false);
  const [ara, setAra] = useState('');
  const r = useRef<any>(null);
  const cb = useRef({ onSonuc, onHata });
  cb.current = { onSonuc, onHata };
  // Ekran kapanınca yarım kalan söz kayda dönüşmesin.
  useEffect(() => () => { const x = r.current; if (x) { x.onresult = null; x.onend = null; x.abort(); } }, []);

  const bas = useCallback(() => {
    if (!Tanima) return;
    if (r.current) { r.current.stop(); return; }
    sus();
    const t = new Tanima();
    let son = '';
    t.lang = 'tr-TR'; t.continuous = false; t.interimResults = true; t.maxAlternatives = 1;
    t.onresult = (e: any) => { son = Array.from(e.results as any[]).map((x: any) => x[0].transcript.trim()).join(' ').trim(); setAra(son); };
    t.onerror = (e: any) => { if (e.error !== 'aborted') cb.current.onHata(SES_HATA[e.error] || 'Ses alınamadı, yazarak deneyebilirsiniz.'); son = ''; };
    t.onend = () => { r.current = null; setAcik(false); setAra(''); if (son) cb.current.onSonuc(son); };
    r.current = t;
    try { t.start(); setAcik(true); } catch { r.current = null; cb.current.onHata('Ses alınamadı, yazarak deneyebilirsiniz.'); }
  }, []);
  const kes = useCallback(() => { r.current?.abort?.(); }, []);
  return { acik, ara, bas, kes };
}

const tts = () => (Platform.OS === 'web' && typeof window !== 'undefined' ? window.speechSynthesis : undefined);
export function soyle(metin: string) {
  const s = tts();
  if (!s) return;
  try { s.cancel(); const u = new SpeechSynthesisUtterance(metin); u.lang = 'tr-TR'; s.speak(u); } catch {}
}
export function sus() { try { tts()?.cancel(); } catch {} }
