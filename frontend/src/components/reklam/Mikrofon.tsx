import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { themedStyles } from '@/src/components/motion';

// Türkçe konuşmayı yazıya çevirir (tarayıcının kendi ses tanıması). Telefon
// uygulamasında ve desteklemeyen tarayıcıda görünmez; orada klavyenin
// mikrofonu aynı işi görür.
export const Tanima: any = Platform.OS === 'web' && typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
export const sesVar = !!Tanima;

export const SES_HATA: Record<string, string> = {
  'not-allowed': 'Mikrofon izni kapalı. Tarayıcı ayarından açıp tekrar deneyin.',
  'service-not-allowed': 'Mikrofon izni kapalı. Tarayıcı ayarından açıp tekrar deneyin.',
  'no-speech': 'Ses duyamadım, tekrar basıp konuşun.',
  'audio-capture': 'Mikrofon bulunamadı.',
  network: 'Ses tanıma için internet gerekiyor.',
};

export default function Mikrofon({ deger, yaz, hata }: { deger: string; yaz: (v: string) => void; hata: (m: string) => void }) {
  const [acik, setAcik] = useState(false);
  const t = useRef<any>(null);
  useEffect(() => () => { t.current?.abort?.(); }, []);
  if (!sesVar) return null;

  const bas = () => {
    if (acik) { t.current?.stop(); return; }
    const r = new Tanima();
    const once = deger.trim();
    r.lang = 'tr-TR'; r.continuous = true; r.interimResults = true;
    r.onresult = (e: any) => yaz([once, Array.from(e.results as any[]).map((x: any) => x[0].transcript.trim()).join(' ')].filter(Boolean).join(' ').slice(0, 3000));
    r.onerror = (e: any) => { if (e.error !== 'aborted') hata(SES_HATA[e.error] || 'Ses alınamadı, yazarak anlatabilirsiniz.'); };
    r.onend = () => setAcik(false);
    t.current = r;
    try { r.start(); setAcik(true); } catch { hata('Ses alınamadı, yazarak anlatabilirsiniz.'); }
  };
  return (
    <TouchableOpacity style={[s.dugme, acik && s.acik]} onPress={bas} accessibilityRole="button" accessibilityLabel={acik ? 'Dinlemeyi bitir' : 'Konuşarak anlat'} testID="reklam-mikrofon">
      <Ionicons name={acik ? 'stop' : 'mic'} size={20} color={acik ? '#fff' : theme.colors.primary} />
      <Text style={[s.yazi, acik && { color: '#fff' }]}>{acik ? 'Dinliyorum, bitince basın' : 'Konuşarak anlat'}</Text>
    </TouchableOpacity>
  );
}

const s = themedStyles(() => StyleSheet.create({
  dugme: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: theme.colors.primaryBorder, paddingHorizontal: 14 },
  acik: { backgroundColor: '#DC2626', borderColor: '#DC2626' },
  yazi: { fontSize: 14.5, fontWeight: '700', color: theme.colors.primary },
}));
