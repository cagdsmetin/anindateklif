import React, { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { AdminAbonelikT, AdminModulT, AdminSeriT } from '@/src/lib/api';
import { themedStyles } from '@/src/components/motion';

// Yönetim Paneli'nin ortak parçaları ve biçimlendiricileri.

export type Ikon = keyof typeof Ionicons.glyphMap;
export type Ton = 'yesil' | 'sari' | 'kirmizi' | 'mavi' | 'gri';

export const MODUL_ADI: Record<AdminModulT, string> = {
  albertGenauEnabled: 'Albert Genau', zipPerdeEnabled: 'Zip Perde', asistanPaketi: 'Asistanla Teklif', tasarim3dPaketi: '3B Tasarım',
  kasaPaketi: 'Kasa & Cari', reklamPaketi: 'Reklam Merkezi',
};
export const ABONELIK: Record<AdminAbonelikT, { ad: string; ton: Ton }> = {
  ucretli: { ad: 'Ücretli', ton: 'yesil' }, hediye: { ad: 'Hediye', ton: 'mavi' }, limitsiz: { ad: 'Limitsiz', ton: 'mavi' },
  bitmis: { ad: 'Süresi bitti', ton: 'sari' }, yok: { ad: 'Ücretsiz', ton: 'gri' },
};
export const PLAN_ADI: Record<string, string> = { weekly: 'Haftalık', yearly: 'Yıllık', promo: 'Hediye', monthly: 'Aylık', modul_sepeti: 'Modül sepeti', tasarim3d_yearly: '3B Tasarım' };

export const sayi = (n?: number) => (n ?? 0).toLocaleString('tr-TR');
export const para = (n: number | undefined, cur: string) => {
  const isaret = cur === 'TRY' ? '₺' : cur === 'USD' ? '$' : cur === 'EUR' ? '€' : `${cur} `;
  return `${isaret}${(n ?? 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}`;
};
export const tarih = (iso?: string | null, saat = false) => {
  if (!iso) return '–';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '–';
  const g = d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return saat ? `${g} ${d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}` : g;
};
export const once = (iso?: string | null) => {
  if (!iso) return 'Kayıt yok';
  const dk = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (dk < 60) return dk < 2 ? 'Az önce' : `${dk} dk önce`;
  if (dk < 1440) return `${Math.floor(dk / 60)} saat önce`;
  const g = Math.floor(dk / 1440);
  return g < 60 ? `${g} gün önce` : tarih(iso);
};
export const kalanGun = (iso?: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000) : 0);
// Arama: "İ/I/ı" farkı eşleşmeyi bozmasın.
export const sade = (s?: string) => (s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i');
export const hataMetni = (e: any) => e?.message || 'İşlem tamamlanamadı';

export function onayla(baslik: string, mesaj: string, tamam: string, tehlikeli = false): Promise<boolean> {
  // eslint-disable-next-line no-alert
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${baslik}\n\n${mesaj}`));
  return new Promise((ok) => Alert.alert(baslik, mesaj, [
    { text: 'Vazgeç', style: 'cancel', onPress: () => ok(false) },
    { text: tamam, style: tehlikeli ? 'destructive' : 'default', onPress: () => ok(true) },
  ], { cancelable: true, onDismiss: () => ok(false) }));
}

const tonlar = (t: Ton) => {
  const c = theme.colors;
  return { yesil: [c.greenSoft, c.greenText], sari: [c.goldSoft, c.goldText], kirmizi: [c.redSoft, c.redText], mavi: [c.primarySoft, c.primary], gri: [c.line, c.textSoft] }[t];
};

export function Rozet({ ad, ton, ikon }: { ad: string; ton: Ton; ikon?: Ikon }) {
  const [bg, fg] = tonlar(ton);
  return (
    <View style={[u.rozet, { backgroundColor: bg }]}>
      {ikon ? <Ionicons name={ikon} size={11} color={fg} /> : null}
      <Text style={[u.rozetT, { color: fg }]}>{ad}</Text>
    </View>
  );
}

export function Kart({ baslik, ikon, sag, children, style, testID }: { baslik?: string; ikon?: Ikon; sag?: React.ReactNode; children?: React.ReactNode; style?: any; testID?: string }) {
  return (
    <View style={[u.kart, style]} testID={testID}>
      {baslik ? (
        <View style={u.kartBas}>
          {ikon ? <Ionicons name={ikon} size={16} color={theme.colors.textSoft} /> : null}
          <Text style={u.kartT}>{baslik}</Text>
          {sag}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Dugme({ ad, ikon, onPress, tur = 'ana', busy, disabled, testID }: {
  ad: string; ikon?: Ikon; onPress: () => void; tur?: 'ana' | 'ikincil' | 'tehlike'; busy?: boolean; disabled?: boolean; testID?: string;
}) {
  const c = theme.colors;
  const fg = tur === 'ana' ? '#fff' : tur === 'tehlike' ? c.redText : c.text;
  const bg = tur === 'ana' ? c.primary : tur === 'tehlike' ? c.redSoft : c.surface;
  return (
    <TouchableOpacity
      style={[u.dugme, { backgroundColor: bg, borderColor: tur === 'ikincil' ? c.lineDark : bg }, (busy || disabled) && { opacity: 0.5 }]}
      onPress={onPress} disabled={busy || disabled} testID={testID} accessibilityRole="button"
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : ikon ? <Ionicons name={ikon} size={15} color={fg} /> : null}
      <Text style={[u.dugmeT, { color: fg }]}>{ad}</Text>
    </TouchableOpacity>
  );
}

export function Cip({ ad, secili, onPress, testID }: { ad: string; secili: boolean; onPress: () => void; testID?: string }) {
  return (
    <TouchableOpacity style={[u.cip, secili && u.cipA]} onPress={onPress} testID={testID} accessibilityRole="button" accessibilityState={{ selected: secili }}>
      <Text style={[u.cipT, secili && { color: '#fff' }]}>{ad}</Text>
    </TouchableOpacity>
  );
}

export function Bos({ metin }: { metin: string }) {
  return <Text style={u.bos}>{metin}</Text>;
}

export function Uyari({ metin, ton = 'kirmizi' }: { metin: string; ton?: Ton }) {
  const [bg, fg] = tonlar(ton);
  return (
    <View style={[u.uyari, { backgroundColor: bg }]} accessibilityRole="alert">
      <Ionicons name={ton === 'yesil' ? 'checkmark-circle' : 'alert-circle'} size={16} color={fg} />
      <Text style={[u.uyariT, { color: fg }]}>{metin}</Text>
    </View>
  );
}

// Yükleniyor / hata / içerik üçlüsü tek yerde.
export function Durum({ yukleniyor, hata, tekrar }: { yukleniyor: boolean; hata: string; tekrar: () => void }) {
  if (hata) return <View style={{ gap: 10, alignItems: 'flex-start' }}><Uyari metin={hata} /><Dugme ad="Tekrar dene" ikon="refresh" tur="ikincil" onPress={tekrar} /></View>;
  if (yukleniyor) return <ActivityIndicator style={{ marginTop: 40 }} size="large" color={theme.colors.primary} />;
  return null;
}

const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
// "2026-12-20" -> 20.12, "2026-12" -> Ara 2026
const kisaGun = (g: string) => { const [y, a, b] = g.split('-'); return b ? `${b}.${a}` : `${AYLAR[+a - 1]} ${y}`; };

// Tek seri çubuk grafik (günlük veya aylık). Çubuğun üstüne gelince / dokununca o dönemin değeri yazılır.
export function CubukGrafik({ baslik, seri, ozet, yaz, testID }: { baslik: string; seri: AdminSeriT; ozet: string; yaz: (n: number) => string; testID?: string }) {
  const [i, setI] = useState<number | null>(null);
  const enCok = Math.max(...seri.map((x) => x.n)) || 1;
  return (
    <Kart style={u.grafikKart} testID={testID}>
      <Text style={u.kartT}>{baslik}</Text>
      <Text style={u.grafikAlt}>{i === null ? ozet : `${kisaGun(seri[i].gun)}: ${yaz(seri[i].n)}`}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <View style={{ flex: 1 }}>
          <View style={u.grafik}>
            {seri.map((x, k) => (
              <Pressable key={x.gun} style={u.sutun} onHoverIn={() => setI(k)} onHoverOut={() => setI(null)} onPress={() => setI(k === i ? null : k)}
                accessibilityLabel={`${kisaGun(x.gun)}: ${yaz(x.n)}`}>
                <View style={{
                  height: x.n ? Math.max(4, (x.n / enCok) * 96) : 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, width: '100%', maxWidth: 28,
                  backgroundColor: theme.colors.primary, opacity: i === null || i === k ? 1 : 0.4,
                }} />
              </Pressable>
            ))}
          </View>
          <View style={u.eksen}>
            <Text style={u.eksenT}>{kisaGun(seri[0].gun)}</Text>
            <Text style={u.eksenT}>{kisaGun(seri[seri.length - 1].gun)}</Text>
          </View>
        </View>
        <Text style={[u.eksenT, { minWidth: 18 }]}>{sayi(enCok)}</Text>
      </View>
    </Kart>
  );
}

// Yatay çubuklar: adlar uzun olabildiği için ad ve değer çubuğun üstünde yazar.
export function YatayGrafik({ baslik, satirlar, bos, birim, testID }: {
  baslik: string; satirlar: { key: string; ad: string; n: number; onPress?: () => void }[]; bos: string; birim: string; testID?: string;
}) {
  const enCok = Math.max(1, ...satirlar.map((x) => x.n));
  return (
    <Kart style={u.grafikKart} testID={testID}>
      <Text style={[u.kartT, { marginBottom: 8 }]}>{baslik}</Text>
      {!satirlar.length ? <Bos metin={bos} /> : satirlar.map((x) => (
        <TouchableOpacity key={x.key} style={u.yatay} onPress={x.onPress} disabled={!x.onPress} accessibilityLabel={`${x.ad}: ${sayi(x.n)} ${birim}`}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Text style={u.yatayT} numberOfLines={1}>{x.ad}</Text>
            <Text style={u.ad}>{sayi(x.n)} {birim}</Text>
          </View>
          <View style={u.yatayIz}>
            <View style={{ height: 8, width: `${(x.n / enCok) * 100}%`, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: theme.colors.primary }} />
          </View>
        </TouchableOpacity>
      ))}
    </Kart>
  );
}

export const u = themedStyles(() => StyleSheet.create({
  rozet: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  rozetT: { fontSize: 11, fontWeight: '800' },
  kart: { backgroundColor: theme.colors.surface, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.line, padding: 16 },
  kartBas: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  kartT: { flex: 1, fontSize: 14.5, fontWeight: '800', color: theme.colors.text },
  dugme: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, minHeight: 40 },
  dugmeT: { fontSize: 12.5, fontWeight: '800' },
  cip: { borderRadius: 999, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.surface, paddingHorizontal: 12, paddingVertical: 8 },
  cipA: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  cipT: { fontSize: 12, fontWeight: '700', color: theme.colors.textSoft },
  bos: { fontSize: 13, color: theme.colors.textMuted, paddingVertical: 8 },
  uyari: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 12, alignSelf: 'stretch' },
  uyariT: { flex: 1, fontSize: 12.5, fontWeight: '700', lineHeight: 18 },
  grafikAlt: { fontSize: 12, color: theme.colors.textSoft, marginTop: 4, marginBottom: 12 },
  grafik: { flexDirection: 'row', alignItems: 'flex-end', height: 97, gap: 2, borderTopWidth: 1, borderBottomWidth: 1, borderColor: theme.colors.line },
  sutun: { flex: 1, height: 96, justifyContent: 'flex-end', alignItems: 'center' },
  grafikKart: { flexGrow: 1, flexBasis: 320, minWidth: 280 },
  yatay: { paddingVertical: 7, gap: 6 },
  yatayT: { flex: 1, fontSize: 13, fontWeight: '600', color: theme.colors.textSoft },
  yatayIz: { height: 8, borderRadius: 4, backgroundColor: theme.colors.line, overflow: 'hidden' },
  eksen: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  eksenT: { fontSize: 11, color: theme.colors.textMuted },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: 1, borderTopColor: theme.colors.line },
  ad: { fontSize: 13.5, fontWeight: '800', color: theme.colors.text },
  alt: { fontSize: 12, color: theme.colors.textMuted, lineHeight: 17 },
  giris: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.lineDark, borderRadius: 10, paddingHorizontal: 12, minHeight: 42, fontSize: 14, color: theme.colors.text },
  grup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
}));
