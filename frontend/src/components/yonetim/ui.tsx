import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AdminAbonelikT, AdminModulT } from '@/src/lib/api';
import { cb, cbStyles, golge, KutuRengi, kutuRenk, WEB, web, yuzRenk, basHarf, EXPO_EGRI } from './cb';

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

export const sayi = (n?: number) => Math.round(n ?? 0).toLocaleString('tr-TR');
export const yuzde = (n: number) => `%${Math.round(n)}`;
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

/* hareket */
const sakin = () => WEB && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Açılışta 0'dan 1'e yumuşak ilerleme; çubuk, halka ve sayaçlar bunu okur. */
export function useIlerleme(sure = 1100, gecikme = 300) {
  const [p, setP] = useState(sakin() ? 1 : 0);
  useEffect(() => {
    if (sakin()) return;
    let kare = 0, bitti = false;
    const t0 = Date.now() + gecikme;
    const adim = () => {
      if (bitti) return;
      const x = Math.min(1, Math.max(0, (Date.now() - t0) / sure));
      setP(1 - (1 - x) ** 4);
      if (x < 1) kare = requestAnimationFrame(adim);
    };
    kare = requestAnimationFrame(adim);
    return () => { bitti = true; cancelAnimationFrame(kare); };
  }, [sure, gecikme]);
  return p;
}

/** Kartların sırayla yukarı kayarak belirmesi. */
export function Gir({ i = 0, style, children, testID }: { i?: number; style?: any; children?: React.ReactNode; testID?: string }) {
  const a = useRef(new Animated.Value(sakin() ? 1 : 0)).current;
  useEffect(() => {
    if (sakin()) return;
    Animated.timing(a, { toValue: 1, duration: 900, delay: 50 + i * 70, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: !WEB }).start();
  }, [a, i]);
  return (
    <Animated.View testID={testID} style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Sıfırdan değere sayan metin. */
export function Sayac({ v, yaz, style, sure = 1200 }: { v: number; yaz: (n: number) => string; style?: any; sure?: number }) {
  const p = useIlerleme(sure, 0);
  return <Text style={style} numberOfLines={1} adjustsFontSizeToFit>{yaz(v * p)}</Text>;
}

/* küçük parçalar */
const tonlar = (t: Ton): [string, string] => {
  const c = cb();
  return ({ yesil: [c.upSoft, c.up], sari: [c.warnSoft, c.warn], kirmizi: [c.downSoft, c.down], mavi: [c.seaSoft, c.sea], gri: [c.well, c.muted] } as Record<Ton, [string, string]>)[t];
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

/** Renkli nokta ve yazı: tablo satırlarındaki durum. */
export function Nokta({ ad, renk }: { ad: string; renk: string }) {
  return <View style={u.nokta}><View style={[u.noktaI, { backgroundColor: renk }]} /><Text style={u.noktaT} numberOfLines={1}>{ad}</Text></View>;
}

/** Baş harfli yuvarlak. */
export function Yuz({ ad, boy = 30 }: { ad: string; boy?: number }) {
  const [bg, fg] = yuzRenk(ad || '?');
  return (
    <View style={{ width: boy, height: boy, borderRadius: boy / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no">
      <Text style={[u.yuzT, { color: fg, fontSize: boy * 0.38 }]}>{basHarf(ad || '?')}</Text>
    </View>
  );
}

export function Kart({ baslik, ikon, sag, children, style, testID }: { baslik?: string; ikon?: Ikon; sag?: React.ReactNode; children?: React.ReactNode; style?: any; testID?: string }) {
  return (
    <View style={[u.kart, golge(), style]} testID={testID}>
      {baslik ? (
        <View style={u.kartBas}>
          {ikon ? <Ionicons name={ikon} size={16} color={cb().muted} /> : null}
          <Text style={u.kartT} accessibilityRole="header">{baslik}</Text>
          {sag}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function Dugme({ ad, ikon, onPress, tur = 'ana', busy, disabled, testID, kucuk }: {
  ad: string; ikon?: Ikon; onPress: () => void; tur?: 'ana' | 'ikincil' | 'tehlike'; busy?: boolean; disabled?: boolean; testID?: string; kucuk?: boolean;
}) {
  const c = cb();
  const fg = tur === 'ana' ? c.onPill : tur === 'tehlike' ? c.down : c.text;
  const bg = tur === 'ana' ? c.pill : tur === 'tehlike' ? c.downSoft : c.glass2;
  return (
    <TouchableOpacity
      style={[u.dugme, kucuk && u.dugmeK, { backgroundColor: bg, borderColor: tur === 'ikincil' ? c.line2 : 'transparent' }, (busy || disabled) && { opacity: 0.5 }]}
      onPress={onPress} disabled={busy || disabled} testID={testID} accessibilityRole="button"
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : ikon ? <Ionicons name={ikon} size={15} color={fg} /> : null}
      <Text style={[u.dugmeT, { color: fg }]}>{ad}</Text>
    </TouchableOpacity>
  );
}

/** Altı çizili yazı düğmesi. */
export function Baglanti({ ad, onPress, renk, style, testID }: { ad: string; onPress?: () => void; renk?: string; style?: any; testID?: string }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={!onPress} hitSlop={8} style={style} testID={testID} accessibilityRole="button">
      <Text style={[u.baglanti, renk ? { color: renk, textDecorationColor: renk } : null]}>{ad}</Text>
    </TouchableOpacity>
  );
}

export function Cip({ ad, secili, onPress, testID }: { ad: string; secili: boolean; onPress: () => void; testID?: string }) {
  return (
    <TouchableOpacity style={[u.cip, secili && u.cipA]} onPress={onPress} testID={testID} accessibilityRole="button" accessibilityState={{ selected: secili }}>
      <Text style={[u.cipT, secili && { color: cb().onPill }]}>{ad}</Text>
    </TouchableOpacity>
  );
}

/** Kayan zeminli seçim şeridi. */
export function Seg<T extends string | number>({ ad, secenekler, deger, sec }: { ad: string; secenekler: [T, string, number?][]; deger: T; sec: (v: T) => void }) {
  // Her seçenek kendi yazısı kadar yer tutar; kayan zemin seçili olanın ölçüsüne oturur.
  const [yer, setYer] = useState<Record<string, [number, number]>>({});
  const secili = yer[String(deger)];
  return (
    // Dar ekranda yazılar kısalmaz; şerit yana kayar.
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={u.segKab} contentContainerStyle={u.segKabI}>
    <View style={u.seg} accessibilityRole="tablist" accessibilityLabel={ad}>
      {secili ? <View style={[u.segI, { left: secili[0], width: secili[1] }]} /> : null}
      {secenekler.map(([k, m, n]) => (
        <TouchableOpacity key={String(k)} style={u.segD} onPress={() => sec(k)} accessibilityRole="tab" accessibilityState={{ selected: k === deger }} testID={`seg-${k}`}
          onLayout={(e) => { const { x, width } = e.nativeEvent.layout; setYer((o) => (o[String(k)]?.[0] === x && o[String(k)]?.[1] === width ? o : { ...o, [String(k)]: [x, width] })); }}>
          <Text style={[u.segT, k === deger && { color: cb().text }]} numberOfLines={1}>{m}{n !== undefined ? <Text style={u.segN}>  {sayi(n)}</Text> : null}</Text>
        </TouchableOpacity>
      ))}
    </View>
    </ScrollView>
  );
}

/** Büyüteçli arama kutusu. */
export function Ara({ deger, degis, ipucu, testID, style }: { deger: string; degis: (v: string) => void; ipucu: string; testID?: string; style?: any }) {
  return (
    <View style={[u.ara, style]}>
      <Ionicons name="search" size={16} color={cb().faint} style={u.araI} />
      <TextInput style={[u.giris, u.araG]} value={deger} onChangeText={degis} placeholder={ipucu} placeholderTextColor={cb().faint} testID={testID} accessibilityLabel={ipucu} />
    </View>
  );
}

export function Bos({ metin, baslik }: { metin: string; baslik?: string }) {
  if (baslik) return <View style={u.bosK}><Text style={u.bosB}>{baslik}</Text><Text style={u.bosT}>{metin}</Text></View>;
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
  if (yukleniyor) return <ActivityIndicator style={{ marginTop: 40 }} size="large" color={cb().text} />;
  return null;
}

/** Özet kutusu: ilki dolu renkli, diğerleri cam. Liste ekranlarının üstündeki dörtlü. */
export function Kutu({ i, ad, deger, yaz = sayi, alt }: { i: number; ad: string; deger: number | string; yaz?: (n: number) => string; alt: string }) {
  const r = i ? null : kutuRenk('sky');
  return (
    <Gir i={i} style={[u.kutu, r ? { backgroundColor: r.bg } : [u.kutuCam, golge()]]}>
      <Text style={[u.kutuAd, r && { color: r.faint }]}>{ad}</Text>
      {typeof deger === 'string' ? <Text style={[u.buyuk, r && { color: r.text }]} numberOfLines={1} adjustsFontSizeToFit>{deger}</Text> : <Sayac v={deger} yaz={yaz} style={[u.buyuk, r && { color: r.text }]} />}
      <Text style={[u.alt, r && { color: r.faint }]} numberOfLines={2}>{alt}</Text>
    </Gir>
  );
}

/** Dolu renkli özet kutusu: başlık, büyük sayı, küçük şekil ve alt bağlantı. */
export function Kpi({ i, renk, ad, deger, yaz, alt, link, git, sekil, ipucu }: {
  i: number; renk: KutuRengi; ad: string; deger: number; yaz: (n: number) => string; alt: (r: ReturnType<typeof kutuRenk>) => React.ReactNode;
  link: string; git?: () => void; sekil?: (r: ReturnType<typeof kutuRenk>) => React.ReactNode; ipucu?: string;
}) {
  const r = kutuRenk(renk);
  return (
    <Gir i={i} style={[u.kpi, { backgroundColor: r.bg }]}>
      <View {...(WEB && ipucu ? ({ title: ipucu } as object) : {})} style={{ gap: 12 }} accessibilityHint={ipucu}>
        <Text style={[u.kpiAd, { color: r.muted }]}>{ad}</Text>
        <View style={u.kpiOrta}>
          <View style={{ flexShrink: 1, minWidth: 0, gap: 8 }}>
            <Sayac v={deger} yaz={yaz} style={[u.buyuk, { color: r.text }]} />
            {alt(r)}
          </View>
          {sekil ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{sekil(r)}</View> : null}
        </View>
      </View>
      <View style={[u.kpiAlt, { borderTopColor: r.line2 }]}><Baglanti ad={link} onPress={git} renk={r.muted} /></View>
    </Gir>
  );
}

/** Artış/azalış hapı ve açıklaması. */
export function Fark({ a, b, r, bos, yazi = 'önceki 7 güne göre' }: { a: number; b: number; r?: ReturnType<typeof kutuRenk>; bos: string; yazi?: string }) {
  const c = cb();
  const faint = r?.faint || c.faint;
  if (!b) return <Text style={[u.alt, { color: faint }]}>{bos}</Text>;
  const az = a < b;
  const fg = az ? (r?.down || c.down) : (r?.up || c.up);
  return (
    <View style={u.fark}>
      <View style={[u.delta, { backgroundColor: az ? (r?.downSoft || c.downSoft) : (r?.upSoft || c.upSoft) }]}>
        <Ionicons name={az ? 'arrow-down' : 'arrow-up'} size={11} color={fg} />
        <Text style={[u.deltaT, { color: fg }]}>{yuzde(Math.abs(((a - b) / b) * 100))}</Text>
      </View>
      <Text style={[u.alt, { color: faint }]}>{yazi} {az ? 'az' : 'fazla'}</Text>
    </View>
  );
}

export const u = cbStyles(() => {
  const c = cb();
  return StyleSheet.create({
    rozet: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 8, height: 20, alignSelf: 'flex-start' },
    rozetT: { fontSize: 11, fontWeight: '700' },
    nokta: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    noktaI: { width: 8, height: 8, borderRadius: 4 },
    noktaT: { fontSize: 13, fontWeight: '500', color: c.text },
    yuzT: { fontWeight: '700', letterSpacing: 0.3 },
    kart: { backgroundColor: c.glass, borderRadius: 22, borderWidth: 1, borderColor: c.rim, padding: 20, minWidth: 0 },
    kartBas: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, minHeight: 34, marginBottom: 10 },
    kartT: { flex: 1, fontSize: 15, fontWeight: '600', color: c.text },
    dugme: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 999, borderWidth: 1, paddingHorizontal: 16, height: 40, ...web({ transitionProperty: 'background-color, opacity', transitionDuration: '200ms' }) },
    dugmeK: { height: 34, paddingHorizontal: 13 },
    dugmeT: { fontSize: 13.5, fontWeight: '600' },
    baglanti: { fontSize: 13, fontWeight: '600', color: c.muted, textDecorationLine: 'underline', textDecorationColor: c.line2 },
    cip: { borderRadius: 999, borderWidth: 1, borderColor: c.line2, backgroundColor: c.glass2, paddingHorizontal: 13, height: 34, justifyContent: 'center' },
    cipA: { backgroundColor: c.pill, borderColor: c.pill },
    cipT: { fontSize: 12.5, fontWeight: '600', color: c.muted },
    segKab: { flexGrow: 0, flexShrink: 1, maxWidth: '100%' },
    segKabI: { flexGrow: 0 },
    seg: { flexDirection: 'row', padding: 3, borderRadius: 999, backgroundColor: c.well, alignSelf: 'flex-start' },
    segI: { position: 'absolute', left: 3, top: 3, bottom: 3, borderRadius: 999, backgroundColor: c.glass3, ...web({ boxShadow: '0 2px 8px rgba(20,40,56,0.1)', transitionProperty: 'left, width', transitionDuration: '500ms', transitionTimingFunction: EXPO_EGRI }) },
    segD: { flexShrink: 0, minHeight: 34, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
    segT: { fontSize: 13, fontWeight: '600', color: c.muted },
    segN: { fontSize: 11, fontWeight: '600', color: c.faint },
    ara: { flexGrow: 1, flexBasis: 220, maxWidth: 340, justifyContent: 'center' },
    araI: { position: 'absolute', left: 13, zIndex: 1 },
    araG: { borderRadius: 999, paddingHorizontal: 36 },
    bos: { fontSize: 13, color: c.muted, paddingVertical: 8 },
    bosK: { paddingVertical: 44, paddingHorizontal: 16, alignItems: 'center', gap: 4 },
    bosB: { fontSize: 14, fontWeight: '600', color: c.text },
    bosT: { fontSize: 13, color: c.muted, textAlign: 'center' },
    uyari: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, alignSelf: 'stretch' },
    uyariT: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 18 },
    kutu: { flexGrow: 1, flexBasis: 150, minWidth: 140, borderRadius: 22, padding: 18, gap: 8 },
    kutuCam: { backgroundColor: c.glass, borderWidth: 1, borderColor: c.rim },
    kutuAd: { fontSize: 12.5, fontWeight: '600', color: c.faint },
    buyuk: { fontSize: 26, fontWeight: '600', letterSpacing: -0.6, color: c.text, lineHeight: 30 },
    kpi: { flexGrow: 1, flexBasis: 220, minWidth: 200, borderRadius: 22, paddingTop: 18, paddingHorizontal: 20, paddingBottom: 16, gap: 12, justifyContent: 'space-between' },
    kpiAd: { fontSize: 13, fontWeight: '600' },
    kpiOrta: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
    kpiAlt: { borderTopWidth: 1, borderStyle: 'dashed', paddingTop: 10 },
    fark: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
    delta: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 20, paddingLeft: 5, paddingRight: 7, borderRadius: 999 },
    deltaT: { fontSize: 11, fontWeight: '700' },
    satir: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: 1, borderTopColor: c.line },
    ad: { fontSize: 14, fontWeight: '600', color: c.text },
    alt: { fontSize: 12.5, color: c.faint, lineHeight: 17 },
    etiket: { fontSize: 13, fontWeight: '600', color: c.muted },
    giris: { backgroundColor: c.glass2, borderWidth: 1, borderColor: c.line2, borderRadius: 14, paddingHorizontal: 14, minHeight: 40, fontSize: WEB ? 14 : 16, color: c.text, ...web({ outlineStyle: 'none', transitionProperty: 'border-color', transitionDuration: '200ms', transitionTimingFunction: EXPO_EGRI }) },
    grup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
    bolum: { fontSize: 15, fontWeight: '600', color: c.text, marginTop: 6 },
    tablo: { backgroundColor: c.glass, borderRadius: 22, borderWidth: 1, borderColor: c.rim, overflow: 'hidden' },
    thSatir: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 20, backgroundColor: c.surface2, borderBottomWidth: 1, borderBottomColor: c.line },
    th: { fontSize: 12.5, fontWeight: '600', color: c.muted },
    tr: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8, paddingHorizontal: 20, borderTopWidth: 1, borderTopColor: c.line },
    td: { fontSize: 14, color: c.text },
    tdSoluk: { fontSize: 14, color: c.muted },
    kisi: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  });
});

