import React, { useCallback, useEffect, useRef } from 'react';
import { Linking, Platform, Share, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import type { Tasarim3dModeli } from '@/src/lib/tasarim3d';
import { api, type AlbertGenauCalculateInputT } from '@/src/lib/api';
import { useLanguage, type CurCode } from '@/src/lib/i18n';
import { useApp } from '@/src/state/AppContext';
import { Tanima } from '@/src/lib/tanima';
import { tx } from '@/src/lib/metin';

// 3B yapılandırıcı statik bir sayfadır (public/tasarim3d). Web'de aynı
// kökten iframe, telefonda WebView ile açılır; iki yönde de mesajla konuşur.
// Yeni bir native bağımlılık gerekmediği için OTA ile yayınlanabilir.
const NATIVE_URL = 'https://www.anindateklif.co/tasarim3d/index.html';

// birimFiyat/maliyet/montaj: Albert Genau hesabından gelen TL değerler (hesap yapılmadıysa yok).
export type Tasarim3dSonuc = { cizim: Tasarim3dModeli; kalem: { urunAdi: string; aciklama: string; birimFiyat?: number; maliyet?: number; montaj?: number; imalat?: number; /** Rakamların birimi; yoksa TRY (bkz. Almanca/İngilizce araç). */ paraBirimi?: CurCode }; /** Hızlı teklif: müşteri belli, teklif doğrudan kaydedilip PDF açılır. */ hizli?: { musteri: string } | null };

type Mesaj =
  | { type: 'hazir' }
  | { type: 'fotoSec' }
  | { type: 'pdf'; html: string }
  | { type: 'dosya'; ad: string; mime: string; b64: string }
  | { type: 'sablonlar' }
  | { type: 'sablonKaydet'; ad: string; spec: Record<string, unknown>; gorsel?: string | null }
  | { type: 'sablonSil'; id: string }
  | { type: 'modeller' }
  | { type: 'modelYukle'; ad: string; en: number; derinlik: number; h: number; glb: string }
  | { type: 'modelSil'; id: string }
  | { type: 'fiyat'; istekler: Partial<AlbertGenauCalculateInputT>[] }
  | { type: 'ar'; glb: string; usdz?: string | null; ad?: string }
  | { type: 'ses'; is: 'basla' | 'dur' | 'kes'; no: number; dil?: string }
  | { type: 'paylas'; veri: Parameters<typeof api.tasarim3dPaylas>[0] }
  | ({ type: 'ekle' } & Tasarim3dSonuc);

// Telefonda sayfanın 🎤 düğmesini uygulamanın ses tanıması dinler; web'de sayfa tarayıcınınkini kullanır.
const sesKoprusu = Platform.OS !== 'web' && !!Tanima;

export default function Tasarim3D({ spec, render, acilar, firma, logo, musteri, otomatik, hizliTeklif, onEkle, onHata }: {
  spec?: Record<string, unknown> | null;
  /** Kayıtlı fotoğraf render'ı; tasarım değişmediği sürece korunur. */
  render?: string | null;
  /** Daha önce çekilmiş açı görselleri; tasarım yeniden açılınca korunur. */
  acilar?: { ad: string; src: string }[] | null;
  firma?: string;
  logo?: string;
  musteri?: string;
  /** Görseli eksik tasarım: sayfa açılır açılmaz görsel ve çizimleri üretip onEkle ile döner. */
  otomatik?: boolean;
  /** Ekran teklifi kendisi kaydedip PDF'i açabiliyorsa sayfada o düğme görünür. */
  hizliTeklif?: boolean;
  onEkle: (s: Tasarim3dSonuc) => void;
  onHata: (mesaj: string) => void;
}) {
  const { activeCompany } = useApp();
  // Sayfanın dili adresle gider; müşteriye verilen linkler de aynı dilde açılır.
  const { lang } = useLanguage();
  const dilRef = useRef(lang);
  dilRef.current = lang;
  // Fiyat: Albert Genau modülü açık firmada 3B ölçüleri AG hesabına gider; profil/aksesuar listesi AG'nin kendisidir.
  const agAcik = !!activeCompany?.albertGenauEnabled;
  const firmaRef = useRef<string | undefined>(undefined);
  firmaRef.current = activeCompany?.id;
  const webRef = useRef<WebView>(null);
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const sesRef = useRef<any>(null);
  // Ekrandan çıkılınca mikrofon açık kalmasın.
  useEffect(() => () => { sesRef.current?.abort(); }, []);
  // ozellik: sayfa, bu uygulama sürümünün desteklediği işleri buradan öğrenir (eski sürümde düğme gizlenir)
  const basla = { spec: spec ?? null, render: render ?? null, acilar: acilar ?? [], firma: firma || '', logo: logo || '', musteri: musteri || '', otomatik: !!otomatik, ozellik: ['paylas', 'acilar', 'sablon', 'ar', 'model', ...(sesKoprusu ? ['ses'] : []), ...(hizliTeklif ? ['hizliTeklif'] : []), ...(agAcik ? ['fiyat'] : [])] };
  const baslaRef = useRef(basla);
  baslaRef.current = basla;

  const isle = useCallback(async (m: Mesaj) => {
    const cagir = (fn: string, v: unknown) => {
      const j = JSON.stringify(v).replace(/</g, '\\u003c'); // veri, çalıştırılan metne gömülüyor
      webRef.current?.injectJavaScript(`window.${fn}(${j});true;`);
    };
    // sayfaya yanıt: telefonda enjekte edilen çağrı, web'de iframe mesajı
    const geri = (fn: string, v: unknown) => {
      if (Platform.OS === 'web') frameRef.current?.contentWindow?.postMessage({ kaynak: 'anindateklif', type: 'cagri', fn, v }, window.location.origin);
      else cagir(fn, v);
    };
    const dilli = (url: string) => (dilRef.current === 'tr' ? url : `${url}${url.includes('?') ? '&' : '?'}dil=${dilRef.current}`);
    try {
      if (m.type === 'hazir') {
        if (Platform.OS === 'web') {
          frameRef.current?.contentWindow?.postMessage({ kaynak: 'anindateklif', type: 'basla', ...baslaRef.current }, window.location.origin);
        } else cagir('tasarimBasla', baslaRef.current);
      } else if (m.type === 'ekle') {
        onEkle({ cizim: m.cizim, kalem: m.kalem, hizli: m.hizli });
      } else if (m.type === 'fotoSec') {
        // WebView'in kendi dosya seçicisi iOS'ta "Fotoğraf Çek" de sunar; kamera
        // izni metni tanımlı olmadığından uygulamayı kapatır. Galeri buradan açılır.
        const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.75 });
        const a = r.canceled ? null : r.assets?.[0];
        if (a?.base64) cagir('tasarimFoto', `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}`);
      } else if (m.type === 'pdf') {
        const { uri } = await Print.printToFileAsync({ html: m.html, width: 842, height: 595 });
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: tx('Teknik çizim'), UTI: 'com.adobe.pdf' });
      } else if (m.type === 'paylas') {
        let sonuc: { url: string } | null = null;
        try { sonuc = await api.tasarim3dPaylas(m.veri); sonuc = { ...sonuc, url: dilli(sonuc.url) }; }
        catch (e: any) { geri('tasarimLink', { hata: e?.message || tx('Link oluşturulamadı') }); return; }
        geri('tasarimLink', { url: sonuc.url });
        if (Platform.OS !== 'web') await Share.share({ message: `${m.veri.baslik || { tr: '3B tasarım', en: '3D design', de: '3D-Planung', it: 'Progetto 3D' }[dilRef.current]}: ${sonuc.url}` });
      } else if (m.type === 'sablonlar' || m.type === 'sablonKaydet' || m.type === 'sablonSil') {
        try {
          if (m.type === 'sablonKaydet') await api.tasarim3dSablonKaydet({ ad: m.ad, spec: m.spec, gorsel: m.gorsel });
          if (m.type === 'sablonSil') await api.tasarim3dSablonSil(m.id);
          const r = await api.tasarim3dSablonlar();
          geri('tasarimSablonlar', { liste: r.sablonlar, kaydedildi: m.type === 'sablonKaydet' });
        } catch (e: any) { geri('tasarimSablonlar', { hata: e?.message || tx('Şablonlar alınamadı') }); }
      } else if (m.type === 'modeller' || m.type === 'modelYukle' || m.type === 'modelSil') {
        try {
          const yeni = m.type === 'modelYukle' ? await api.tasarim3dModelYukle({ ad: m.ad, en: m.en, derinlik: m.derinlik, h: m.h, glb: m.glb }) : null;
          if (m.type === 'modelSil') await api.tasarim3dModelSil(m.id);
          const r = await api.tasarim3dModeller();
          geri('tasarimModeller', { liste: r.modeller, yuklendi: yeni?.id ?? null });
        } catch (e: any) { geri('tasarimModeller', { hata: e?.message || tx('Model işlemi yapılamadı') }); }
      } else if (m.type === 'fiyat') {
        const sayi = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
        const sonuc = [];
        for (const g of (m.istekler || []).slice(0, 12)) {
          const istek: AlbertGenauCalculateInputT = {
            companyId: firmaRef.current, tip: String(g.tip || ''), genislikMm: sayi(g.genislikMm) || 0, derinlikMm: sayi(g.derinlikMm) || 0,
            yukseklikMm: sayi(g.yukseklikMm) ?? null, finish: typeof g.finish === 'string' ? g.finish : null,
            ledOption: g.ledOption === 'warm' || g.ledOption === 'warm_rgb' ? g.ledOption : null, ledMidSupport: !!g.ledMidSupport,
            somfy: !!g.somfy, kopuk: !!g.kopuk, alisIskontoPct: sayi(g.alisIskontoPct) || 0, montajBedeli: sayi(g.montajBedeli) || 0,
            imalatBedeli: sayi(g.imalatBedeli) || 0, karMarjiPct: sayi(g.karMarjiPct) || 0, odemeTipi: g.odemeTipi === 'kredi_karti' ? 'kredi_karti' : 'nakit',
          };
          try { sonuc.push({ ok: await api.albertGenauCalculate(istek) }); }
          catch (e: any) {
            let d: any = null;
            try { d = JSON.parse(e?.body || '{}')?.detail; } catch {}
            sonuc.push(d?.code === 'depth_choice_required' ? { derinlik: { alt: d.floorMm, ust: d.ceilMm } } : { hata: typeof d === 'string' ? d : e?.message || tx('Hesaplanamadı') });
          }
        }
        geri('tasarimFiyat', { sonuc });
      } else if (m.type === 'ar') {
        // Model sunucuya yüklenir; AR sayfası telefonda tarayıcıda açılır (iPhone Quick Look / Android Scene Viewer).
        let r: { url: string } | null = null;
        try { r = await api.tasarim3dAr({ glb: m.glb, usdz: m.usdz, ad: m.ad }); r = { url: dilli(r.url) }; }
        catch (e: any) { geri('tasarimAr', { hata: e?.message || tx('AR modeli yüklenemedi') }); return; }
        geri('tasarimAr', { url: r.url });
        // web'de açılır pencere engellenmesin diye bağlantıyı sayfa gösterir
        if (Platform.OS !== 'web') await Linking.openURL(r.url);
      } else if (m.type === 'ses') {
        if (!sesKoprusu) return;
        if (m.is === 'dur') { sesRef.current?.stop(); return; }
        const eski = sesRef.current;
        sesRef.current = null;
        if (eski) { eski.onerror = null; eski.onend = null; eski.abort(); }
        if (m.is === 'kes') return;
        const s = new Tanima();
        s.lang = m.dil || 'tr-TR'; s.interimResults = true;
        s.onresult = (e: any) => cagir('tasarimSes', { no: m.no, metin: e.results.map((x: any) => x[0].transcript.trim()).join(' ') });
        s.onerror = (e: any) => cagir('tasarimSes', { no: m.no, hata: e.error === 'service-not-allowed' ? 'not-allowed' : e.error });
        s.onend = () => { if (sesRef.current === s) sesRef.current = null; cagir('tasarimSes', { no: m.no, bitti: true }); };
        sesRef.current = s;
        s.start();
      } else if (m.type === 'dosya') {
        const uri = `${FileSystem.cacheDirectory || ''}${m.ad.replace(/[^A-Za-z0-9._-]/g, '_')}`;
        await FileSystem.writeAsStringAsync(uri, m.b64, { encoding: FileSystem.EncodingType.Base64 });
        await Sharing.shareAsync(uri, { mimeType: m.mime, dialogTitle: m.ad });
      }
    } catch (e: any) {
      onHata(e?.message || tx('İşlem tamamlanamadı'));
    }
  }, [onEkle, onHata]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const f = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow) return;
      if (e.data?.kaynak === 'tasarim3d') isle(e.data as Mesaj);
    };
    window.addEventListener('message', f);
    return () => window.removeEventListener('message', f);
  }, [isle]);

  if (Platform.OS === 'web') {
    return React.createElement('iframe', {
      ref: frameRef,
      src: `/tasarim3d/index.html${lang === 'tr' ? '' : `?dil=${lang}`}`,
      title: tx('3B Tasarım'),
      allow: 'web-share; microphone',
      style: { flex: 1, width: '100%', height: '100%', border: 'none', background: '#ffffff' },
    });
  }
  return (
    <View style={st.kap}>
      <WebView
        ref={webRef}
        source={{ uri: lang === 'tr' ? NATIVE_URL : `${NATIVE_URL}?dil=${lang}` }}
        originWhitelist={['https://www.anindateklif.co']}
        onMessage={(e: WebViewMessageEvent) => { try { isle(JSON.parse(e.nativeEvent.data)); } catch {} }}
        onError={() => onHata(tx('3B Tasarım açılamadı. İnternet bağlantınızı kontrol edin.'))}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        bounces={false}
        overScrollMode="never"
        style={st.web}
      />
    </View>
  );
}

const st = StyleSheet.create({ kap: { flex: 1, backgroundColor: '#ffffff' }, web: { flex: 1, backgroundColor: '#ffffff' } });
