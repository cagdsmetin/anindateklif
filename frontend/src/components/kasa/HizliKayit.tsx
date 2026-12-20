import React, { useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { api, HizliKayitSonuc, RatesT } from '@/src/lib/api';
import { fill, statusLabel, useLanguage } from '@/src/lib/i18n';
import { BubbleButton, MotionInput, SheetModal, themedStyles } from '@/src/components/motion';
import { convertBetween, currentRateFor, YONTEMLER } from '@/src/lib/tahsilat-utils';
import { addDays, parseAmount } from '@/src/lib/tedarikci';
import { adNorm, Bakiye, bugunIso, Kisi } from '@/src/lib/kasa/cari';
import { Islem, Kayit, komutCoz } from '@/src/lib/kasa/komut';
import { Cip, ISLEMLER, islemRenk, isoGun, para, paralar, trGun } from './ortak';
import { sesVar, useSes } from './ses';
import { tx } from '@/src/lib/metin';

export type RehberKisi = { key: string; ad: string; telefon: string; customerId: string; tedarikciId: string; tedarikci: boolean; yetkili?: string };
export type Taslak = Partial<Omit<Kayit, 'tip'>> & { istekId: string; onay?: boolean };

const KDV = [0, 1, 10, 20];
export const yeniIstekId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

type Props = {
  taslak: Taslak | null;
  companyId: string;
  rehber: RehberKisi[];
  kisiler: Kisi[];
  rates: RatesT | null;
  gelirKategorileri: string[];
  giderKategorileri: string[];
  hesaplar: string[];
  kisitli: boolean;
  onKapat: (belirsiz?: boolean) => void; // belirsiz: yanıt gelmedi, kayıt yazılmış olabilir
  onKaydedildi: (r: HizliKayitSonuc, ozet: string, islem: Islem) => void;
  onAdEkle: (tur: 'gelir' | 'gider' | 'hesap', ad: string) => Promise<void>;
  mesaj: (m: string) => void;
  /** Sayfada hep açık duran elle giriş formu: yalnız kasa hareketi ya da kişi hesabı. */
  bolum?: 'kasa' | 'cari';
};

// Dört işlemin giriş formu: `bolum` verilirse sayfada açık durur, yoksa pencerede açılır. Ses de düğme de buraya dolu bir taslak
// getirir; kayıt yalnız "Kaydet" ile (ya da "kaydet" denince) yapılır.
export default function HizliKayit(p: Props) {
  if (!p.taslak) return null;
  return <Panel key={p.taslak.istekId} {...p} taslak={p.taslak} />;
}

function Panel({ taslak, companyId, rehber, kisiler, rates, gelirKategorileri, giderKategorileri, hesaplar, kisitli, onKapat: kapat, onKaydedildi, onAdEkle, mesaj, bolum }: Props & { taslak: Taslak }) {
  const { t, lang } = useLanguage();
  const bugun = bugunIso();
  const sayiYaz = (n?: number) => (n ? String(n).replace('.', ',') : '');
  const [islem, setIslem] = useState<Islem>(taslak.islem || 'aldim');
  const [yonBelli, setYonBelli] = useState(taslak.islemBelli !== false);
  const [tutar, setTutar] = useState(sayiYaz(taslak.tutar));
  const [cur, setCur] = useState<string>(taslak.paraBirimi || 'TRY');
  const [kisi, setKisi] = useState(taslak.kisi || '');
  const [kisiKey, setKisiKey] = useState(taslak.kisiKey || '');
  const [adaylar, setAdaylar] = useState(taslak.adaylar || []);
  const [odak, setOdak] = useState(false);
  const [cariyeIsle, setCariyeIsle] = useState(taslak.cariyeIsle !== false);
  const [kategori, setKategori] = useState(taslak.kategori || '');
  const [yontem, setYontem] = useState(taslak.yontem || 'Nakit');
  const [hesap, setHesap] = useState(hesaplar[0] || 'Ana Kasa');
  const [tarih, setTarih] = useState(trGun(taslak.tarih || bugun));
  const [vade, setVade] = useState(trGun(taslak.vade || ''));
  const [notlar, setNotlar] = useState(taslak.notlar || '');
  const [kdv, setKdv] = useState(0);
  const [ayrinti, setAyrinti] = useState(!!taslak.tarih && taslak.tarih !== bugun);
  const [ekleAlan, setEkleAlan] = useState<'' | 'kategori' | 'hesap'>('');
  const [yeniAd, setYeniAd] = useState('');
  const [hata, setHata] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const kilit = useRef(false);
  const hataOldu = useRef(false);
  const onKapat = () => kapat(hataOldu.current);

  const ad = (i: Islem) => t(`kc.${i}`);
  // Açık formda her bölüm kendi iki işlemini gösterir; pencerede dördü de vardır.
  const secenekler = ISLEMLER.filter((x) => (!kisitli || x.key !== 'verecek') && (!bolum || (bolum === 'kasa') === (x.key === 'aldim' || x.key === 'verdim')));
  const paraHareketi = islem === 'aldim' || islem === 'verdim';
  const adas = useMemo(() => (kisi.trim() ? rehber.filter((r) => adNorm(r.ad) === adNorm(kisi)) : []), [kisi, rehber]);
  const secili = useMemo(() => {
    if (kisiKey) return rehber.find((r) => r.key === kisiKey) || null;
    return adas.length === 1 ? adas[0] : null;
  }, [adas, kisiKey, rehber]);
  // Adaş kişiler yalnız adla ayırt edilemez: yetkili, telefon ya da bakiye eklenir.
  const etiket = (r: { key: string; ad: string }) => {
    if (rehber.filter((x) => adNorm(x.ad) === adNorm(r.ad)).length < 2) return r.ad;
    const x = rehber.find((y) => y.key === r.key);
    const bak = kisiler.find((k) => k.key === r.key)?.bakiyeler || [];
    return [r.ad, x?.yetkili, x?.telefon, bak.length ? paralar(bak) : ''].filter(Boolean).join(' · ');
  };
  const hesabi = secili ? kisiler.find((k) => k.key === secili.key) : undefined;
  const oneriler = useMemo(() => {
    const q = adNorm(kisi);
    if (!odak || secili) return [];
    return rehber.filter((r) => !q || adNorm(r.ad).includes(q)).slice(0, 6);
  }, [kisi, odak, secili, rehber]);

  const n = parseAmount(tutar);
  const tutarSayi = isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
  const cariVar = !!kisi.trim() && !(kisitli && islem === 'verdim');
  const cariyle = cariVar && (!paraHareketi || cariyeIsle);

  // Borç dövizliyken başka para birimiyle ödeme: karşılığı o günkü kurla düşülür.
  const karsilik = useMemo(() => {
    if (!cariyle || !paraHareketi || !tutarSayi || !hesabi) return null;
    const yon = islem === 'aldim' ? 1 : -1;
    const acik = hesabi.bakiyeler.filter((b) => b.tutar * yon > 0);
    if (acik.length !== 1 || acik[0].paraBirimi === cur) return null;
    const hedef = acik[0].paraBirimi;
    const c = convertBetween(tutarSayi, cur, hedef, rates);
    return { cur: hedef, tutar: c == null ? null : Math.round(c * 100) / 100 };
  }, [cariyle, paraHareketi, tutarSayi, hesabi, islem, cur, rates]);

  const sonra: Bakiye[] | null = useMemo(() => {
    if (!cariyle || !tutarSayi) return null;
    const m: Record<string, number> = {};
    hesabi?.bakiyeler.forEach((b) => { m[b.paraBirimi] = b.tutar; });
    const c = karsilik?.tutar ? karsilik.cur : cur;
    const v = karsilik?.tutar || tutarSayi;
    m[c] = (m[c] || 0) + (islem === 'alacak' || islem === 'verdim' ? v : -v);
    return Object.entries(m).map(([paraBirimi, x]) => ({ paraBirimi, tutar: Math.round(x * 100) / 100 })).filter((b) => Math.abs(b.tutar) >= 0.01);
  }, [cariyle, tutarSayi, hesabi, karsilik, cur, islem]);

  const ozet = () => [ad(islem), para(tutarSayi, cur), kisi.trim() || (kategori ? statusLabel(lang, kategori) : '')].filter(Boolean).join(' · ');

  const kaydet = async () => {
    if (kilit.current) return;
    const tIso = isoGun(tarih), vIso = vade.trim() ? isoGun(vade) : '';
    if (!adaylar.length && !secili && adas.length > 1) { setAdaylar(adas); setHata(t('kc.hangisi')); return; }
    const h = !yonBelli ? t('kc.yonSec') : !tutarSayi ? t('kc.tutarGir') : !paraHareketi && !kisi.trim() ? t('kc.kisiGir') : adaylar.length ? t('kc.hangisi')
            : paraHareketi && yontem === 'Diğer' && !notlar.trim() ? t('customerLedger.s004')
      : !tIso || (vade.trim() && !vIso) ? t('kc.tarihHatali') : '';
    if (h) { setHata(h); if (!tIso || (yontem === 'Diğer' && !notlar.trim())) setAyrinti(true); return; }
    kilit.current = true; setMesgul(true); setHata('');
    try {
      const r = await api.hizliKayit({
        companyId, istekId: taslak.istekId, islem, tutar: tutarSayi, paraBirimi: cur,
        kisi: kisi.trim(), telefon: secili?.telefon || '', customerId: secili?.customerId || '', tedarikciId: secili?.tedarikciId || '', cariyeIsle: cariyle,
        ...(karsilik?.tutar ? { cariTutar: karsilik.tutar, cariParaBirimi: karsilik.cur, cariKurTRY: currentRateFor(karsilik.cur, rates) } : {}),
        kategori: paraHareketi ? kategori : '', yontem, hesap, tarih: tIso, vadeTarihi: paraHareketi ? '' : vIso, notlar: notlar.trim(),
        kurTRY: currentRateFor(cur, rates), kdvOrani: islem === 'verdim' ? kdv : 0,
      });
      onKaydedildi(r, ozet(), islem);
    } catch (e: any) {
      hataOldu.current = true;
      setHata(t('kc.hata') + (e?.message || ''));
      kilit.current = false; setMesgul(false);
    }
  };

  const ses = useSes((m) => {
    const r = komutCoz(m, rehber, { gelirKategorileri, giderKategorileri });
    if (r.tip === 'emir' && r.emir === 'kaydet') { kaydet(); return; }
    if (r.tip === 'emir' && r.emir === 'iptal') { onKapat(); return; }
    if (r.tip !== 'kayit') { setHata(t('kc.anlasilmadi')); return; }
    // Yalnız söyleneni değiştir: "8 bin olsun" deyince kişi silinmesin.
    setHata('');
    if (r.islemBelli) { setIslem(r.islem); setYonBelli(true); }
    if (r.tutar) { setTutar(sayiYaz(r.tutar)); if (r.paraBelli) setCur(r.paraBirimi); }
    if (r.kisiBelli || r.adaylar.length || (r.kisi && !kisi.trim())) { setKisi(r.kisi); setKisiKey(r.kisiKey); setAdaylar(r.adaylar); setCariyeIsle(r.cariyeIsle); }
    if (r.kategori) setKategori(r.kategori);
    if (r.yontem !== 'Nakit' || / (nakit|elden)/i.test(` ${m}`)) setYontem(r.yontem);
    if (r.vade) setVade(trGun(r.vade));
    if (r.tarih !== bugun) { setTarih(trGun(r.tarih)); setAyrinti(true); }
  }, setHata);

  const kisiSec = (r: { key: string; ad: string }) => { setKisi(r.ad); setKisiKey(r.key); setAdaylar([]); setOdak(false); };
  const kategoriler = islem === 'aldim' ? gelirKategorileri : giderKategorileri;
  const renk = islemRenk(islem).ana;
  const adEkle = async () => {
    const yeni = yeniAd.trim();
    if (yeni && ekleAlan) {
      await onAdEkle(ekleAlan === 'hesap' ? 'hesap' : islem === 'aldim' ? 'gelir' : 'gider', yeni);
      if (ekleAlan === 'hesap') setHesap(yeni); else setKategori(yeni);
    }
    setYeniAd(''); setEkleAlan('');
  };
  const ekleSatiri = (
    <View style={[s.satir, { marginTop: 8 }]}>
      <MotionInput style={[s.input, { flex: 1 }]} value={yeniAd} onChangeText={setYeniAd} onSubmitEditing={adEkle} autoFocus placeholder={ekleAlan === 'hesap' ? t('kasaX.phAccount') : islem === 'aldim' ? t('kasaX.newIncomeCat') : t('kasaX.newExpenseCat')} placeholderTextColor="#94a3b8" />
      <Cip ad={t('kasaX.add')} secili onPress={adEkle} />
    </View>
  );

  const notAlani = (
    <>
      <Text style={s.etiket}>{t('kc.not')}</Text>
      <MotionInput style={s.input} value={notlar} onChangeText={setNotlar} maxLength={500} accessibilityLabel={t('kc.not')} testID="hizli-not" />
    </>
  );
  const govde = (
    <>
      {bolum ? <Text style={s.soru}>{t('kc.neOldu')}</Text> : null}
      <View style={s.dortlu}>
        {secenekler.map((x) => {
          const on = yonBelli && x.key === islem, r = islemRenk(x.key);
          return (
            <TouchableOpacity key={x.key} style={[s.yon, bolum && s.yonBuyuk, on && { backgroundColor: r.zemin, borderColor: r.ana }]} onPress={() => { setIslem(x.key); setYonBelli(true); setHata(''); if (x.key !== islem) setKategori(''); }} accessibilityRole="button" accessibilityState={{ selected: on }} testID={`hizli-${x.key}`}>
              {bolum ? <Ionicons name={x.ikon} size={20} color={on ? r.yazi : theme.colors.textMuted} /> : null}
              <View style={{ alignItems: bolum ? 'flex-start' : 'center', flexShrink: 1 }}>
                <Text style={[s.yonAd, bolum && { fontSize: 17 }, on && { color: r.yazi }]}>{ad(x.key)}</Text>
                <Text style={[s.yonAlt, bolum && { fontSize: 12.5 }, on && { color: r.yazi }]} numberOfLines={1}>{t(`kc.${x.key}${bolum ? 'Uzun' : 'Alt'}`)}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
      {!yonBelli ? <Text style={[s.soluk, { color: theme.colors.goldText }]}>{t('kc.yonSec')}</Text> : null}

      <Text style={s.etiket}>{bolum ? t(`kc.kac_${islem}`) : t('kc.kacPara')}</Text>
      <View style={s.satir}>
        <TextInput style={[s.tutar, { color: theme.colors.text }]} value={tutar} onChangeText={(v) => { setTutar(v.replace(/[^\d.,]/g, '')); setHata(''); }} keyboardType="decimal-pad" inputMode="decimal" placeholder="0" placeholderTextColor="#94a3b8" autoFocus={!bolum && !taslak.tutar} onSubmitEditing={kaydet} accessibilityLabel={t('kc.kacPara')} testID="hizli-tutar" />
        {(['TRY', 'USD', 'EUR'] as const).map((c) => <Cip key={c} ad={c === 'TRY' ? '₺' : c === 'USD' ? '$' : '€'} secili={cur === c} onPress={() => setCur(c)} testID={`hizli-cur-${c}`} renk={renk} />)}
      </View>

      <Text style={s.etiket}>{bolum ? t(`kc.kim_${islem}`) : paraHareketi ? t('kc.kim') : t('kc.kimZorunlu')}</Text>
      <MotionInput style={s.input} value={kisi} onChangeText={(v) => { setKisi(v); setKisiKey(''); setAdaylar([]); setHata(''); setOdak(true); }} onFocus={() => setOdak(true)} onBlur={() => setTimeout(() => setOdak(false), 180)} placeholder={t('kc.kisiYer')} placeholderTextColor="#94a3b8" accessibilityLabel={t('kc.kimZorunlu')} testID="hizli-kisi" />
      {adaylar.length ? <Text style={[s.soluk, { color: theme.colors.goldText }]}>{t('kc.hangisi')}</Text> : null}
      {adaylar.length || oneriler.length ? (
        <View style={s.cipler}>{(adaylar.length ? adaylar : oneriler).map((r) => <Cip key={r.key} ad={etiket(r)} onPress={() => kisiSec(r)} testID={`hizli-oneri-${r.key}`} />)}</View>
      ) : null}
      {kisi.trim() && !secili && !adaylar.length && cariyle ? <Text style={s.soluk}>{t('kc.yeniKisi')}</Text> : null}
      {cariVar && paraHareketi ? (
        <View style={[s.satir, { marginTop: 10 }]}>
          <View style={{ flex: 1 }}><Text style={s.anahtarAd}>{t('kc.cariyeIsle')}</Text><Text style={s.anahtarAlt}>{t('kc.cariyeIsleAlt')}</Text></View>
          <Switch value={cariyeIsle} onValueChange={setCariyeIsle} trackColor={{ true: renk, false: theme.colors.lineDark }} accessibilityLabel={t('kc.cariyeIsle')} testID="hizli-cariye" />
        </View>
      ) : null}
      {karsilik ? <Text style={s.soluk}>{karsilik.tutar ? fill(t('kc.kurDus'), { t: para(karsilik.tutar, karsilik.cur) }) : fill(t('kc.kurYok'), { c: cur })}</Text> : null}
      {sonra && yonBelli ? (
        <Text style={s.sonra} testID="hizli-sonra">
          {t('kc.sonra')}: {sonra.length ? sonra.map((b) => `${paralar([b])} ${b.tutar > 0 ? t('kc.sanaBorclu') : t('kc.senBorclu')}`).join(', ') : t('kc.kapali')}
        </Text>
      ) : null}

      {paraHareketi && !cariyle ? (
        <>
          <Text style={s.etiket}>{t('kc.neIcin')}</Text>
          <View style={s.cipler}>
            {kategoriler.map((k) => <Cip key={k} ad={statusLabel(lang, k)} secili={kategori === k} onPress={() => setKategori(kategori === k ? '' : k)} testID={`hizli-kat-${k}`} renk={renk} />)}
            {!kisitli ? <Cip ad={t('kasaX.addCategory')} onPress={() => { setYeniAd(''); setEkleAlan('kategori'); }} /> : null}
          </View>
          {ekleAlan === 'kategori' ? ekleSatiri : null}
        </>
      ) : null}

      {paraHareketi ? (
        <>
          <Text style={s.etiket}>{t('kc.nasil')}</Text>
          <View style={s.cipler}>{YONTEMLER.map((y) => <Cip key={y} ad={statusLabel(lang, y)} secili={yontem === y} onPress={() => setYontem(y)} renk={renk} />)}</View>
        </>
      ) : (
        <>
          <Text style={s.etiket}>{t('kc.vade')}</Text>
          <View style={s.cipler}>
            {([['vadeYok', ''], ['hafta1', addDays(bugun, 7)], ['gun15', addDays(bugun, 15)], ['gun30', addDays(bugun, 30)], ['aySonu', bugunIso(new Date(+bugun.slice(0, 4), +bugun.slice(5, 7), 0))]] as const).map(([k, v]) => (
              <Cip key={k} ad={t(`kc.${k}`)} secili={isoGun(vade) === v && (!!v || !vade)} onPress={() => setVade(trGun(v))} renk={renk} testID={`hizli-vade-${k}`} />
            ))}
          </View>
          <MotionInput style={[s.input, { marginTop: 8 }]} value={vade} onChangeText={setVade} placeholder={tx('GG.AA.YYYY')} placeholderTextColor="#94a3b8" keyboardType="numbers-and-punctuation" accessibilityLabel={t('kc.vade')} testID="hizli-vade" />
        </>
      )}

      <TouchableOpacity style={s.ayrinti} onPress={() => setAyrinti(!ayrinti)} accessibilityRole="button" accessibilityState={{ expanded: ayrinti }} testID="hizli-ayrinti">
        <Text style={s.ayrintiYazi}>{t('kc.ayrinti')}</Text>
        <Ionicons name={ayrinti ? 'chevron-up' : 'chevron-down'} size={17} color={theme.colors.textMuted} />
      </TouchableOpacity>
      {ayrinti ? (
        <>
          <Text style={[s.etiket, { marginTop: 2 }]}>{t('kc.tarih')}</Text>
          <View style={s.satir}>
            <Cip ad={t('kc.bugun')} secili={isoGun(tarih) === bugun} onPress={() => setTarih(trGun(bugun))} renk={renk} />
            <Cip ad={t('kc.dun')} secili={isoGun(tarih) === addDays(bugun, -1)} onPress={() => setTarih(trGun(addDays(bugun, -1)))} renk={renk} />
            <MotionInput style={[s.input, { flex: 1, minWidth: 110 }]} value={tarih} onChangeText={setTarih} placeholder={tx('GG.AA.YYYY')} placeholderTextColor="#94a3b8" keyboardType="numbers-and-punctuation" accessibilityLabel={t('kc.tarih')} testID="hizli-tarih" />
          </View>
          {paraHareketi ? (
            <>
              <Text style={s.etiket}>{t('kc.hesap')}</Text>
              <View style={s.cipler}>
                {hesaplar.map((h) => <Cip key={h} ad={statusLabel(lang, h)} secili={hesap === h} onPress={() => setHesap(h)} renk={renk} testID={`hizli-hesap-${h}`} />)}
                {!kisitli ? <Cip ad={t('kasaX.addAccount')} onPress={() => { setYeniAd(''); setEkleAlan('hesap'); }} /> : null}
              </View>
              {ekleAlan === 'hesap' ? ekleSatiri : null}
            </>
          ) : null}
          {islem === 'verdim' ? (
            <>
              <Text style={s.etiket}>{t('kasaX.vatIncl')}</Text>
              <View style={s.cipler}>{KDV.map((k) => <Cip key={k} ad={k ? `%${k}` : t('kasaX.noVat')} secili={kdv === k} onPress={() => setKdv(k)} renk={renk} />)}</View>
            </>
          ) : null}
          {notAlani}
        </>
      ) : null}
    </>
  );
  const altKisim = (
    <View style={{ gap: 8 }}>
      {hata ? <Text style={s.hata} accessibilityRole="alert" testID="hizli-hata">{hata}</Text> : null}
      <View style={s.satir}>
        {!bolum && sesVar && lang === 'tr' ? (
          <TouchableOpacity style={[s.mik, ses.acik && s.mikAcik]} onPress={ses.bas} accessibilityRole="button" accessibilityLabel={ses.acik ? t('kc.dinliyor') : tx('Sesle düzelt ya da kaydet de')} testID="hizli-mik">
            <Ionicons name={ses.acik ? 'stop' : 'mic'} size={22} color={ses.acik ? '#fff' : theme.colors.primary} />
          </TouchableOpacity>
        ) : null}
        <BubbleButton icon="checkmark" label={mesgul ? t('common.saving') : t('kc.kaydet')} color={renk} size="lg" loading={mesgul} onPress={kaydet} style={{ flex: 1 }} testID="hizli-kaydet" />
      </View>
      {bolum && hata && hataOldu.current ? <TouchableOpacity style={s.temizle} onPress={onKapat} accessibilityRole="button" testID="hizli-temizle"><Text style={s.ayrintiYazi}>{t('kc.temizle')}</Text></TouchableOpacity> : null}
      {ses.acik ? <Text style={s.soluk}>{ses.ara || t('kc.dinliyor')}</Text> : null}
    </View>
  );

  if (bolum) return <View style={s.kart} testID={`elle-${bolum}`}>{govde}<View style={{ marginTop: 16 }}>{altKisim}</View></View>;
  return (
    <SheetModal visible onClose={onKapat} title={taslak.onay ? t('kc.onayBaslik') : t('kc.yeniKayit')} scroll maxHeightPct={0.92} accent={renk} testID="hizli" footer={altKisim}>
      {govde}
    </SheetModal>
  );
}

const s = themedStyles(() => StyleSheet.create({
  dortlu: { flexDirection: 'row', gap: 6 },
  yon: { flex: 1, minHeight: 54, borderRadius: 12, borderWidth: 1.5, borderColor: theme.colors.line, backgroundColor: theme.colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  yonBuyuk: { flexDirection: 'row', gap: 9, minHeight: 66, paddingHorizontal: 8 },
  soru: { fontSize: 17, fontWeight: '800', color: theme.colors.text, marginBottom: 10 },
  kart: { backgroundColor: theme.colors.surface, borderRadius: 18, borderWidth: 1, borderColor: theme.colors.line, padding: 14, ...theme.shadow.sm },
  temizle: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  yonAd: { fontSize: 14, fontWeight: '800', color: theme.colors.textSoft },
  yonAlt: { fontSize: 10.5, fontWeight: '600', color: theme.colors.textMuted, marginTop: 1 },
  etiket: { fontSize: 13, fontWeight: '700', color: theme.colors.textSoft, marginTop: 16, marginBottom: 7 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cipler: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 4 },
  tutar: { flex: 1, minWidth: 0, fontSize: 30, fontWeight: '800', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1.5, borderColor: theme.colors.lineDark, backgroundColor: theme.colors.surfaceSoft },
  input: { backgroundColor: theme.colors.surfaceSoft, borderWidth: 1.5, borderColor: theme.colors.lineDark, borderRadius: 14, paddingHorizontal: 12, paddingVertical: Platform.OS === 'ios' ? 13 : 10, fontSize: 16, color: theme.colors.text },
  soluk: { fontSize: 12.5, color: theme.colors.textMuted, marginTop: 7 },
  sonra: { fontSize: 13.5, fontWeight: '700', color: theme.colors.text, marginTop: 10, padding: 11, borderRadius: 11, backgroundColor: theme.colors.surfaceSoft, overflow: 'hidden' },
  anahtarAd: { fontSize: 13.5, fontWeight: '700', color: theme.colors.text },
  anahtarAlt: { fontSize: 12, color: theme.colors.textMuted, marginTop: 1 },
  ayrinti: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginTop: 14, borderTopWidth: 1, borderTopColor: theme.colors.line },
  ayrintiYazi: { fontSize: 13, fontWeight: '700', color: theme.colors.textMuted },
  hata: { fontSize: 13, fontWeight: '700', color: theme.colors.redText, backgroundColor: theme.colors.redSoft, padding: 10, borderRadius: 10, overflow: 'hidden' },
  mik: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: theme.colors.primaryBorder, backgroundColor: theme.colors.primarySoft },
  mikAcik: { backgroundColor: '#DC2626', borderColor: '#DC2626' },
}));
