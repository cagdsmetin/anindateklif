import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Platform, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import CopyButton from '@/src/components/CopyButton';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { api } from '@/src/lib/api';
import { useApp } from '@/src/state/AppContext';
import ModulKilit from '@/src/components/ModulKilit';
import { MotionInput, MotionScrollView, SheetModal, themedStyles } from '@/src/components/motion';
import { GonderiOnizleme, GoogleOnizleme } from '@/src/components/reklam/Onizleme';
import Mikrofon from '@/src/components/reklam/Mikrofon';
import { AMAC, Amac, Anlatim, Ilan, ILLER, Kanal, KANAL, para, ReklamDurum } from '@/src/lib/reklam';

// Reklam sihirbazı: her ekranda tek soru, sonunda yapay zekânın hazırladığı
// reklamın önizlemesi. Harcama yalnız son onaydaki tutar görülünce başlar.

type Form = {
  amac: Amac | ''; konu: string; kampanya: string; iller: string[]; ilceler: string[]; ilgiler: string[]; kelimeler: string[]; yasMin: number; yasMax: number; kanallar: Kanal[];
  telefon: string; site: string; gunlukButce: string; gun: number;
};
const YASLAR: { ad: string; min: number; max: number }[] = [
  { ad: 'Herkes', min: 18, max: 65 }, { ad: '18-30', min: 18, max: 30 }, { ad: '25-45', min: 25, max: 45 }, { ad: '35-65', min: 35, max: 65 },
];
const SORU = ['Müşteri ne yapsın?', 'Neyin reklamını yapıyoruz?', 'Kimler görsün?', 'Nerede çıksın?', 'Ne kadar harcayalım?', 'Fotoğraf ya da video'];
const sayiya = (x: string) => Number(x.replace(/\./g, '').replace(',', '.')) || 0;
const yasAdi = (a: number, b: number) => (a <= 18 && b >= 65 ? 'Her yaş' : `${a}-${b >= 65 ? '65+' : b} yaş`);
const kucukTr = (x: string) => x.toLocaleLowerCase('tr-TR');
// Firma adresindeki il; "Yalova Yolu, Bursa" gibi adreslerde son geçen ildir.
const adrestenIl = (adres?: string) => {
  const kelimeler = kucukTr(adres || '').split(/[^a-zçğıöşü]+/);
  let il = '', yer = -1;
  ILLER.forEach((i) => { const k = kelimeler.lastIndexOf(kucukTr(i)); if (k > yer) { yer = k; il = i; } });
  return il;
};

async function fotografSec(): Promise<string> {
  if (Platform.OS !== 'web') {
    const izin = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!izin.granted) throw new Error('Fotoğraf seçmek için izin verin.');
  }
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, base64: true });
  const a = r.canceled ? null : r.assets?.[0];
  if (!a) return '';
  if (!a.base64) throw new Error('Fotoğraf okunamadı.');
  if (a.base64.length > 15_000_000) throw new Error('Fotoğraf çok büyük. Daha küçük bir fotoğraf seçin.');
  return `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}`;
}

async function videoSec(): Promise<string> {
  if (Platform.OS !== 'web') {
    const izin = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!izin.granted) throw new Error('Video seçmek için izin verin.');
  }
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'] });
  return r.canceled ? '' : r.assets?.[0]?.uri || '';
}

// Cevaplar girildikçe çıkan kısa yönlendirme; parayı boşa harcatacak seçimi söyler.
function yonlendir(adim: number, f: Form, gunluk: number, birim: string): string {
  const bolge = f.iller.length + f.ilceler.length;
  const kucuk = birim === 'TRY' ? 100 : 3;
  if (adim === 2) {
    if (!bolge) return 'Tüm Türkiye az bütçeyi dağıtır. Gidebildiğiniz il ya da ilçeleri seçin.';
    if (bolge > 3) return `${bolge} bölge seçtiniz. Bütçeniz azsa en çok iş aldığınız 1-2 bölgeyle başlayın.`;
    if (f.ilgiler.length) return 'İlgi alanları Facebook ve Instagram’a yön gösterir. Daha ucuza müşteri bulurlarsa bu alanların dışına da çıkabilirler.';
  }
  if (adim === 3 && f.kelimeler.length && !f.kanallar.includes('google')) return `“${f.kelimeler[0]}” diye arayanlara çıkmak için Google’ı da seçin.`;
  if (adim === 3 && f.kanallar.length === 3 && gunluk > 0 && gunluk < 2 * kucuk) return 'Küçük bütçede tek yerden başlamak daha iyi sonuç verir: ya Google ya da Facebook ve Instagram.';
  if (adim === 4 && gunluk > 0) {
    if (bolge > 1 && gunluk / bolge < kucuk) return `Bölge başına günde yaklaşık ${para(Math.round(gunluk / bolge), birim)} düşüyor, bu az. Bölgeyi azaltın ya da bütçeyi artırın.`;
    if (!bolge && gunluk < 5 * kucuk) return 'Bu bütçe tüm Türkiye için az kalır. Birkaç bölge seçmek daha çok müşteri getirir.';
    if (f.gun < 7) return 'Platformlar doğru kişileri bulmak için zamana ihtiyaç duyar. 7 gün daha iyi sonuç verir.';
  }
  return '';
}

export default function ReklamOlusturScreen() {
  const p = useLocalSearchParams<{ id?: string; yeni?: string; duzenle?: string }>();
  // Sekme ekranı bellekte kalır; her yeni reklam temiz başlasın diye anahtar değişir.
  return p.id && !p.duzenle ? <Inceleme key={p.id} id={p.id} /> : <Sorular key={`${p.id || ''}-${p.yeni || ''}`} taslakId={p.id} />;
}

function Cerceve({ geri, sag, children, alt, ilerleme }: { geri: () => void; sag?: string; children: React.ReactNode; alt?: React.ReactNode; ilerleme?: number }) {
  const insets = useSafeAreaInsets();
  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={geri} style={s.headerBtn} accessibilityLabel="Geri" testID="reklam-geri"><Ionicons name="arrow-back" size={22} color={theme.colors.text} /></TouchableOpacity>
        <Text style={s.headerTitle}>{ilerleme === undefined ? 'Reklamınız' : 'Yeni reklam'}</Text>
        <View style={s.headerBtn}>{sag ? <Text style={s.kucuk}>{sag}</Text> : null}</View>
      </View>
      {ilerleme !== undefined ? <View style={s.ray}><View style={[s.rayDolu, { width: `${ilerleme * 100}%` }]} /></View> : null}
      <ModulKilit modul="reklam" />
      <MotionScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 18 }} contentMaxWidth={ilerleme === undefined ? 960 : 620} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {children}
      </MotionScrollView>
      {alt ? <View style={[s.altCubuk, { paddingBottom: insets.bottom + 14 }]}><View style={[s.altIc, ilerleme === undefined && { maxWidth: 920 }]}>{alt}</View></View> : null}
    </SafeAreaView>
  );
}

// ------------------------------------------------------------------ sorular

function Sorular({ taslakId }: { taslakId?: string }) {
  const router = useRouter();
  const { activeCompany, catalog, showToast } = useApp();
  const cid: string = activeCompany?.id || '';
  const adres: string = activeCompany?.adres || '';
  const [adim, setAdim] = useState(0);
  // Hızlı: bütün temel sorular tek ekranda, dokunarak. Ayrıntılı: anlatarak ya da adım adım.
  const [hizli, setHizli] = useState(!taslakId);
  const [durum, setDurum] = useState<ReklamDurum | null>(null);
  const [f, setF] = useState<Form>({ amac: '', konu: '', kampanya: '', iller: [], ilceler: [], ilgiler: [], kelimeler: [], yasMin: 18, yasMax: 65, kanallar: ['facebook', 'instagram'], telefon: '', site: '', gunlukButce: '', gun: 7 });
  const [foto, setFoto] = useState('');
  const [video, setVideo] = useState('');
  const [anlatim, setAnlatim] = useState('');
  const [anliyor, setAnliyor] = useState(false);
  const [anlasilan, setAnlasilan] = useState<Anlatim | null>(null);
  const [ozet, setOzet] = useState(false);
  const [ilgiAra, setIlgiAra] = useState('');
  const [asama, setAsama] = useState('');
  const [eskiFoto, setEskiFoto] = useState('');
  const [ilAra, setIlAra] = useState('');
  const [hazirliyor, setHazirliyor] = useState(false);
  const [hata, setHata] = useState('');
  const [fikirler, setFikirler] = useState<{ baslik: string; konu: string; neden: string }[]>([]);
  const [fikirBekle, setFikirBekle] = useState(false);
  const [kendi, setKendi] = useState(false);
  const yaz = (x: Partial<Form>) => { setF((o) => ({ ...o, ...x })); setHata(''); };

  useEffect(() => {
    if (!cid) return;
    let iptal = false;
    (async () => {
      const d: ReklamDurum | null = await api.reklam(`durum/${cid}`).catch(() => null);
      const t: Ilan | null = taslakId ? await api.reklam(`ilan/${taslakId}`).catch(() => null) : null;
      if (iptal) return;
      setDurum(d);
      if (t) {
        setEskiFoto(t.gorsel);
        setF({ amac: t.amac, konu: t.konu, kampanya: t.kampanya, iller: t.iller, ilceler: t.ilceler || [], ilgiler: t.ilgiler || [], kelimeler: t.kelimeler || [], yasMin: t.yasMin, yasMax: t.yasMax,
          kanallar: t.kanallar, telefon: t.telefon, site: t.site, gunlukButce: String(t.gunlukButce).replace('.', ','), gun: t.gun });
      } else if (d) {
        const telefon = d.firma.telefon || '', site = d.firma.site || '';
        const meta = d.meta.bagli && !!d.meta.hesapId, google = d.google.bagli && !!d.google.hesapId;
        const kanallar: Kanal[] = google && !meta ? ['google'] : google && site ? ['facebook', 'instagram', 'google'] : ['facebook', 'instagram'];
        const il = adrestenIl(adres);
        setF((o) => ({ ...o, telefon: o.telefon || telefon, site: o.site || site, kanallar, amac: o.amac || (google && !meta ? 'site' : 'whatsapp'), iller: o.iller.length || !il ? o.iller : [il] }));
      }
    })();
    return () => { iptal = true; };
  }, [cid, taslakId, adres]);

  const birim = (f.kanallar.some((k) => k !== 'google') ? durum?.meta.paraBirimi : durum?.google.paraBirimi) || durum?.meta.paraBirimi || durum?.google.paraBirimi || 'TRY';
  const hazirButce = birim === 'TRY' ? [250, 500, 1000] : [10, 20, 40];
  const gunluk = sayiya(f.gunlukButce);
  const urunler: string[] = useMemo(() => Array.from(new Set<string>((catalog || []).map((u) => u.urunAdi).filter(Boolean))).slice(0, 8), [catalog]);
  const ilceYaz = ilAra.trim().length >= 3 && !ILLER.some((i) => kucukTr(i) === kucukTr(ilAra.trim())) ? ilAra.trim() : '';
  const iller = ilAra ? ILLER.filter((i) => kucukTr(i).includes(kucukTr(ilAra)) && !f.iller.includes(i)).slice(0, 8) : [];

  const tamamlar = [!!f.amac, f.konu.trim().length >= 3, true,
    f.kanallar.length > 0 && (f.amac !== 'arama' || !!f.telefon.trim()) && (!(f.kanallar.includes('google') || f.amac === 'site') || !!f.site.trim()), gunluk > 0, true];
  const tek = hizli && !ozet;
  const tamam = ozet || (tek ? tamamlar.every(Boolean) : tamamlar[adim]);
  const yon = ozet ? '' : tek ? [2, 3, 4].map((i) => yonlendir(i, f, gunluk, birim)).filter(Boolean).pop() || '' : yonlendir(adim, f, gunluk, birim);

  const anlat = async () => {
    setAnliyor(true); setHata('');
    try {
      const a: Anlatim = await api.reklam('anlat', 'POST', { companyId: cid, metin: anlatim.trim() }, 90000);
      setAnlasilan(a);
      setF((o) => ({ ...o, amac: a.amac, konu: a.konu || o.konu, kampanya: a.kampanya, iller: a.iller, ilceler: a.ilceler, ilgiler: a.ilgiler, kelimeler: a.kelimeler,
        yasMin: a.yasMin, yasMax: a.yasMax, kanallar: a.kanallar, gun: a.gun, gunlukButce: a.gunlukButce ? String(a.gunlukButce).replace('.', ',') : o.gunlukButce }));
      setOzet(true);
    } catch (e: any) { setHata(e?.message || 'Anlayamadım, tekrar deneyin.'); } finally { setAnliyor(false); }
  };
  // "Villa bölgeleri" gibi tarifler: önerilen ilçeler, içinde oldukları ilin yerine geçer.
  const oneriler = (anlasilan?.onerilenIlceler || []).filter((x) => !f.ilceler.includes(x));
  const yalnizOnerilen = () => {
    const ic = oneriler.map((x) => kucukTr(x.split(',').pop()!.trim()));
    yaz({ ilceler: [...f.ilceler, ...oneriler].slice(0, 20), iller: f.iller.filter((i) => !ic.includes(kucukTr(i))) });
  };
  const git = (i: number) => { setOzet(false); setHata(''); setAdim(i); };

  const fikirAl = async () => {
    setFikirBekle(true);
    // Seçilmiş bir fikir varsa kutudaki yazı bizim önerimizdir, sahibinin notu diye geri gönderilmez.
    const not = fikirler.some((x) => x.konu === f.konu) ? '' : f.konu.trim();
    try { setFikirler((await api.reklam('fikir', 'POST', { companyId: cid, amac: f.amac || 'whatsapp', konu: not }, 90000)).fikirler); } catch (e: any) { showToast(e?.message || 'Fikir alınamadı'); } finally { setFikirBekle(false); }
  };
  // Bağlantı kabul etmeyen asistanlar (Türkiye'de Gemini, Meta AI) için de çalışan yol: kopyala, sor, yapıştır.
  const kendiSoru = `${activeCompany?.sirketAdi || 'İşletmem'} için Facebook, Instagram ve Google reklamı vereceğim.${urunler.length ? ` Sattıklarım: ${urunler.join(', ')}.` : ''} Amacım: ${f.amac ? AMAC[f.amac].ad.toLocaleLowerCase('tr-TR') : 'müşteri bulmak'}. Bana 3 farklı reklam fikri ver. Her biri 2 cümle olsun: ne tanıtılacak, neyi vurgulayacağız. Bilmediğin fiyat, indirim veya garanti yazma.`;

  const hazirla = async () => {
    setHazirliyor(true); setHata('');
    setAsama('');
    try {
      const ilan: Ilan = await api.reklam('hazirla', 'POST', {
        companyId: cid, amac: f.amac, konu: f.konu.trim(), kampanya: f.kampanya.trim(), iller: f.iller, ilceler: f.ilceler, ilgiler: f.ilgiler, kelimeler: f.kelimeler, yasMin: f.yasMin, yasMax: f.yasMax,
        kanallar: f.kanallar, telefon: f.telefon, site: f.site, gunlukButce: gunluk, gun: f.gun, taslakId: taslakId || '',
      }, 120000);
      if (video) {
        setAsama('Videonuz düzenleniyor');
        try { await api.reklamVideo(ilan.id, video); } catch (e: any) { showToast(e?.message || 'Video yüklenemedi'); }
      } else if (foto) {
        try { await api.reklam(`ilan/${ilan.id}/gorsel`, 'POST', { veri: foto }); } catch (e: any) { showToast(e?.message || 'Fotoğraf yüklenemedi'); }
      }
      router.replace({ pathname: '/(tabs)/reklam-olustur', params: { id: ilan.id } } as any);
    } catch (e: any) { setHata(e?.message || 'Reklam hazırlanamadı, tekrar deneyin.'); } finally { setHazirliyor(false); }
  };
  const ileri = () => {
    if (tek) { hazirla(); return; }
    if (ozet) { const eksik = tamamlar.indexOf(false); git(eksik >= 0 ? eksik : SORU.length - 1); return; }
    if (adim === SORU.length - 1) { hazirla(); return; }
    // Anlatarak kurduysa dolu sorular tekrar sorulmaz.
    const eksik = tamamlar.indexOf(false);
    if (!anlasilan) git(adim + 1); else if (eksik >= 0) git(eksik); else { setHata(''); setOzet(true); }
  };
  const geri = () => (tek && !hazirliyor ? router.replace('/(tabs)/ads-intel' as any) : ozet ? setOzet(false) : anlasilan && !hazirliyor && adim > 0 ? (setHata(''), setOzet(true)) : adim > 0 && !hazirliyor ? (setHata(''), setAdim(adim - 1)) : router.replace('/(tabs)/ads-intel' as any));
  const sec = async () => { try { const x = await fotografSec(); if (x) { setFoto(x); setVideo(''); } } catch (e: any) { showToast(e?.message || 'Fotoğraf seçilemedi'); } };

  const secVideo = async () => { try { const x = await videoSec(); if (x) { setVideo(x); setFoto(''); } } catch (e: any) { showToast(e?.message || 'Video seçilemedi'); } };

  const kanalSec = (k: Kanal) => yaz({ kanallar: f.kanallar.includes(k) ? f.kanallar.filter((x) => x !== k) : [...f.kanallar, k] });
  // Hızlı ekranda ve adım adım kurulumda aynı alanlar kullanılır.
  const bolgeAra = (
    <>
            <MotionInput style={s.girdi} value={ilAra} onChangeText={setIlAra} placeholder="Örnek: Yalova ya da Bodrum, Muğla" placeholderTextColor={theme.colors.textMuted} testID="reklam-il" />
            {iller.length ? <View style={s.cipler}>{iller.map((i) => <Cip key={i} ad={i} bas={() => { if (f.iller.length < 20) { yaz({ iller: [...f.iller, i] }); setIlAra(''); } }} id={`il-${i}`} />)}</View> : null}
            {ilceYaz && f.ilceler.length < 20 ? <View style={s.cipler}><Cip ad={`“${ilceYaz}” ilçesini ekle`} bas={() => { yaz({ ilceler: Array.from(new Set([...f.ilceler, ilceYaz])) }); setIlAra(''); }} id="ilce-ekle" /></View> : null}
    </>
  );
  const iletisim = (
    <>
          {f.amac === 'arama' || f.kanallar.includes('google') ? (
            <Alan ad="Telefon" ek={f.amac === 'arama' ? undefined : 'İsteğe bağlı'}><MotionInput style={s.girdi} value={f.telefon} onChangeText={(v) => yaz({ telefon: v })} keyboardType="phone-pad" placeholder="0532 123 45 67" placeholderTextColor={theme.colors.textMuted} testID="reklam-telefon" /></Alan>
          ) : null}
          {f.amac === 'site' || f.kanallar.includes('google') ? (
            <Alan ad="Web siteniz"><MotionInput style={s.girdi} value={f.site} onChangeText={(v) => yaz({ site: v })} autoCapitalize="none" keyboardType="url" placeholder="www.firmaniz.com" placeholderTextColor={theme.colors.textMuted} testID="reklam-site" /></Alan>
          ) : null}
    </>
  );
  const butce = (
        <>
          <Alan ad="Günlük bütçe">
            <View style={s.cipler}>{hazirButce.map((b) => <Cip key={b} ad={para(b, birim)} secili={gunluk === b} bas={() => yaz({ gunlukButce: String(b) })} id={`butce-${b}`} />)}</View>
            <MotionInput style={s.girdi} value={f.gunlukButce} onChangeText={(v) => yaz({ gunlukButce: v.replace(/[^\d.,]/g, '') })} keyboardType="decimal-pad" placeholder="Başka tutar" placeholderTextColor={theme.colors.textMuted} testID="reklam-butce" />
          </Alan>
          <Alan ad="Kaç gün sürsün?"><View style={s.cipler}>{[3, 7, 14, 30].map((g) => <Cip key={g} ad={`${g} gün`} secili={f.gun === g} bas={() => yaz({ gun: g })} />)}</View></Alan>
          {gunluk > 0 ? (
            <View style={s.toplam} testID="reklam-toplam">
              <Text style={s.metin}>Toplam</Text>
              <Text style={s.toplamSayi}>{para(gunluk * f.gun, birim)}</Text>
              <Text style={s.kucuk}>Reklam süresi bitince kendiliğinden durur. Dilediğiniz gün kapatabilirsiniz.</Text>
            </View>
          ) : null}
        </>
  );

  if (hazirliyor) return <Hazirliyor asama={asama} />;
  return (
    <Cerceve key={ozet ? 'ozet' : tek ? 'hizli' : adim} geri={geri} sag={ozet || tek ? undefined : `${adim + 1}/${SORU.length}`} ilerleme={tek ? tamamlar.filter(Boolean).length / tamamlar.length : ozet ? 0.8 : (adim + 1) / SORU.length} alt={
      <TouchableOpacity style={[s.ana, !tamam && { opacity: 0.4 }]} onPress={ileri} disabled={!tamam} testID="reklam-ileri" accessibilityRole="button">
        <Text style={s.anaYazi}>{ozet ? 'Doğru, devam et' : !tek && adim < SORU.length - 1 ? 'Devam' : 'Reklamımı hazırla'}</Text>
      </TouchableOpacity>}>
      <Text style={s.soru} accessibilityRole="header">{ozet ? 'Şöyle anladım' : tek ? 'Reklamınızı kuralım' : adim === 0 && durum?.yapayZeka !== false ? 'Nasıl bir reklam istiyorsunuz?' : SORU[adim]}</Text>
      {hata ? <Text style={s.hata}>{hata}</Text> : null}

      {!ozet && adim === 0 ? (
        <View style={s.cipler}>
          <Cip ad="Hızlı sorular" secili={hizli} bas={() => { setHata(''); setHizli(true); }} id="mod-hizli" />
          <Cip ad={durum?.yapayZeka === false ? 'Adım adım' : 'Anlatarak'} secili={!hizli} bas={() => { setHata(''); setHizli(false); }} id="mod-anlat" />
        </View>
      ) : null}

      {tek ? (
        <>
          <Alan ad="Ne satıyorsunuz?">
            <MotionInput style={s.girdi} value={f.konu} onChangeText={(v) => yaz({ konu: v })} maxLength={1500} placeholder="Örnek: Bioklimatik pergola" placeholderTextColor={theme.colors.textMuted} accessibilityLabel="Ürün veya hizmet" testID="hizli-konu" />
            {urunler.length ? <View style={s.cipler}>{urunler.map((u) => <Cip key={u} ad={u} secili={f.konu === u} bas={() => yaz({ konu: u })} />)}</View> : null}
          </Alan>
          <Alan ad="Hangi bölgede?" ek={f.iller.length || f.ilceler.length ? undefined : 'Seçmezseniz tüm Türkiye'}>
            {f.iller.length || f.ilceler.length ? (
              <View style={s.cipler}>
                {f.iller.map((i) => <Cip key={i} ad={i} secili kaldir bas={() => yaz({ iller: f.iller.filter((x) => x !== i) })} />)}
                {f.ilceler.map((i) => <Cip key={i} ad={i} secili kaldir bas={() => yaz({ ilceler: f.ilceler.filter((x) => x !== i) })} />)}
              </View>
            ) : null}
            {bolgeAra}
          </Alan>
          <Alan ad="Nerede yayınlansın?">
            <View style={s.cipler}>{(Object.keys(KANAL) as Kanal[]).map((k) => <Cip key={k} ad={KANAL[k].ad} secili={f.kanallar.includes(k)} bas={() => kanalSec(k)} id={`hizli-${k}`} />)}</View>
          </Alan>
          <Alan ad="Müşteri ne yapsın?">
            <View style={s.cipler}>{(Object.keys(AMAC) as Amac[]).map((a) => <Cip key={a} ad={AMAC[a].ad} secili={f.amac === a} bas={() => yaz({ amac: a })} id={`hizli-${a}`} />)}</View>
          </Alan>
          {iletisim}
          {butce}
          <TouchableOpacity style={s.metinDugme} onPress={() => { setHizli(false); git(1); }} testID="hizli-ayrinti" accessibilityRole="button"><Text style={s.link}>Kampanya, yaş, ilgi alanı ve fotoğraf da ekle</Text></TouchableOpacity>
        </>
      ) : null}

      {ozet ? (
        <>
          {anlasilan?.not ? <Text style={s.bilgi}>{anlasilan.not}</Text> : null}
          <View style={s.liste} testID="reklam-ozet">
            {([
              ['Ne yapsın', f.amac ? AMAC[f.amac].ad : '', 0],
              ['Ürün', [f.konu, f.kampanya].filter(Boolean).join(' '), 1],
              ['Bölge', [...f.iller, ...f.ilceler.map((x) => x.split(',')[0])].join(', ') || 'Tüm Türkiye', 2],
              ['Kimler', [yasAdi(f.yasMin, f.yasMax), ...f.ilgiler].join(', '), 2],
              ['Arananlar', f.kelimeler.join(', ') || 'Yapay zekâ seçecek', 2],
              ['Nerede', f.kanallar.map((k) => KANAL[k].ad).join(', '), 3],
              ['Bütçe', gunluk ? `Günde ${para(gunluk, birim)}, ${f.gun} gün, toplam ${para(gunluk * f.gun, birim)}` : '', 4],
            ] as [string, string, number][]).filter(([ad]) => ad !== 'Arananlar' || f.kanallar.includes('google')).map(([ad, deger, i]) => (
              <TouchableOpacity key={ad} style={s.listeSatir} onPress={() => git(i)} accessibilityRole="button" accessibilityLabel={`${ad}: ${deger || 'eksik'}. Değiştir`} testID={`ozet-${ad}`}>
                <Text style={[s.kucuk, { width: 82 }]}>{ad}</Text>
                <Text style={[s.metin, { flex: 1 }, deger ? { color: theme.colors.text } : { color: theme.colors.goldText, fontWeight: '700' }]}>{deger || 'Eksik, sorulacak'}</Text>
                <Ionicons name="pencil" size={16} color={theme.colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
          {oneriler.length ? (
            <View style={[s.kutu, { gap: 10 }]} testID="reklam-onerilen-bolge">
              <Text style={s.alanAd}>Anlattığınıza uygun ilçeler</Text>
              <Text style={s.metin}>{oneriler.join(' · ')}</Text>
              <TouchableOpacity style={s.ikincil} onPress={yalnizOnerilen} testID="reklam-onerilen-sec" accessibilityRole="button"><Text style={s.link}>İlin tamamı yerine buraları seç</Text></TouchableOpacity>
            </View>
          ) : null}
          {yonlendir(4, f, gunluk, birim) ? <Yon metin={yonlendir(4, f, gunluk, birim)} /> : null}
        </>
      ) : null}

      {!ozet && !hizli && adim === 0 && durum?.yapayZeka !== false ? (
        <View style={[s.kutu, { gap: 12 }]}>
          <Text style={s.alanAd}>Anlatın, gerisini ben doldurayım</Text>
          <MotionInput style={[s.girdi, s.uzun]} multiline value={anlatim} onChangeText={setAnlatim} maxLength={3000} placeholder="Örnek: Bodrum ve Çeşme’de villası, oteli olanlara pergola reklamı vereceğim. Golf oynayanlar, BMW’si olanlar görsün. Günlük bütçem 100 TL." placeholderTextColor={theme.colors.textMuted} accessibilityLabel="Reklamınızı anlatın" testID="reklam-anlatim" />
          <Mikrofon deger={anlatim} yaz={setAnlatim} hata={showToast} />
          {anlatim.trim().length >= 10 ? (
            <TouchableOpacity style={s.ana} onPress={anlat} disabled={anliyor} testID="reklam-anlat" accessibilityRole="button">
              {anliyor ? <ActivityIndicator color="#fff" /> : <Text style={s.anaYazi}>Reklamımı kur</Text>}
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
      {!ozet && !hizli && adim === 0 && durum?.yapayZeka !== false ? <Text style={s.alanAd}>Ya da sırayla seçin: müşteri ne yapsın?</Text> : null}
      {!ozet && !hizli && adim === 0 ? (Object.keys(AMAC) as Amac[]).map((a) => (
        <Secenek key={a} ikon={AMAC[a].ikon} ad={AMAC[a].ad} alt={AMAC[a].alt} secili={f.amac === a} bas={() => yaz({ amac: a })} id={`amac-${a}`} />
      )) : null}

      {!ozet && !hizli && adim === 1 ? (
        <>
          <MotionInput style={[s.girdi, s.uzun]} multiline value={f.konu} onChangeText={(v) => yaz({ konu: v })} maxLength={1500} placeholder="Örnek: Balkonlar için katlanır cam. Ücretsiz keşif yapıyoruz, 2 yıl garanti veriyoruz." placeholderTextColor={theme.colors.textMuted} accessibilityLabel="Ürün veya hizmet" testID="reklam-konu" />
          <TouchableOpacity style={s.ikincil} onPress={fikirAl} disabled={fikirBekle} testID="reklam-fikir" accessibilityRole="button">
            {fikirBekle ? <ActivityIndicator size="small" color={theme.colors.primary} /> : <Ionicons name="bulb-outline" size={19} color={theme.colors.primary} />}
            <Text style={s.link}>{fikirBekle ? 'Fikirler hazırlanıyor…' : fikirler.length ? 'Başka fikirler ver' : 'Bana reklam fikri ver'}</Text>
          </TouchableOpacity>
          {fikirler.map((x, i) => (
            <TouchableOpacity key={x.baslik} style={[s.yazi, f.konu === x.konu && s.yaziSecili]} onPress={() => yaz({ konu: x.konu })} testID={`reklam-fikir-${i}`} accessibilityRole="radio" accessibilityState={{ checked: f.konu === x.konu }}>
              <Text style={s.yaziBaslik}>{x.baslik}</Text>
              <Text style={s.metin}>{x.konu}</Text>
              <Text style={s.kucuk}>{x.neden}</Text>
            </TouchableOpacity>
          ))}
          {urunler.length && !fikirler.length ? (
            <View style={{ gap: 8 }}>
              <Text style={s.kucuk}>Kataloğunuzdan seçin</Text>
              <View style={s.cipler}>{urunler.map((u) => <Cip key={u} ad={u} secili={f.konu.includes(u)} bas={() => { if (!f.konu.includes(u)) yaz({ konu: f.konu.trim() ? `${f.konu.trim()}, ${u}` : u }); }} />)}</View>
            </View>
          ) : null}
          <Alan ad="Kampanya veya indirim var mı?" ek="İsteğe bağlı">
            <MotionInput style={s.girdi} value={f.kampanya} onChangeText={(v) => yaz({ kampanya: v })} maxLength={500} placeholder="Örnek: Ocak sonuna kadar %15 indirim" placeholderTextColor={theme.colors.textMuted} testID="reklam-kampanya" />
          </Alan>
          <TouchableOpacity style={[s.baslikSatir, s.metinDugme]} onPress={() => setKendi(!kendi)} testID="reklam-kendi-ai" accessibilityRole="button" accessibilityState={{ expanded: kendi }}>
            <Text style={s.link}>ChatGPT, Gemini, Claude ya da Meta AI’ye sorun</Text>
            <Ionicons name={kendi ? 'chevron-up' : 'chevron-down'} size={17} color={theme.colors.primary} />
          </TouchableOpacity>
          {kendi ? (
            <View style={[s.kutu, { gap: 10 }]}>
              <Text style={s.kucuk}>Bu soruyu kopyalayıp kullandığınız yapay zekâya yapıştırın. Beğendiğiniz fikri yukarıdaki kutuya yazın.</Text>
              <Text style={s.metin} selectable>{kendiSoru}</Text>
              <View style={{ alignSelf: 'flex-start' }}><CopyButton text={kendiSoru} testID="reklam-soru-kopyala" /></View>
            </View>
          ) : null}
        </>
      ) : null}

      {!ozet && !hizli && adim === 2 ? (
        <>
          <Alan ad="Hangi il ya da ilçeler?" ek={f.iller.length || f.ilceler.length ? undefined : 'Seçmezseniz tüm Türkiye'}>
            {f.ilceler.length ? <View style={s.cipler}>{f.ilceler.map((i) => <Cip key={i} ad={i} secili kaldir bas={() => yaz({ ilceler: f.ilceler.filter((x) => x !== i) })} />)}</View> : null}
            {f.iller.length ? <View style={s.cipler}>{f.iller.map((i) => <Cip key={i} ad={i} secili kaldir bas={() => yaz({ iller: f.iller.filter((x) => x !== i) })} />)}</View> : null}
            {bolgeAra}
          </Alan>
          <Alan ad="Yaş"><View style={s.cipler}>{YASLAR.map((y, i) => <Cip key={y.ad} ad={y.ad} secili={f.yasMin === y.min && f.yasMax === y.max} bas={() => yaz({ yasMin: y.min, yasMax: y.max })} id={`yas-${i}`} />)}{YASLAR.some((y) => f.yasMin === y.min && f.yasMax === y.max) ? null : <Cip ad={yasAdi(f.yasMin, f.yasMax)} secili bas={() => {}} />}</View></Alan>
          <Alan ad="Neyle ilgilensinler?" ek="Boşsa platformlar kendisi bulur">
            {f.ilgiler.length ? <View style={s.cipler}>{f.ilgiler.map((i) => <Cip key={i} ad={i} secili kaldir bas={() => yaz({ ilgiler: f.ilgiler.filter((x) => x !== i) })} />)}</View> : null}
            <MotionInput style={s.girdi} value={ilgiAra} onChangeText={setIlgiAra} maxLength={60} placeholder="Örnek: Golf, BMW" placeholderTextColor={theme.colors.textMuted} testID="reklam-ilgi" />
            {ilgiAra.trim().length >= 2 && f.ilgiler.length < 10 ? <View style={s.cipler}><Cip ad={`“${ilgiAra.trim()}” ekle`} bas={() => { yaz({ ilgiler: Array.from(new Set([...f.ilgiler, ...ilgiAra.split(',').map((x) => x.trim()).filter(Boolean)])).slice(0, 10) }); setIlgiAra(''); }} id="ilgi-ekle" /></View> : null}
          </Alan>
        </>
      ) : null}

      {!ozet && !hizli && adim === 3 ? (
        <>
          {(Object.keys(KANAL) as Kanal[]).map((k) => (
            <Secenek key={k} ikon={KANAL[k].ikon} renk={KANAL[k].renk} ad={KANAL[k].ad} coklu id={`kanal-${k}`}
              alt={k === 'google' ? 'Google’da sizi arayanlara çıkar. Web siteniz olmalı.' : k === 'facebook' ? 'Ana sayfada gezinenlere çıkar' : 'Akışta ve hikâyelerde çıkar'}
              secili={f.kanallar.includes(k)} bas={() => kanalSec(k)} />
          ))}
          {iletisim}
        </>
      ) : null}

      {!ozet && !hizli && adim === 4 ? (
        butce
      ) : null}

      {!ozet && !hizli && adim === 5 ? (
        <>
          <Text style={s.metin}>{f.kanallar.some((k) => k !== 'google') ? 'Kendi işinizden gerçek bir fotoğraf en iyi sonucu verir. Şimdi yoksa sonra da ekleyebilirsiniz.' : 'Google arama reklamında fotoğraf gerekmez, geçebilirsiniz.'}</Text>
          <TouchableOpacity style={s.foto} onPress={sec} testID="reklam-foto" accessibilityRole="button" accessibilityLabel="Fotoğraf seç">
            {video ? <><Ionicons name="videocam" size={34} color={theme.colors.primary} /><Text style={s.link}>Video seçildi</Text></> : foto || eskiFoto ? <Image source={{ uri: foto || eskiFoto }} style={s.fotoIc} resizeMode="cover" /> : <><Ionicons name="image-outline" size={34} color={theme.colors.primary} /><Text style={s.link}>Fotoğraf seç</Text></>}
          </TouchableOpacity>
          {foto || eskiFoto || video ? <TouchableOpacity onPress={sec} style={s.metinDugme}><Text style={s.link}>{video ? 'Onun yerine fotoğraf seç' : 'Başka fotoğraf seç'}</Text></TouchableOpacity> : null}
          {f.kanallar.some((k) => k !== 'google') ? (durum?.meta.bagli && durum.meta.hesapId ? (
            <>
              <TouchableOpacity style={s.ikincil} onPress={secVideo} testID="reklam-video" accessibilityRole="button"><Ionicons name="videocam-outline" size={19} color={theme.colors.primary} /><Text style={s.link}>{video ? 'Başka video seç' : 'Video seç'}</Text></TouchableOpacity>
              <Text style={s.kucuk}>Videoyu reklam boyutuna getiririm, ilk 30 saniyesini alırım, ses seviyesini dengelerim.</Text>
            </>
          ) : <Text style={s.kucuk}>Video eklemek için önce Facebook hesabınızı bağlayın. Fotoğrafı şimdi seçebilirsiniz.</Text>) : null}
        </>
      ) : null}
      {yon ? <Yon metin={yon} /> : null}
    </Cerceve>
  );
}

function Hazirliyor({ asama }: { asama: string }) {
  return (
    <SafeAreaView style={[s.container, s.ortala]} testID="reklam-hazirlaniyor">
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={s.soru}>{asama || 'Reklamınız hazırlanıyor'}</Text>
      <Text style={[s.metin, { textAlign: 'center', maxWidth: 340 }]}>{asama ? 'Boyutu ve sesi ayarlanıp reklam hesabınıza yükleniyor. Birkaç dakika sürebilir, sayfayı kapatmayın.' : 'Yapay zekâ yazıları, arama kelimelerini ve bütçe dağılımını hazırlıyor. Bir dakikaya yakın sürebilir.'}</Text>
    </SafeAreaView>
  );
}

// ------------------------------------------------------------------ inceleme

function Inceleme({ id }: { id: string }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { showToast } = useApp();
  const [ilan, setIlan] = useState<Ilan | null>(null);
  const [durum, setDurum] = useState<ReklamDurum | null>(null);
  const [hata, setHata] = useState('');
  const [gorunum, setGorunum] = useState<Kanal>('facebook');
  const [duzen, setDuzen] = useState<null | 'yazi' | 'google'>(null);
  const [onay, setOnay] = useState(false);
  const [sil, setSil] = useState(false);
  const [mesgul, setMesgul] = useState('');
  const [kitle, setKitle] = useState<{ hazir: boolean; bulunan: string[]; bulunamayan: string[] } | null>(null);

  const yukle = async () => {
    setHata('');
    try {
      const x: Ilan = await api.reklam(`ilan/${id}`);
      setIlan(x); setGorunum((g) => (x.kanallar.includes(g) ? g : x.kanallar[0] || 'facebook'));
      setDurum(await api.reklam(`durum/${x.companyId}`).catch(() => null));
      if (x.durum === 'taslak' && (x.ilgiler?.length || x.ilceler?.length) && x.kanallar.some((k) => k !== 'google')) setKitle(await api.reklam(`ilan/${id}/kitle`).catch(() => null));
    } catch (e: any) { setHata(e?.message || 'Reklam açılamadı.'); }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { yukle(); }, [id]);

  const kaydet = async (x: object) => {
    setMesgul('kaydet');
    try { setIlan(await api.reklam(`ilan/${id}`, 'PATCH', x)); return true; } catch (e: any) { showToast(e?.message || 'Kaydedilemedi'); return false; } finally { setMesgul(''); }
  };
  const fotoDegistir = async () => {
    try {
      const veri = await fotografSec();
      if (!veri) return;
      setMesgul('foto');
      await api.reklam(`ilan/${id}/gorsel`, 'POST', { veri });
      setIlan(await api.reklam(`ilan/${id}`));
    } catch (e: any) { showToast(e?.message || 'Fotoğraf yüklenemedi'); } finally { setMesgul(''); }
  };
  const videoDegistir = async () => {
    try {
      const uri = await videoSec();
      if (!uri) return;
      setMesgul('video');
      setIlan(await api.reklamVideo(id, uri));
    } catch (e: any) { showToast(e?.message || 'Video yüklenemedi'); } finally { setMesgul(''); }
  };
  const yayinla = async () => {
    if (!ilan) return;
    setOnay(false); setMesgul('yayin');
    try { setIlan(await api.reklam(`ilan/${id}/yayinla`, 'POST', { onayToplam: ilan.toplam, onayParaBirimi: ilan.paraBirimi }, 180000)); } catch (e: any) {
      showToast(e?.message || 'Yayınlanamadı'); await yukle();
    } finally { setMesgul(''); }
  };
  const merkez = () => router.replace('/(tabs)/ads-intel' as any);
  const bitir = async () => { try { await api.reklam(`ilan/${id}/bitir`, 'POST', {}); merkez(); } catch (e: any) { showToast(e?.message || 'Olmadı, tekrar deneyin'); } };
  const kaldir = async () => { setSil(false); try { await api.reklam(`ilan/${id}`, 'DELETE'); showToast('Taslak silindi'); merkez(); } catch (e: any) { showToast(e?.message || 'Silinemedi'); } };

  if (!ilan) return <Cerceve geri={merkez}>{hata ? <TouchableOpacity onPress={yukle}><Text style={s.hata}>{hata} Tekrar denemek için dokunun.</Text></TouchableOpacity> : <ActivityIndicator color={theme.colors.primary} />}</Cerceve>;

  if (ilan.durum === 'yayinda') {
    return (
      <SafeAreaView style={[s.container, s.ortala]} testID="reklam-yayinda">
        <View style={s.tamam}><Ionicons name="checkmark" size={38} color="#fff" /></View>
        <Text style={s.soru}>Reklamınız gönderildi</Text>
        <Text style={[s.metin, { textAlign: 'center', maxWidth: 360 }]}>Platformlar reklamı kontrol eder, çoğu zaman bir gün içinde yayına girer. Sonuçları Reklam Merkezi’nden izleyin.</Text>
        <TouchableOpacity style={[s.ana, { alignSelf: 'center', paddingHorizontal: 28 }]} onPress={merkez} testID="reklam-merkeze-don"><Text style={s.anaYazi}>Reklam Merkezi’ne dön</Text></TouchableOpacity>
      </SafeAreaView>
    );
  }

  const yayinliyor = mesgul === 'yayin';
  const askida = ilan.durum === 'yayinlaniyor' && !yayinliyor;
  const kismi = Object.keys(ilan.dis || {}).length > 0;
  const hatalar = Object.entries(ilan.hatalar || {}) as ['meta' | 'google', string][];
  const platformAd = (p: string) => (p === 'meta' ? 'Facebook / Instagram' : 'Google');
  const baglanmali = ilan.eksikler.some((e) => /hesab|sayfa/i.test(e));
  const meta = ilan.kanallar.some((k) => k !== 'google');
  const sayfa = (gorunum === 'instagram' ? durum?.meta.igAdi : durum?.meta.sayfaAdi) || durum?.meta.sayfaAdi || '';
  const genis = width >= 900;

  return (
    <Cerceve geri={merkez} alt={
      <View style={s.yayinSatir}>
        <View style={{ flex: 1 }}>
          <Text style={s.toplamKucuk}>{para(ilan.toplam, ilan.paraBirimi)}</Text>
          <Text style={s.kucuk}>{ilan.gun} gün, günde {para(ilan.toplam / ilan.gun, ilan.paraBirimi)}</Text>
        </View>
        <TouchableOpacity style={[s.ana, { paddingHorizontal: 30 }, (!!ilan.eksikler.length || !!mesgul || askida) && { opacity: 0.4 }]} disabled={!!ilan.eksikler.length || !!mesgul || askida} onPress={() => setOnay(true)} testID="reklam-yayinla">
          {yayinliyor ? <ActivityIndicator color="#fff" /> : <Text style={s.anaYazi}>{kismi ? 'Kalanı yayınla' : 'Yayınla'}</Text>}
        </TouchableOpacity>
      </View>}>
      {yayinliyor ? <Text style={s.bilgi}>Reklam kuruluyor, bu sayfayı kapatmayın.</Text> : null}
      {askida ? <TouchableOpacity onPress={yukle}><Text style={s.bilgi}>Reklam yayınlanıyor. Durumu görmek için dokunun.</Text></TouchableOpacity> : null}
      {hatalar.map(([p, h]) => (
        <View key={p} style={s.hataKutu} testID={`reklam-hata-${p}`}><Text style={s.hataBaslik}>{platformAd(p)} tarafında yayınlanamadı</Text><Text style={s.hataMetin}>{h}</Text></View>
      ))}
      {kismi ? (
        <View style={s.kutu}>
          <Text style={s.metin}>{Object.keys(ilan.dis).map(platformAd).join(' ve ')} reklamınız yayında. Sorunu düzeltip kalanı yayınlayabilir ya da böyle bırakabilirsiniz.</Text>
          <TouchableOpacity onPress={bitir} style={s.metinDugme} testID="reklam-bitir"><Text style={s.link}>Böyle kalsın</Text></TouchableOpacity>
        </View>
      ) : null}
      {ilan.eksikler.length ? (
        <View style={s.eksikKutu} testID="reklam-eksikler">
          <Text style={s.eksikBaslik}>Yayınlamadan önce</Text>
          {ilan.eksikler.map((e) => <View key={e} style={s.eksik}><Ionicons name="ellipse-outline" size={15} color={theme.colors.goldText} style={{ marginTop: 3 }} /><Text style={s.eksikYazi}>{e}</Text></View>)}
          {baglanmali ? <TouchableOpacity style={s.eksikDugme} onPress={merkez} testID="reklam-hesaplara-git"><Text style={s.anaYazi}>Hesaplarıma git</Text></TouchableOpacity> : null}
        </View>
      ) : null}

      <View style={[{ gap: 24 }, genis && { flexDirection: 'row', alignItems: 'flex-start' }]}>
        <View style={[{ gap: 12 }, genis && { width: 400 }]}>
          {ilan.kanallar.length > 1 ? (
            <View style={s.cipler}>{ilan.kanallar.map((k) => <Cip key={k} ad={KANAL[k].ad} secili={gorunum === k} bas={() => setGorunum(k)} id={`gorunum-${k}`} />)}</View>
          ) : null}
          {gorunum === 'google' ? <GoogleOnizleme ilan={ilan} /> : <GonderiOnizleme ilan={ilan} sayfa={sayfa} instagram={gorunum === 'instagram'} />}
          <Text style={[s.kucuk, { textAlign: 'center' }]}>Örnek görünümdür, yerine göre küçük farklar olur.</Text>
          {meta ? (
            <TouchableOpacity style={s.ikincil} onPress={fotoDegistir} disabled={!!mesgul} testID="reklam-foto-degistir">
              {mesgul === 'foto' ? <ActivityIndicator size="small" color={theme.colors.primary} /> : <Ionicons name="image-outline" size={18} color={theme.colors.primary} />}
              <Text style={s.link}>{ilan.video ? 'Video yerine fotoğraf kullan' : ilan.gorsel ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}</Text>
            </TouchableOpacity>
          ) : null}
          {meta && durum?.meta.bagli && durum.meta.hesapId && !ilan.dis?.meta ? (
            <TouchableOpacity style={s.ikincil} onPress={videoDegistir} disabled={!!mesgul} testID="reklam-video-degistir">
              {mesgul === 'video' ? <ActivityIndicator size="small" color={theme.colors.primary} /> : <Ionicons name="videocam-outline" size={18} color={theme.colors.primary} />}
              <Text style={s.link}>{mesgul === 'video' ? 'Video düzenleniyor, birkaç dakika sürebilir' : ilan.video ? 'Videoyu değiştir' : 'Video ekle'}</Text>
            </TouchableOpacity>
          ) : null}
          {ilan.video?.kesildi ? <Text style={s.kucuk}>Videonun ilk 30 saniyesi alındı.</Text> : null}
        </View>

        <View style={[{ gap: 22 }, genis && { flex: 1 }]}>
          {meta ? (
            <View style={{ gap: 10 }}>
              <View style={s.baslikSatir}><Text style={s.altBaslik}>Yazıyı seçin</Text><TouchableOpacity style={s.metinDugme} onPress={() => setDuzen('yazi')} testID="reklam-yazi-duzenle"><Text style={s.link}>Düzenle</Text></TouchableOpacity></View>
              {ilan.plan.metinler.map((m, i) => (
                <TouchableOpacity key={i} style={[s.yazi, ilan.seciliMetin === i && s.yaziSecili]} onPress={() => { if (i !== ilan.seciliMetin) kaydet({ seciliMetin: i }); }} disabled={!!mesgul} accessibilityRole="radio" accessibilityState={{ checked: ilan.seciliMetin === i }} testID={`reklam-metin-${i}`}>
                  <Text style={s.yaziBaslik}>{m.baslik}</Text>
                  <Text style={s.kucuk} numberOfLines={3}>{m.metin}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          {ilan.kanallar.includes('google') ? (
            <View style={{ gap: 8 }}>
              <View style={s.baslikSatir}><Text style={s.altBaslik}>Google’da aranınca</Text><TouchableOpacity style={s.metinDugme} onPress={() => setDuzen('google')} testID="reklam-google-duzenle"><Text style={s.link}>Düzenle</Text></TouchableOpacity></View>
              <Text style={s.metin}>{ilan.plan.anahtarKelimeler.slice(0, 8).join(', ')}{ilan.plan.anahtarKelimeler.length > 8 ? ` ve ${ilan.plan.anahtarKelimeler.length - 8} arama daha` : ''}</Text>
            </View>
          ) : null}
          <View style={{ gap: 8 }}>
            <View style={s.baslikSatir}><Text style={s.altBaslik}>Ayarlar</Text>{!kismi ? <TouchableOpacity style={s.metinDugme} onPress={() => router.setParams({ duzenle: '1' } as any)} testID="reklam-sorulara-don"><Text style={s.link}>Soruları değiştir</Text></TouchableOpacity> : null}</View>
            <Satir ad="Amaç" deger={AMAC[ilan.amac].ad} />
            <Satir ad="Görecekler" deger={`${[...ilan.iller, ...(ilan.ilceler || []).map((x) => x.split(',')[0])].join(', ') || 'Tüm Türkiye'}. ${yasAdi(ilan.yasMin, ilan.yasMax)}`} />
            {ilan.ilgiler?.length && meta ? <Satir ad="İlgi alanları" deger={(kitle?.hazir ? kitle.bulunan : ilan.ilgiler).join(', ') || 'Yok'} /> : null}
            {kitle?.bulunamayan.length ? <Text style={s.kucuk} testID="reklam-bulunamayan">Facebook’ta karşılığı yok: {kitle.bulunamayan.join(', ')}. İlgi alanıysa atlanır, bölgeyse yayından önce değiştirin.</Text> : null}
            {ilan.dagilim.meta && ilan.dagilim.google ? <Satir ad="Günlük dağılım" deger={`Facebook / Instagram ${para(ilan.dagilim.meta, ilan.paraBirimi)}, Google ${para(ilan.dagilim.google, ilan.paraBirimi)}`} /> : null}
          </View>
          {ilan.plan.neden ? <View style={{ gap: 4 }}><Text style={s.altBaslik}>Neden böyle hazırlandı?</Text><Text style={s.metin}>{ilan.plan.neden}</Text></View> : null}
          {!kismi ? <TouchableOpacity style={[s.metinDugme, { alignSelf: 'flex-start' }]} onPress={() => setSil(true)} testID="reklam-sil"><Text style={s.silYazi}>Taslağı sil</Text></TouchableOpacity> : null}
        </View>
      </View>

      <Duzenle tur={duzen} ilan={ilan} kapat={() => setDuzen(null)} mesgul={!!mesgul} kaydet={async (x) => { if (await kaydet(x)) setDuzen(null); }} />
      <SheetModal visible={onay} onClose={() => setOnay(false)} title={`${para(ilan.toplam, ilan.paraBirimi)} harcansın mı?`} footer={
        <TouchableOpacity style={s.ana} onPress={yayinla} testID="reklam-yayin-onay"><Text style={s.anaYazi}>Onayla ve yayınla</Text></TouchableOpacity>}>
        <View style={{ gap: 10 }}>
          <Text style={s.metin}>{ilan.gun} gün boyunca en çok bu tutar harcanır. Para, reklam hesabınıza kayıtlı karttan Meta ve Google tarafından alınır; vergi ayrıca eklenebilir.</Text>
          {ilan.kanallar.includes('google') && !ilan.dis?.google ? <Text style={s.metin}>Google bazı günler günlük bütçenin üstünde, bazı günler altında harcayabilir.</Text> : null}
        </View>
      </SheetModal>
      <SheetModal visible={sil} onClose={() => setSil(false)} title="Taslak silinsin mi?" footer={
        <TouchableOpacity style={[s.ana, { backgroundColor: '#DC2626' }]} onPress={kaldir} testID="reklam-sil-onay"><Text style={s.anaYazi}>Sil</Text></TouchableOpacity>}>
        <Text style={s.metin}>Hazırlanan yazılar ve fotoğraf silinir, geri alınamaz.</Text>
      </SheetModal>
    </Cerceve>
  );
}

function Duzenle({ tur, ilan, kapat, kaydet, mesgul }: { tur: null | 'yazi' | 'google'; ilan: Ilan; kapat: () => void; kaydet: (x: object) => void; mesgul: boolean }) {
  const m = ilan.plan.metinler[ilan.seciliMetin];
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [c, setC] = useState('');
  const [site, setSite] = useState('');
  const [tel, setTel] = useState('');
  useEffect(() => {
    if (tur === 'yazi') { setA(m?.baslik || ''); setB(m?.metin || ''); }
    if (tur === 'google') {
      setA(ilan.plan.googleBasliklar.join('\n')); setB(ilan.plan.googleAciklamalar.join('\n')); setC(ilan.plan.anahtarKelimeler.join('\n'));
      setSite(ilan.site); setTel(ilan.telefon);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tur]);
  const satirlar = (x: string) => x.split('\n').map((y) => y.trim()).filter(Boolean);
  const yazi = tur !== 'google';
  const uzunlar = yazi ? [] : [...satirlar(a).filter((x) => x.length > 30), ...satirlar(b).filter((x) => x.length > 90)];
  const gecerli = yazi ? !!b.trim() : !uzunlar.length;
  const bas = () => kaydet(yazi
    ? { plan: { metinler: ilan.plan.metinler.map((x, i) => (i === ilan.seciliMetin ? { baslik: a, metin: b } : x)) } }
    : { plan: { googleBasliklar: satirlar(a), googleAciklamalar: satirlar(b), anahtarKelimeler: satirlar(c) }, site, telefon: tel });
  return (
    <SheetModal visible={!!tur} onClose={kapat} scroll title={yazi ? 'Yazıyı düzenle' : 'Google reklamını düzenle'} footer={
      <TouchableOpacity style={[s.ana, (!gecerli || mesgul) && { opacity: 0.4 }]} disabled={!gecerli || mesgul} onPress={bas} testID="reklam-duzen-kaydet"><Text style={s.anaYazi}>Kaydet</Text></TouchableOpacity>}>
      <View style={{ gap: 16, paddingBottom: 12 }}>
        <Alan ad={yazi ? 'Başlık' : 'Başlıklar'} ek={yazi ? undefined : 'Her satıra bir tane, en çok 30 harf'}><MotionInput style={[s.girdi, !yazi && s.uzun]} multiline={!yazi} value={a} onChangeText={setA} maxLength={yazi ? 60 : 800} testID="duzen-baslik" /></Alan>
        <Alan ad={yazi ? 'Yazı' : 'Açıklamalar'} ek={yazi ? undefined : 'Her satıra bir tane, en çok 90 harf'}><MotionInput style={[s.girdi, s.uzun]} multiline value={b} onChangeText={setB} maxLength={1000} testID="duzen-metin" /></Alan>
        {uzunlar.length ? <Text style={s.hata}>Çok uzun: “{uzunlar[0]}”</Text> : null}
        {!yazi ? (
          <>
            <Alan ad="Arama kelimeleri" ek="Her satıra bir tane"><MotionInput style={[s.girdi, s.uzun]} multiline value={c} onChangeText={setC} maxLength={2000} /></Alan>
            <Alan ad="Web siteniz"><MotionInput style={s.girdi} value={site} onChangeText={setSite} autoCapitalize="none" /></Alan>
            <Alan ad="Telefon"><MotionInput style={s.girdi} value={tel} onChangeText={setTel} keyboardType="phone-pad" /></Alan>
          </>
        ) : null}
      </View>
    </SheetModal>
  );
}

// ------------------------------------------------------------------ parçalar

function Secenek({ ikon, renk, ad, alt, secili, bas, coklu, id }: { ikon: keyof typeof Ionicons.glyphMap; renk?: string; ad: string; alt: string; secili: boolean; bas: () => void; coklu?: boolean; id: string }) {
  return (
    <TouchableOpacity style={[s.secenek, secili && s.secenekSecili]} onPress={bas} accessibilityRole={coklu ? 'checkbox' : 'radio'} accessibilityState={{ checked: secili }} testID={`reklam-${id}`}>
      <Ionicons name={ikon} size={25} color={renk && renk !== '#1877F2' && renk !== '#1A73E8' ? renk : theme.colors.primary} />
      <View style={{ flex: 1, gap: 2 }}><Text style={s.secenekAd}>{ad}</Text><Text style={s.kucuk}>{alt}</Text></View>
      <Ionicons name={coklu ? (secili ? 'checkbox' : 'square-outline') : secili ? 'radio-button-on' : 'radio-button-off'} size={23} color={secili ? theme.colors.primary : theme.colors.textMuted} />
    </TouchableOpacity>
  );
}
const Yon = ({ metin }: { metin: string }) => (
  <View style={s.yon} testID="reklam-yonlendirme"><Ionicons name="bulb-outline" size={18} color={theme.colors.blueText} style={{ marginTop: 1 }} /><Text style={s.yonYazi}>{metin}</Text></View>
);
function Cip({ ad, secili, bas, kaldir, id }: { ad: string; secili?: boolean; bas: () => void; kaldir?: boolean; id?: string }) {
  return (
    <TouchableOpacity style={[s.cip, secili && s.cipSecili]} onPress={bas} accessibilityRole="button" accessibilityState={{ selected: !!secili }} accessibilityLabel={kaldir ? `${ad}, kaldır` : ad} testID={id ? `reklam-${id}` : undefined}>
      <Text style={[s.cipYazi, secili && s.cipYaziSecili]} numberOfLines={1}>{ad}</Text>
      {kaldir ? <Ionicons name="close" size={15} color={theme.colors.primary} /> : null}
    </TouchableOpacity>
  );
}
const Alan = ({ ad, ek, children }: { ad: string; ek?: string; children: React.ReactNode }) => (
  <View style={{ gap: 8 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'baseline' }}><Text style={s.alanAd}>{ad}</Text>{ek ? <Text style={s.kucuk}>{ek}</Text> : null}</View>{children}</View>
);
const Satir = ({ ad, deger }: { ad: string; deger: string }) => (
  <View style={s.bilgiSatir}><Text style={[s.kucuk, { width: 105 }]}>{ad}</Text><Text style={[s.metin, { flex: 1 }]}>{deger}</Text></View>
);

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  ortala: { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6 },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: theme.colors.text },
  ray: { height: 4, backgroundColor: theme.colors.line },
  rayDolu: { height: 4, backgroundColor: theme.colors.primary },
  altCubuk: { borderTopWidth: 1, borderTopColor: theme.colors.line, backgroundColor: theme.colors.surface, paddingTop: 12, paddingHorizontal: 20 },
  altIc: { width: '100%', maxWidth: 580, alignSelf: 'center' },
  ana: { minHeight: 54, borderRadius: 15, backgroundColor: '#4F46E5', alignItems: 'center', justifyContent: 'center' },
  anaYazi: { color: '#fff', fontSize: 16.5, fontWeight: '800' },
  soru: { fontSize: 25, lineHeight: 31, fontWeight: '800', letterSpacing: -0.4, color: theme.colors.text },
  metin: { fontSize: 15, lineHeight: 22, color: theme.colors.textSoft },
  kucuk: { fontSize: 13.5, lineHeight: 19, color: theme.colors.textMuted },
  link: { fontSize: 14.5, fontWeight: '700', color: theme.colors.primary },
  metinDugme: { minHeight: 44, justifyContent: 'center' },
  hata: { fontSize: 14.5, lineHeight: 20, color: theme.colors.redText, backgroundColor: theme.colors.redSoft, borderRadius: 12, padding: 12, overflow: 'hidden' },
  secenek: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, minHeight: 76, borderRadius: 16, borderWidth: 1.5, borderColor: theme.colors.line, backgroundColor: theme.colors.surface },
  secenekSecili: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  secenekAd: { fontSize: 16.5, fontWeight: '700', color: theme.colors.text },
  alanAd: { fontSize: 15.5, fontWeight: '700', color: theme.colors.text },
  girdi: { borderWidth: 1.5, borderColor: theme.colors.line, borderRadius: 13, backgroundColor: theme.colors.surface, color: theme.colors.text, fontSize: 16, paddingHorizontal: 14, paddingVertical: 13 },
  uzun: { minHeight: 120, textAlignVertical: 'top', lineHeight: 22 },
  cipler: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, maxWidth: '100%', paddingHorizontal: 15, borderRadius: 12, borderWidth: 1.5, borderColor: theme.colors.line, backgroundColor: theme.colors.surface },
  cipSecili: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  cipYazi: { fontSize: 14.5, fontWeight: '600', color: theme.colors.text, flexShrink: 1 },
  cipYaziSecili: { color: theme.colors.primary, fontWeight: '800' },
  toplam: { backgroundColor: theme.colors.surfaceSoft, borderRadius: 16, padding: 18, gap: 4 },
  toplamSayi: { fontSize: 30, fontWeight: '800', color: theme.colors.text, letterSpacing: -0.5 },
  toplamKucuk: { fontSize: 20, fontWeight: '800', color: theme.colors.text },
  foto: { height: 260, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.colors.primaryBorder, backgroundColor: theme.colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', gap: 8, overflow: 'hidden' },
  fotoIc: { width: '100%', height: '100%' },
  tamam: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#15803D', alignItems: 'center', justifyContent: 'center' },
  yayinSatir: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bilgi: { fontSize: 14.5, lineHeight: 20, color: theme.colors.blueText, backgroundColor: theme.colors.primarySoft, borderRadius: 12, padding: 13, overflow: 'hidden' },
  yon: { flexDirection: 'row', gap: 10, backgroundColor: theme.colors.primarySoft, borderRadius: 12, padding: 13 },
  yonYazi: { flex: 1, fontSize: 14.5, lineHeight: 20, color: theme.colors.blueText },
  liste: { borderRadius: 16, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.surface, overflow: 'hidden' },
  listeSatir: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  kutu: { backgroundColor: theme.colors.surfaceSoft, borderRadius: 14, padding: 14 },
  hataKutu: { backgroundColor: theme.colors.redSoft, borderRadius: 14, padding: 14, gap: 4 },
  hataBaslik: { fontSize: 15, fontWeight: '800', color: theme.colors.redText },
  hataMetin: { fontSize: 14, lineHeight: 20, color: theme.colors.redText },
  eksikKutu: { backgroundColor: theme.colors.goldSoft, borderRadius: 14, padding: 16, gap: 8 },
  eksikBaslik: { fontSize: 15.5, fontWeight: '800', color: theme.colors.goldText },
  eksik: { flexDirection: 'row', gap: 8 },
  eksikYazi: { flex: 1, fontSize: 14.5, lineHeight: 21, color: theme.colors.goldText },
  eksikDugme: { alignSelf: 'flex-start', marginTop: 4, minHeight: 46, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 12, backgroundColor: '#4F46E5' },
  ikincil: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: theme.colors.primaryBorder },
  baslikSatir: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  altBaslik: { fontSize: 17, fontWeight: '800', color: theme.colors.text },
  yazi: { borderRadius: 14, borderWidth: 1.5, borderColor: theme.colors.line, backgroundColor: theme.colors.surface, padding: 14, gap: 4 },
  yaziSecili: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  yaziBaslik: { fontSize: 15, fontWeight: '700', color: theme.colors.text },
  bilgiSatir: { flexDirection: 'row', gap: 10 },
  silYazi: { fontSize: 14, fontWeight: '700', color: theme.colors.redText },
}));
