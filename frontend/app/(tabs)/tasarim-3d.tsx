import React, { useCallback, useRef, useState } from 'react';
import { Linking, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { api } from '@/src/lib/api';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '@/src/state/AppContext';
import { theme } from '@/src/lib/theme';
import { useLanguage } from '@/src/lib/i18n';
import { buildTeklifNo, countQuotesToday, yerelTarih } from '@/src/lib/quote-utils';
import { IOS_STORE_MODE } from '@/src/lib/storePolicy';
import { useAuth } from '@/src/state/AuthContext';
import { bekleyenDenemeyiAl } from '@/src/lib/tasarim3d-deneme';
import Tasarim3D, { type Tasarim3dSonuc } from '@/src/components/tasarim/Tasarim3D';
import { tx } from '@/src/lib/metin';
import { defaultVat } from '@/src/lib/i18n';
import { ulkeVarsayilan } from '@/src/lib/ulke';

const YAZI = {
  tr: { hazir: 'Teklif hazırlanıyor…', hak: 'Teklif hakkınız doldu. Paketinizi yükseltin.', hata: 'Teklif kaydedilemedi: ', bitti: '7 günlük ücretsiz 3B Tasarım denemeniz doldu. Devam etmek için ek paketi açtırın; ücretini ve açılışını size yazalım.', kapali: '3B Tasarım bu firma için açık değil.', gun: (n: number) => `3B Tasarım ücretsiz deneme: ${n} gün kaldı` },
  en: { hazir: 'Preparing the quote…', hak: 'You have used all your quotes. Please upgrade your plan.', hata: 'The quote could not be saved: ', bitti: 'Your 7-day free 3D Design trial has ended. Ask support to turn on the add-on to continue.', kapali: '3D Design is not enabled for this company.', gun: (n: number) => `3D Design free trial: ${n} ${n === 1 ? 'day' : 'days'} left` },
  it: { hazir: 'Preparazione del preventivo…', hak: 'Hai esaurito i preventivi. Passa a un piano superiore.', hata: 'Impossibile salvare il preventivo: ', bitti: 'La prova gratuita di 7 giorni di Progetto 3D è terminata. Chiedi al supporto di attivare il pacchetto per continuare.', kapali: 'Progetto 3D non è attivo per questa azienda.', gun: (n: number) => `Prova gratuita Progetto 3D: ${n === 1 ? 'resta 1 giorno' : `restano ${n} giorni`}` },
  de: { hazir: 'Angebot wird vorbereitet…', hak: 'Ihr Angebotskontingent ist aufgebraucht. Bitte wechseln Sie in einen höheren Tarif.', hata: 'Angebot konnte nicht gespeichert werden: ', bitti: 'Ihre 7-tägige kostenlose Testphase der 3D-Planung ist abgelaufen. Lassen Sie das Zusatzpaket vom Support freischalten, um weiterzumachen.', kapali: 'Die 3D-Planung ist für diese Firma nicht freigeschaltet.', gun: (n: number) => `3D-Planung kostenlos testen: noch ${n} ${n === 1 ? 'Tag' : 'Tage'}` },
};

export default function Tasarim3dScreen() {
  const router = useRouter();
  const { activeCompany, addPendingAlbertGenauItem, showToast, quotes, customers, saveQuote, reloadQuotes } = useApp();
  const [hedefSec, setHedefSec] = useState<Tasarim3dSonuc | null>(null);
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const y = YAZI[lang];
  const kaydediliyor = useRef(false);
  // Sekmeler bellekte kalır; ekrandan çıkınca WebGL bağlamı bırakılsın.
  const [odakta, setOdakta] = useState(false);
  // Üyeliksiz denemeden gelen tasarım ilk açılışta yüklenir; sonra "Son tasarım" olarak sürer.
  const [deneme, setDeneme] = useState<Record<string, unknown> | null>(null);
  useFocusEffect(useCallback(() => {
    setDeneme(bekleyenDenemeyiAl());
    setOdakta(true);
    return () => setOdakta(false);
  }, []));
  const denemeBitis = activeCompany?.tasarim3dDenemeBitis ? new Date(activeCompany.tasarim3dDenemeBitis).getTime() : 0;
  const denemeBitti = !!denemeBitis && denemeBitis <= Date.now();
  const denemeGun = Math.ceil((denemeBitis - Date.now()) / 86400000);

  // "Gider ve kârı söyle": teklif burada kaydedilir, PDF önizleme (indir / paylaş / WhatsApp) açılır.
  const hizliKaydet = async (ad: string, { cizim, kalem }: Tasarim3dSonuc) => {
    if (kaydediliyor.current) return;
    kaydediliyor.current = true;
    showToast(y.hazir);
    try {
      const kucuk = (v?: string) => (v || '').trim().toLocaleLowerCase('tr');
      // Kayıtlı müşteri bulunursa telefonu, adresi boş değerle ezilmesin diye birlikte gönderilir.
      const m = customers.find((c) => kucuk(c.firma) === kucuk(ad)) || customers.find((c) => kucuk(c.yetkili) === kucuk(ad));
      const saved = await saveQuote({
        teklifNo: buildTeklifNo(countQuotesToday(quotes) + 1), tarih: yerelTarih(), gecerlilik: yerelTarih(7), hazirlayanEmail: user?.email || '',
        musFirma: m?.firma || ad, musYetkili: m?.yetkili || '', musTelefon: m?.telefon || '', musEmail: m?.email || '', musAdres: m?.adres || '',
        paraBirimi: kalem.paraBirimi || 'TRY', iskonto: 0, kdvOrani: Number(ulkeVarsayilan(user, '')?.kdv ?? defaultVat()), notlar: activeCompany?.ozelNotlar || '',
        items: [{
          id: `h${Date.now()}`, mode: 'general', urunAdi: kalem.urunAdi, aciklama: kalem.aciklama, adet: 1, birim: 'Adet', birimFiyat: kalem.birimFiyat || 0,
          agMaliyet: kalem.maliyet ?? null, agMontajBedeli: kalem.montaj ?? null, agImalatBedeli: kalem.imalat ?? null, agCizim: cizim,
        } as any],
      });
      router.push({ pathname: '/preview', params: { quoteId: saved.id } });
    } catch (e: any) {
      showToast(e?.status === 402 && !IOS_STORE_MODE ? y.hak : y.hata + (e?.message || ''), 'error');
    } finally { kaydediliyor.current = false; }
  };
  const hizliRef = useRef(hizliKaydet);
  hizliRef.current = hizliKaydet;

  const onEkle = useCallback((sonuc: Tasarim3dSonuc) => {
    const { cizim, kalem } = sonuc;
    if (sonuc.hizli?.musteri) { hizliRef.current(sonuc.hizli.musteri, sonuc); return; }
    setHedefSec(sonuc);
  }, []);
  // Çizim seçilen yere gider: yeni teklif (teklif formuna) ya da mevcut bir teklifin altına yeni kalem olarak.
  const yeniTeklifeEkle = useCallback((sonuc: Tasarim3dSonuc) => {
    const { cizim, kalem } = sonuc;
    addPendingAlbertGenauItem({ urunAdi: kalem.urunAdi, aciklama: kalem.aciklama, birimFiyat: kalem.birimFiyat || 0, paraBirimi: kalem.paraBirimi, agMaliyet: kalem.maliyet, agMontajBedeli: kalem.montaj, agImalatBedeli: kalem.imalat, agCizim: cizim });
    router.navigate('/(tabs)/teklif' as any);
  }, [addPendingAlbertGenauItem, router]);
  const mevcutaEkle = async (q: any, { cizim, kalem }: Tasarim3dSonuc) => {
    if (kaydediliyor.current) return;
    kaydediliyor.current = true; setHedefSec(null);
    try {
      const yeni = { id: `t${Date.now()}`, mode: 'general', urunAdi: kalem.urunAdi, aciklama: kalem.aciklama, adet: 1, birim: 'Adet', birimFiyat: kalem.birimFiyat || 0,
        agMaliyet: kalem.maliyet ?? null, agMontajBedeli: kalem.montaj ?? null, agImalatBedeli: kalem.imalat ?? null, agCizim: cizim };
      await api.updateQuote(q.id, { ...q, items: [...(q.items || []), yeni] });
      await reloadQuotes().catch(() => {});
      showToast(tx('Çizim teklifin altına eklendi'));
      router.push({ pathname: '/preview', params: { quoteId: q.id } });
    } catch (e: any) { showToast(y.hata + (e?.message || ''), 'error'); }
    finally { kaydediliyor.current = false; }
  };
  const sonTeklifler = [...(quotes || [])].sort((a: any, b: any) => String(b.updatedAt || b.createdAt || b.tarih || '').localeCompare(String(a.updatedAt || a.createdAt || a.tarih || ''))).slice(0, 12);

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <Modal visible={!!hedefSec} transparent animationType="fade" onRequestClose={() => setHedefSec(null)}>
        <View style={s.perde}>
          <View style={s.secKutu} testID="tasarim3d-hedef">
            <Text style={s.secBas}>{tx('Çizim nereye eklensin?')}</Text>
            <TouchableOpacity style={[s.secSatir, s.secYeni]} onPress={() => { const x = hedefSec; setHedefSec(null); if (x) yeniTeklifeEkle(x); }} testID="tasarim3d-hedef-yeni">
              <Ionicons name="add-circle-outline" size={18} color={theme.colors.primary} />
              <Text style={s.secYeniYazi}>{tx('Yeni teklif')}</Text>
            </TouchableOpacity>
            <Text style={s.secAlt}>{tx('ya da mevcut bir teklifin altına ekle')}</Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {sonTeklifler.length ? sonTeklifler.map((q: any) => (
                <TouchableOpacity key={q.id} style={s.secSatir} onPress={() => hedefSec && mevcutaEkle(q, hedefSec)} testID={`tasarim3d-hedef-${q.id}`}>
                  <Ionicons name="document-text-outline" size={17} color={theme.colors.textMuted} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.secYazi} numberOfLines={1}>{q.musFirma || q.musYetkili || q.projeAdi || '-'}</Text>
                    <Text style={s.secKucuk} numberOfLines={1}>{`${q.teklifNo || ''} · ${q.tarih || ''} · ${(q.items || []).length} ${tx('kalem')}`}</Text>
                  </View>
                </TouchableOpacity>
              )) : <Text style={s.secKucuk}>{tx('Henüz kayıtlı teklif yok')}</Text>}
            </ScrollView>
            <TouchableOpacity onPress={() => setHedefSec(null)} style={s.secVazgec}><Text style={s.secKucuk}>{tx('Vazgeç')}</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.headerBtn} accessibilityRole="button" accessibilityLabel={tx('Geri')} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={s.title}>{t('nav.tasarim3d')}</Text>
        <TouchableOpacity onPress={() => router.push('/(tabs)/ai-baglanti' as any)} style={s.headerBtn} accessibilityRole="button" accessibilityLabel="Claude ile çizdir" testID="tasarim3d-claude" hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Ionicons name="sparkles-outline" size={20} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>
      {!activeCompany?.tasarim3dPaketi ? (
        <View style={s.center}>
          <Ionicons name="lock-closed-outline" size={28} color={theme.colors.textMuted} />
          <Text style={s.muted}>{denemeBitti && !IOS_STORE_MODE ? (Platform.OS === 'web' ? tx('7 günlük ücretsiz 3B Tasarım denemeniz doldu. Devam etmek için ek paketi satın alın.') : y.bitti) : y.kapali}</Text>
          {Platform.OS === 'web' || (Platform.OS === 'ios' && activeCompany?.modulSatis) ? !user?.is_staff && (
            <TouchableOpacity style={s.paket} testID="tasarim3d-satin-al" onPress={() => router.push((Platform.OS === 'web' ? '/(tabs)/paket-3b' : '/(tabs)/moduller') as any)}>
              <Ionicons name="cube-outline" size={18} color="#fff" />
              <Text style={s.paketYazi}>{tx('Paketi satın al')}</Text>
            </TouchableOpacity>
          ) : denemeBitti && !IOS_STORE_MODE && (
            <TouchableOpacity style={s.paket} testID="tasarim3d-paket-ac"
              onPress={() => Linking.openURL('https://wa.me/905415858988?text=' + encodeURIComponent(`3B Tasarım paketini açtırmak istiyorum. Firma: ${activeCompany?.sirketAdi || ''}`))}>
              <Ionicons name="logo-whatsapp" size={18} color="#fff" />
              <Text style={s.paketYazi}>{tx('Paketi açtırmak için yazın')}</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : odakta ? (
        <>
          {denemeGun > 0 && !IOS_STORE_MODE && (
            <View style={s.denemeSatir}>
              <Text style={s.deneme} testID="tasarim3d-deneme">{y.gun(denemeGun)}</Text>
              {Platform.OS === 'web' && !user?.is_staff && (
                <TouchableOpacity onPress={() => router.push('/(tabs)/paket-3b' as any)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} testID="tasarim3d-deneme-satin-al">
                  <Text style={s.denemeAl}>{tx('Paketi satın al')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          <Tasarim3D spec={deneme} firma={activeCompany.sirketAdi} logo={activeCompany.logoBase64} hizliTeklif onEkle={onEkle} onHata={showToast} />
        </>
      ) : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  perde: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  secKutu: { width: '100%', maxWidth: 440, backgroundColor: theme.colors.surface, borderRadius: 16, padding: 16, gap: 8 },
  secBas: { fontSize: 16, fontWeight: '800', color: theme.colors.text },
  secAlt: { fontSize: 12, color: theme.colors.textMuted, marginTop: 6 },
  secSatir: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.line, marginBottom: 6 },
  secYeni: { borderColor: theme.colors.primary },
  secYeniYazi: { fontSize: 14, fontWeight: '700', color: theme.colors.primary },
  secYazi: { fontSize: 14, fontWeight: '600', color: theme.colors.text },
  secKucuk: { fontSize: 12, color: theme.colors.textMuted },
  secVazgec: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  container: { flex: 1, backgroundColor: theme.colors.surfaceSoft },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
  headerBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: theme.colors.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  deneme: { textAlign: 'center', fontSize: 13, fontWeight: '600', color: theme.colors.text },
  denemeSatir: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 14, rowGap: 4, paddingHorizontal: 12, paddingBottom: 8 },
  denemeAl: { fontSize: 13, fontWeight: '800', color: theme.colors.primary, textDecorationLine: 'underline' },
  paket: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 20, borderRadius: 12, backgroundColor: theme.colors.primary },
  paketYazi: { color: '#fff', fontSize: 15, fontWeight: '700' },
  muted: { color: theme.colors.textMuted, fontSize: 14, textAlign: 'center' },
});
