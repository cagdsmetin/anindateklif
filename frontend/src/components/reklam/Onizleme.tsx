import React from 'react';
import { Image, Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AMAC, Ilan } from '@/src/lib/reklam';

// Müşterinin göreceği reklamın örneği. Renkler bilerek sabit: Facebook,
// Instagram ve Google'ın kendi (açık) görünümünü taklit eder, uygulamanın
// koyu temasından etkilenmez.

export function GonderiOnizleme({ ilan, sayfa, instagram }: { ilan: Ilan; sayfa: string; instagram: boolean }) {
  const m = ilan.plan.metinler[ilan.seciliMetin] || ilan.plan.metinler[0];
  if (!m) return null;
  const gorsel = ilan.videoUrl && Platform.OS === 'web' ? (
    React.createElement('video', { src: ilan.videoUrl, poster: ilan.gorsel, controls: true, playsInline: true, preload: 'metadata', 'aria-label': 'Reklam videosu', style: { width: '100%', aspectRatio: '4 / 5', backgroundColor: '#000', display: 'block' } })
  ) : ilan.video ? (
    <TouchableOpacity disabled={!ilan.videoUrl} onPress={() => Linking.openURL(ilan.videoUrl!).catch(() => {})} accessibilityLabel="Reklam videosunu izle">
      <Image source={{ uri: ilan.gorsel }} style={[s.gorsel, { aspectRatio: 4 / 5 }]} resizeMode="cover" />
      <View style={s.oynat}><Ionicons name="play" size={30} color="#fff" /></View>
    </TouchableOpacity>
  ) : ilan.gorsel ? (
    <Image source={{ uri: ilan.gorsel }} style={s.gorsel} resizeMode="cover" accessibilityLabel="Reklam fotoğrafı" />
  ) : (
    <View style={[s.gorsel, s.bos]}>
      <Ionicons name="image-outline" size={30} color="#8A94A6" />
      <Text style={s.bosYazi}>{ilan.plan.gorselOnerisi || 'Fotoğraf burada görünecek'}</Text>
    </View>
  );
  return (
    <View style={s.kart} testID="reklam-onizleme">
      <View style={s.ust}>
        <View style={s.avatar}><Text style={s.avatarYazi}>{(sayfa || 'F').charAt(0)}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={s.sayfa} numberOfLines={1}>{sayfa || 'Sayfanız'}</Text>
          <Text style={s.gri}>Sponsorlu</Text>
        </View>
        <Ionicons name={instagram ? 'logo-instagram' : 'logo-facebook'} size={18} color="#65676B" />
      </View>
      {!instagram ? <Text style={s.metin}>{m.metin}</Text> : null}
      {gorsel}
      <View style={[s.alt, instagram && s.altIg]}>
        <Text style={[s.baslik, instagram && { color: '#fff' }]} numberOfLines={2}>{instagram ? AMAC[ilan.amac].dugme : m.baslik}</Text>
        {instagram ? <Ionicons name="chevron-forward" size={18} color="#fff" /> : <Text style={s.dugme}>{AMAC[ilan.amac].dugme}</Text>}
      </View>
      {instagram ? <Text style={s.metin}><Text style={s.sayfa}>{sayfa} </Text>{m.metin}</Text> : null}
    </View>
  );
}

export function GoogleOnizleme({ ilan }: { ilan: Ilan }) {
  const { googleBasliklar: b, googleAciklamalar: a } = ilan.plan;
  return (
    <View style={[s.kart, { padding: 14, gap: 5 }]} testID="google-onizleme">
      <Text style={s.sponsor}>Sponsorlu</Text>
      <Text style={s.adres} numberOfLines={1}>{ilan.site || 'www.siteniz.com'}</Text>
      <Text style={s.gBaslik}>{b.slice(0, 3).join(' | ')}</Text>
      <Text style={s.gMetin}>{a.slice(0, 2).join(' ')}</Text>
      {ilan.telefon ? (
        <View style={s.ara}><Ionicons name="call-outline" size={15} color="#1A0DAB" /><Text style={s.araYazi}>{ilan.telefon.replace('+90', '0')} numarasını ara</Text></View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  kart: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#DADDE1', overflow: 'hidden', width: '100%', maxWidth: 400, alignSelf: 'center' },
  ust: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E4E6EB', alignItems: 'center', justifyContent: 'center' },
  avatarYazi: { fontSize: 16, fontWeight: '800', color: '#3A3B3C' },
  sayfa: { fontSize: 14, fontWeight: '700', color: '#050505' },
  gri: { fontSize: 12, color: '#65676B' },
  metin: { fontSize: 14, lineHeight: 20, color: '#050505', paddingHorizontal: 12, paddingVertical: 10 },
  gorsel: { width: '100%', aspectRatio: 4 / 3, backgroundColor: '#F0F2F5' },
  oynat: { position: 'absolute', left: '50%', top: '50%', width: 60, height: 60, marginLeft: -30, marginTop: -30, borderRadius: 30, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  bos: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  bosYazi: { fontSize: 13, lineHeight: 18, color: '#65676B', textAlign: 'center' },
  alt: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, backgroundColor: '#F0F2F5' },
  altIg: { backgroundColor: '#3A5BD9', justifyContent: 'space-between' },
  baslik: { flex: 1, fontSize: 14.5, fontWeight: '700', color: '#050505' },
  dugme: { fontSize: 13, fontWeight: '700', color: '#050505', backgroundColor: '#D8DADF', borderRadius: 7, paddingHorizontal: 11, paddingVertical: 8, overflow: 'hidden' },
  sponsor: { fontSize: 13, fontWeight: '700', color: '#202124' },
  adres: { fontSize: 13, color: '#4D5156' },
  gBaslik: { fontSize: 18, lineHeight: 24, color: '#1A0DAB' },
  gMetin: { fontSize: 14, lineHeight: 20, color: '#4D5156' },
  ara: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  araYazi: { fontSize: 14, color: '#1A0DAB' },
});
