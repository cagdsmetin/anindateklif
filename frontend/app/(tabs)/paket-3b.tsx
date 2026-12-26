import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { api, type Ek3bT } from '@/src/lib/api';
import { theme } from '@/src/lib/theme';
import { tx } from '@/src/lib/metin';
import { storage } from '@/src/utils/storage';
import { useApp } from '@/src/state/AppContext';
import { useAuth } from '@/src/state/AuthContext';

// Abonelik ekranıyla aynı kayıt: fatura bilgisi bir kez girilir.
const FATURA = 'sub_billing_info_v1';
const OZELLIK = [
  '10 sistem: pergola, bioklimatik, cam tavan, giyotin cam, zip perde ve diğerleri',
  'Müşterinin kendi fotoğrafına yerleştirme',
  'Teknik çizim PDF ve DXF',
  'Çizimin teklif PDF’ine eklenmesi',
];
const tl = (n: number) => `${n.toFixed(0).replace(/\B(?=(\d{3})+$)/g, '.')} TL`;
const hataMesaji = (e: any, yedek: string) => {
  try { const d = JSON.parse(e?.body || '').detail; return typeof d === 'string' ? d : yedek; } catch { return yedek; }
};

// Yalnız web: iOS'ta (3.1.1) ve Android uygulamasında satın alma gösterilmez.
export default function Paket3b() {
  if (Platform.OS !== 'web') return <Redirect href="/(tabs)" />;
  return <Ekran />;
}

function Ekran() {
  const router = useRouter();
  const { activeCompany } = useApp();
  const { user } = useAuth();
  const cid = activeCompany?.id;
  const [d, setD] = useState<Ek3bT | null>(null);
  const [f, setF] = useState({ kimlikNo: '', adres: '', sehir: '', posta: '' });
  const [kabul, setKabul] = useState(false);
  const [bekle, setBekle] = useState(false);
  const [hata, setHata] = useState('');

  useFocusEffect(useCallback(() => {
    if (!cid) return;
    let canli = true;
    setD(null); setHata('');
    api.ek3bDurum(cid).then((r) => canli && setD(r)).catch(() => canli && setHata(tx('Fiyat bilgisi alınamadı')));
    storage.getItem<string>(FATURA, '').then((k) => {
      try { const p = JSON.parse(k || '{}'); if (canli) setF((x) => ({ ...x, ...p })); } catch {}
    });
    return () => { canli = false; };
  }, [cid]));

  const ode = async () => {
    if (bekle || !d || !cid) return;
    if (f.kimlikNo.trim().length < 5) return setHata(tx('TC Kimlik / Vergi No zorunlu'));
    if (!f.adres.trim() || !f.sehir.trim()) return setHata(tx('Adres ve şehir zorunlu'));
    if (!kabul) return setHata(tx('Devam etmek için ön bilgilendirme ve mesafeli satış sözleşmesini onaylayın'));
    setHata(''); setBekle(true);
    try {
      const r: any = await api.ek3bCheckout({
        company_id: cid, beklenen_fiyat: d.fiyat, buyer_identity_number: f.kimlikNo.trim(),
        billing_address: f.adres.trim(), billing_city: f.sehir.trim(), billing_zip: f.posta.trim(),
      });
      if (!r?.payment_page_url) throw new Error();
      await storage.setItem(FATURA, JSON.stringify(f));
      await Linking.openURL(r.payment_page_url);
    } catch (e: any) {
      setHata(hataMesaji(e, tx('Ödeme başlatılamadı, lütfen tekrar deneyin')));
      if (e?.status === 409) api.ek3bDurum(cid).then(setD).catch(() => {});
    } finally { setBekle(false); }
  };

  const alan = (k: keyof typeof f, ad: string, sayi = false) => (
    <View style={s.alan}>
      <Text style={s.etiket}>{ad}</Text>
      <TextInput style={s.girdi} value={f[k]} onChangeText={(v) => setF((x) => ({ ...x, [k]: v }))} keyboardType={sayi ? 'number-pad' : 'default'} accessibilityLabel={ad} testID={`ek3b-${k}`} />
    </View>
  );
  const bitis = d?.bitis && d.acik ? new Date(d.bitis).toLocaleDateString('tr-TR') : '';

  return (
    <SafeAreaView style={s.kap} edges={['top']}>
      <View style={s.ust}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} style={s.geri} accessibilityRole="button" accessibilityLabel={tx('Geri')}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={s.baslik}>{tx('3B Tasarım eki')}</Text>
        <View style={s.geri} />
      </View>
      <ScrollView contentContainerStyle={s.ic} keyboardShouldPersistTaps="handled">
        {!d ? (hata ? <Text style={s.hata}>{hata}</Text> : <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 40 }} />) : (
          <>
            {d.acik && (
              <TouchableOpacity style={s.acik} onPress={() => router.push('/(tabs)/tasarim-3d' as any)} testID="ek3b-acik">
                <Ionicons name="checkmark-circle" size={20} color={theme.colors.green} />
                <Text style={s.acikYazi}>{d.suresiz || !bitis ? tx('3B Tasarım firmanızda açık.') : tx('3B Tasarım açık. Bitiş: {0}', bitis)}</Text>
              </TouchableOpacity>
            )}
            {!d.suresiz && (
              <>
                <View style={s.kart}>
                  {d.acik && <Text style={s.etiket}>{tx('1 yıl uzat')}</Text>}
                  <View style={s.fiyatSatir}>
                    <Text style={s.fiyat} testID="ek3b-fiyat">{tl(d.fiyat)}</Text>
                    <Text style={s.birim}>{tx('/ yıl')}</Text>
                    {d.fiyat < d.normal_fiyat && <Text style={s.eski}>{tl(d.normal_fiyat)}</Text>}
                  </View>
                  {d.fiyat < d.normal_fiyat && <Text style={s.indirim}>{tx('İlk 20 firmaya özel ilk yıl fiyatı. Sonraki yıllar {0}.', tl(d.normal_fiyat))}</Text>}
                  <Text style={s.soluk}>{tx('KDV dahil, 1 yıl, bir firma için. Üyelik aboneliğinden ayrıdır; kendiliğinden yenilenmez.')}</Text>
                  {OZELLIK.map((o) => (
                    <View key={o} style={s.madde}><Ionicons name="checkmark" size={16} color={theme.colors.green} /><Text style={s.maddeYazi}>{tx(o)}</Text></View>
                  ))}
                </View>
                {user?.is_staff ? <Text style={s.soluk}>{tx('Yalnız firma sahibi satın alabilir.')}</Text> : !d.odeme_acik ? (
                  <>
                    <Text style={s.soluk}>{tx('Kartla ödeme henüz açık değil. WhatsApp’tan yazın, ödeme bilgisini iletip paketi açalım.')}</Text>
                    <TouchableOpacity style={s.dugme} testID="ek3b-whatsapp"
                      onPress={() => Linking.openURL('https://wa.me/905415858988?text=' + encodeURIComponent(`3B Tasarım paketini satın almak istiyorum (${tl(d.fiyat)}). Firma: ${activeCompany?.sirketAdi || ''}`))}>
                      <Ionicons name="logo-whatsapp" size={18} color="#fff" />
                      <Text style={s.dugmeYazi}>{tx('WhatsApp’tan yazın')}</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <View style={s.kart}>
                      <Text style={s.kartBas}>{tx('Fatura Bilgileri')}</Text>
                      {alan('kimlikNo', tx('TC Kimlik / Vergi No'), true)}
                      {alan('adres', tx('Adres'))}
                      {alan('sehir', tx('Şehir'))}
                      {alan('posta', tx('Posta Kodu'), true)}
                    </View>
                    <TouchableOpacity style={s.onay} onPress={() => setKabul(!kabul)} accessibilityRole="checkbox" accessibilityState={{ checked: kabul }} testID="ek3b-onay">
                      <Ionicons name={kabul ? 'checkbox' : 'square-outline'} size={22} color={kabul ? theme.colors.green : theme.colors.textMuted} />
                      <Text style={s.onayYazi}>
                        <Text style={s.bag} onPress={() => Linking.openURL('https://www.anindateklif.co/mesafeli-satis.html')}>{tx('Ön bilgilendirme ve mesafeli satış sözleşmesini')}</Text>
                        {' '}{tx('okudum, onaylıyorum. Ekin otomatik yenilenmediğini, hizmetin ödeme sonrası anında başladığını ve bu nedenle cayma hakkının bulunmadığını kabul ediyorum.')}
                      </Text>
                    </TouchableOpacity>
                    {!!hata && <Text style={s.hata} testID="ek3b-hata">{hata}</Text>}
                    <TouchableOpacity style={[s.dugme, bekle && { opacity: 0.6 }]} onPress={ode} disabled={bekle} testID="ek3b-ode">
                      {bekle ? <ActivityIndicator color="#fff" /> : <><Ionicons name="lock-closed" size={16} color="#fff" /><Text style={s.dugmeYazi}>{tx('{0} öde ve aç', tl(d.fiyat))}</Text></>}
                    </TouchableOpacity>
                    <Text style={[s.soluk, { textAlign: 'center' }]}>{tx('Ödeme iyzico güvenli ödeme sayfasına yönlendirilerek tamamlanır.')}</Text>
                  </>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  kap: { flex: 1, backgroundColor: theme.colors.surfaceSoft },
  ust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 6 },
  geri: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  baslik: { fontSize: 17, fontWeight: '700', color: theme.colors.text },
  ic: { padding: 20, paddingBottom: 48, gap: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  kart: { backgroundColor: theme.colors.surface, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.line, padding: 18, gap: 10 },
  kartBas: { fontSize: 15, fontWeight: '800', color: theme.colors.text },
  fiyatSatir: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 },
  fiyat: { fontSize: 32, fontWeight: '900', color: theme.colors.text },
  birim: { fontSize: 15, color: theme.colors.textMuted },
  eski: { fontSize: 16, color: theme.colors.textMuted, textDecorationLine: 'line-through' },
  indirim: { fontSize: 14, fontWeight: '700', color: theme.colors.greenText },
  soluk: { fontSize: 13.5, lineHeight: 20, color: theme.colors.textMuted },
  madde: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  maddeYazi: { flex: 1, fontSize: 14, lineHeight: 20, color: theme.colors.text },
  alan: { gap: 5 },
  etiket: { fontSize: 13, fontWeight: '700', color: theme.colors.textMuted },
  girdi: { minHeight: 46, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, color: theme.colors.text, backgroundColor: theme.colors.surfaceSoft },
  onay: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  onayYazi: { flex: 1, fontSize: 13, lineHeight: 19, color: theme.colors.textMuted },
  bag: { color: theme.colors.primary, fontWeight: '700', textDecorationLine: 'underline' },
  hata: { color: theme.colors.red, fontSize: 14, fontWeight: '600' },
  dugme: { flexDirection: 'row', gap: 8, minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary },
  dugmeYazi: { color: '#fff', fontSize: 16, fontWeight: '800' },
  acik: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 12, backgroundColor: theme.colors.greenSoft },
  acikYazi: { flex: 1, fontSize: 14.5, fontWeight: '700', color: theme.colors.greenText },
});
