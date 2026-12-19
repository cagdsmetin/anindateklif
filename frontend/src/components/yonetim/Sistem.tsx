import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { api } from '@/src/lib/api';
import { themedStyles } from '@/src/components/motion';
import SystemStatusCard from '@/src/components/SystemStatusCard';
import { Bos, Dugme, Durum, Ikon, Kart, Rozet, Uyari, hataMetni, sayi, tarih, u } from './ui';
import { useYukle } from './useYukle';

const boyut = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);
const YONET: [string, string, Ikon][] = [
  ['/(tabs)/albert-genau-admin', 'Albert Genau fiyat listesi', 'calculator-outline'],
  ['/(tabs)/zip-perde-admin', 'Zip Perde fiyat listesi', 'grid-outline'],
  ['/(tabs)/lead-admin', 'Müşteri arama talepleri', 'search-outline'],
];

export default function Sistem() {
  const router = useRouter();
  const sis = useYukle(api.adminSystem);
  const yed = useYukle(api.adminBackups);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; metin: string } | null>(null);
  const yedekAl = async () => {
    setBusy(true); setMsg(null);
    try { const r = await api.adminRunBackup(); setMsg({ ok: true, metin: `Yedek alındı: ${sayi(r.documents)} kayıt, ${boyut(r.size)}` }); yed.yenile(); } catch (e) { setMsg({ ok: false, metin: hataMetni(e) }); } finally { setBusy(false); }
  };
  return (
    <View style={s.kolonlar}>
      <View style={s.kolon}>
        <SystemStatusCard />
        <Kart baslik="Yedekler" ikon="cloud-upload-outline" sag={yed.veri?.configured ? <Dugme ad="Şimdi yedekle" tur="ikincil" busy={busy} onPress={yedekAl} testID="yedek-al" /> : undefined}>
          {msg ? <View style={{ marginBottom: 8 }}><Uyari metin={msg.metin} ton={msg.ok ? 'yesil' : 'kirmizi'} /></View> : null}
          {!yed.veri ? <Durum yukleniyor={yed.yukleniyor} hata={yed.hata} tekrar={yed.yenile} />
            : !yed.veri.configured ? <Uyari ton="sari" metin="Yedek deposu tanımlı değil." />
            : !yed.veri.backups.length ? <Bos metin="Henüz yedek yok." />
            : [...yed.veri.backups].sort((a, b) => b.modified.localeCompare(a.modified)).slice(0, 10).map((b) => (
              <View key={b.key} style={u.satir}><Text style={[u.ad, { flex: 1 }]} numberOfLines={1}>{tarih(b.modified, true)}</Text><Text style={u.alt}>{b.key.startsWith('monthly') ? 'Aylık, ' : ''}{boyut(b.size)}</Text></View>
            ))}
        </Kart>
      </View>
      <View style={s.kolon}>
        <Kart baslik="Bağlı servisler" ikon="git-network-outline">
          {!sis.veri ? <Durum yukleniyor={sis.yukleniyor} hata={sis.hata} tekrar={sis.yenile} /> : sis.veri.servisler.map((x) => (
            <View key={x.ad} style={u.satir}>
              <Text style={[u.ad, { flex: 1 }]}>{x.ad}</Text>
              <Rozet ad={x.durum === 'acik' ? 'Tanımlı' : x.durum === 'test' ? 'Test modu' : 'Tanımlı değil'} ton={x.durum === 'acik' ? 'yesil' : x.durum === 'test' ? 'sari' : 'gri'} />
            </View>
          ))}
        </Kart>
        <Kart baslik="Merkezi veriler" ikon="folder-open-outline">
          {YONET.map(([yol, ad, ikon]) => (
            <TouchableOpacity key={yol} style={u.satir} onPress={() => router.push(yol as any)}>
              <Ionicons name={ikon} size={17} color={theme.colors.textSoft} /><Text style={[u.ad, { flex: 1 }]}>{ad}</Text><Ionicons name="chevron-forward" size={15} color={theme.colors.textMuted} />
            </TouchableOpacity>
          ))}
        </Kart>
        {sis.veri ? (
          <Kart baslik={`Gönderim hataları, son 7 gün (${sis.veri.hatalar.length}${sis.veri.hatalar.length === 30 ? '+' : ''})`} ikon="warning-outline">
            {!sis.veri.hatalar.length ? <Bos metin="Hata yok." /> : sis.veri.hatalar.map((h, i) => (
              <View key={i} style={u.satir}><View style={{ flex: 1 }}><Text style={u.ad}>{h.kanal || 'e-posta'} / {h.tip}</Text><Text style={u.alt} numberOfLines={3}>{h.durum}</Text></View><Text style={u.alt}>{tarih(h.createdAt, true)}</Text></View>
            ))}
          </Kart>
        ) : null}
      </View>
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  kolonlar: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'flex-start' },
  kolon: { flexGrow: 1, flexShrink: 1, flexBasis: 400, minWidth: 280, gap: 14 },
}));
