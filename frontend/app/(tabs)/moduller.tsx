import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, useWindowDimensions, View,
} from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { api, type HavaleTalebiT, type ModulDonem, type ModulKey, type ModullerT } from '@/src/lib/api';
import ModulApple from '@/src/components/ModulApple';
import { BorderBeam, CountUp } from '@/src/components/motion';
import { MODUL_SIRA, sepetTutari } from '@/src/lib/moduller';
import { tx } from '@/src/lib/metin';
import { storage } from '@/src/utils/storage';
import { useApp } from '@/src/state/AppContext';
import { useAuth } from '@/src/state/AuthContext';
import { yurtDisi } from '@/src/lib/ulke';

// Modül seçme ve ödeme ekranı. Yalnız web: telefonda satın alma gösterilmez
// (App Store 3.1.1 / Google Play faturalama).

const FATURA = 'sub_billing_info_v1'; // abonelik ve 3B ekranıyla ortak
const R = {
  zemin: '#0B1020', yuzey: '#141B2E', secili: '#1C2450', cizgi: '#2A3553', yazi: '#F4F6FC', soluk: '#A9B4CC',
  ana: '#4F46E5', acik: '#A5B4FC', yesil: '#86EFAC', hata: '#FCA5A5',
};
const MODUL: Record<ModulKey, { ad: string; kisa: string; ikon: any; gorsel: string; baslik: string; maddeler: string[] }> = {
  teklif: {
    ad: 'Teklif', kisa: 'Sınırsız teklif ve sözleşme', ikon: 'create-outline', gorsel: 'blog-pergola-teklif.jpg',
    baslik: 'Teklifi müşterinin yanından ayrılmadan gönderin',
    maddeler: ['Aylık 5 teklif sınırı kalkar', 'Logolu PDF, WhatsApp’tan tek dokunuşla', 'Tekliften sözleşme taslağı, ek ücretsiz'],
  },
  kasa: {
    ad: 'Kasa & Cari', kisa: 'Gelir, gider, alacak ve verecek', ikon: 'wallet-outline', gorsel: 'blog-cam.jpg',
    baslik: 'Kim ne kadar borçlu, kasada ne var, hep önünüzde',
    maddeler: ['Sesle ya da yazıyla hızlı kayıt', 'Alacak, verecek ve vade takibi', 'Kira ve maaş gibi tekrarlayan giderler'],
  },
  reklam: {
    ad: 'Reklam Merkezi', kisa: 'Facebook, Instagram ve Google reklamı', ikon: 'megaphone-outline', gorsel: 'blog-kafe-teras.jpg',
    baslik: 'Reklamı anlatın, biz hazırlayalım, siz yayınlayın',
    maddeler: ['Metin ve hedef kitle hazır gelir', 'Bütün kampanyalar tek ekranda', 'Reklam bütçesi ayrıdır, platforma siz ödersiniz'],
  },
  tasarim3d: {
    ad: '3B Tasarım', kisa: 'Sınırsız çizim. Teklif ve sözleşme dahil', ikon: 'cube-outline', gorsel: '3b-bioklimatik.jpg',
    baslik: 'Çizimi kendiniz yapın, tasarımcıyı beklemeyin',
    maddeler: ['Müşterinin yanında çizin, istediği gibi değiştirin', 'Her teklife çizim ekleyin, sayı sınırı yok', 'Teklif ve sözleşme aynı pakette, ek ücretsiz'],
  },
};
const tl = (n: number) => `${Math.round(n).toFixed(0).replace(/\B(?=(\d{3})+$)/g, '.')} TL`;
const gun = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('tr-TR') : '');
const hataMesaji = (e: any, yedek: string) => {
  try { const d = JSON.parse(e?.body || '').detail; return typeof d === 'string' ? d : yedek; } catch { return yedek; }
};

// Sunucu satışı açmadıysa (modulSatis yok) iPhone'da ekran hiç görünmez.
function IosEkran() {
  const { activeCompany } = useApp();
  return activeCompany?.modulSatis ? <ModulApple /> : <Redirect href="/(tabs)" />;
}

export default function ModullerEkrani() {
  if (Platform.OS === 'ios') return <IosEkran />;
  if (Platform.OS !== 'web') return <Redirect href="/(tabs)" />;
  return <Ekran />;
}

function Ekran() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { activeCompany } = useApp();
  const { user } = useAuth();
  const reduced = useReducedMotion();
  const { ek } = useLocalSearchParams<{ ek?: string }>();
  const cid = activeCompany?.id;
  const genis = width >= 1000;
  const [d, setD] = useState<ModullerT | null>(null);
  const [donem, setDonem] = useState<ModulDonem>('yillik');
  const [secim, setSecim] = useState<ModulKey[]>([]);
  const [bakilan, setBakilan] = useState<ModulKey>('tasarim3d');
  const [f, setF] = useState({ kimlikNo: '', adres: '', sehir: '', posta: '' });
  const [kabul, setKabul] = useState(false);
  const [bekle, setBekle] = useState<'' | 'kart' | 'havale' | 'diger'>('');
  const [hata, setHata] = useState('');
  const [kodAcik, setKodAcik] = useState(false);
  const [kod, setKod] = useState('');
  const [kodSonuc, setKodSonuc] = useState<{ ok: boolean; m: string } | null>(null);

  const yukle = useCallback((id: string) => api.moduller(id).then((r) => { setD(r); return r; }), []);

  useFocusEffect(useCallback(() => {
    if (!cid) return;
    let canli = true;
    setD(null); setHata('');
    api.moduller(cid).then((r) => {
      if (!canli) return;
      setD(r);
      const olur = (k: ModulKey) => r.moduller[k].alinabilir;
      const satilan = MODUL_SIRA.filter((k) => olur(k) && (yurtDisi(user) ? k === 'tasarim3d' : r.satis || k === 'tasarim3d' || k === 'teklif'));
      const ilk = satilan.find((k) => k === ek) || satilan.find((k) => !r.moduller[k].acik);
      setSecim(ilk ? [ilk] : []);
      setBakilan(ilk || 'tasarim3d');
    }).catch(() => canli && setHata(tx('Fiyat bilgisi alınamadı')));
    storage.getItem<string>(FATURA, '').then((k) => {
      try { const p = JSON.parse(k || '{}'); if (canli) setF((x) => ({ ...x, ...p })); } catch {}
    });
    return () => { canli = false; };
  }, [cid, ek]));

  const tutar = useMemo(() => (d && secim.length ? sepetTutari(d, secim, donem) : 0), [d, secim, donem]);
  const liste = d ? secim.reduce((t, k) => t + d.fiyat[donem][k], 0) : 0;
  // Satış açılana dek Kasa ve Reklam herkese açıktır: satılıyor gibi gösterilmez.
  const disarida = yurtDisi(user); // yalnız 3B satılır, Teklif ona dahil değildir
  const gorunen = MODUL_SIRA.filter((k) => (disarida ? k === 'tasarim3d' : d?.satis || k === 'tasarim3d' || k === 'teklif'));
  const ucbd = secim.includes('tasarim3d');
  const hepsi = MODUL_SIRA.filter((k) => k !== 'teklif'); // Teklif 3B'nin içinde
  const hepsiOner = !!d?.satis && !disarida && hepsi.every((k) => d.moduller[k].alinabilir && !d.moduller[k].acik) && !hepsi.every((k) => secim.includes(k));

  const degistir = (k: ModulKey) => {
    setBakilan(k);
    setHata('');
    if (!d?.moduller[k].alinabilir) return;
    if (k === 'teklif' && ucbd) return;
    setSecim((x) => (x.includes(k) ? x.filter((y) => y !== k) : MODUL_SIRA.filter((y) => y === k || (x.includes(y) && !(k === 'tasarim3d' && y === 'teklif')))));
  };

  const ode = async (yol: 'kart' | 'havale') => {
    if (bekle || !d || !cid || !secim.length) return;
    if (f.kimlikNo.trim().length < 5) return setHata(tx('TC Kimlik / Vergi No zorunlu'));
    if (!f.adres.trim() || !f.sehir.trim()) return setHata(tx('Adres ve şehir zorunlu'));
    if (!kabul) return setHata(tx('Devam etmek için ön bilgilendirme ve mesafeli satış sözleşmesini onaylayın'));
    setHata(''); setBekle(yol);
    try {
      const siparis = {
        company_id: cid, moduller: secim, donem, beklenen_fiyat: tutar, buyer_identity_number: f.kimlikNo.trim(),
        billing_address: f.adres.trim(), billing_city: f.sehir.trim(), billing_zip: f.posta.trim(),
      };
      if (yol === 'havale') {
        const talep = await api.modulHavale(siparis);
        await storage.setItem(FATURA, JSON.stringify(f));
        setD((x) => x && { ...x, havale_talebi: talep });
        return;
      }
      const r: any = await api.modulCheckout(siparis);
      if (!r?.payment_page_url) throw new Error();
      await storage.setItem(FATURA, JSON.stringify(f));
      await Linking.openURL(r.payment_page_url);
    } catch (e: any) {
      setHata(hataMesaji(e, yol === 'kart' ? tx('Ödeme başlatılamadı, lütfen tekrar deneyin') : tx('Talep açılamadı, lütfen tekrar deneyin')));
      if (e?.status === 409) yukle(cid).catch(() => {});
    } finally { setBekle(''); }
  };

  const talepIptal = async () => {
    if (bekle || !cid || !window.confirm(tx('Parayı gönderdiyseniz iptal etmeyin. Talep iptal edilsin mi?'))) return;
    setBekle('diger'); setHata('');
    try { await api.modulHavaleIptal(cid); } catch (e: any) { setHata(hataMesaji(e, tx('Talep iptal edilemedi'))); }
    await yukle(cid).catch(() => {});
    setBekle('');
  };

  const kodUygula = async () => {
    if (!kod.trim() || bekle || !cid) return;
    setBekle('diger'); setKodSonuc(null);
    try {
      const r: any = await api.redeemPromoCode(kod.trim());
      setKodSonuc({ ok: true, m: tx('Kod uygulandı! {0} gün sınırsız teklif hakkı tanımlandı.', r?.duration_days ?? 0) });
      setKod('');
      yukle(cid).catch(() => {});
    } catch (e: any) {
      setKodSonuc({ ok: false, m: hataMesaji(e, tx('Kod uygulanamadı')) });
    } finally { setBekle(''); }
  };

  const alan = (k: keyof typeof f, ad: string, sayi = false) => (
    <View style={s.alan}>
      <Text style={s.etiket}>{ad}</Text>
      <TextInput style={s.girdi} value={f[k]} onChangeText={(v) => setF((x) => ({ ...x, [k]: v }))}
        keyboardType={sayi ? 'number-pad' : 'default'} accessibilityLabel={ad} testID={`modul-${k}`} />
    </View>
  );

  const kartAcik = !!d?.odeme_acik; // Kasa/Reklam satışı kapalıyken de 3B ve Teklif kartla alınır
  const m = MODUL[bakilan];
  const adlar = secim.map((k) => tx(MODUL[k].ad)).join(' + ');

  return (
    <SafeAreaView style={s.kap} edges={['top']}>
      <ScrollView contentContainerStyle={[s.ic, genis && s.icGenis]} keyboardShouldPersistTaps="handled">
        <View style={[s.sol, genis && s.solGenis]}>
          {MODUL_SIRA.map((k) => (
            <Image key={k} source={{ uri: `/gorsel/${MODUL[k].gorsel}` }} resizeMode="cover" accessibilityIgnoresInvertColors
              style={[StyleSheet.absoluteFill, s.gorsel, { opacity: k === bakilan ? 1 : 0 }, reduced && s.gecissiz]} />
          ))}
          <View style={[StyleSheet.absoluteFill, s.golge]} pointerEvents="none" />
          <View style={s.solYazi}>
            <Text style={s.solUst}>{tx(m.ad)}</Text>
            <Text style={[s.solBaslik, !genis && { fontSize: 22, lineHeight: 28 }]}>{tx(m.baslik)}</Text>
            {(yurtDisi(user) ? m.maddeler.slice(0, 2) : m.maddeler).map((x) => (
              <View key={x} style={s.madde}>
                <Ionicons name="checkmark" size={17} color={R.yesil} />
                <Text style={s.maddeYazi}>{tx(x)}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[s.sag, genis && s.sagGenis]}>
          <View style={s.bas}>
            <Text style={s.baslik} accessibilityRole="header">{tx('Modüllerinizi seçin')}</Text>
            <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} style={s.kapat} accessibilityRole="button" accessibilityLabel={tx('Kapat')} testID="modul-kapat">
              <Ionicons name="close" size={20} color={R.soluk} />
            </TouchableOpacity>
          </View>

          {!d ? (hata ? <Text style={s.hata}>{hata}</Text> : <ActivityIndicator color={R.acik} style={{ marginVertical: 60 }} />) : (
            <>
              <DonemSecici donem={donem} onSec={setDonem} />

              <View style={{ gap: 9 }}>
                {gorunen.map((k) => {
                  const st = d.moduller[k];
                  const dahil = k === 'teklif' && (ucbd || !!st.dahil);
                  const secili = secim.includes(k) || dahil;
                  const indirimli3b = k === 'tasarim3d' && donem === 'yillik' && d.fiyat.yillik.tasarim3d < d.liste_fiyat_3b;
                  const durum = dahil ? tx('3B Tasarım’a dahil, ek ücret yok') : st.suresiz ? tx('Sürekli açık') : st.acik ? tx('Açık. Bitiş: {0}', gun(st.bitis)) : disarida ? tx('Sınırsız çizim, teklife ekleme') : tx(MODUL[k].kisa);
                  const ic = (
                    <Pressable
                      onPress={() => degistir(k)}
                      style={[s.kart, secili && s.kartSecili, !st.alinabilir && { opacity: 0.6 }]}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: secili, disabled: !st.alinabilir }}
                      testID={`modul-${k}`}
                    >
                      <View style={[s.kutu, secili && s.kutuSecili]}>{secili ? <Ionicons name="checkmark" size={15} color="#fff" /> : null}</View>
                      <Ionicons name={MODUL[k].ikon} size={21} color={secili ? R.acik : R.soluk} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={s.kartAd}>{tx(MODUL[k].ad)}</Text>
                        <Text style={[s.kartAlt, (st.acik || dahil) && { color: R.yesil }]}>{durum}</Text>
                      </View>
                      {st.suresiz || dahil ? null : (
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={s.kartFiyat}>{tl(d.fiyat[donem][k])}</Text>
                          {indirimli3b ? <Text style={s.eski}>{tl(d.liste_fiyat_3b)}</Text> : <Text style={s.kartBirim}>{donem === 'yillik' ? tx('yıllık') : tx('aylık')}</Text>}
                        </View>
                      )}
                    </Pressable>
                  );
                  return secili && bakilan === k
                    ? <BorderBeam key={k} radius={15} width={1.5} background={R.secili} baseBorder={R.ana}>{ic}</BorderBeam>
                    : <View key={k} style={s.kartDis}>{ic}</View>;
                })}
              </View>

              {ucbd && !disarida ? (
                <View style={s.kazanc} testID="modul-kazanc">
                  <Text style={s.kazancYazi}>{tx('Tasarımcıya çizim başı 4.000 TL ödüyorsanız ayda tek çizim yılda 48.000 TL eder. Burada yıllık {0}, çizim sayısı sınırsız.', tl(d.fiyat.yillik.tasarim3d))}</Text>
                </View>
              ) : null}

              {hepsiOner ? (
                <TouchableOpacity style={s.hepsi} onPress={() => setSecim(hepsi)} testID="modul-hepsi">
                  <Text style={s.hepsiYazi}>{tx('Dört modül birden {0}', tl(d.hepsi[donem]))}</Text>
                  <Ionicons name="add-circle" size={20} color={R.acik} />
                </TouchableOpacity>
              ) : null}
              {secim.includes('tasarim3d') && donem === 'yillik' && d.fiyat.yillik.tasarim3d < d.liste_fiyat_3b
                ? <Text style={s.not}>{tx('3B Tasarım’da ilk 20 firmaya özel ilk yıl fiyatı. Sonraki yıllar {0}.', tl(d.liste_fiyat_3b))}</Text> : null}

              <View style={s.toplam}>
                <View style={{ flex: 1 }}>
                  <Text style={s.toplamAd}>{secim.length ? adlar : tx('Henüz modül seçmediniz')}</Text>
                  <Text style={s.kartBirim}>{donem === 'yillik' ? tx('KDV dahil, 1 yıl, bir firma için') : tx('KDV dahil, 30 gün, bir firma için')}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  {liste > tutar + 0.5 ? <Text style={s.eski}>{tl(liste)}</Text> : null}
                  <CountUp value={tutar} format={tl} duration={500} style={s.toplamFiyat} />
                </View>
              </View>

              {user?.is_staff ? <Text style={s.not}>{tx('Yalnız firma sahibi satın alabilir.')}</Text> : d.havale_talebi ? (
                <HavaleKutusu t={d.havale_talebi} hata={hata} bekle={!!bekle} iptal={talepIptal} yenile={() => cid && yukle(cid).catch(() => {})} />
              ) : (
                <>
                  {!kodAcik ? (
                    <TouchableOpacity onPress={() => setKodAcik(true)} style={s.kodAc} testID="modul-kod-ac"><Text style={s.bag}>{tx('Hediye kodum var')}</Text></TouchableOpacity>
                  ) : (
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextInput style={[s.girdi, { flex: 1 }]} value={kod} onChangeText={setKod} autoCapitalize="characters" placeholder={tx('Hediye kodu')} placeholderTextColor={R.soluk} accessibilityLabel={tx('Hediye kodu')} testID="modul-kod" />
                      <TouchableOpacity style={s.kodBtn} onPress={kodUygula} disabled={!!bekle} testID="modul-kod-uygula"><Text style={s.dugmeYazi}>{tx('Uygula')}</Text></TouchableOpacity>
                    </View>
                  )}
                  {kodSonuc ? <Text style={kodSonuc.ok ? s.basari : s.hata}>{kodSonuc.m}</Text> : null}

                  {!kartAcik && !d.havale_acik ? (
                    <>
                      <Text style={s.not}>{tx('Kartla ödeme henüz açık değil. WhatsApp’tan yazın, ödeme bilgisini iletip modüllerinizi açalım.')}</Text>
                      <TouchableOpacity style={[s.dugme, { backgroundColor: '#15803D' }, !secim.length && s.pasif]} disabled={!secim.length} testID="modul-whatsapp"
                        onPress={() => Linking.openURL('https://wa.me/905415858988?text=' + encodeURIComponent(`Modül satın almak istiyorum: ${adlar} (${donem === 'yillik' ? 'yıllık' : 'aylık'}, ${tl(tutar)}). Firma: ${activeCompany?.sirketAdi || ''}`))}>
                        <Ionicons name="logo-whatsapp" size={18} color="#fff" />
                        <Text style={s.dugmeYazi}>{tx('WhatsApp’tan yazın')}</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <Text style={s.bolum}>{tx('Fatura Bilgileri')}</Text>
                      <View style={s.form}>
                        {alan('kimlikNo', tx('TC Kimlik / Vergi No'), true)}
                        {alan('sehir', tx('Şehir'))}
                        {alan('adres', tx('Adres'))}
                        {alan('posta', tx('Posta Kodu'), true)}
                      </View>
                      <View style={s.onay}>
                        <TouchableOpacity onPress={() => setKabul(!kabul)} accessibilityRole="checkbox" accessibilityState={{ checked: kabul }} accessibilityLabel={tx('Sözleşmeyi onaylıyorum')} testID="modul-onay" style={s.onayKutu}>
                          <Ionicons name={kabul ? 'checkbox' : 'square-outline'} size={23} color={kabul ? R.yesil : R.soluk} />
                        </TouchableOpacity>
                        <Text style={s.onayYazi}>
                          <Text style={s.bag} onPress={() => Linking.openURL('https://www.anindateklif.co/mesafeli-satis.html')}>{tx('Ön bilgilendirme ve mesafeli satış sözleşmesini')}</Text>
                          {' '}{tx('okudum, onaylıyorum. Modüllerin otomatik yenilenmediğini, hizmetin ödeme onaylanınca hemen başladığını ve bu nedenle cayma hakkının bulunmadığını kabul ediyorum.')}
                        </Text>
                      </View>
                      {hata ? <Text style={s.hata} testID="modul-hata">{hata}</Text> : null}
                      {kartAcik ? (
                        <>
                          <TouchableOpacity style={[s.dugme, (!!bekle || !secim.length) && s.pasif]} onPress={() => ode('kart')} disabled={!!bekle || !secim.length} accessibilityRole="button" testID="modul-ode">
                            {bekle === 'kart' ? <ActivityIndicator color="#fff" /> : <><Ionicons name="lock-closed" size={16} color="#fff" /><Text style={s.dugmeYazi}>{tx('{0} öde ve aç', tl(tutar))}</Text></>}
                          </TouchableOpacity>
                          <Text style={[s.not, { textAlign: 'center' }]}>{tx('Ödeme iyzico sayfasında tamamlanır. Kartınız saklanmaz, kendiliğinden yenilenmez.')}</Text>
                          <Image source={{ uri: '/gorsel/odeme-iyzico-beyaz.png' }} style={s.odemeLogo} resizeMode="contain" accessibilityLabel="iyzico ile Öde, Mastercard, Visa, American Express, Troy" />
                        </>
                      ) : null}
                      {d.havale_acik ? (
                        <>
                          <TouchableOpacity style={[s.dugme, kartAcik && s.dugmeIkinci, (!!bekle || !secim.length) && s.pasif]} onPress={() => ode('havale')} disabled={!!bekle || !secim.length} accessibilityRole="button" testID="modul-havale">
                            {bekle === 'havale' ? <ActivityIndicator color="#fff" /> : <><Ionicons name="business-outline" size={17} color="#fff" /><Text style={s.dugmeYazi}>{tx('Havale/EFT ile öde')}</Text></>}
                          </TouchableOpacity>
                          <Text style={[s.not, { textAlign: 'center' }]}>{tx('IBAN ve açıklama kodu sonraki adımda çıkar. Ödemeniz hesaba geçip onaylanınca modülünüz açılır.')}</Text>
                        </>
                      ) : null}
                    </>
                  )}
                </>
              )}
              <Text style={s.not}>{tx('Süre bitince kayıtlarınız silinmez; görmeye devam eder, yalnız yeni kayıt ekleyemezsiniz.')}</Text>
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Açık havale talebi: gönderilecek hesap, tutar ve açıklama kodu.
function HavaleKutusu({ t, hata, bekle, iptal, yenile }: { t: HavaleTalebiT; hata: string; bekle: boolean; iptal: () => void; yenile: () => void }) {
  return (
    <View style={s.havale} testID="modul-havale-kutu">
      <Text style={s.havaleBas} accessibilityRole="header">{tx('Havale bekleniyor')}</Text>
      <Text style={s.havaleYazi}>{t.sepet.map((k) => tx(MODUL[k].ad)).join(' + ')}, {t.donem === 'yillik' ? tx('1 yıl') : tx('30 gün')}</Text>
      <HavaleSatir ad={tx('Tutar')} deger={tl(t.tutar)} kopya={String(t.tutar)} />
      <HavaleSatir ad={tx('Alıcı')} deger={t.unvan} />
      {t.banka ? <HavaleSatir ad={tx('Banka')} deger={t.banka} kopya="" /> : null}
      <HavaleSatir ad="IBAN" deger={t.iban.replace(/(.{4})(?=.)/g, '$1 ')} kopya={t.iban} />
      <HavaleSatir ad={tx('Açıklama')} deger={t.kod} />
      <Text style={s.havaleYazi}>{tx('Açıklamaya yalnız bu kodu yazın, ödemenizi onunla buluyoruz. Para hesaba geçip onaylanınca modülünüz açılır ve bildirim gelir.')}</Text>
      {hata ? <Text style={s.hata}>{hata}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
        <TouchableOpacity onPress={yenile} disabled={bekle} style={s.havaleBag} accessibilityRole="button" testID="modul-havale-yenile"><Text style={s.bag}>{tx('Durumu yenile')}</Text></TouchableOpacity>
        <TouchableOpacity onPress={iptal} disabled={bekle} style={s.havaleBag} accessibilityRole="button" testID="modul-havale-iptal"><Text style={s.bag}>{tx('Talebi iptal et')}</Text></TouchableOpacity>
      </View>
    </View>
  );
}

function HavaleSatir({ ad, deger, kopya = deger }: { ad: string; deger: string; kopya?: string }) {
  const [durum, setDurum] = useState('');
  const kopyala = async () => {
    try { await navigator.clipboard.writeText(kopya); setDurum(tx('Kopyalandı')); } catch { setDurum(tx('Elle seçin')); }
    setTimeout(() => setDurum(''), 2000);
  };
  return (
    <View style={s.havaleSatir}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.kartBirim}>{ad}</Text>
        <Text style={s.havaleDeger} selectable>{deger}</Text>
      </View>
      {kopya ? <TouchableOpacity onPress={kopyala} style={s.havaleBag} accessibilityRole="button" accessibilityLabel={tx('Kopyala: {0}', ad)}><Text style={s.bag}>{durum || tx('Kopyala')}</Text></TouchableOpacity> : null}
    </View>
  );
}

// Aylık / yıllık seçici: beyaz hap seçilen tarafa kayar.
function DonemSecici({ donem, onSec }: { donem: ModulDonem; onSec: (d: ModulDonem) => void }) {
  const reduced = useReducedMotion();
  const [en, setEn] = useState(0);
  const yer = useSharedValue(donem === 'yillik' ? 1 : 0);
  useEffect(() => {
    const hedef = donem === 'yillik' ? 1 : 0;
    yer.value = reduced ? hedef : withTiming(hedef, { duration: 320, easing: Easing.bezier(0.22, 1, 0.36, 1) });
  }, [donem, reduced, yer]);
  const hap = useAnimatedStyle(() => ({ transform: [{ translateX: yer.value * en }] }));
  return (
    <View style={s.donem} accessibilityRole="radiogroup">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={{ flex: 1, margin: 4 }} onLayout={(e) => setEn(e.nativeEvent.layout.width / 2)}>
          <Animated.View style={[s.hap, { width: en }, hap]} />
        </View>
      </View>
      {(['aylik', 'yillik'] as const).map((x) => (
        <Pressable key={x} style={s.donemBtn} onPress={() => onSec(x)} accessibilityRole="radio" accessibilityState={{ checked: donem === x }} testID={`modul-donem-${x}`}>
          <Text style={[s.donemYazi, donem === x && { color: R.zemin }]}>{x === 'aylik' ? tx('Aylık') : tx('Yıllık')}</Text>
          {x === 'yillik' ? <Text style={[s.hediye, donem === x && { color: '#166534' }]}>{tx('2 ay hediye')}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  kap: { flex: 1, backgroundColor: R.zemin },
  ic: { flexGrow: 1 },
  icGenis: { flexDirection: 'row' },
  sol: { minHeight: 340, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: R.yuzey },
  solGenis: { flex: 1, position: 'sticky', top: 0, height: '100vh', alignSelf: 'flex-start' } as any,
  gorsel: { width: '100%', height: '100%', transitionProperty: 'opacity', transitionDuration: '420ms' } as any,
  gecissiz: { transitionDuration: '0ms' } as any,
  golge: { backgroundImage: 'linear-gradient(to top, rgba(8,12,26,0.95) 0%, rgba(8,12,26,0.78) 38%, rgba(8,12,26,0.05) 72%)' } as any,
  solYazi: { padding: 26, gap: 8 },
  solUst: { color: R.acik, fontSize: 14, fontWeight: '800' },
  solBaslik: { color: '#fff', fontSize: 30, lineHeight: 37, fontWeight: '800', maxWidth: 460, marginBottom: 6 },
  madde: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  maddeYazi: { flex: 1, color: '#E6EAF5', fontSize: 14.5, lineHeight: 21 },
  sag: { width: '100%', padding: 20, gap: 14, paddingBottom: 100 },
  sagGenis: { width: 480, padding: 28 },
  bas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  baslik: { color: R.yazi, fontSize: 25, fontWeight: '800' },
  kapat: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: R.yuzey },
  donem: { flexDirection: 'row', backgroundColor: R.yuzey, borderRadius: 14, height: 52 },
  hap: { height: '100%', borderRadius: 11, backgroundColor: '#fff' },
  donemBtn: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  donemYazi: { color: R.yazi, fontSize: 15, fontWeight: '800' },
  hediye: { color: R.yesil, fontSize: 12.5, fontWeight: '800' },
  kartDis: { borderRadius: 15, padding: 1.5, backgroundColor: R.cizgi },
  kart: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 13.5, backgroundColor: R.yuzey },
  kartSecili: { backgroundColor: R.secili },
  kutu: { width: 23, height: 23, borderRadius: 7, borderWidth: 1.5, borderColor: '#5B6886', alignItems: 'center', justifyContent: 'center' },
  kutuSecili: { backgroundColor: R.ana, borderColor: R.ana },
  kartAd: { color: R.yazi, fontSize: 15.5, fontWeight: '800' },
  kartAlt: { color: R.soluk, fontSize: 12.5, lineHeight: 17, marginTop: 2 },
  kartFiyat: { color: R.yazi, fontSize: 15.5, fontWeight: '800' },
  kartBirim: { color: R.soluk, fontSize: 12.5, marginTop: 1 },
  eski: { color: R.soluk, fontSize: 13, textDecorationLine: 'line-through' },
  kazanc: { padding: 14, borderRadius: 13, backgroundColor: '#12301F' },
  kazancYazi: { color: '#D1FAE0', fontSize: 14, lineHeight: 20 },
  hepsi: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: 13, borderWidth: 1, borderStyle: 'dashed', borderColor: '#5B66B8' },
  hepsiYazi: { flex: 1, color: R.acik, fontSize: 14, fontWeight: '800' },
  toplam: { flexDirection: 'row', alignItems: 'flex-end', gap: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: R.cizgi },
  toplamAd: { color: R.yazi, fontSize: 14, fontWeight: '700', lineHeight: 20 },
  toplamFiyat: { color: '#fff', fontSize: 29, fontWeight: '800' },
  not: { color: R.soluk, fontSize: 13, lineHeight: 19 },
  bolum: { color: R.yazi, fontSize: 15, fontWeight: '800' },
  form: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  alan: { flexGrow: 1, flexBasis: 190, gap: 5 },
  etiket: { color: R.soluk, fontSize: 13, fontWeight: '700' },
  girdi: { minHeight: 46, borderWidth: 1, borderColor: '#46547A', borderRadius: 11, paddingHorizontal: 12, fontSize: 16, color: R.yazi, backgroundColor: R.yuzey, width: '100%' },
  onay: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  onayKutu: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8, marginTop: -8 },
  onayYazi: { flex: 1, color: R.soluk, fontSize: 13, lineHeight: 19 },
  bag: { color: R.acik, fontSize: 13.5, fontWeight: '700', textDecorationLine: 'underline' },
  kodAc: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  kodBtn: { minHeight: 46, paddingHorizontal: 18, borderRadius: 11, backgroundColor: '#33406A', alignItems: 'center', justifyContent: 'center' },
  hata: { color: R.hata, fontSize: 14, fontWeight: '700' },
  basari: { color: R.yesil, fontSize: 14, fontWeight: '700' },
  dugme: { flexDirection: 'row', gap: 8, minHeight: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: R.ana },
  dugmeIkinci: { backgroundColor: '#33406A' },
  havale: { gap: 10, padding: 16, borderRadius: 15, borderWidth: 1, borderColor: '#5B66B8', backgroundColor: R.yuzey },
  havaleBas: { color: R.yazi, fontSize: 18, fontWeight: '800' },
  havaleYazi: { color: '#D5DBEA', fontSize: 14, lineHeight: 20 },
  havaleSatir: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 9, borderTopWidth: 1, borderTopColor: R.cizgi },
  havaleDeger: { color: '#fff', fontSize: 16, lineHeight: 23, fontWeight: '800' },
  havaleBag: { minHeight: 40, justifyContent: 'center' },
  odemeLogo: { width: '100%', maxWidth: 400, height: 28, alignSelf: 'center' },
  pasif: { opacity: 0.45 },
  dugmeYazi: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
