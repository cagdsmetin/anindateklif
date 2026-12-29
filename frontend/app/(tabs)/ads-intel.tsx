import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { api } from '@/src/lib/api';
import type { McpInfoT } from '@/src/lib/api';
import { useApp } from '@/src/state/AppContext';
import { useAuth } from '@/src/state/AuthContext';
import { IOS_STORE_MODE } from '@/src/lib/storePolicy';
import ModulKilit from '@/src/components/ModulKilit';
import { MotionScrollView, SheetModal, themedStyles } from '@/src/components/motion';
import HesapSec from '@/src/components/reklam/HesapSec';
import HarcamaGrafik from '@/src/components/reklam/HarcamaGrafik';
import {
  BAGLANTI_HATA, HesapDurum, hesapBagla, IlanOzet, KANAL, Kampanya, Kanal, para, Platform_, Rapor, ReklamDurum, sayfaAc, sayi,
} from '@/src/lib/reklam';

// Reklam Merkezi: herkes kendi Facebook, Instagram ve Google Ads hesabını
// bağlar, birkaç soruyla reklam verir ve sonuçları sade dille buradan izler.
// Eski "Reklam İstihbaratı" ekranı /rakip-reklamlar adresinde.

const DURUM: Record<string, { ad: string; renk: 'green' | 'gold' | 'red' | 'gri' }> = {
  yayinda: { ad: 'Yayında', renk: 'green' },
  incelemede: { ad: 'İncelemede', renk: 'gold' },
  sorunlu: { ad: 'Sorun var', renk: 'red' },
  reddedildi: { ad: 'Reddedildi', renk: 'red' },
  durduruldu: { ad: 'Durduruldu', renk: 'gri' },
  bitti: { ad: 'Bitti', renk: 'gri' },
};
// Android'de dönüş adresi hem giriş penceresinden hem derin bağlantıdan
// gelebilir; aynı kod ikinci kez gönderilmesin.
const kullanilanKodlar = new Set<string>();

export default function ReklamMerkeziScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { activeCompany, showToast } = useApp();
  const { user: me } = useAuth();
  const yonetici = !me?.is_staff || me?.staff_role === 'admin';
  const cid: string = activeCompany?.id || '';
  const params = useLocalSearchParams<{ reklam_kod?: string; reklam_hata?: string }>();

  const [durum, setDurum] = useState<ReklamDurum | null>(null);
  const [taslaklar, setTaslaklar] = useState<IlanOzet[]>([]);
  const [rapor, setRapor] = useState<Rapor | null>(null);
  const [raporHata, setRaporHata] = useState('');
  const [gun, setGun] = useState(7);
  const [hata, setHata] = useState('');
  const [bagliyor, setBagliyor] = useState('');
  const [secim, setSecim] = useState<Platform_ | null>(null);
  const [ayir, setAyir] = useState<Platform_ | null>(null);
  const [ac, setAc] = useState<Kampanya | null>(null);
  const [mesgulKampanya, setMesgulKampanya] = useState('');
  const [yorum, setYorum] = useState('');
  const [yorumluyor, setYorumluyor] = useState(false);
  const [asistan, setAsistan] = useState<McpInfoT | null>(null);
  const istek = useRef(0);

  const yukle = useCallback(async () => {
    if (!cid || !yonetici) return;
    const no = ++istek.current;
    setHata('');
    api.mcpInfo(cid).then((x) => { if (no === istek.current) setAsistan(x); }).catch(() => {});
    try {
      const [d, l] = await Promise.all([api.reklam(`durum/${cid}`), api.reklam(`liste/${cid}`)]);
      if (no !== istek.current) return;
      setDurum(d); setTaslaklar(l);
      if (d.meta.bagli || d.google.bagli) {
        try {
          const r = await api.reklam(`rapor/${cid}?gun=${gun}`);
          if (no === istek.current) { setRapor(r); setRaporHata(''); }
        } catch (e: any) { if (no === istek.current) { setRapor(null); setRaporHata(e?.message || 'Sonuçlar alınamadı.'); } }
      } else { setRapor(null); setRaporHata(''); }
    } catch (e: any) {
      if (no === istek.current) setHata(e?.message || 'Bilgiler alınamadı.');
    }
  }, [cid, yonetici, gun]);
  useFocusEffect(useCallback(() => { yukle(); }, [yukle]));
  useEffect(() => { setYorum(''); }, [gun, cid]);
  useEffect(() => { setDurum(null); setRapor(null); setTaslaklar([]); }, [cid]);

  const tamamla = useCallback(async (kod?: string, hataKodu?: string) => {
    if (hataKodu) { showToast(BAGLANTI_HATA[hataKodu] || BAGLANTI_HATA.baglanti); return; }
    if (!kod || !cid || kullanilanKodlar.has(kod)) return;
    kullanilanKodlar.add(kod);
    setBagliyor('tamam');
    try {
      const { platform } = await api.reklam('baglan/tamamla', 'POST', { companyId: cid, kod });
      const d: ReklamDurum = await api.reklam(`durum/${cid}`);
      setDurum(d);
      const h = d[platform as Platform_];
      if (!h.hesapId || (platform === 'meta' && !h.sayfaId)) setSecim(platform);
      else showToast('Hesabınız bağlandı');
      yukle();
    } catch (e: any) { showToast(e?.message || BAGLANTI_HATA.baglanti); } finally { setBagliyor(''); }
  }, [cid, showToast, yukle]);

  useEffect(() => {
    if (!cid || (!params.reklam_kod && !params.reklam_hata)) return;
    const { reklam_kod, reklam_hata } = params;
    router.setParams({ reklam_kod: undefined, reklam_hata: undefined } as any);
    tamamla(reklam_kod, reklam_hata);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cid, params.reklam_kod, params.reklam_hata]);

  const bagla = async (p: Platform_) => {
    setBagliyor(p);
    try {
      const r = await hesapBagla(p, cid);
      if (r) { setBagliyor(''); await tamamla(r.kod, r.hata); }
    } catch (e: any) { setBagliyor(''); showToast(e?.message || BAGLANTI_HATA.baglanti); }
  };

  const baglantiyiKes = async () => {
    const p = ayir; setAyir(null);
    if (!p) return;
    try { await api.reklam(`baglanti/${p}/${cid}`, 'DELETE'); showToast('Bağlantı kesildi'); yukle(); } catch (e: any) { showToast(e?.message || 'Bağlantı kesilemedi'); }
  };

  const kampanyaDegistir = async (k: Kampanya, aktif: boolean) => {
    setAc(null); setMesgulKampanya(k.platform + k.id);
    try {
      await api.reklam('kampanya/durum', 'POST', { companyId: cid, platform: k.platform, kampanyaId: k.id, aktif });
      showToast(aktif ? 'Reklam açıldı' : 'Reklam durduruldu');
      await yukle();
    } catch (e: any) { showToast(e?.message || 'Değiştirilemedi'); } finally { setMesgulKampanya(''); }
  };

  const yorumla = async () => {
    setYorumluyor(true);
    try { setYorum((await api.reklam('yorum', 'POST', { companyId: cid, gun }, 90000)).metin); } catch (e: any) { showToast(e?.message || 'Yorum alınamadı'); } finally { setYorumluyor(false); }
  };

  const yeni = () => router.push({ pathname: '/(tabs)/reklam-olustur', params: { yeni: String(Date.now()) } } as any);
  const taslakAc = (id: string) => router.push({ pathname: '/(tabs)/reklam-olustur', params: { id } } as any);

  const ust = (
    <View style={s.header}>
      <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} style={s.headerBtn} accessibilityLabel="Geri">
        <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
      </TouchableOpacity>
      <Text style={s.headerTitle} accessibilityRole="header">Reklam Merkezi</Text>
      <View style={s.headerBtn} />
    </View>
  );
  if (!cid || !yonetici) {
    return <SafeAreaView style={s.container} edges={['top']}>{ust}<Text style={[s.metin, { padding: 24, textAlign: 'center' }]}>{yonetici ? 'Önce bir firma seçin.' : 'Reklamları yalnız yöneticiler görebilir.'}</Text></SafeAreaView>;
  }

  const metaHazir = !!durum?.meta.bagli && !!durum.meta.hesapId && !!durum.meta.sayfaId;
  const googleHazir = !!durum?.google.bagli && !!durum.google.hesapId;
  const bagliVar = metaHazir || googleHazir;
  const ilkKez = !!durum && (!bagliVar || (!!rapor && !rapor.kampanyalar.length));

  const hesaplar = durum ? (
    <View style={s.bolum} key="hesaplar">
      <Text style={s.bolumBaslik}>Hesaplarım</Text>
      {!durum.meta.bagli ? <BaglanKart platform="meta" acik={durum.meta.acik} bekliyor={bagliyor === 'meta'} mesgul={!!bagliyor} bagla={() => bagla('meta')} /> : null}
      {!durum.google.bagli ? <BaglanKart platform="google" acik={durum.google.acik} bekliyor={bagliyor === 'google'} mesgul={!!bagliyor} bagla={() => bagla('google')} /> : null}
      {durum.meta.bagli ? <View style={s.kart}>
        <HesapSatir kanal="facebook" h={durum.meta} ad={durum.meta.sayfaAdi} eksik={!durum.meta.sayfaId ? 'Sayfa ve hesap seçin' : ''}
          mesgul={!!bagliyor} bagla={() => bagla('meta')} sec={() => setSecim('meta')} kes={() => setAyir('meta')} />
        <View style={s.cizgi} />
        <HesapSatir kanal="instagram" h={durum.meta} ad={durum.meta.igAdi ? `@${durum.meta.igAdi}` : undefined}
          eksik={!durum.meta.igId ? 'Seçili Facebook sayfasına bağlı Instagram yok' : ''} mesgul={!!bagliyor} bagla={() => bagla('meta')} sec={() => setSecim('meta')} />
      </View> : null}
      {durum.google.bagli ? <View style={s.kart}>
        <HesapSatir kanal="google" h={durum.google} ad={durum.google.hesapAdi} eksik={!durum.google.hesapId ? 'Google Ads hesabı seçin' : ''}
          mesgul={!!bagliyor} bagla={() => bagla('google')} sec={() => setSecim('google')} kes={() => setAyir('google')} />
      </View> : null}
      {!bagliVar ? <Text style={s.kucuk}>Giriş, Facebook ve Google’ın kendi sayfasında yapılır; şifrenizi biz görmeyiz.</Text> : null}
    </View>
  ) : null;

  const odeme = durum && !IOS_STORE_MODE && bagliVar ? (
    <View style={s.bolum} key="odeme">
      <Text style={s.bolumBaslik}>Ödeme</Text>
      <View style={s.kart}>
        {metaHazir ? <OdemeSatir ad="Facebook ve Instagram" h={durum.meta} /> : null}
        {metaHazir && googleHazir ? <View style={s.cizgi} /> : null}
        {googleHazir ? <OdemeSatir ad="Google" h={durum.google} /> : null}
      </View>
      <Text style={s.kucuk}>Reklam ücretini Meta ve Google kendi sayfalarında, sizin kartınızdan alır. Kart bilginiz bize gelmez.</Text>
    </View>
  ) : null;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {ust}
      <ModulKilit modul="reklam" />
      <MotionScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 110, gap: 24 }} showsVerticalScrollIndicator={false}>
        <View style={s.giris}>
          <Text style={s.girisBaslik}>Birkaç soru, reklamınız hazır.</Text>
          <Text style={s.girisMetin}>Ne sattığınızı yazın. Yapay zekâ yazıları, hedef kitleyi ve ayarları hazırlasın; siz bakıp yayınlayın.</Text>
          <TouchableOpacity style={s.anaDugme} onPress={yeni} testID="reklam-yeni" accessibilityRole="button">
            <Ionicons name="add" size={22} color="#3730A3" />
            <Text style={s.anaDugmeYazi}>Yeni reklam ver</Text>
          </TouchableOpacity>
        </View>

        {hata ? (
          <TouchableOpacity style={s.kart} onPress={yukle}><Text style={s.hata}>{hata} Tekrar denemek için dokunun.</Text></TouchableOpacity>
        ) : !durum ? <ActivityIndicator color={theme.colors.primary} /> : null}

        {ilkKez ? (
          <View style={s.adimlar} testID="reklam-adimlar">
            <Adim no={1} ad="Hesabınızı bağlayın" tamam={bagliVar} />
            <Adim no={2} ad="Soruları yanıtlayın" tamam={taslaklar.length > 0} />
            <Adim no={3} ad="Bakın ve yayınlayın" tamam={false} />
          </View>
        ) : null}

        {!bagliVar ? hesaplar : null}

        {taslaklar.length ? (
          <View style={s.bolum}>
            <Text style={s.bolumBaslik}>Yayınlanmayı bekleyenler</Text>
            <View style={s.kart}>
              {taslaklar.map((t, i) => (
                <TouchableOpacity key={t.id} style={[s.satir, i > 0 && s.satirCizgi]} onPress={() => taslakAc(t.id)} testID={`reklam-taslak-${t.id}`}>
                  <Kucuk uri={t.gorsel} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.satirAd} numberOfLines={1}>{t.ad}</Text>
                    <Text style={[s.kucuk, t.hatalar.length > 0 && { color: theme.colors.redText }]}>
                      {t.hatalar.length ? `Yayınlanamadı: ${t.hatalar[0]}` : t.durum === 'yayinlaniyor' ? 'Yayınlanıyor…' : `${t.kanallar.map((k) => KANAL[k].ad).join(', ')} · ${t.gun} gün`}
                    </Text>
                  </View>
                  <Text style={s.link}>Devam et</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}

        {bagliVar ? (
          <View style={s.bolum}>
            <View style={s.bolumUst}>
              <Text style={s.bolumBaslik}>Sonuçlar</Text>
              <View style={s.secenekler}>
                {[7, 30, 90].map((g) => (
                  <TouchableOpacity key={g} onPress={() => setGun(g)} style={[s.secenek, gun === g && s.secenekAktif]} accessibilityRole="button" accessibilityState={{ selected: gun === g }} testID={`reklam-gun-${g}`}>
                    <Text style={[s.secenekYazi, gun === g && s.secenekYaziAktif]}>{g} gün</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            {raporHata ? <TouchableOpacity style={s.kart} onPress={yukle}><Text style={s.hata}>{raporHata} Tekrar denemek için dokunun.</Text></TouchableOpacity> : null}
            {!rapor && !raporHata ? <ActivityIndicator color={theme.colors.primary} /> : null}
            {rapor ? (
              <>
                {rapor.uyarilar.map((u) => <Text key={u} style={s.uyari}>{u}</Text>)}
                <View style={s.sayilar}>
                  <Sayi ad="Harcanan" deger={rapor.harcamalar.map((h) => para(h.harcama, h.paraBirimi)).join(' + ') || para(0)} />
                  {metaHazir ? <Sayi ad="Gören kişi" deger={sayi(rapor.kisi)} /> : null}
                  <Sayi ad="Tıklayan" deger={sayi(rapor.tiklama)} />
                  <Sayi ad="Yazan ya da arayan" deger={sayi(rapor.iletisim)} />
                </View>
                {rapor.harcamalar.length === 1 ? (
                  <HarcamaGrafik gunler={rapor.gunler} paraBirimi={rapor.harcamalar[0].paraBirimi} />
                ) : null}
                {rapor.oneriler?.map((o) => {
                  const k = rapor.kampanyalar.find((x) => x.id === o.kampanyaId && x.platform === o.platform);
                  return (
                    <View key={o.tur + o.kampanyaId} style={[s.kart, s.yorum]} testID={`reklam-oneri-${o.tur}`}>
                      <Text style={s.satirAd}>{o.baslik}</Text>
                      <Text style={s.metin}>{o.metin}</Text>
                      {o.tur === 'durdur' && k ? <TouchableOpacity style={s.ikincil} onPress={() => kampanyaDegistir(k, false)} disabled={!!mesgulKampanya} testID="reklam-oneri-uygula"><Text style={s.ikincilYazi}>Bu reklamı durdur</Text></TouchableOpacity> : null}
                      {o.tur === 'yenile' ? <TouchableOpacity style={s.ikincil} onPress={yeni}><Text style={s.ikincilYazi}>Yenisini hazırla</Text></TouchableOpacity> : null}
                    </View>
                  );
                })}
                {durum?.yapayZeka && rapor.kampanyalar.length ? (
                  yorum ? (
                    <View style={[s.kart, s.yorum]} testID="reklam-yorum"><Text style={s.satirAd}>Yapay zekâ diyor ki</Text><Text style={s.metin}>{yorum}</Text></View>
                  ) : (
                    <TouchableOpacity style={s.ikincil} onPress={yorumla} disabled={yorumluyor} testID="reklam-yorumla">
                      {yorumluyor ? <ActivityIndicator size="small" color={theme.colors.primary} /> : <Ionicons name="chatbubble-ellipses-outline" size={18} color={theme.colors.primary} />}
                      <Text style={s.ikincilYazi}>{yorumluyor ? 'Sonuçlara bakıyor…' : 'Reklamlarım nasıl gidiyor?'}</Text>
                    </TouchableOpacity>
                  )
                ) : null}
              </>
            ) : null}
          </View>
        ) : null}

        {rapor && bagliVar ? (
          <View style={s.bolum}>
            <Text style={s.bolumBaslik}>Reklamlarım</Text>
            {rapor.kampanyalar.length ? (
              <View style={s.kart}>
                {rapor.kampanyalar.map((k, i) => {
                  const d = DURUM[k.durum] || { ad: k.durum, renk: 'gri' as const };
                  const bitti = k.durum === 'bitti';
                  return (
                    <View key={k.platform + k.id} style={[s.kampanya, i > 0 && s.satirCizgi]} testID={`kampanya-${k.id}`}>
                      <View style={s.kampanyaUst}>
                        <Kucuk uri={k.gorsel} ikon={k.platform === 'google' ? 'logo-google' : 'logo-facebook'} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={s.satirAd} numberOfLines={2}>{k.ad}</Text>
                          <View style={s.rozetler}>
                            <Text style={[s.rozet, d.renk === 'green' && s.rozetYesil, d.renk === 'gold' && s.rozetSari, d.renk === 'red' && s.rozetKirmizi]}>{d.ad}</Text>
                            <Text style={s.kucuk}>{k.platform === 'google' ? 'Google' : 'Facebook / Instagram'}</Text>
                          </View>
                        </View>
                        {mesgulKampanya === k.platform + k.id ? <ActivityIndicator color={theme.colors.primary} /> : !bitti ? (
                          <Switch value={k.acik} onValueChange={(v) => (v ? setAc(k) : kampanyaDegistir(k, false))} disabled={!!mesgulKampanya}
                            trackColor={{ true: theme.colors.primary, false: theme.colors.lineDark }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as any)}
                            accessibilityLabel={`${k.ad} reklamını ${k.acik ? 'durdur' : 'aç'}`} testID={`kampanya-anahtar-${k.id}`} />
                        ) : null}
                      </View>
                      <View style={s.kampanyaSayilar}>
                        <KSayi ad="Harcanan" deger={para(k.harcama, k.paraBirimi)} />
                        <KSayi ad={k.platform === 'google' ? 'Görülme' : 'Gören kişi'} deger={sayi(k.platform === 'google' ? k.gosterim : k.kisi)} />
                        <KSayi ad="Tıklayan" deger={sayi(k.tiklama)} />
                        <KSayi ad="Yazan / arayan" deger={sayi(k.iletisim)} />
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : <Text style={s.metin}>Bu hesaplarda henüz reklam yok. İlk reklamınızı yukarıdaki düğmeyle hazırlayın.</Text>}
          </View>
        ) : null}

        {odeme}
        {bagliVar ? hesaplar : null}

        <View style={s.bolum}>
          <Text style={s.bolumBaslik}>Kendi yapay zekânız</Text>
          <TouchableOpacity style={[s.kart, s.satir]} onPress={() => router.push('/(tabs)/ai-baglanti' as any)} testID="reklam-asistan" accessibilityRole="button">
            <Ionicons name="sparkles-outline" size={22} color={theme.colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={s.satirAd}>{asistan?.connections.length ? `${Array.from(new Set(asistan.connections.map((x) => x.client_name || 'Asistan'))).join(', ')} bağlı` : 'Claude, ChatGPT, Grok ve diğerlerini bağlayın'}</Text>
              <Text style={s.kucuk}>Ona yazın: reklam fikri versin, sonuçları yorumlasın, taslak hazırlasın. Yayınlama hep sizde.</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={s.rakip} onPress={() => router.push('/(tabs)/rakip-reklamlar' as any)} testID="reklam-rakipler" accessibilityRole="button">
          <View style={{ flex: 1 }}>
            <Text style={s.satirAd}>Rakip reklamları</Text>
            <Text style={s.kucuk}>Beğendiğiniz rakip reklamlarını kaydedip izleyin</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
        </TouchableOpacity>
      </MotionScrollView>

      <HesapSec platform={secim} companyId={cid} secili={secim ? durum?.[secim] : undefined} onClose={() => setSecim(null)}
        onDone={() => { setSecim(null); showToast('Hesabınız hazır'); yukle(); }} />
      <SheetModal visible={!!ayir} onClose={() => setAyir(null)} title={ayir === 'google' ? 'Google Ads bağlantısı kesilsin mi?' : 'Facebook ve Instagram bağlantısı kesilsin mi?'}
        footer={<Onay evet="Bağlantıyı kes" tehlike bas={baglantiyiKes} vazgec={() => setAyir(null)} />}>
        <Text style={s.metin}>Yayındaki reklamlarınız durmaz, para harcamaya devam eder. Durdurmak istiyorsanız önce reklamları kapatın.</Text>
      </SheetModal>
      <SheetModal visible={!!ac} onClose={() => setAc(null)} title="Reklam yeniden açılsın mı?"
        footer={<Onay evet="Reklamı aç" bas={() => ac && kampanyaDegistir(ac, true)} vazgec={() => setAc(null)} />}>
        <Text style={s.metin}>“{ac?.ad}” yeniden yayınlanır ve hesabınızdan harcama yapmaya başlar{ac?.gunlukButce ? ` (günde yaklaşık ${para(ac.gunlukButce, ac.paraBirimi)})` : ''}.</Text>
      </SheetModal>
    </SafeAreaView>
  );
}

function Onay({ evet, bas, vazgec, tehlike }: { evet: string; bas: () => void; vazgec: () => void; tehlike?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <TouchableOpacity style={[s.onay, s.onayBos]} onPress={vazgec}><Text style={s.ikincilYazi}>Vazgeç</Text></TouchableOpacity>
      <TouchableOpacity style={[s.onay, { backgroundColor: tehlike ? '#DC2626' : '#4F46E5' }]} onPress={bas} testID="reklam-onay"><Text style={s.onayYazi}>{evet}</Text></TouchableOpacity>
    </View>
  );
}

function Adim({ no, ad, tamam }: { no: number; ad: string; tamam: boolean }) {
  return (
    <View style={s.adim}>
      <View style={[s.adimNo, tamam && { backgroundColor: theme.colors.greenSoft }]}>
        {tamam ? <Ionicons name="checkmark" size={17} color={theme.colors.greenText} /> : <Text style={s.adimNoYazi}>{no}</Text>}
      </View>
      <Text style={s.adimYazi}>{ad}</Text>
    </View>
  );
}

function Kucuk({ uri, ikon = 'image-outline' }: { uri?: string; ikon?: keyof typeof Ionicons.glyphMap }) {
  return uri ? <Image source={{ uri }} style={s.kucukGorsel} /> : <View style={[s.kucukGorsel, s.orta]}><Ionicons name={ikon} size={19} color={theme.colors.textMuted} /></View>;
}
const Sayi = ({ ad, deger }: { ad: string; deger: string }) => (
  <View style={s.sayi}><Text style={s.sayiAd}>{ad}</Text><Text style={s.sayiDeger} numberOfLines={1} adjustsFontSizeToFit>{deger}</Text></View>
);
const KSayi = ({ ad, deger }: { ad: string; deger: string }) => (
  <View style={s.kSayi}><Text style={s.kSayiDeger}>{deger}</Text><Text style={s.kucuk}>{ad}</Text></View>
);

// Tek dokunuş: platformun kendi giriş sayfası açılır, izin verilince buraya dönülür.
function BaglanKart({ platform, acik, bekliyor, mesgul, bagla }: {
  platform: Platform_; acik: boolean; bekliyor: boolean; mesgul: boolean; bagla: () => void;
}) {
  const meta = platform === 'meta';
  const kanallar: Kanal[] = meta ? ['facebook', 'instagram'] : ['google'];
  return (
    <View style={s.baglanKart} testID={`reklam-baglan-${platform}`}>
      <View style={s.baglanUst}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {kanallar.map((k) => <View key={k} style={[s.kanalIkon, { backgroundColor: KANAL[k].renk }]}><Ionicons name={KANAL[k].ikon} size={20} color="#fff" /></View>)}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.satirAd}>{meta ? 'Facebook ve Instagram' : 'Google Ads'}</Text>
          <Text style={s.kucuk}>{!acik ? 'Yakında açılacak' : meta ? 'Tek girişle ikisi birden bağlanır' : 'Google’da arayanlara reklam verin'}</Text>
        </View>
      </View>
      {acik ? (
        <TouchableOpacity style={[s.baglanDugme, { backgroundColor: meta ? '#0866FF' : '#1A73E8' }, mesgul && !bekliyor && { opacity: 0.5 }]} onPress={bagla} disabled={mesgul}
          accessibilityRole="button" accessibilityState={{ busy: bekliyor, disabled: mesgul }} testID={`reklam-bagla-${platform}`}>
          {bekliyor ? <ActivityIndicator color="#fff" /> : <Ionicons name={meta ? 'logo-facebook' : 'logo-google'} size={20} color="#fff" />}
          <Text style={s.baglanYazi}>{bekliyor ? 'Giriş sayfası açılıyor…' : meta ? 'Facebook ile bağlan' : 'Google ile bağlan'}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function HesapSatir({ kanal, h, ad, eksik, mesgul, bagla, sec, kes }: {
  kanal: Kanal; h: HesapDurum; ad?: string; eksik?: string; mesgul: boolean; bagla: () => void; sec: () => void; kes?: () => void;
}) {
  const k = KANAL[kanal];
  const sureDoldu = h.bagli && h.status !== 'active';
  const alt = !h.acik ? 'Yakında açılacak' : !h.bagli ? (kanal === 'instagram' ? 'Facebook girişiyle birlikte bağlanır' : 'Bağlı değil')
    : sureDoldu ? (h.uyari || 'Bağlantının süresi doldu') : eksik || ad || 'Bağlı';
  const tamam = h.bagli && !sureDoldu && !eksik;
  return (
    <View style={s.hesap} testID={`reklam-hesap-${kanal}`}>
      <View style={[s.kanalIkon, { backgroundColor: k.renk }]}><Ionicons name={k.ikon} size={20} color="#fff" /></View>
      <View style={{ flex: 1 }}>
        <Text style={s.satirAd}>{kanal === 'google' ? 'Google Ads' : k.ad}</Text>
        <View style={s.hesapAlt}>
          {tamam ? <Ionicons name="checkmark-circle" size={14} color={theme.colors.greenText} /> : null}
          <Text style={[s.kucuk, { flexShrink: 1 }, sureDoldu && { color: theme.colors.redText }]}>{alt}</Text>
        </View>
      </View>
      {!h.acik ? null : !h.bagli || sureDoldu ? (
        <TouchableOpacity style={[s.bagla, mesgul && { opacity: 0.5 }]} onPress={bagla} disabled={mesgul} accessibilityRole="button" testID={`reklam-bagla-${kanal}`} accessibilityLabel={`${k.ad} hesabını bağla`}>
          <Text style={s.baglaYazi}>{sureDoldu ? 'Yenile' : 'Bağla'}</Text>
        </TouchableOpacity>
      ) : (
        <View style={s.hesapDugmeler}>
          <TouchableOpacity onPress={sec} style={s.metinDugme} testID={`reklam-degistir-${kanal}`}><Text style={s.link}>{tamam ? 'Değiştir' : 'Seç'}</Text></TouchableOpacity>
          {kes ? <TouchableOpacity onPress={kes} style={s.metinDugme} testID={`reklam-kes-${kanal}`}><Text style={s.kes}>Kes</Text></TouchableOpacity> : null}
        </View>
      )}
    </View>
  );
}

function OdemeSatir({ ad, h }: { ad: string; h: HesapDurum }) {
  const o = h.odeme;
  const sorun = o?.sorun || (o && !o.hazir ? 'Kart eklenmemiş. Reklamın çıkması için kart ekleyin.' : '');
  return (
    <View style={s.hesap}>
      <View style={{ flex: 1 }}>
        <Text style={s.satirAd}>{ad}</Text>
        <Text style={[s.kucuk, !!sorun && { color: theme.colors.redText }]}>
          {sorun || [o?.kart || 'Ödeme yöntemi hazır', o?.borc ? `ödenecek ${para(o.borc, h.paraBirimi)}` : ''].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {h.odemeUrl ? (
        <TouchableOpacity style={[s.bagla, !sorun && s.baglaBos]} onPress={() => sayfaAc(h.odemeUrl)} accessibilityRole="link" testID={`reklam-odeme-${ad}`}>
          <Text style={[s.baglaYazi, !sorun && { color: theme.colors.primary }]}>{sorun ? 'Kart ekle' : 'Ödeme yap'}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6 },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: theme.colors.text },
  giris: { backgroundColor: '#3730A3', borderRadius: 20, padding: 22, gap: 10 },
  girisBaslik: { color: '#fff', fontSize: 25, lineHeight: 31, fontWeight: '800', letterSpacing: -0.4 },
  girisMetin: { color: '#E0E7FF', fontSize: 15, lineHeight: 22, maxWidth: 520 },
  anaDugme: { marginTop: 8, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 20, minHeight: 52 },
  anaDugmeYazi: { color: '#3730A3', fontSize: 16.5, fontWeight: '800' },
  adimlar: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  adim: { flexDirection: 'row', alignItems: 'center', gap: 10, flexGrow: 1, flexBasis: 200 },
  adimNo: { width: 30, height: 30, borderRadius: 15, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  adimNoYazi: { fontSize: 14, fontWeight: '800', color: theme.colors.primary },
  adimYazi: { fontSize: 14.5, fontWeight: '600', color: theme.colors.text },
  bolum: { gap: 10 },
  bolumUst: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },
  bolumBaslik: { fontSize: 18, fontWeight: '800', color: theme.colors.text },
  kart: { backgroundColor: theme.colors.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.line, paddingHorizontal: 16, paddingVertical: 4 },
  baglanKart: { backgroundColor: theme.colors.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.line, padding: 16, gap: 14 },
  baglanUst: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  baglanDugme: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 52, borderRadius: 14, paddingHorizontal: 18 },
  baglanYazi: { color: '#fff', fontSize: 16, fontWeight: '800' },
  cizgi: { height: 1, backgroundColor: theme.colors.line },
  hesap: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 64 },
  hesapAlt: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  hesapDugmeler: { flexDirection: 'row', alignItems: 'center' },
  metinDugme: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  kanalIkon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  bagla: { backgroundColor: '#4F46E5', borderRadius: 11, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: '#4F46E5' },
  baglaBos: { backgroundColor: 'transparent', borderColor: theme.colors.primaryBorder },
  baglaYazi: { color: '#fff', fontSize: 14.5, fontWeight: '800' },
  link: { fontSize: 14, fontWeight: '700', color: theme.colors.primary },
  kes: { fontSize: 14, fontWeight: '700', color: theme.colors.redText },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  satirCizgi: { borderTopWidth: 1, borderTopColor: theme.colors.line },
  satirAd: { fontSize: 15, fontWeight: '700', color: theme.colors.text },
  kucuk: { fontSize: 13, lineHeight: 18, color: theme.colors.textMuted },
  metin: { fontSize: 15, lineHeight: 22, color: theme.colors.textSoft },
  hata: { fontSize: 14, lineHeight: 20, color: theme.colors.redText, paddingVertical: 12 },
  uyari: { fontSize: 14, lineHeight: 20, color: theme.colors.goldText, backgroundColor: theme.colors.goldSoft, borderRadius: 12, padding: 12, overflow: 'hidden' },
  kucukGorsel: { width: 46, height: 46, borderRadius: 10, backgroundColor: theme.colors.surfaceSoft },
  orta: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.line },
  secenekler: { flexDirection: 'row', backgroundColor: theme.colors.surfaceSoft, borderRadius: 11, padding: 3, borderWidth: 1, borderColor: theme.colors.line },
  secenek: { minHeight: 38, paddingHorizontal: 13, justifyContent: 'center', borderRadius: 8 },
  secenekAktif: { backgroundColor: theme.colors.primarySoft },
  secenekYazi: { fontSize: 13.5, fontWeight: '600', color: theme.colors.textMuted },
  secenekYaziAktif: { color: theme.colors.primary, fontWeight: '800' },
  sayilar: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sayi: { flexGrow: 1, flexBasis: 150, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 14, padding: 14, gap: 4 },
  sayiAd: { fontSize: 13.5, color: theme.colors.textMuted },
  sayiDeger: { fontSize: 23, fontWeight: '800', color: theme.colors.text },
  yorum: { paddingVertical: 14, gap: 6 },
  ikincil: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: theme.colors.primaryBorder },
  ikincilYazi: { fontSize: 15, fontWeight: '700', color: theme.colors.primary },
  kampanya: { paddingVertical: 14, gap: 12 },
  kampanyaUst: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rozetler: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  rozet: { fontSize: 12.5, fontWeight: '700', color: theme.colors.textSoft, backgroundColor: theme.colors.surfaceSoft, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden' },
  rozetYesil: { color: theme.colors.greenText, backgroundColor: theme.colors.greenSoft },
  rozetSari: { color: theme.colors.goldText, backgroundColor: theme.colors.goldSoft },
  rozetKirmizi: { color: theme.colors.redText, backgroundColor: theme.colors.redSoft },
  kampanyaSayilar: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  kSayi: { flexGrow: 1, flexBasis: 110 },
  kSayiDeger: { fontSize: 15.5, fontWeight: '700', color: theme.colors.text },
  rakip: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: 1, borderTopColor: theme.colors.line },
  onay: { flex: 1, minHeight: 50, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  onayBos: { borderWidth: 1, borderColor: theme.colors.line },
  onayYazi: { color: '#fff', fontSize: 15.5, fontWeight: '800' },
}));
