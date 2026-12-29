import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { useApp } from '@/src/state/AppContext';
import { useAuth } from '@/src/state/AuthContext';
import TopHeader from '@/src/components/TopHeader';
import ModulKilit from '@/src/components/ModulKilit';
import { api, HizliKayitSonuc, KasaEntryT, KasaSettingsT, RatesT, TedarikciHareketT, TedarikciT } from '@/src/lib/api';
import KasaAnaliz from '@/src/components/kasa/KasaAnaliz';
import KasaRecurring from '@/src/components/kasa/KasaRecurring';
import KasaRaporlar from '@/src/components/kasa/KasaRaporlar';
import HizliKayit, { RehberKisi, Taslak, yeniIstekId } from '@/src/components/kasa/HizliKayit';
import KisiDetay from '@/src/components/kasa/KisiDetay';
import SesBalon from '@/src/components/kasa/SesBalon';
import { Cip, para, paralar, SilDugme, trGun } from '@/src/components/kasa/ortak';
import { soyle, sus } from '@/src/components/kasa/ses';
import { accountBalances, entryTRY, inRange, sumTRY } from '@/src/lib/finance';
import { convertToTRY } from '@/src/lib/tahsilat-utils';
import { adNorm, Bakiye, bugunIso, Hareket, Kisi, kisileriHesapla, toplamlar } from '@/src/lib/kasa/cari';
import { komutCoz, Soru } from '@/src/lib/kasa/komut';
import { openWhatsAppChat } from '@/src/lib/whatsapp';
import { fill, statusLabel, useLanguage } from '@/src/lib/i18n';
import { hashColor, MotionInput, MotionScrollView, readableOn, ScreenHero, themedStyles } from '@/src/components/motion';
import { tx } from '@/src/lib/metin';

const GELIR_KATEGORILER = ['Satış', 'Hizmet', 'Servis Geliri'];
const GIDER_KATEGORILER = ['Malzeme', 'Kira', 'Maaş', 'Fatura', 'Vergi', 'Ulaşım'];
const SAYFA = 25;
type Arac = '' | 'tekrarlayan' | 'analiz' | 'raporlar';
type Suzgec = 'hepsi' | 'alacak' | 'verecek' | 'geciken';

/** TL karşılığı; kuru bilinmeyen para birimi varsa eksik işaretlenir. */
function tl(l: Bakiye[], rates: RatesT | null) {
  let toplam = 0, eksik = false;
  l.forEach((b) => { const v = convertToTRY(b.tutar, b.paraBirimi, rates); if (v == null) eksik = true; else toplam += v; });
  return { toplam, eksik };
}

// Kasa & Cari: üstte Kasa ya da Alacak – Verecek seçilir. Elle giriş formu her
// iki bölümde de açık durur; sesle giriş köşedeki ayrı baloncuktadır.
export default function KasaScreen() {
  const { t, lang } = useLanguage();
  const { kasa, tahsilat, customers, quotes, activeCompany, showToast, reloadKasa, reloadTahsilat } = useApp();
  const { user: me } = useAuth();
  // Kısıtlı personel firmanın borçlarını ve kasa toplamını görmez; yalnız
  // kendi kayıtları ve kendi müşterileri (sunucu da böyle döndürür).
  const kisitli = !!me?.is_staff && me?.staff_role !== 'admin';
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const genis = width >= 1120;
  const params = useLocalSearchParams<{ bolum?: string; yontem?: string; tur?: string }>();
  const companyId = activeCompany?.id || '';

  const [bolum, setBolum] = useState<'kasa' | 'cari'>('kasa');
  const [arac, setArac] = useState<Arac>('');
  const [taslak, setTaslak] = useState<Taslak | null>(null);
  const [acikKisi, setAcikKisi] = useState('');
  const [tedler, setTedler] = useState<TedarikciT[]>([]);
  const [tedHareket, setTedHareket] = useState<TedarikciHareketT[]>([]);
  const [tedHata, setTedHata] = useState(false);
  const [settings, setSettings] = useState<KasaSettingsT | null>(null);
  const [rates, setRates] = useState<RatesT | null>(null);
  const [son, setSon] = useState<{ r: HizliKayitSonuc; ozet: string } | null>(null);
  const [cevap, setCevap] = useState('');
  // Sayfada açık duran elle giriş formunun taslağı; kayıttan sonra yenilenir.
  const [elle, setElle] = useState<Taslak>(() => ({ istekId: yeniIstekId() }));

  const [yontemF, setYontemF] = useState('');
  const [hesapF, setHesapF] = useState('');
  const [kasaQ, setKasaQ] = useState('');
  const [kasaN, setKasaN] = useState(SAYFA);
  const [suzgec, setSuzgec] = useState<Suzgec>('hepsi');
  const [kisiQ, setKisiQ] = useState('');
  const [kisiN, setKisiN] = useState(SAYFA);

  const tedYukle = useCallback(async () => {
    if (!companyId || kisitli) { setTedler([]); setTedHareket([]); return; }
    try {
      const [a, b] = await Promise.all([api.listTedarikciler(companyId), api.listTedarikciHareket(companyId)]);
      setTedler(a); setTedHareket(b); setTedHata(false);
    } catch { setTedHata(true); }
  }, [companyId, kisitli]);
  const yenile = useCallback(() => Promise.all([reloadKasa(), reloadTahsilat(), tedYukle()]), [reloadKasa, reloadTahsilat, tedYukle]);

  // Onaylanan teklif, başka cihaz ya da personel kayıt eklemiş olabilir.
  useFocusEffect(useCallback(() => { yenile().catch(() => {}); return sus; }, [yenile]));
  useEffect(() => {
    let canli = true;
    const al = () => api.rates().then((r) => { if (canli) setRates(r); }).catch(() => {});
    al();
    const id = setInterval(al, 60000);
    return () => { canli = false; clearInterval(id); };
  }, []);
  useEffect(() => {
    // Firma değişince önceki firmanın verisi bir an bile görünmesin.
    setTedler([]); setTedHareket([]); setSettings(null); setSon(null); setCevap(''); setTaslak(null); setAcikKisi(''); setElle({ istekId: yeniIstekId() });
    if (!companyId) return;
    let canli = true;
    api.getKasaSettings(companyId).then((x) => { if (canli) setSettings(x); }).catch(() => {});
    return () => { canli = false; };
  }, [companyId]);

  const ac = useCallback((x: Partial<Taslak>) => { sus(); setCevap(''); setTaslak({ ...x, istekId: yeniIstekId() }); }, []);

  useEffect(() => { if (params.bolum === 'cari' || params.bolum === 'kasa') setBolum(params.bolum); }, [params.bolum]);
  useEffect(() => { setYontemF(params.yontem || ''); }, [params.yontem]);
  useEffect(() => { if (params.tur === 'gider') { setBolum('kasa'); setElle({ istekId: yeniIstekId(), islem: 'verdim' }); } }, [params.tur]);

  const gelirKat = useMemo(() => [...new Set([...GELIR_KATEGORILER, ...(settings?.gelirKategorileri || []), 'Diğer Gelir'])], [settings]);
  const giderKat = useMemo(() => [...new Set([...GIDER_KATEGORILER, ...(settings?.giderKategorileri || []), 'Diğer Gider'])], [settings]);
  const hesaplar = useMemo(() => (settings?.hesaplar?.length ? settings.hesaplar : ['Ana Kasa']), [settings]);
  const adEkle = async (tur: 'gelir' | 'gider' | 'hesap', ad: string) => {
    const m = settings || { companyId, gelirKategorileri: [], giderKategorileri: [], hesaplar: ['Ana Kasa'] };
    const alan = tur === 'gelir' ? 'gelirKategorileri' : tur === 'gider' ? 'giderKategorileri' : 'hesaplar';
    try { setSettings(await api.putKasaSettings({ ...m, [alan]: [...new Set([...m[alan], ad])] })); } catch (e: any) { showToast(t('kc.hata') + (e?.message || '')); }
  };

  // ---- hesaplar ----
  const bugun = bugunIso();
  const kisiler = useMemo(() => kisileriHesapla(tahsilat, tedler, tedHareket, kasa, bugun), [tahsilat, tedler, tedHareket, kasa, bugun]);
  const rehber = useMemo<RehberKisi[]>(() => {
    const l: RehberKisi[] = kisiler.map((k) => ({ key: k.key, ad: k.ad, telefon: k.telefon, customerId: k.customerId, tedarikciId: k.tedarikciId, tedarikci: !!k.tedarikciId, yetkili: customers.find((c) => c.id === k.customerId)?.yetkili || '' }));
    const idler = new Set(kisiler.map((k) => k.customerId).filter(Boolean));
    const adlar = new Set(kisiler.filter((k) => !k.customerId).map((k) => adNorm(k.ad)));
    customers.forEach((c) => { if (c.firma && !idler.has(c.id) && !adlar.has(adNorm(c.firma))) l.push({ key: `mus:${c.id}`, ad: c.firma, telefon: c.telefon || '', customerId: c.id, tedarikciId: '', tedarikci: false, yetkili: c.yetkili || '' }); });
    return l;
  }, [kisiler, customers]);
  const top = useMemo(() => toplamlar(kisiler), [kisiler]);
  const alacakTL = tl(top.alacak, rates), verecekTL = tl(top.verecek, rates);
  const hesapBak = useMemo(() => accountBalances(kasa, rates, hesaplar), [kasa, rates, hesaplar]);
  const kasada = hesapBak.reduce((a, b) => a + b.bakiye, 0);
  const kasaEksik = useMemo(() => kasa.some((k) => entryTRY(k, rates) == null), [kasa, rates]);
  const gunT = useMemo(() => sumTRY(kasa.filter((k) => k.tarih === bugun), rates), [kasa, rates, bugun]);
  const ayT = useMemo(() => sumTRY(kasa.filter((k) => inRange(k.tarih, `${bugun.slice(0, 7)}-01`, `${bugun.slice(0, 7)}-31`)), rates), [kasa, rates, bugun]);

  const kasaListe = useMemo(() => {
    const q = adNorm(kasaQ);
    return kasa
      .filter((k) => (!hesapF || (k.hesap || 'Ana Kasa') === hesapF) && (!yontemF || (k.yontem === yontemF && k.tur === 'gelir')) && (!q || adNorm(`${k.kategori} ${k.musteriAdi || ''} ${k.notlar || ''}`).includes(q)))
      .sort((a, b) => (b.tarih || '').localeCompare(a.tarih || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [kasa, kasaQ, hesapF, yontemF]);
  const kisiListe = useMemo(() => {
    const q = adNorm(kisiQ);
    const buyuk = (k: Kisi) => Math.abs(tl(k.bakiyeler, rates).toplam) || Math.max(0, ...k.bakiyeler.map((b) => Math.abs(b.tutar)));
    return kisiler
      .filter((k) => (q ? adNorm(`${k.ad} ${k.telefon}`).includes(q) : suzgec === 'hepsi' || k.bakiyeler.length > 0)
        && (suzgec === 'hepsi' || (suzgec === 'geciken' ? k.geciken.length > 0 : k.bakiyeler.some((b) => (suzgec === 'alacak' ? b.tutar > 0 : b.tutar < 0)))))
      .sort((a, b) => Number(b.geciken.length > 0) - Number(a.geciken.length > 0) || buyuk(b) - buyuk(a));
  }, [kisiler, kisiQ, suzgec, rates]);
  const gecikenSayi = useMemo(() => kisiler.filter((k) => k.geciken.length).length, [kisiler]);

  // ---- işlemler ----
  const kaydedildi = (r: HizliKayitSonuc, ozet: string) => {
    setTaslak(null); setSon({ r, ozet });
    if (r.defter !== 'kasa' && !r.kasaId) setBolum('cari');
    yenile().catch((e: any) => showToast(t('kc.hata') + (e?.message || '')));
  };
  // Elle giriş: form boşalır, seçili işlem ve bölüm değişmez.
  const elleBitti = (r: HizliKayitSonuc, ozet: string, islem: Taslak['islem']) => {
    setElle({ istekId: yeniIstekId(), islem }); setSon({ r, ozet });
    yenile().catch((e: any) => showToast(t('kc.hata') + (e?.message || '')));
  };
  const kayitSil = async (defter: HizliKayitSonuc['defter'], id: string) => {
    if (defter === 'kasa') await api.deleteKasaEntry(id);
    else if (defter === 'tahsilat') await api.deleteTahsilatEntry(id);
    else await api.deleteTedarikciHareket(id);
    setSon((x) => (x && (x.r.id === id || x.r.kasaId === id) ? null : x));
    await yenile();
  };
  const sil = async (defter: HizliKayitSonuc['defter'], id: string, ok = t('kc.silindi')) => {
    try { await kayitSil(defter, id); showToast(ok); } catch (e: any) { showToast(t('kc.hata') + (e?.message || '')); }
  };
  const geriAl = () => { if (son && !kisitli) sil(son.r.defter, son.r.id, t('kc.geriAlindi')); else showToast(t('kc.geriYok')); };
  const hatirlat = (k: Kisi) => {
    const borc = k.bakiyeler.filter((b) => b.tutar > 0);
    if (!borc.length) { showToast(`${k.ad}: ${t('kc.kapali')}`); return; }
    if (!k.telefon) showToast(t('kc.telYok'));
    openWhatsAppChat(k.telefon, fill(t('kc.waMesaj'), { ad: k.ad, firma: activeCompany?.sirketAdi || '', t: paralar(borc) }));
  };

  // ---- ses / yazı ----
  const cevapla = (x: Soru): string => {
    if (x.soru === 'kisi') {
      const k = kisiler.find((a) => a.key === x.kisiKey);
      if (!x.kisiKey) return 'Aynı adda birden çok kişi var. Adını tam söyler misin?';
      if (!k?.bakiyeler.length) return `${x.kisi} ile hesabın kapalı.`;
      return `${k.ad}: ${k.bakiyeler.map((b) => `${para(b.tutar, b.paraBirimi)} ${b.tutar > 0 ? 'sana borçlu' : 'alacaklı, sen borçlusun'}`).join(', ')}${k.geciken.length ? `. Geciken ${paralar(k.geciken)}` : ''}.`;
    }
    if (x.soru === 'alacak' || x.soru === 'verecek') {
      setBolum('cari'); setSuzgec(x.soru); setKisiQ('');
      const l = x.soru === 'alacak' ? top.alacak : top.verecek;
      const n = kisiler.filter((k) => k.bakiyeler.some((b) => (x.soru === 'alacak' ? b.tutar > 0 : b.tutar < 0))).length;
      return l.length ? `${x.soru === 'alacak' ? 'Alacağın' : 'Vereceğin'} ${paralar(l)}, ${n} kişi.` : x.soru === 'alacak' ? 'Kimse sana borçlu değil.' : 'Kimseye borcun yok.';
    }
    if (x.soru === 'geciken') {
      setBolum('cari'); setSuzgec('geciken'); setKisiQ('');
      const l = kisiler.filter((k) => k.geciken.length);
      return l.length ? `Geciken ${l.length} kişi: ${l.slice(0, 3).map((k) => `${k.ad} ${paralar(k.geciken)}`).join(', ')}.` : 'Geciken ödeme yok.';
    }
    setBolum('kasa');
    if (x.soru === 'bugun') return `Bugün ${para(gunT.gelir)} girdi, ${para(gunT.gider)} çıktı.`;
    if (x.soru === 'ay' || kisitli) return `Bu ay ${para(ayT.gelir)} girdi, ${para(ayT.gider)} çıktı.`;
    return `Kasada ${kasada < 0 ? 'eksi ' : ''}${para(Math.round(kasada))} var.`;
  };
  const isle = (m: string, sesli: boolean): boolean | 'kapat' => {
    const r = komutCoz(m, rehber, { gelirKategorileri: gelirKat, giderKategorileri: giderKat });
    setCevap('');
    if (r.tip === 'kayit') {
      // Borç yazmak yöneticiye açık; personelde verecek sözü harcama olarak sorulur.
      ac({ ...r, islem: kisitli && r.islem === 'verecek' ? 'verdim' : r.islem, onay: true });
      return 'kapat';
    }
    if (r.tip === 'soru') { const c = cevapla(r); setCevap(c); if (sesli) soyle(c.replace(/₺([\d.,]*\d)/g, '$1 lira').replace(/\$([\d.,]*\d)/g, '$1 dolar').replace(/€([\d.,]*\d)/g, '$1 euro')); return true; }
    if (r.tip === 'emir' && r.emir === 'geriAl') { geriAl(); return true; }
    if (r.tip === 'emir' && r.emir === 'hatirlat') {
      const k = kisiler.find((a) => a.key === r.kisiKey);
      if (k) { setAcikKisi(k.key); return 'kapat'; }
    }
    setCevap(t('kc.anlasilmadi'));
    return false;
  };

  if (!activeCompany) {
    return (
      <SafeAreaView style={s.kap} edges={['top']}>
        <TopHeader title={t('kc.baslik')} />
        <View style={s.bos}><Text style={s.bosYazi}>{t('kasa.s010')}</Text></View>
      </SafeAreaView>
    );
  }

  const tam = (n: number) => `${n < -0.5 ? '-' : ''}${para(Math.round(n))}`;
  const doviz = (l: Bakiye[]) => (l.some((b) => b.paraBirimi !== 'TRY') ? l.filter((b) => b.paraBirimi !== 'TRY').map((b) => para(b.tutar, b.paraBirimi)).join(' · ') : null);
  const kisi = acikKisi ? kisiler.find((k) => k.key === acikKisi) : undefined;

  const kasaIslemi = elle.islem === 'aldim' || elle.islem === 'verdim';
  const form = (
    <HizliKayit key={`${bolum}-${elle.istekId}`} bolum={bolum} taslak={{ istekId: `${elle.istekId}-${bolum}`, islem: elle.islem && kasaIslemi === (bolum === 'kasa') ? elle.islem : bolum === 'kasa' ? 'aldim' : 'alacak' }}
      companyId={activeCompany.id} rehber={rehber} kisiler={kisiler} rates={rates} gelirKategorileri={gelirKat} giderKategorileri={giderKat} hesaplar={hesaplar} kisitli={kisitli}
      onKapat={(belirsiz) => { setElle({ istekId: yeniIstekId(), islem: elle.islem }); if (belirsiz) yenile().catch(() => {}); }} onKaydedildi={elleBitti} onAdEkle={adEkle} mesaj={showToast} />
  );
  const arama = (v: string, set: (x: string) => void, yer: string, id: string) => (
    <View style={s.ara}><Ionicons name="search" size={16} color={theme.colors.textMuted} /><MotionInput style={s.araGirdi} value={v} onChangeText={set} placeholder={yer} placeholderTextColor="#94a3b8" accessibilityLabel={yer} testID={id} /></View>
  );
  const ikili = (ad: string, x: { gelir: number; gider: number }) => (
    <View style={s.ozet}><Text style={s.ozetAd}>{ad}</Text><Text style={[s.ozetTutar, { color: theme.colors.greenText }]} numberOfLines={1}>+{para(Math.round(x.gelir))}</Text><Text style={[s.ozetTutar, { color: theme.colors.redText }]} numberOfLines={1}>−{para(Math.round(x.gider))}</Text></View>
  );
  const kasaSatir = (k: KasaEntryT) => {
    const g = k.tur === 'gelir';
    const bag = k.tahsilatId || k.tedarikciHareketId;
    return (
      <View key={k.id} style={s.satir} testID={`kasa-tx-${k.id}`}>
        <View style={[s.nokta, { backgroundColor: g ? theme.colors.greenSoft : theme.colors.redSoft }]}><Ionicons name={g ? 'arrow-down' : 'arrow-up'} size={15} color={g ? theme.colors.greenText : theme.colors.redText} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.satirAd} numberOfLines={1}>{bag && k.musteriAdi ? k.musteriAdi : [statusLabel(lang, k.kategori), k.musteriAdi].filter(Boolean).join(' · ')}</Text>
          <Text style={s.satirAlt} numberOfLines={1}>
            {[k.recurringId ? '↻' : '', statusLabel(lang, k.yontem), hesaplar.length > 1 ? statusLabel(lang, k.hesap || 'Ana Kasa') : '', k.kdvOrani ? `${t('kasaX.vat')} %${k.kdvOrani}` : '', k.notlar].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Text style={[s.satirTutar, { color: g ? theme.colors.greenText : theme.colors.redText }]}>{g ? '+' : '−'}{para(k.tutar, k.paraBirimi)}</Text>
        {!kisitli ? <SilDugme onSil={() => sil('kasa', k.id)} testID={`kasa-delete-${k.id}`} /> : null}
      </View>
    );
  };

  const kasaBolumu = (
    <View style={s.sutun} testID="bolum-kasa">
      <Text style={s.bolumAd}>{t('kc.kasaListe')}</Text>
      <View style={s.kart}>
        {ikili(t('kc.bugunOzet'), gunT)}
        {ikili(t('kc.ayOzet'), ayT)}
        {!kisitli && hesapBak.length > 1 ? (
          <View style={[s.cipler, { marginTop: 8 }]}>{hesapBak.map((h) => <Cip key={h.hesap} ad={`${statusLabel(lang, h.hesap)} ${tam(h.bakiye)}`} secili={hesapF === h.hesap} onPress={() => setHesapF(hesapF === h.hesap ? '' : h.hesap)} testID={`kasa-filter-${h.hesap}`} />)}</View>
        ) : null}
        {kasaEksik ? <Text style={s.satirAlt}>{t('kc.kurEksik')}</Text> : null}
      </View>
      {yontemF ? <View style={s.cipler}><Cip ad={`${statusLabel(lang, yontemF)}  ✕`} secili onPress={() => setYontemF('')} testID="kasa-yontem-kaldir" /></View> : null}
      {kasa.length > 5 ? arama(kasaQ, setKasaQ, t('kc.hareketAra'), 'kasa-search-input') : null}
      {kasaListe.length ? (
        <View style={s.kart}>
          {kasaListe.slice(0, kasaN).map((k, i, l) => (
            <View key={k.id}>
              {i === 0 || l[i - 1].tarih !== k.tarih ? <Text style={[s.gun, i === 0 && { marginTop: 0 }]}>{k.tarih === bugun ? t('kc.bugun') : trGun(k.tarih)}</Text> : null}
              {kasaSatir(k)}
            </View>
          ))}
          {kasaListe.length > kasaN ? <TouchableOpacity style={s.daha} onPress={() => setKasaN(kasaN + SAYFA * 2)}><Text style={s.dahaYazi}>{t('kc.dahaFazla')}</Text></TouchableOpacity> : null}
        </View>
      ) : <Text style={s.yok}>{t('kc.hareketBos')}</Text>}
      {!kisitli ? (
        <View style={s.cipler}>
          <Cip ad={t('kasaX.tabTekrar')} onPress={() => setArac('tekrarlayan')} testID="kasa-tab-tekrarlayan" />
          <Cip ad={t('kasaX.tabAnaliz')} onPress={() => setArac('analiz')} testID="kasa-tab-analiz" />
          <Cip ad={t('kasaX.tabRapor')} onPress={() => setArac('raporlar')} testID="kasa-tab-raporlar" />
        </View>
      ) : null}
    </View>
  );

  const cariBolumu = (
    <View style={s.sutun} testID="bolum-cari">
      <Text style={s.bolumAd}>{t('kc.cariListe')}</Text>
      {tedHata ? <View style={s.uyari}><Text style={s.uyariYazi}>{t('kc.tedHata')}</Text><Cip ad={t('kc.tekrarDene')} onPress={tedYukle} /></View> : null}
      <View style={s.cipler}>
        <Cip ad={t('kc.hepsi')} secili={suzgec === 'hepsi'} onPress={() => setSuzgec('hepsi')} testID="cari-hepsi" />
        <Cip ad={t('kc.alacaklar')} secili={suzgec === 'alacak'} onPress={() => setSuzgec('alacak')} testID="cari-alacak" />
        {kisitli ? null : <Cip ad={t('kc.verecekler')} secili={suzgec === 'verecek'} onPress={() => setSuzgec('verecek')} testID="cari-verecek" />}
        <Cip ad={`${t('kc.gecikenler')}${gecikenSayi ? ` ${gecikenSayi}` : ''}`} secili={suzgec === 'geciken'} onPress={() => setSuzgec('geciken')} testID="cari-geciken" />
      </View>
      {kisiler.length > 5 ? arama(kisiQ, setKisiQ, t('kc.kisiAra'), 'cari-ara') : null}
      {kisiListe.length ? (
        <View style={s.kart}>
          {kisiListe.slice(0, kisiN).map((k, i) => (
            <TouchableOpacity key={k.key} style={[s.satir, i === 0 && { borderTopWidth: 0 }]} onPress={() => setAcikKisi(k.key)} accessibilityRole="button" testID={`kisi-row-${k.key}`}>
              <View style={[s.avatar, { backgroundColor: hashColor(k.ad) }]}><Text style={{ fontWeight: '800', color: readableOn(hashColor(k.ad)) }}>{k.ad.charAt(0).toLocaleUpperCase('tr-TR')}</Text></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.satirAd} numberOfLines={1}>{k.ad}</Text>
                <Text style={[s.satirAlt, k.geciken.length > 0 && { color: theme.colors.goldText, fontWeight: '700' }]} numberOfLines={1}>
                  {k.geciken.length ? fill(t('kc.gecikti'), { t: paralar(k.geciken) }) : k.sonrakiVade ? fill(t('kc.vadeli'), { d: trGun(k.sonrakiVade) }) : trGun(k.sonTarih)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                {k.bakiyeler.length ? k.bakiyeler.map((b) => (
                  <View key={b.paraBirimi} style={{ alignItems: 'flex-end' }}>
                    <Text style={[s.satirTutar, { color: b.tutar > 0 ? theme.colors.greenText : theme.colors.redText }]}>{para(b.tutar, b.paraBirimi)}</Text>
                    <Text style={s.mini}>{b.tutar > 0 ? t('kc.sanaBorclu') : t('kc.senBorclu')}</Text>
                  </View>
                )) : <Text style={s.mini}>{t('kc.kapali')}</Text>}
              </View>
            </TouchableOpacity>
          ))}
          {kisiListe.length > kisiN ? <TouchableOpacity style={s.daha} onPress={() => setKisiN(kisiN + SAYFA * 2)}><Text style={s.dahaYazi}>{t('kc.dahaFazla')}</Text></TouchableOpacity> : null}
        </View>
      ) : <Text style={s.yok}>{t('kc.kisiBos')}</Text>}
    </View>
  );

  return (
    <SafeAreaView style={s.kap} edges={['top']}>
      <TopHeader title={t('kc.baslik')} />
      <ModulKilit modul="kasa" />
      <View style={s.secim}>
        <View style={s.sekmeler} accessibilityRole="tablist">
          {(['kasa', 'cari'] as const).map((b) => {
            const on = bolum === b;
            return (
              <TouchableOpacity key={b} style={[s.sekme, on && { backgroundColor: theme.colors.primary }]} onPress={() => { setBolum(b); setArac(''); }} accessibilityRole="tab" accessibilityState={{ selected: on }} testID={`sekme-${b}`}>
                <Ionicons name={b === 'kasa' ? 'wallet' : 'people'} size={18} color={on ? '#fff' : theme.colors.textMuted} />
                <Text style={[s.sekmeYazi, on && { color: '#fff' }]}>{t(`kc.${b}`)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <MotionScrollView contentMaxWidth={genis ? 1240 : undefined} contentContainerStyle={{ padding: 14, paddingTop: 10, paddingBottom: insets.bottom + 160 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHero
          icon="wallet" title={t('kc.baslik')} subtitle={activeCompany.sirketAdi} color={theme.colors.modules.kasa}
          stats={[
            kisitli ? { label: t('kc.buAyNet'), value: ayT.net, format: tam } : { label: t('kc.kasada'), value: kasada, format: tam, tone: kasada < 0 ? '#FCA5A5' : undefined },
            { label: t('kc.alacagim'), value: alacakTL.toplam, format: tam, tone: '#6EE7B7', sub: doviz(top.alacak) },
            ...(kisitli ? [] : [{ label: t('kc.verecegim'), value: verecekTL.toplam, format: tam, tone: '#FCA5A5', sub: doviz(top.verecek) }]),
          ]}
        />

        {son ? (
          <View style={s.sonKayit} testID="son-kayit">
            <Ionicons name="checkmark-circle" size={18} color={theme.colors.greenText} />
            <Text style={s.sonYazi} numberOfLines={2}>{t('kc.kaydedildi')}: {son.ozet}</Text>
            {!kisitli ? <TouchableOpacity style={s.geri} onPress={geriAl} accessibilityRole="button" testID="geri-al"><Text style={s.geriYazi}>{t('kc.geriAl')}</Text></TouchableOpacity> : null}
            <TouchableOpacity style={s.kapat} onPress={() => setSon(null)} accessibilityRole="button" accessibilityLabel={tx('Kapat')}><Ionicons name="close" size={17} color={theme.colors.greenText} /></TouchableOpacity>
          </View>
        ) : null}

        {arac ? (
          <View style={{ width: '100%', maxWidth: 880, alignSelf: 'center', marginTop: 14 }}>
            <View style={s.cipler}><Cip ad={`‹ ${t('kc.geri')}`} onPress={() => setArac('')} testID="arac-geri" /></View>
            {arac === 'tekrarlayan' ? <KasaRecurring companyId={activeCompany.id} gelirKategorileri={gelirKat} giderKategorileri={giderKat} hesaplar={hesaplar} onChanged={() => { reloadKasa().catch(() => {}); }} showToast={showToast} /> : null}
            {arac === 'analiz' ? <KasaAnaliz kasa={kasa} quotes={quotes} rates={rates} /> : null}
            {arac === 'raporlar' ? <KasaRaporlar firma={activeCompany.sirketAdi} kasa={kasa} quotes={quotes} rates={rates} hesaplar={hesaplar} showToast={showToast} /> : null}
          </View>
        ) : (
          <View style={genis ? s.iki : null}>
            <View style={genis ? s.formSutun : { marginTop: 12 }}>{form}</View>
            {bolum === 'kasa' ? kasaBolumu : cariBolumu}
          </View>
        )}
      </MotionScrollView>
      </KeyboardAvoidingView>
      {lang === 'tr' ? <SesBalon onSoz={isle} cevap={cevap} setCevap={setCevap} /> : null}

      {kisi && !taslak ? (
        <KisiDetay kisi={kisi} firma={activeCompany} kisitli={kisitli} onKapat={() => setAcikKisi('')} onIslem={(i) => ac({ islem: i, kisi: kisi.ad, kisiKey: kisi.key })}
          onSil={(h: Hareket) => sil(h.defter, h.id)} onHatirlat={hatirlat} mesaj={showToast} />
      ) : null}
      <HizliKayit taslak={taslak} companyId={activeCompany.id} rehber={rehber} kisiler={kisiler} rates={rates} gelirKategorileri={gelirKat} giderKategorileri={giderKat} hesaplar={hesaplar} kisitli={kisitli}
        onKapat={(belirsiz) => { setTaslak(null); if (belirsiz) yenile().catch(() => {}); }} onKaydedildi={kaydedildi} onAdEkle={adEkle} mesaj={showToast} />
    </SafeAreaView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  kap: { flex: 1, backgroundColor: 'transparent' },
  bos: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bosYazi: { color: theme.colors.textMuted },
  sonKayit: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.colors.greenSoft, borderRadius: 12, paddingLeft: 12, marginTop: 10 },
  sonYazi: { flex: 1, fontSize: 13.5, fontWeight: '700', color: theme.colors.greenText, paddingVertical: 8 },
  geri: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  geriYazi: { fontSize: 13.5, fontWeight: '800', color: theme.colors.greenText, textDecorationLine: 'underline' },
  kapat: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  iki: { flexDirection: 'row', gap: 20, alignItems: 'flex-start', marginTop: 4 },
  formSutun: { width: 460, marginTop: 12 },
  sutun: { flex: 1, minWidth: 0, gap: 10, marginTop: 12 },
  bolumAd: { fontSize: 17, fontWeight: '800', color: theme.colors.text },
  secim: { paddingHorizontal: 14, paddingTop: 10, width: '100%', maxWidth: 1240, alignSelf: 'center' },
  sekmeler: { flexDirection: 'row', backgroundColor: theme.colors.surface, borderRadius: 16, padding: 4, gap: 4, borderWidth: 1, borderColor: theme.colors.line },
  sekme: { flex: 1, flexDirection: 'row', gap: 8, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  sekmeYazi: { fontSize: 14.5, fontWeight: '800', color: theme.colors.textMuted },
  kart: { backgroundColor: theme.colors.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.line, paddingHorizontal: 12, paddingVertical: 10 },
  ozet: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 30 },
  ozetAd: { flex: 1, fontSize: 13.5, fontWeight: '700', color: theme.colors.textSoft },
  ozetTutar: { fontSize: 14, fontWeight: '800', minWidth: 84, textAlign: 'right' },
  cipler: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  ara: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.colors.surfaceSoft, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.line, paddingHorizontal: 12 },
  araGirdi: { flex: 1, minHeight: 44, fontSize: 16, color: theme.colors.text },
  gun: { fontSize: 12.5, fontWeight: '800', color: theme.colors.textMuted, marginTop: 12, marginBottom: 2 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 56, paddingVertical: 7, borderTopWidth: 1, borderTopColor: theme.colors.line },
  nokta: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  satirAd: { fontSize: 14.5, fontWeight: '700', color: theme.colors.text },
  satirAlt: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  satirTutar: { fontSize: 15, fontWeight: '800' },
  mini: { fontSize: 11, color: theme.colors.textMuted },
  daha: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  dahaYazi: { fontSize: 13.5, fontWeight: '800', color: theme.colors.primary },
  yok: { fontSize: 13.5, color: theme.colors.textMuted, textAlign: 'center', padding: 24 },
  uyari: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.colors.goldSoft, borderRadius: 12, padding: 10 },
  uyariYazi: { flex: 1, fontSize: 13, fontWeight: '600', color: theme.colors.goldText },
}));
