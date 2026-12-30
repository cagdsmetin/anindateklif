import React, { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import SayfaZemin from '@/src/components/asistan-figur/SayfaZemin';
import TarihSec from '@/src/components/TarihSec';
import { theme } from '@/src/lib/theme';
import { tx } from '@/src/lib/metin';
import { api, CustomerT } from '@/src/lib/api';
import { bugunIso, GARANTI_YIL, trTarih, yilEkle } from '@/src/lib/tutanak';
import { useApp } from '@/src/state/AppContext';
import { MotionInput, MotionScrollView, ScreenHero, themedStyles } from '@/src/components/motion';

// Garanti Başlat: tutanak hazırlamadan garanti takibi açar. Kayıt Servis ve
// Garanti listesine düşer; eski işler için geçmiş başlangıç tarihi seçilebilir.

const SURELER = [1, 2, 3, 5];
const norm = (x: string) => (x || '').trim().toLocaleLowerCase('tr-TR');

/** Garanti içindeki sıradaki yıllık bakım: eski işte geçmiş yıldönümleri atlanır. */
function siradakiBakim(baslangic: string, yil: number): string {
  for (let i = 1; i <= yil; i++) {
    const t = yilEkle(baslangic, i);
    if (t >= bugunIso()) return t;
  }
  return '';
}

export default function GarantiBaslatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeCompany, customers, createService, reloadCustomers, showToast, toast } = useApp();
  const color = theme.colors.modules.servis;

  const [firma, setFirma] = useState('');
  const [yetkili, setYetkili] = useState('');
  const [telefon, setTelefon] = useState('');
  const [urun, setUrun] = useState('');
  const [notu, setNotu] = useState('');
  const [baslangic, setBaslangic] = useState(bugunIso());
  const [sure, setSure] = useState(String(GARANTI_YIL));
  const [bakim, setBakim] = useState(true);
  const [listeAcik, setListeAcik] = useState(false);
  const [takvim, setTakvim] = useState(false);
  const [busy, setBusy] = useState(false);

  const yil = Math.min(25, parseInt(sure, 10) || 0);
  const bitis = yil ? yilEkle(baslangic, yil) : '';
  const bakimTarihi = bakim && yil ? siradakiBakim(baslangic, yil) : '';
  const bitti = !!bitis && bitis < bugunIso();

  const oneriler = useMemo(() => {
    if (!listeAcik) return [];
    const q = norm(firma);
    return (q ? customers.filter((c) => norm(c.firma).includes(q) || norm(c.yetkili).includes(q)) : customers).slice(0, 8);
  }, [listeAcik, firma, customers]);

  const musteriSec = (c: CustomerT) => {
    setFirma(c.firma);
    setYetkili(c.yetkili || '');
    setTelefon(c.telefon || '');
    setListeAcik(false);
  };

  const kaydet = async () => {
    if (busy || !activeCompany) return;
    if (!firma.trim()) { showToast(tx('Müşteri adını girin')); return; }
    if (!urun.trim()) { showToast(tx('Ürünü girin')); return; }
    if (!yil) { showToast(tx('Garanti süresini girin')); return; }
    setBusy(true);
    try {
      await createService({
        musFirma: firma.trim(), musYetkili: yetkili.trim(), musTelefon: telefon.trim(),
        baslik: tx('Garanti: {0}', urun.trim()), urun: urun.trim(), aciklama: notu.trim(),
        servisTarihi: baslangic, garantiBitis: bitis, bakimTarihi, durum: 'Tamamlandı',
      });
      if (!customers.some((c) => norm(c.firma) === norm(firma))) {
        // Garanti kaydı açıldı; müşteri kaydı yapılamazsa garanti yine geçerlidir.
        try {
          await api.createCustomer({ companyId: activeCompany.id, firma: firma.trim(), yetkili: yetkili.trim(), telefon: telefon.trim() });
          await reloadCustomers();
        } catch {
          showToast(tx('Garanti başladı ama müşteri listeye eklenemedi'));
          router.back();
          return;
        }
      }
      showToast(tx('Garanti {0} tarihine kadar kaydedildi', trTarih(bitis)));
      router.back();
    } catch (e: any) {
      showToast(tx('Kaydedilemedi') + (e?.message ? `: ${e.message}` : ''));
    } finally {
      setBusy(false);
    }
  };

  const alan = (label: string, value: string, onChange: (v: string) => void, testID: string, opts: { ph?: string; kb?: any; cok?: boolean } = {}) => (
    <View style={{ flex: 1 }}>
      <Text style={s.label}>{label}</Text>
      <MotionInput
        style={[s.input, opts.cok && { minHeight: 64, textAlignVertical: 'top' }]}
        value={value} onChangeText={onChange} placeholder={opts.ph ?? ''} placeholderTextColor="#94a3b8"
        keyboardType={opts.kb} multiline={opts.cok} testID={testID}
      />
    </View>
  );

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <SayfaZemin />
      {toast ? (
        <View style={s.toast} pointerEvents="none"><Text style={s.toastText}>{toast}</Text></View>
      ) : null}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.headerBtn} accessibilityLabel={tx('Geri')} testID="garanti-geri">
          <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>{tx('Garanti Başlat')}</Text>
        <View style={s.headerBtn} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <MotionScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <ScreenHero icon="shield-checkmark" title={tx('Garanti Başlat')} subtitle={activeCompany?.sirketAdi} color={color} />

          <View style={s.card}>
            {alan(tx('MÜŞTERİ / FİRMA'), firma, (v) => { setFirma(v); setListeAcik(true); }, 'garanti-firma', { ph: tx('Ad soyad veya unvan') })}
            {customers.length > 0 ? (
              <TouchableOpacity style={s.secBtn} onPress={() => setListeAcik((v) => !v)} testID="garanti-musteri-sec">
                <Ionicons name="people-outline" size={15} color={color} />
                <Text style={[s.secText, { color }]}>{tx('Kayıtlı müşterilerden seç')}</Text>
              </TouchableOpacity>
            ) : null}
            {listeAcik && customers.length > 0 ? (
              <View style={s.liste}>
                {oneriler.length === 0 ? (
                  <Text style={[s.ipucu, { padding: 10 }]}>{tx('Eşleşen kayıtlı müşteri yok; kaydedince yeni müşteri olarak eklenir.')}</Text>
                ) : oneriler.map((c) => (
                  <TouchableOpacity key={c.id} style={s.listeSatir} onPress={() => musteriSec(c)} testID={`garanti-cust-${c.id}`}>
                    <Text style={s.listeAd} numberOfLines={1}>{c.firma}</Text>
                    <Text style={s.ipucu} numberOfLines={1}>{[c.yetkili, c.telefon].filter(Boolean).join(' · ') || '-'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
            <View style={s.row}>
              {alan(tx('YETKİLİ'), yetkili, setYetkili, 'garanti-yetkili')}
              {alan(tx('TELEFON'), telefon, setTelefon, 'garanti-telefon', { kb: 'phone-pad' })}
            </View>
            {alan(tx('ÜRÜN'), urun, setUrun, 'garanti-urun', { ph: tx('Örn. zip perde') })}
          </View>

          <View style={s.card}>
            <Text style={s.label}>{tx('BAŞLANGIÇ TARİHİ')}</Text>
            <TouchableOpacity style={[s.input, s.tarihBtn]} onPress={() => setTakvim(true)} testID="garanti-baslangic" accessibilityRole="button">
              <Ionicons name="calendar-outline" size={16} color={color} />
              <Text style={s.tarihText}>{trTarih(baslangic)}</Text>
            </TouchableOpacity>
            <Text style={s.label}>{tx('GARANTİ SÜRESİ (YIL)')}</Text>
            <View style={s.sureRow}>
              {SURELER.map((n) => {
                const on = yil === n;
                return (
                  <TouchableOpacity key={n} style={[s.sure, on && { backgroundColor: color, borderColor: color }]} onPress={() => setSure(String(n))} testID={`garanti-sure-${n}`}>
                    <Text style={[s.sureText, on && { color: '#fff' }]}>{tx('{0} yıl', n)}</Text>
                  </TouchableOpacity>
                );
              })}
              <MotionInput style={[s.input, { width: 80, textAlign: 'center' }]} value={sure} onChangeText={(v) => setSure(v.replace(/\D/g, '').slice(0, 2))} keyboardType="numeric" accessibilityLabel={tx('Garanti süresi, yıl')} testID="garanti-sure" />
            </View>
            <TouchableOpacity style={s.onay} onPress={() => setBakim((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: bakim }} testID="garanti-bakim">
              <Ionicons name={bakim ? 'checkbox' : 'square-outline'} size={20} color={color} />
              <Text style={s.onayText}>{tx('Yıllık bakımı takip et')}{bakimTarihi ? ` (${trTarih(bakimTarihi)})` : ''}</Text>
            </TouchableOpacity>
            {alan(tx('NOT'), notu, setNotu, 'garanti-not', { cok: true })}
          </View>

          <View style={[s.card, s.ozet]} testID="garanti-ozet">
            <Ionicons name={bitti ? 'alert-circle' : 'shield-checkmark'} size={20} color={bitti ? theme.colors.red : color} />
            <Text style={s.ozetText}>
              {!bitis ? tx('Garanti süresini girin')
                : bitti ? tx('Bu garanti {0} tarihinde bitmiş; "Garanti bitti" balonunda görünür.', trTarih(bitis))
                  : tx('Garanti {0} tarihine kadar sürer.', trTarih(bitis))}
            </Text>
          </View>
        </MotionScrollView>
        <View style={[s.footer, { paddingBottom: (insets.bottom || 12) + 10 }]}>
          <TouchableOpacity style={[s.cta, { backgroundColor: color }, busy && { opacity: 0.6 }]} onPress={kaydet} disabled={busy} testID="garanti-kaydet">
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.ctaText}>{tx('Garantiyi Başlat')}</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
      <TarihSec acik={takvim} deger={baslangic} baslik={tx('BAŞLANGIÇ TARİHİ')} onSec={(v) => setBaslangic(v || bugunIso())} onKapat={() => setTakvim(false)} />
    </SafeAreaView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surfaceSoft },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 15, fontWeight: '800', color: theme.colors.text },
  page: { padding: 16, paddingBottom: 120, width: '100%', maxWidth: 560, alignSelf: 'center' },
  card: { backgroundColor: theme.colors.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.line, padding: 14, marginTop: 12, ...theme.shadow.sm },
  label: { fontSize: 10.5, fontWeight: '800', color: theme.colors.textSoft, marginTop: 10, marginBottom: 6, letterSpacing: 0.4 },
  input: { backgroundColor: theme.colors.surfaceSoft, borderWidth: 1.5, borderColor: theme.colors.lineDark, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44, fontSize: 13.5, color: theme.colors.text },
  row: { flexDirection: 'row', gap: 10 },
  secBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, alignSelf: 'flex-start' },
  secText: { fontSize: 12.5, fontWeight: '800' },
  liste: { borderWidth: 1, borderColor: theme.colors.line, borderRadius: 12, overflow: 'hidden' },
  listeSatir: { paddingHorizontal: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  listeAd: { fontSize: 13, fontWeight: '800', color: theme.colors.text },
  ipucu: { fontSize: 11.5, color: theme.colors.textMuted },
  tarihBtn: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tarihText: { fontSize: 13.5, fontWeight: '700', color: theme.colors.text },
  sureRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  sure: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: theme.colors.lineDark, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surface },
  sureText: { fontSize: 12.5, fontWeight: '800', color: theme.colors.textMuted },
  onay: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginTop: 8 },
  onayText: { flex: 1, fontSize: 13, fontWeight: '700', color: theme.colors.text },
  ozet: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ozetText: { flex: 1, fontSize: 13, fontWeight: '800', color: theme.colors.text },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, backgroundColor: theme.colors.surfaceSoft, borderTopWidth: 1, borderTopColor: theme.colors.line },
  cta: { width: '100%', maxWidth: 528, alignSelf: 'center', minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#fff', fontSize: 14.5, fontWeight: '800' },
  toast: { position: 'absolute', top: 8, alignSelf: 'center', backgroundColor: theme.colors.navy, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 24, zIndex: 9999, elevation: 12 },
  toastText: { color: '#fff', fontSize: 12.5, fontWeight: '700' },
}));
