import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { useLanguage } from '@/src/lib/i18n';
import { themedStyles } from '@/src/components/motion';
import { sesVar, sus, useSes } from './ses';

// Sesle hızlı giriş: ekranın köşesinde duran baloncuk. Dokununca dinler;
// elle giriş formuna karışmaz. `onSoz` anlaşılmazsa
// false döner (yazı kalır), kayıt penceresi açıldıysa 'kapat' döner.
export default function SesBalon({ onSoz, cevap, setCevap }: { onSoz: (metin: string, sesli: boolean) => boolean | 'kapat'; cevap: string; setCevap: (m: string) => void }) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [acik, setAcik] = useState(false);
  const [metin, setMetin] = useState('');
  const girdi = useRef<TextInput>(null);
  const isle = (m: string, sesli: boolean) => { const r = onSoz(m, sesli); setMetin(r ? '' : m); if (r === 'kapat') setAcik(false); };
  const ses = useSes((m) => isle(m, true), setCevap);
  // Masaüstünde destek düğmesinin, telefonda alt menünün üstünde durur.
  const alt = Platform.OS === 'web' && width >= 900 ? 88 : Math.max(insets.bottom, 10) + 72;

  const dinle = () => { setCevap(''); setMetin(''); if (sesVar) ses.bas(); else setCevap(t('kc.klavyeMik')); };
  const ac = () => { setAcik(true); dinle(); };
  const kapat = () => { ses.kes(); sus(); setAcik(false); setCevap(''); setMetin(''); };
  const gonder = () => { if (metin.trim()) isle(metin, false); };

  return (
    <KeyboardAvoidingView pointerEvents="box-none" behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[StyleSheet.absoluteFill, s.kap]}>
      {acik ? (
        <View style={[s.kart, { marginBottom: alt }]} testID="ses-kart">
          <View style={s.ust}>
            <Text style={s.baslik}>{ses.acik ? t('kc.dinliyor') : t('kc.sesBaslik')}</Text>
            <TouchableOpacity style={s.kapat} onPress={kapat} accessibilityRole="button" accessibilityLabel={t('kc.sesKapat')} testID="ses-kapat"><Ionicons name="close" size={20} color={theme.colors.textMuted} /></TouchableOpacity>
          </View>
          {cevap ? <Text style={s.cevap} accessibilityLiveRegion="polite" testID="komut-cevap">{cevap}</Text> : <Text style={s.ornek}>{t('kc.sesOrnek')}</Text>}
          <View style={[s.bar, ses.acik && { borderColor: '#DC2626' }]}>
            <TextInput ref={girdi} style={s.girdi} value={ses.acik ? ses.ara : metin} onChangeText={setMetin} editable={!ses.acik} onSubmitEditing={gonder} returnKeyType="go" autoFocus={!sesVar} placeholder={t('kc.sesYer')} placeholderTextColor={theme.colors.textMuted} accessibilityLabel={t('kc.sesYer')} testID="komut-girdi" />
            {metin.trim() && !ses.acik ? (
              <TouchableOpacity style={s.mik} onPress={gonder} accessibilityRole="button" accessibilityLabel={t('kc.yeniKayit')} testID="komut-gonder"><Ionicons name="arrow-forward" size={22} color="#fff" /></TouchableOpacity>
            ) : sesVar ? (
              <TouchableOpacity style={[s.mik, ses.acik && { backgroundColor: '#DC2626' }]} onPress={() => (ses.acik ? ses.bas() : dinle())} accessibilityRole="button" accessibilityLabel={ses.acik ? t('kc.dinliyor') : t('kc.sesBaslik')} testID="komut-mik"><Ionicons name={ses.acik ? 'stop' : 'mic'} size={22} color="#fff" /></TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : (
        <TouchableOpacity style={[s.balon, { marginBottom: alt }]} onPress={ac} accessibilityRole="button" accessibilityLabel={t('kc.sesBaslik')} testID="ses-balon">
          <Ionicons name="mic" size={20} color="#fff" /><Text style={s.balonYazi}>{t('kc.sesle')}</Text>
        </TouchableOpacity>
      )}
    </KeyboardAvoidingView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  kap: { justifyContent: 'flex-end', alignItems: 'flex-end', paddingHorizontal: 14 },
  balon: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 46, paddingHorizontal: 14, borderRadius: 23, backgroundColor: theme.colors.primary, ...theme.shadow.md },
  balonYazi: { color: '#fff', fontSize: 14, fontWeight: '800' },
  kart: { width: '100%', maxWidth: 420, backgroundColor: theme.colors.surface, borderRadius: 22, borderWidth: 1, borderColor: theme.colors.primaryBorder, padding: 14, gap: 8, ...theme.shadow.md },
  ust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  baslik: { fontSize: 16, fontWeight: '800', color: theme.colors.text },
  kapat: { width: 44, height: 36, alignItems: 'flex-end', justifyContent: 'center' },
  ornek: { fontSize: 13.5, lineHeight: 20, color: theme.colors.textMuted },
  cevap: { fontSize: 14.5, fontWeight: '700', lineHeight: 20, color: theme.colors.text, backgroundColor: theme.colors.primarySoft, borderRadius: 12, padding: 12, overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: theme.colors.primaryBorder, borderRadius: 30, paddingLeft: 16, paddingRight: 5, paddingVertical: 5, minHeight: 58 },
  girdi: { flex: 1, minWidth: 0, fontSize: 16, color: theme.colors.text, paddingVertical: 8, outlineStyle: 'none' } as any,
  mik: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary },
}));
