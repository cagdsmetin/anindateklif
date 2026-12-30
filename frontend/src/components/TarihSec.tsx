import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { tx } from '@/src/lib/metin';
import { bugunIso } from '@/src/lib/tutanak';
import { themedStyles } from '@/src/components/motion';

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
const isoTarih = (y: number, m: number, g: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(g).padStart(2, '0')}`;

/** Takvimden tarih seçme ekranı: geçmiş ya da gelecek her tarih seçilebilir (eski işler için yıl okları). */
export default function TarihSec({ acik, deger, baslik, onSec, onKapat }: {
  acik: boolean; deger: string; baslik: string; onSec: (v: string) => void; onKapat: () => void;
}) {
  const [yil, setYil] = useState(new Date().getFullYear());
  const [ay, setAy] = useState(new Date().getMonth());
  useEffect(() => {
    if (!acik) return;
    const m = (deger || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const d = new Date();
    setYil(m ? Number(m[1]) : d.getFullYear());
    setAy(m ? Number(m[2]) - 1 : d.getMonth());
  }, [acik, deger]);
  const kaydir = (n: number) => {
    const t = yil * 12 + ay + n;
    setYil(Math.floor(t / 12));
    setAy(((t % 12) + 12) % 12);
  };
  const sec = (v: string) => { onSec(v); onKapat(); };
  const ilkGun = (new Date(yil, ay, 1).getDay() + 6) % 7; // Pazartesi = 0
  const gunSayisi = new Date(yil, ay + 1, 0).getDate();
  const hucreler: (number | null)[] = [...Array(ilkGun).fill(null), ...Array.from({ length: gunSayisi }, (_, i) => i + 1)];
  const ok = (icon: any, n: number, etiket: string) => (
    <TouchableOpacity style={s.ok} onPress={() => kaydir(n)} accessibilityLabel={etiket}>
      <Ionicons name={icon} size={18} color={theme.colors.text} />
    </TouchableOpacity>
  );
  const alt = (etiket: string, onPress: () => void) => (
    <TouchableOpacity style={s.alt} onPress={onPress}>
      <Text style={s.altText}>{etiket}</Text>
    </TouchableOpacity>
  );
  return (
    <Modal visible={acik} transparent animationType="fade" onRequestClose={onKapat}>
      <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={onKapat}>
        <TouchableOpacity style={s.kutu} activeOpacity={1} testID="tarih-takvim">
          <Text style={s.baslik}>{baslik}</Text>
          <View style={s.nav}>
            {ok('play-back', -12, tx('Önceki yıl'))}
            {ok('chevron-back', -1, tx('Önceki ay'))}
            <Text style={s.ay}>{AYLAR[ay]} {yil}</Text>
            {ok('chevron-forward', 1, tx('Sonraki ay'))}
            {ok('play-forward', 12, tx('Sonraki yıl'))}
          </View>
          <View style={s.grid}>
            {GUNLER.map((g) => <Text key={g} style={s.gunAd}>{g}</Text>)}
            {hucreler.map((g, i) => {
              if (g === null) return <View key={`b${i}`} style={s.hucre} />;
              const v = isoTarih(yil, ay, g);
              const secili = v === deger;
              return (
                <TouchableOpacity key={v} style={[s.hucre, secili && s.secili]} onPress={() => sec(v)} testID={`tarih-gun-${v}`}>
                  <Text style={[s.gun, secili && { color: '#fff' }, v === bugunIso() && !secili && { color: theme.colors.modules.servis }]}>{g}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={s.altRow}>
            {alt(tx('Bugün'), () => sec(bugunIso()))}
            {alt(tx('Temizle'), () => sec(''))}
            {alt(tx('Kapat'), onKapat)}
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const s = themedStyles(() => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  kutu: { width: '100%', maxWidth: 360, backgroundColor: theme.colors.surface, borderRadius: 16, padding: 16, ...theme.shadow.lg },
  baslik: { fontSize: 11, fontWeight: '900', letterSpacing: 0.5, color: theme.colors.textMuted, textAlign: 'center' },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, marginBottom: 6 },
  ok: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surfaceSoft },
  ay: { flex: 1, textAlign: 'center', fontSize: 14.5, fontWeight: '900', color: theme.colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 },
  gunAd: { width: '14.28%', textAlign: 'center', fontSize: 10.5, fontWeight: '800', color: theme.colors.textMuted, paddingVertical: 4 },
  hucre: { width: '14.28%', height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  secili: { backgroundColor: theme.colors.modules.servis },
  gun: { fontSize: 13.5, fontWeight: '700', color: theme.colors.text },
  altRow: { flexDirection: 'row', gap: 10 },
  alt: { flex: 1, minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surfaceSoft, marginTop: 8 },
  altText: { fontSize: 12.5, fontWeight: '800', color: theme.colors.text },
}));
