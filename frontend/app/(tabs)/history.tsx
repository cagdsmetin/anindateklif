import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { theme, statusColor } from '@/src/lib/theme';
import { useApp } from '@/src/state/AppContext';
import { useAuth } from '@/src/state/AuthContext';
import TopHeader from '@/src/components/TopHeader';
import QuickSearchBar from '@/src/components/QuickSearchBar';
import { matchesQuery } from '@/src/lib/search';
import { api, QuoteT, QuoteEkstraMaliyetT, RatesT, fetchQuoteExcelBytes } from '@/src/lib/api';
import { buildQuotePdfHtml } from '@/src/lib/pdf';
import { buildQuoteFileName } from '@/src/lib/quote-utils';
import { shareQuoteViaWhatsApp, WHATSAPP_TEMPLATES, renderWhatsAppTemplate, shouldPreOpenWaWindow, openWhatsAppChat } from '@/src/lib/whatsapp';
import { mergeAttachmentsIntoPdf, bytesToBase64 } from '@/src/lib/pdf-merge';
import { downloadFileWeb } from '@/src/lib/web-download';
import { htmlToPdfObjectUrlWeb } from '@/src/lib/pdf-web';
import { useLanguage, orderedAmounts, statusLabel, upper } from '@/src/lib/i18n';
import { IconBadge, MotionScrollView, Reveal, ScreenHero, compactNumber, themedStyles } from '@/src/components/motion';
import InvoiceModal from '@/src/components/InvoiceModal';
import TeklifPanosu from '@/src/components/TeklifPanosu';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { tx } from '@/src/lib/metin';

function fmt(n: number, cur: string) {
  const s = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n || 0);
  const sym = cur === 'USD' ? '$' : cur === 'EUR' ? '€' : '₺';
  return `${sym} ${s}`;
}

function parseTarih(tarih: string): Date | null {
  const m = (tarih || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function monthKey(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}`;
}

const STATUSES = ['Beklemede', 'Görüldü', 'Onaylandı', 'Reddedildi'];
// Panel'deki 'Yanıt Bekleyen' kartından gelen özel filtre — tek bir duruma değil,
// iki duruma birden (Beklemede + Görüldü) karşılık geldiği için STATUSES listesinden ayrı tutuluyor.
const PENDING_FILTER = '__bekleyen__';

const TUMU = 'tumu';

export default function HistoryScreen() {
  const { t, lang } = useLanguage();
  const { quotes, deleteQuote, updateQuoteStatus, updateQuoteMaliyet, updateQuoteItemMaliyet, updateQuoteEkstraMaliyet, activeCompany, showToast, getQuoteAttachments, editRequests, respondQuoteEditRequest, tahsilat } = useApp();
  const { user: me } = useAuth();
  const [invoiceQuote, setInvoiceQuote] = useState<QuoteT | null>(null);
  // e-Fatura Türkiye'ye özgü; kısıtlı personel (Kasa/Tahsilat göremeyen) fatura kesemez.
  const canInvoice = lang === 'tr' && !(me?.is_staff && me?.staff_role !== 'admin');
  // Teklif sahiplik/onay sistemi: bana (bu tekliflerin gerçek sahibine) gelen,
  // henüz yanıtlanmamış düzenleme onay istekleri -- bkz. teklif.tsx'teki kilit.
  const incomingEditRequests = editRequests.filter((r) => r.status === 'pending' && r.approverUserId === me?.user_id);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const handleRespondEditRequest = async (id: string, approve: boolean) => {
    if (respondingId) return;
    setRespondingId(id);
    try {
      await respondQuoteEditRequest(id, approve);
    } catch (e: any) {
      showToast(t('history.s005') + (e?.message || ''));
    } finally {
      setRespondingId(null);
    }
  };
  const isStaffUser = !!me?.is_staff;
  // Onaylı bir teklifi reddetmek bağlı Tahsilat borcunu da iptal ediyor --
  // geri alınamaz bir işlem olduğu için sadece firma sahibi yapabilsin ve
  // öncesinde bir uyarı ekranından geçsin.
  const [rejectConfirmFor, setRejectConfirmFor] = useState<string | null>(null);
  // Bir teklifi "Onaylandı" durumuna geçirmek Tahsilat'a otomatik bir borç
  // kaydı düşürüyor (kasaya alacak olarak işleniyor) -- kullanıcı yanlışlıkla
  // onaylamasın diye burada da bir uyarı ekranından geçiriyoruz.
  const [approveConfirmFor, setApproveConfirmFor] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ filter?: string }>();
  const [q, setQ] = useState('');
  // Panel > Genel Bakis'taki bir dilime dokunularak gelindiginde o durum
  // dogrudan secili acilir (ornegin "Reddedildi").
  // "Tümü" seçeneği dilden bağımsız anahtarla tutulur: dil ekran açıldıktan sonra yüklenebilir.
  const [filter, setFilter] = useState<string>(
    params.filter === 'bekleyen'
      ? PENDING_FILTER
      : params.filter && STATUSES.includes(params.filter)
        ? params.filter
        : TUMU
  );
  // Liste ya da pano (her durum bir sütun); seçim bu cihazda hatırlanır.
  const [pano, setPano] = useState(false);
  useEffect(() => { AsyncStorage.getItem('teklif_gorunum_v1').then((v) => { if (v === 'pano' && !params.filter) setPano(true); }).catch(() => {}); }, [params.filter]);
  const gorunumSec = (v: boolean) => { setPano(v); AsyncStorage.setItem('teklif_gorunum_v1', v ? 'pano' : 'liste').catch(() => {}); };
  const [statusMenuFor, setStatusMenuFor] = useState<string | null>(null);
  const [maliyetFor, setMaliyetFor] = useState<string | null>(null);
  // Kalem bazında maliyet girişi -- teklif kalemi id'sine göre metin kutusu
  // değerleri (virgüllü, henüz sayıya çevrilmemiş). Modal açılırken quote'un
  // kalemlerindeki mevcut maliyet değerleriyle dolduruluyor.
  const [maliyetItemInputs, setMaliyetItemInputs] = useState<Record<string, string>>({});
  // Kaleme bağlı olmayan, kullanıcının doğrudan "açıklama + fiyat" girip
  // serbestçe ekleyip çıkarabildiği ek maliyet satırları -- tutar değeri
  // virgüllü metin olarak tutuluyor (yukarıdaki kalem inputlarıyla tutarlı).
  const [ekstraMaliyetRows, setEkstraMaliyetRows] = useState<{ id: string; aciklama: string; tutar: string }[]>([]);
  const newEkstraMaliyetId = () => 'em-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  const [waMenuFor, setWaMenuFor] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [rates, setRates] = useState<RatesT | null>(null);

  useEffect(() => {
    // Panel'deki kur şeridiyle aynı mantık: TL karşılıkları "canlı" hissettirsin
    // diye kurları periyodik yeniliyoruz (backend'de zaten 30sn'lik cache var).
    let cancelled = false;
    const fetchRates = () => api.rates().then((r) => { if (!cancelled) setRates(r); }).catch(() => {});
    fetchRates();
    const id = setInterval(fetchRates, 30000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  const filtered = useMemo(() => {
    let list = quotes;
    if (pano) { /* panoda bütün durumlar yan yana durur */ }
    else if (filter === PENDING_FILTER) list = list.filter((qq) => qq.durum === 'Beklemede' || qq.durum === 'Görüldü');
    else if (filter !== TUMU) list = list.filter((qq) => qq.durum === filter);
    if (q.trim()) {
      list = list.filter((x) => matchesQuery(q, [
        x.musFirma, x.musYetkili, x.musTelefon, x.musEmail, x.musAdres, x.teklifNo, x.projeAdi,
        x.durum, statusLabel(lang, x.durum), x.tarih, (x.tarih || '').split('-').reverse().join('.'),
        x.genelToplam != null ? String(Math.round(x.genelToplam)) : '', x.paraBirimi, x.createdByName, x.notlar,
        ...(x.items || []).flatMap((it) => [it.urunAdi, it.sistemTipi, it.aciklama]),
      ]));
    }
    return list;
  }, [quotes, filter, q, lang, pano, t]);

  // Müşteriler USD, EUR ya da TL üzerinden teklif veriyor olabilir — bunları
  // olduğu gibi toplamak yanlış bir rakam üretir. Canlı kurla hepsini TRY'ye
  // çevirip topluyoruz, altında da o TRY toplamın USD/EUR karşılığını
  // gösteriyoruz (Panel'deki 'Bu Ay Hacim' kartıyla aynı mantık).
  const toTRY = (list: QuoteT[]): number | null => {
    if (!rates || (!rates.usd_try && !rates.eur_try)) return null;
    let missingRate = false;
    const total = list.reduce((a, x) => {
      const val = x.genelToplam || 0;
      const cur = (x.paraBirimi || 'USD').toUpperCase();
      if (cur === 'TRY' || cur === 'TL') return a + val;
      if (cur === 'USD') {
        if (!rates.usd_try) { missingRate = true; return a; }
        return a + val * rates.usd_try;
      }
      if (cur === 'EUR') {
        if (!rates.eur_try) { missingRate = true; return a; }
        return a + val * rates.eur_try;
      }
      return a;
    }, 0);
    return missingRate ? null : total;
  };
  const equivFromTRY = (try_: number | null) => ({
    usd: try_ != null && rates?.usd_try ? try_ / rates.usd_try : null,
    eur: try_ != null && rates?.eur_try ? try_ / rates.eur_try : null,
  });

  // Geçmiş kartlarında, teklifin kendi para biriminin altına diğer iki para
  // biriminin (TL/USD/EUR arasından teklifin PARASI dışındaki ikisi) canlı
  // karşılığını göstermek için -- teklif TRY ise USD/EUR, USD ise TRY/EUR,
  // EUR ise TRY/USD döner. Kur verisi henüz gelmediyse null döner (satır hiç
  // gösterilmez, mevcut davranış bozulmaz).
  const cardEquiv = (quote: QuoteT): { cur: string; val: number }[] | null => {
    if (!rates) return null;
    const amt = quote.genelToplam || 0;
    const cur = (quote.paraBirimi || 'USD').toUpperCase();
    let tryAmt: number | null = null;
    if (cur === 'TRY' || cur === 'TL') tryAmt = amt;
    else if (cur === 'USD' && rates.usd_try) tryAmt = amt * rates.usd_try;
    else if (cur === 'EUR' && rates.eur_try) tryAmt = amt * rates.eur_try;
    if (tryAmt == null) return null;
    const usdAmt = rates.usd_try ? tryAmt / rates.usd_try : null;
    const eurAmt = rates.eur_try ? tryAmt / rates.eur_try : null;
    const parts: { cur: string; val: number }[] = [];
    if (cur !== 'TRY' && cur !== 'TL') parts.push({ cur: 'TRY', val: tryAmt });
    if (cur !== 'USD' && usdAmt != null) parts.push({ cur: 'USD', val: usdAmt });
    if (cur !== 'EUR' && eurAmt != null) parts.push({ cur: 'EUR', val: eurAmt });
    return parts;
  };

  // USD-first fallback (kur verisi henüz gelmediyse eski davranış).
  const totalValueUSDOnly = quotes.reduce((a, x) => a + (x.durum === 'Onaylandı' && (x.paraBirimi || 'USD') === 'USD' ? x.genelToplam : 0), 0);
  const approvedQuotes = useMemo(() => quotes.filter((x) => x.durum === 'Onaylandı'), [quotes]);
  const approvedTRY = useMemo(() => toTRY(approvedQuotes), [approvedQuotes, rates]);
  const approvedEquiv = equivFromTRY(approvedTRY);

  const pendingCount = quotes.filter((x) => x.durum === 'Beklemede' || x.durum === 'Görüldü').length;

  const now = new Date();
  const curMonthKey = monthKey(now);
  const thisMonthQuotes = quotes.filter((x) => {
    const d = parseTarih(x.tarih);
    return d ? monthKey(d) === curMonthKey : false;
  });
  const thisMonthCount = thisMonthQuotes.length;

  const monthTotalsByCurrency = thisMonthQuotes.reduce((acc: Record<string, number>, x) => {
    const cur = x.paraBirimi || 'USD';
    acc[cur] = (acc[cur] || 0) + (x.genelToplam || 0);
    return acc;
  }, {});
  const monthVolumeUSD = monthTotalsByCurrency['USD'] || 0;
  const monthVolumeTRY = useMemo(() => toTRY(thisMonthQuotes), [thisMonthQuotes, rates]);
  const monthVolumeEquiv = equivFromTRY(monthVolumeTRY);

  // Pano sütunları: adet ve toplam. Kur varsa hepsi tek para biriminde, yoksa birim birim.
  const sutunlar = pano ? STATUSES.map((durum) => {
    const liste = filtered.filter((x) => x.durum === durum), tl = toTRY(liste), eq = equivFromTRY(tl);
    const [ilk, ...diger] = orderedAmounts(lang, tl, eq.usd, eq.eur);
    const kisa = (n: number, cur: string) => fmt(Math.round(n), cur).replace(/,00$/, '');
    if (ilk.val != null) return { durum, liste, toplam: kisa(ilk.val, ilk.cur), ek: liste.length ? diger.filter((x) => x.val != null).map((x) => `≈ ${kisa(x.val as number, x.cur)}`).join('  ') : '' };
    const birim: Record<string, number> = {};
    for (const x of liste) { const c = (x.paraBirimi || 'USD').toUpperCase().replace(/^TL$/, 'TRY'); birim[c] = (birim[c] || 0) + (x.genelToplam || 0); }
    const L = Object.entries(birim).sort((a, b) => b[1] - a[1]).map(([c, n]) => kisa(n, c));
    return { durum, liste, toplam: L[0] || '—', ek: L.slice(1).join(' + ') };
  }) : [];
  const onayli = sutunlar.find((x) => x.durum === 'Onaylandı')?.liste.length || 0, ret = sutunlar.find((x) => x.durum === 'Reddedildi')?.liste.length || 0;
  const kazanma = onayli + ret ? Math.round((onayli / (onayli + ret)) * 100) : null;

  // Durum değişikliğinin tek kapısı: menüden de panodan sürükleyerek de buradan geçer.
  const durumIste = async (id: string, st: string) => {
    const durum = quotes.find((x) => x.id === id)?.durum;
    if (!durum || durum === st) return;
    if (durum === 'Onaylandı' && st === 'Reddedildi') {
      // Geri alınamaz + Tahsilat borcunu iptal eden bir işlem: önce uyarı ekranı.
      if (isStaffUser) showToast(t('history.s028')); else setRejectConfirmFor(id);
      return;
    }
    // Onaylamak Tahsilat'a otomatik borç kaydı düşürüyor: yanlışlıkla olmasın diye önce uyarı.
    if (st === 'Onaylandı') { setApproveConfirmFor(id); return; }
    try { await updateQuoteStatus(id, st); showToast(t('history.s029')); }
    catch (e: any) {
      let msg = e?.message || '';
      try { const d = e?.body ? JSON.parse(e.body)?.detail : null; if (typeof d === 'string') msg = d; } catch {}
      showToast(msg, 'error');
    }
  };

  const openEdit = (id: string) => router.push({ pathname: '/(tabs)/teklif', params: { quoteId: id } });
  // "Kopyala" -- Teklif ekranını bu teklifin bilgileriyle dolu ama YENİ bir
  // kayıt olarak açar (bkz. teklif.tsx: loadFromQuoteAsCopy). Sık tekrar eden
  // müşteriler/kalemler için baştan girmek yerine tek dokunuşla taslak oluşturur.
  const openDuplicate = (id: string) => router.push({ pathname: '/(tabs)/teklif', params: { duplicateFrom: id } });

  const generatePdf = async (quote: QuoteT): Promise<{ uri: string; fileName: string } | null> => {
    if (!activeCompany) return null;
    const html = buildQuotePdfHtml(activeCompany, quote);
    const desired = buildQuoteFileName(new Date()) + '.pdf';
    let finalUri: string;
    if (Platform.OS === 'web') {
      // expo-print's printToFileAsync is just window.print() on web (ignores
      // our html and opens the browser's print dialog) — render a real PDF
      // client-side instead.
      finalUri = await htmlToPdfObjectUrlWeb(html);
    } else {
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      finalUri = uri;
      try {
        const dirIdx = uri.lastIndexOf('/');
        finalUri = uri.substring(0, dirIdx + 1) + desired;
        await FileSystem.moveAsync({ from: uri, to: finalUri });
      } catch { finalUri = uri; }
    }
    // Include any PDF/image attachments picked for this quote in the editor.
    const atts = getQuoteAttachments(quote.id);
    if (atts.length > 0) {
      try { finalUri = await mergeAttachmentsIntoPdf(finalUri, atts); } catch {}
    }
    return { uri: finalUri, fileName: desired };
  };

  const doShare = async (quote: QuoteT) => {
    if (!activeCompany) return;
    try {
      const result = await generatePdf(quote);
      if (!result) return;
      // Web: blob: PDFs aren't a valid navigator.share() target (throws
      // "Invalid URL" even though Sharing.isAvailableAsync() reports true) —
      // always go straight to a real download there.
      if (Platform.OS === 'web') {
        await downloadFileWeb(result.uri, result.fileName);
        showToast(tx('PDF indirildi'));
        return;
      }
      const avail = await Sharing.isAvailableAsync();
      if (avail) {
        await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf', dialogTitle: t('history.s007'), UTI: 'com.adobe.pdf' });
      } else {
        await downloadFileWeb(result.uri, result.fileName);
        showToast(tx('PDF indirildi'));
      }
    } catch (e: any) { showToast(t('history.s008') + (e?.message || '')); }
  };

  // Excel (.xlsx) indirme -- Geçmiş listesindeki her kart için de PDF/WhatsApp
  // ile aynı hizada, önizlemeye girmeden tek dokunuşla indirilebilsin diye.
  // Görsel tasarım (marka renkleri, kalın başlıklar) sunucuda openpyxl ile
  // üretiliyor -- istemcideki ücretsiz 'xlsx' kütüphanesi stil yazamıyor.
  const doExcelDownload = async (quote: QuoteT) => {
    try {
      const buf = await fetchQuoteExcelBytes(quote.id);
      const fileName = buildQuoteFileName(new Date()) + '.xlsx';
      const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

      if (Platform.OS === 'web') {
        const blob = new Blob([buf], { type: mime });
        const url = URL.createObjectURL(blob);
        await downloadFileWeb(url, fileName);
        showToast(tx('Excel indirildi'));
      } else {
        const b64 = bytesToBase64(new Uint8Array(buf));
        const uri = FileSystem.cacheDirectory + fileName;
        await FileSystem.writeAsStringAsync(uri, b64, { encoding: FileSystem.EncodingType.Base64 });
        const avail = await Sharing.isAvailableAsync();
        if (avail) {
          await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: tx('Teklif Excel'), UTI: 'org.openxmlformats.spreadsheetml.sheet' });
        } else {
          showToast(tx('Excel dosyası oluşturuldu ama paylaşım kullanılamıyor'));
        }
      }
    } catch (e: any) {
      showToast(tx('Excel hatası: ') + (e?.message || ''));
    }
  };

  // `waSharingId` covers the WHOLE flow (PDF generation + WhatsApp
  // hand-off) for the quote currently being shared — previously nothing
  // disabled the "WA" button while the PDF was rendering, so on a slow/
  // unstable connection nothing visibly happened for a while (or the CDN
  // fetch for the PDF libraries could hang outright, see pdf-web.ts), which
  // read as the screen being frozen; repeated taps could then stack up
  // multiple popups/PDF generations at once.
  const [waSharingId, setWaSharingId] = useState<string | null>(null);
  const doWhatsApp = async (quote: QuoteT, message?: string) => {
    if (!activeCompany || waSharingId) return;
    setWaSharingId(quote.id);
    showToast(tx('Hazırlanıyor...'));
    // Open the tab synchronously, still inside this click's user-gesture
    // window — PDF generation below takes long enough that window.open()
    // after it gets silently blocked as a popup. See preview.tsx for the
    // same pattern.
    const waWindow = shouldPreOpenWaWindow() ? window.open('', '_blank') : null;
    try {
      const result = await generatePdf(quote);
      if (!result) { if (waWindow) { try { waWindow.close(); } catch {} } return; }
      const r = await shareQuoteViaWhatsApp({ pdfUri: result.uri, fileName: result.fileName, quote, companyName: activeCompany.sirketAdi, message, waWindow });
      if (r.attached && waWindow) { try { waWindow.close(); } catch {} }
      if (r.toast) {
        showToast(r.toast);
      } else if (r.messageCopied) {
        showToast(t('history.s009'));
      }
    } catch (e: any) {
      if (waWindow) { try { waWindow.close(); } catch {} }
      showToast(t('history.s005') + (e?.message || ''));
    } finally {
      setWaSharingId(null);
    }
  };

  // Templates other than "Teklif Hazır" are plain reminder/thank-you notes --
  // they have nothing to attach, so we skip PDF generation entirely and just
  // hand WhatsApp the filled-in text directly (no download/share dialog, no
  // "drag the PDF in" step).
  const doWhatsAppTextOnly = async (quote: QuoteT, message: string) => {
    try {
      await openWhatsAppChat(quote.musTelefon || '', message);
    } catch (e: any) {
      showToast(t('history.s005') + (e?.message || ''));
    }
  };

  const waMenuQuote = waMenuFor ? quotes.find((x) => x.id === waMenuFor) : null;

  // Hero'daki "onaylanan tutar" kutusu: kullanıcının diline göre öncelikli
  // para birimi (TRY/USD/EUR); kur yoksa eski davranış -- sadece USD toplamı.
  const [heroApprovedAmt] = orderedAmounts(lang, approvedTRY, approvedEquiv.usd, approvedEquiv.eur);
  const heroApproved = {
    val: heroApprovedAmt.val != null ? heroApprovedAmt.val : totalValueUSDOnly,
    cur: heroApprovedAmt.val != null ? heroApprovedAmt.cur : 'USD',
  };

  if (!activeCompany) {
    return (
      <SafeAreaView style={s.container} edges={['top']}>
        <TopHeader title={t('history.s010')} />
        <View style={s.empty}><Text style={s.emptyText}>{t('history.s011')}</Text></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <TopHeader title={t('history.s012')} />
      {/* Hızlı arama: ekrana girer girmez en üstte, liste kayarken de sabit */}
      <QuickSearchBar
        testID="history-search"
        value={q}
        onChangeText={setQ}
        placeholder={t('quickSearch.history')}
        count={filtered.length}
        countLabel={t('quickSearch.results')}
        right={(
          <TouchableOpacity
            style={s.trashEntryBtn}
            onPress={() => router.push('/trash' as any)}
            testID="trash-entry-btn"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="trash-outline" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      />
      <MotionScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[1]}
        {...(pano ? { contentMaxWidth: 1240 } : null)}
        progressColors={[theme.colors.modules.gecmis, theme.colors.primary, '#A855F7']}
      >
        <View style={s.headBlock}>
          <ScreenHero
            icon="time"
            title={t('history.s012')}
            subtitle={activeCompany?.sirketAdi}
            color={theme.colors.modules.gecmis}
            stats={[
              { label: t('history.s013'), value: quotes.length },
              { label: t('history.s014'), value: pendingCount },
              { label: t('history.s016'), value: thisMonthCount },
              { label: t('history.s015'), value: heroApproved.val, format: (n) => `${heroApproved.cur === 'USD' ? '$' : heroApproved.cur === 'EUR' ? '€' : '₺'}${compactNumber(n, [t('panel.unitK'), t('panel.unitM'), t('panel.unitB')])}`, tone: '#6EE7B7' },
            ]}
          />
          {incomingEditRequests.length > 0 && (
            <View style={{ paddingTop: 2, paddingBottom: 12, gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: theme.colors.goldText }}>{t('history.s046')}</Text>
              {incomingEditRequests.map((r) => (
                <View key={r.id} style={{
                  flexDirection: 'row', alignItems: 'center', gap: 10,
                  backgroundColor: theme.colors.goldSoft, borderRadius: 12, padding: 12,
                }}>
                  <Ionicons name="alert-circle" size={18} color="#b45309" />
                  <Text style={{ flex: 1, fontSize: 13, color: theme.colors.goldText }}>
                    {t('history.s047').replace('{who}', r.requestedByEmail || r.requestedByName || '').replace('{teklifNo}', r.teklifNo || '')}
                  </Text>
                  <TouchableOpacity
                    disabled={respondingId === r.id}
                    onPress={() => handleRespondEditRequest(r.id, true)}
                    style={{ backgroundColor: '#16a34a', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}
                  >
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{t('history.s048')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={respondingId === r.id}
                    onPress={() => handleRespondEditRequest(r.id, false)}
                    style={{ backgroundColor: '#dc2626', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}
                  >
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{t('history.s049')}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Durum filtreleri: liste kayarken üstte yapışık kalır */}
        <View style={s.stickyBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterRowOuter} contentContainerStyle={s.filterRow}>
            <View style={s.gorunum} accessibilityRole="tablist">
              {([[false, 'list', 'history.p01'], [true, 'albums-outline', 'history.p02']] as const).map(([v, ikon, ad]) => (
                <TouchableOpacity key={ad} testID={v ? 'gorunum-pano' : 'gorunum-liste'} onPress={() => gorunumSec(v)} style={[s.gorunumBtn, pano === v && s.filterChipActive]} accessibilityRole="tab" accessibilityState={{ selected: pano === v }}>
                  <Ionicons name={ikon} size={15} color={pano === v ? '#fff' : theme.colors.textMuted} />
                  <Text style={[s.filterText, pano === v && s.filterTextActive]} allowFontScaling={false}>{t(ad)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {!pano && [TUMU, ...STATUSES].map((st) => (
              <TouchableOpacity key={st} testID={`filter-${st}`} style={[s.filterChip, filter === st && s.filterChipActive]} onPress={() => setFilter(st)}>
                <Text style={[s.filterText, filter === st && s.filterTextActive]} allowFontScaling={false} numberOfLines={1}>{st === TUMU ? t('history.s003') : statusLabel(lang, st)}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={s.listWrap}>
        {filtered.length === 0 ? (
          <View style={s.emptyBox}>
            <Ionicons name="document-outline" size={30} color={theme.colors.textMuted} />
            <Text style={s.emptyTextBox}>{q.trim() ? t('quickSearch.none') : t('history.s019')}</Text>
          </View>
        ) : pano ? (
          <TeklifPanosu sutunlar={sutunlar} kazanma={kazanma} onAc={openEdit} onMenu={setStatusMenuFor} onTasi={durumIste} tutar={(x) => fmt(x.genelToplam, x.paraBirimi)} />
        ) : filtered.map((quote, idx) => {
          const c = statusColor(quote.durum);
          return (
            /* Kartlar kaydırıldıkça sırayla ve dönüşümlü olarak (soldan/sağdan) gelir */
            <Reveal key={quote.id} variant={idx % 2 === 0 ? 'left' : 'right'} distance={20}>
              <View style={s.card} testID={`history-card-${quote.id}`}>
              <View style={[s.cardStripe, { backgroundColor: c.text }]} />
              <View style={s.cardTop}>
                <IconBadge icon="document-text" color={c.text} size={38} motion="pop" />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.hNo}>{quote.teklifNo}</Text>
                  <Text style={s.hFirma} numberOfLines={1}>{quote.musFirma}</Text>
                  {quote.projeAdi ? <Text style={s.hProje} numberOfLines={1}>{quote.projeAdi}</Text> : null}
                  <View style={s.metaRow}>
                    <Ionicons name="calendar-outline" size={11} color={theme.colors.textMuted} />
                    <Text style={s.hDate} numberOfLines={1}>{quote.tarih}</Text>
                    <View style={s.metaDot} />
                    <Ionicons name="layers-outline" size={11} color={theme.colors.textMuted} />
                    <Text style={s.hDate} numberOfLines={1}>{tx('{0} kalem', quote.items.length)}</Text>
                  </View>
                  {quote.kuponKodu ? (
                    <View style={s.kuponTag} testID={`history-kupon-${quote.id}`}>
                      <Ionicons name="pricetag" size={10} color={theme.colors.greenText} />
                      <Text style={s.kuponTagText} numberOfLines={1}>{t('coupons.usedTag')}: {quote.kuponKodu}</Text>
                    </View>
                  ) : null}
                </View>
                <View style={s.amountCol}>
                  <Text style={s.hAmount} numberOfLines={1}>{fmt(quote.genelToplam, quote.paraBirimi)}</Text>
                  {(() => {
                    const eq = cardEquiv(quote);
                    if (!eq || eq.length === 0) return null;
                    return (
                      <Text style={s.hAmountEquiv} numberOfLines={1}>
                        ≈ {eq.map((x) => fmt(x.val, x.cur)).join(' · ')}
                      </Text>
                    );
                  })()}
                  <TouchableOpacity testID={`status-${quote.id}`} onPress={() => setStatusMenuFor(quote.id)} style={[s.statusBadge, { backgroundColor: c.bg, borderColor: c.border }]}>
                    <View style={[s.statusDot, { backgroundColor: c.text }]} />
                    <Text style={[s.statusText, { color: c.text }]}>{statusLabel(lang, quote.durum)}</Text>
                    <Ionicons name="chevron-down" size={11} color={c.text} />
                  </TouchableOpacity>
                </View>
              </View>
              <TouchableOpacity
                style={s.maliyetRow}
                onPress={() => {
                  setMaliyetFor(quote.id);
                  const init: Record<string, string> = {};
                  (quote.items || []).forEach((it) => {
                    if (it.maliyet != null) {
                      init[it.id] = String(it.maliyet).replace('.', ',');
                    } else {
                      // Elle girilmiş bir maliyet henüz yoksa, Albert Genau'dan
                      // gelen kalemlerde Ürün Maliyeti + Montaj Bedeli + İmalat
                      // ve Diğer Giderler (kar HARİÇ) toplamını öneri olarak
                      // otomatik dolduruyoruz -- kullanıcı istediği an bu değeri
                      // elle değiştirip kaydedebilir, bu manuel akışı bozmaz.
                      // Katalogdan gelen kalemde alış fiyatı × adet de öneri olur.
                      const agSum = (it.agMaliyet || 0) + (it.agMontajBedeli || 0) + (it.agImalatBedeli || 0)
                        || (it.alisBirimFiyat != null ? it.alisBirimFiyat * (it.adet || 0) : 0);
                      if (agSum > 0) init[it.id] = String(Math.round(agSum * 100) / 100).replace('.', ',');
                    }
                  });
                  setMaliyetItemInputs(init);
                  setEkstraMaliyetRows((quote.ekstraMaliyetler || []).map((e) => ({
                    id: e.id, aciklama: e.aciklama || '', tutar: e.tutar ? String(e.tutar).replace('.', ',') : '',
                  })));
                }}
                testID={`maliyet-${quote.id}`}
              >
                <Ionicons name="calculator-outline" size={13} color={theme.colors.textMuted} />
                {quote.maliyet != null ? (
                  <Text style={s.maliyetText} numberOfLines={1}>
                    {t('history.s035')}: {fmt(quote.maliyet, quote.paraBirimi)}  •  {t('history.s036')}: <Text style={{ color: ((quote.araToplam || 0) - quote.maliyet) >= 0 ? theme.colors.greenText : theme.colors.redText, fontWeight: '900' }}>{fmt((quote.araToplam || 0) - quote.maliyet, quote.paraBirimi)}</Text>
                  </Text>
                ) : (
                  <Text style={s.maliyetTextMuted}>{t('history.s037')}</Text>
                )}
              </TouchableOpacity>
              <View style={s.actionBar}>
                <TouchableOpacity style={s.actBtn} onPress={() => openEdit(quote.id)} testID={`edit-quote-${quote.id}`}>
                  <Ionicons name="pencil-outline" size={14} color={theme.colors.primary} />
                  <Text style={s.actText}>{t('history.s021')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.actBtn} onPress={() => doShare(quote)} testID={`pdf-${quote.id}`}>
                  <Ionicons name="document-text-outline" size={14} color={theme.colors.primary} />
                  <Text style={s.actText}>{t('history.s022')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.actBtnIcon, { backgroundColor: theme.colors.greenSoft }]}
                  onPress={() => doExcelDownload(quote)}
                  testID={`excel-${quote.id}`}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Ionicons name="grid-outline" size={16} color={theme.colors.greenText} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.actBtn, { backgroundColor: theme.colors.greenSoft }, waSharingId === quote.id && { opacity: 0.6 }]}
                  onPress={() => setWaMenuFor(quote.id)}
                  disabled={waSharingId === quote.id}
                  testID={`whatsapp-${quote.id}`}
                >
                  {waSharingId === quote.id ? <ActivityIndicator size="small" color="#16a34a" /> : <Ionicons name="logo-whatsapp" size={14} color="#16a34a" />}
                  <Text style={[s.actText, { color: theme.colors.greenText }]}>{t('history.s023')}</Text>
                </TouchableOpacity>
                {quote.durum === 'Onaylandı' && (
                  <TouchableOpacity
                    style={[s.actBtn, { backgroundColor: theme.colors.modules.sozlesme + '18' }]}
                    onPress={() => router.push({ pathname: '/(tabs)/contracts', params: { quoteId: quote.id } } as any)}
                    testID={`contract-${quote.id}`}
                  >
                    <Ionicons name="document-lock-outline" size={14} color={theme.colors.modules.sozlesme} />
                    <Text style={[s.actText, { color: theme.colors.modules.sozlesme }]}>{t('contracts.single')}</Text>
                  </TouchableOpacity>
                )}
                {quote.durum === 'Onaylandı' && (
                  <TouchableOpacity
                    style={[s.actBtn, { backgroundColor: theme.colors.modules.servis + '18' }]}
                    onPress={() => router.push({ pathname: '/(tabs)/tutanak', params: { quoteId: quote.id } } as any)}
                    testID={`tutanak-${quote.id}`}
                  >
                    <Ionicons name="clipboard-outline" size={14} color={theme.colors.modules.servis} />
                    <Text style={[s.actText, { color: theme.colors.modules.servis }]}>{tx('Tutanak')}</Text>
                  </TouchableOpacity>
                )}
                {quote.durum === 'Onaylandı' && canInvoice && (
                  <TouchableOpacity
                    style={[s.actBtn, { backgroundColor: theme.colors.modules.efatura + '18' }]}
                    onPress={() => setInvoiceQuote(quote)}
                    testID={`invoice-${quote.id}`}
                  >
                    <Ionicons name="receipt-outline" size={14} color={theme.colors.modules.efatura} />
                    <Text style={[s.actText, { color: theme.colors.modules.efatura }]}>{tx('Fatura')}</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[s.actBtnIcon, { backgroundColor: theme.colors.primary + '14' }]}
                  onPress={() => openDuplicate(quote.id)}
                  testID={`duplicate-quote-${quote.id}`}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Ionicons name="copy-outline" size={16} color={theme.colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={s.actBtnIcon} onPress={() => setDeleteTarget(quote.id)} testID={`delete-quote-${quote.id}`}>
                  <Ionicons name="trash-outline" size={16} color={theme.colors.red} />
                </TouchableOpacity>
              </View>
              </View>
            </Reveal>
          );
        })}
        </View>
      </MotionScrollView>

      <Modal visible={!!deleteTarget} transparent animationType="fade" onRequestClose={() => setDeleteTarget(null)}>
        <TouchableOpacity style={s.menuOverlay} activeOpacity={1} onPress={() => setDeleteTarget(null)}>
          <TouchableOpacity activeOpacity={1} style={s.confirmBox}>
            <View style={s.confirmIconWrap}>
              <Ionicons name="trash-outline" size={22} color={theme.colors.red} />
            </View>
            <Text style={s.menuTitle}>{t('history.s024')}</Text>
            <Text style={s.confirmBody}>
              {t('history.s025')}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <TouchableOpacity
                style={[s.confirmBtn, s.confirmBtnGhost]}
                onPress={() => setDeleteTarget(null)}
                testID="delete-quote-cancel"
              >
                <Text style={s.confirmBtnGhostText}>{t('history.s004')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.confirmBtn, s.confirmBtnDanger]}
                onPress={async () => {
                  if (deleteTarget) {
                    try {
                      await deleteQuote(deleteTarget);
                      showToast(tx('Teklif silindi'));
                      setDeleteTarget(null);
                    } catch (e: any) {
                      // Backend blocks deletion when real Tahsilat payments are
                      // linked to this quote -- surface its detail message
                      // rather than a generic error, and keep the modal open
                      // so the person isn't left wondering what happened.
                      let msg = e?.message || tx('Teklif silinemedi');
                      try {
                        const parsed = e?.body ? JSON.parse(e.body) : null;
                        if (parsed?.detail) msg = parsed.detail;
                      } catch {}
                      showToast(msg);
                    }
                  } else {
                    setDeleteTarget(null);
                  }
                }}
                testID="delete-quote-confirm"
              >
                <Text style={s.confirmBtnDangerText}>{t('history.s026')}</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <Modal visible={!!statusMenuFor} transparent animationType="fade">
        <TouchableOpacity style={s.menuOverlay} activeOpacity={1} onPress={() => setStatusMenuFor(null)}>
          <View style={s.menu}>
            <Text style={s.menuTitle}>{t('history.s027')}</Text>
            {STATUSES.map((st) => {
              const cc = statusColor(st);
              const targetQuote = quotes.find((q) => q.id === statusMenuFor);
              const isRejectingApproved = targetQuote?.durum === 'Onaylandı' && st === 'Reddedildi';
              if (isRejectingApproved && isStaffUser) {
                return (
                  <TouchableOpacity
                    key={st}
                    style={[s.menuItem, { backgroundColor: theme.colors.surfaceSoft, borderColor: theme.colors.line }]}
                    onPress={() => showToast(t('history.s028'))}
                  >
                    <Ionicons name="lock-closed" size={13} color={theme.colors.textMuted} style={{ marginRight: 6 }} />
                    <Text style={[s.menuItemText, { color: theme.colors.textMuted }]}>{st}</Text>
                  </TouchableOpacity>
                );
              }
              return (
                <TouchableOpacity key={st} testID={`set-status-${st}`} style={[s.menuItem, { backgroundColor: cc.bg, borderColor: cc.border }]} onPress={() => {
                  const id = statusMenuFor;
                  setStatusMenuFor(null);
                  if (id) durumIste(id, st);
                }}>
                  <Text style={[s.menuItemText, { color: cc.text }]}>{statusLabel(lang, st)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal visible={!!maliyetFor} transparent animationType="fade" onRequestClose={() => setMaliyetFor(null)}>
        <TouchableOpacity style={s.menuOverlay} activeOpacity={1} onPress={() => setMaliyetFor(null)}>
          <TouchableOpacity activeOpacity={1} style={[s.confirmBox, { maxWidth: 380 }]} onPress={(e) => e.stopPropagation()}>
            <Text style={s.menuTitle}>{t('history.s035')}</Text>
            <Text style={[s.confirmBody, { marginBottom: 10 }]}>{t('history.s041')}</Text>
            {(() => {
              const activeQuote = quotes.find((q) => q.id === maliyetFor);
              if (!activeQuote) return null;
              const items = activeQuote.items || [];
              const itemsTotal = items.reduce((sum, it) => {
                const raw = maliyetItemInputs[it.id];
                const n = raw != null ? Number(raw.replace(',', '.')) : NaN;
                return sum + (isNaN(n) ? 0 : n);
              }, 0);
              const ekstraTotal = ekstraMaliyetRows.reduce((sum, r) => {
                const n = Number((r.tutar || '').replace(',', '.'));
                return sum + (isNaN(n) ? 0 : n);
              }, 0);
              const total = itemsTotal + ekstraTotal;
              const anyEntered = items.some((it) => (maliyetItemInputs[it.id] || '').trim() !== '')
                || ekstraMaliyetRows.some((r) => r.aciklama.trim() !== '' || (r.tutar || '').trim() !== '');
              // Kâr KDV hariç: iskonto sonrası ara toplam - maliyet (KDV devlete gider).
              const kar = (activeQuote.araToplam || 0) - total;
              return (
                <>
                  <ScrollView style={{ maxHeight: 320, width: '100%' }} showsVerticalScrollIndicator={false}>
                    {/* Kalem kalem girmek istemeyenler için: serbest açıklama + toplam
                        tutar satırları en üstte, hemen görünsün -- kalem listesini
                        kaydırmaya gerek kalmasın. */}
                    <Text style={s.ekstraMaliyetSectionLabel}>{upper(t('history.s054'))}</Text>
                    {ekstraMaliyetRows.map((row) => (
                      <View key={row.id} style={s.ekstraMaliyetRow}>
                        <TextInput
                          style={s.ekstraMaliyetAciklamaInput}
                          placeholder={t('history.s051')}
                          placeholderTextColor="#94a3b8"
                          value={row.aciklama}
                          onChangeText={(txt) => setEkstraMaliyetRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, aciklama: txt } : r)))}
                          testID={`ekstra-maliyet-aciklama-${row.id}`}
                        />
                        <TextInput
                          style={s.itemMaliyetInput}
                          keyboardType="decimal-pad"
                          placeholder="0,00"
                          placeholderTextColor="#94a3b8"
                          value={row.tutar}
                          onChangeText={(txt) => setEkstraMaliyetRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, tutar: txt.replace(/[^0-9,]/g, '') } : r)))}
                          testID={`ekstra-maliyet-tutar-${row.id}`}
                        />
                        <TouchableOpacity
                          onPress={() => setEkstraMaliyetRows((prev) => prev.filter((r) => r.id !== row.id))}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                          testID={`ekstra-maliyet-remove-${row.id}`}
                        >
                          <Ionicons name="close-circle" size={18} color={theme.colors.red} />
                        </TouchableOpacity>
                      </View>
                    ))}
                    <TouchableOpacity
                      style={s.ekstraMaliyetAddBtn}
                      onPress={() => setEkstraMaliyetRows((prev) => [...prev, { id: newEkstraMaliyetId(), aciklama: '', tutar: '' }])}
                      testID="ekstra-maliyet-add"
                    >
                      <Ionicons name="add-circle-outline" size={16} color={theme.colors.primary} />
                      <Text style={s.ekstraMaliyetAddText}>{t('history.s050')}</Text>
                    </TouchableOpacity>
                    {items.length > 0 && (
                      <Text style={[s.ekstraMaliyetSectionLabel, { marginTop: 14 }]}>{upper(t('history.s055'))}</Text>
                    )}
                    {items.length === 0 ? null : (
                      items.map((it) => {
                        const name = it.mode === 'technical' ? (it.sistemTipi || it.urunAdi || t('history.s043')) : (it.urunAdi || t('history.s043'));
                        return (
                          <View key={it.id} style={s.itemMaliyetRow}>
                            <View style={{ flex: 1 }}>
                              <Text style={s.itemMaliyetName} numberOfLines={1}>{name}</Text>
                              <Text style={s.itemMaliyetSub}>{it.adet} {it.birim}</Text>
                            </View>
                            <TextInput
                              style={s.itemMaliyetInput}
                              keyboardType="decimal-pad"
                              placeholder="0,00"
                              placeholderTextColor="#94a3b8"
                              value={maliyetItemInputs[it.id] || ''}
                              onChangeText={(txt) => setMaliyetItemInputs((prev) => ({ ...prev, [it.id]: txt.replace(/[^0-9,]/g, '') }))}
                              testID={`maliyet-item-input-${it.id}`}
                            />
                          </View>
                        );
                      })
                    )}
                  </ScrollView>
                  {anyEntered && (
                    <View style={s.maliyetSummaryBox}>
                      <Text style={s.maliyetSummaryText}>{t('history.s035')}: {fmt(total, activeQuote.paraBirimi)}</Text>
                      <Text style={[s.maliyetSummaryText, { color: kar >= 0 ? '#16a34a' : theme.colors.red }]}>{t('history.s036')}: {fmt(kar, activeQuote.paraBirimi)}</Text>
                    </View>
                  )}
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                    <TouchableOpacity
                      style={[s.confirmBtn, s.confirmBtnGhost]}
                      onPress={async () => {
                        for (const it of items) {
                          if (it.maliyet != null) await updateQuoteItemMaliyet(activeQuote.id, it.id, null);
                        }
                        if ((activeQuote.ekstraMaliyetler || []).length > 0) {
                          await updateQuoteEkstraMaliyet(activeQuote.id, []);
                        }
                        setMaliyetItemInputs({});
                        setEkstraMaliyetRows([]);
                        setMaliyetFor(null);
                      }}
                      testID="maliyet-clear"
                    >
                      <Text style={s.confirmBtnGhostText}>{t('history.s039')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[s.confirmBtn, { backgroundColor: theme.colors.primary }]}
                      onPress={async () => {
                        for (const it of items) {
                          const raw = maliyetItemInputs[it.id];
                          const n = raw != null && raw.trim() !== '' ? Number(raw.replace(',', '.')) : null;
                          const current = it.maliyet != null ? it.maliyet : null;
                          if (n !== current) await updateQuoteItemMaliyet(activeQuote.id, it.id, n);
                        }
                        const cleanedEkstra: QuoteEkstraMaliyetT[] = ekstraMaliyetRows
                          .filter((r) => r.aciklama.trim() !== '' || (r.tutar || '').trim() !== '')
                          .map((r) => ({
                            id: r.id,
                            aciklama: r.aciklama.trim(),
                            tutar: (() => { const n = Number((r.tutar || '').replace(',', '.')); return isNaN(n) ? 0 : n; })(),
                          }));
                        await updateQuoteEkstraMaliyet(activeQuote.id, cleanedEkstra);
                        setMaliyetFor(null);
                      }}
                      testID="maliyet-save"
                    >
                      <Text style={s.confirmBtnDangerText}>{t('history.s040')}</Text>
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <Modal visible={!!rejectConfirmFor} transparent animationType="fade" onRequestClose={() => setRejectConfirmFor(null)}>
        <TouchableOpacity style={s.menuOverlay} activeOpacity={1} onPress={() => setRejectConfirmFor(null)}>
          <TouchableOpacity activeOpacity={1} style={s.confirmBox} onPress={(e) => e.stopPropagation()}>
            <View style={s.confirmIconWrap}>
              <Ionicons name="warning" size={22} color={theme.colors.red} />
            </View>
            <Text style={s.menuTitle}>{t('history.s030')}</Text>
            <Text style={s.confirmBody}>
              {t('history.s031')}</Text>
            {!!rejectConfirmFor && tahsilat.some((t2) => t2.quoteId === rejectConfirmFor && t2.tur === 'tahsilat') && (
              <View style={s.realPaymentWarnBox}>
                <Ionicons name="alert-circle" size={16} color={theme.colors.red} />
                <Text style={s.realPaymentWarnText}>{t('history.s056')}</Text>
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <TouchableOpacity
                style={[s.confirmBtn, s.confirmBtnGhost]}
                onPress={() => setRejectConfirmFor(null)}
                testID="reject-approved-cancel"
              >
                <Text style={s.confirmBtnGhostText}>{t('history.s004')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.confirmBtn, s.confirmBtnDanger]}
                onPress={async () => {
                  if (rejectConfirmFor) {
                    try {
                      await updateQuoteStatus(rejectConfirmFor, 'Reddedildi');
                      showToast(t('history.s032'));
                    } catch (e: any) {
                      showToast(tx('Hata: ') + (e?.message || ''));
                    }
                  }
                  setRejectConfirmFor(null);
                }}
                testID="reject-approved-confirm"
              >
                <Text style={s.confirmBtnDangerText}>{t('history.s033')}</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <Modal visible={!!approveConfirmFor} transparent animationType="fade" onRequestClose={() => setApproveConfirmFor(null)}>
        <TouchableOpacity style={s.menuOverlay} activeOpacity={1} onPress={() => setApproveConfirmFor(null)}>
          <TouchableOpacity activeOpacity={1} style={s.confirmBox} onPress={(e) => e.stopPropagation()}>
            <View style={[s.confirmIconWrap, { backgroundColor: theme.colors.primarySoft }]}>
              <Ionicons name="warning" size={22} color={theme.colors.primary} />
            </View>
            <Text style={s.menuTitle}>{t('history.s052')}</Text>
            <Text style={s.confirmBody}>
              {t('history.s053')}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <TouchableOpacity
                style={[s.confirmBtn, s.confirmBtnGhost]}
                onPress={() => setApproveConfirmFor(null)}
                testID="approve-quote-cancel"
              >
                <Text style={s.confirmBtnGhostText}>{t('history.s004')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.confirmBtn, { backgroundColor: theme.colors.primary }]}
                onPress={async () => {
                  if (approveConfirmFor) {
                    try {
                      await updateQuoteStatus(approveConfirmFor, 'Onaylandı');
                      showToast(t('history.s029'));
                    } catch (e: any) {
                      showToast(tx('Hata: ') + (e?.message || ''));
                    }
                  }
                  setApproveConfirmFor(null);
                }}
                testID="approve-quote-confirm"
              >
                <Text style={s.confirmBtnDangerText}>{t('history.s048')}</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <Modal visible={!!waMenuFor} transparent animationType="fade" onRequestClose={() => setWaMenuFor(null)}>
        <TouchableOpacity style={s.menuOverlay} activeOpacity={1} onPress={() => setWaMenuFor(null)}>
          <View style={s.waMenu} onStartShouldSetResponder={() => true}>
            <Text style={s.menuTitle}>{t('history.s034')}</Text>
            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              {WHATSAPP_TEMPLATES.map((tpl) => {
                const preview = waMenuQuote ? renderWhatsAppTemplate(tx(tpl.body), waMenuQuote, activeCompany?.sirketAdi) : tpl.body;
                return (
                  <TouchableOpacity
                    key={tpl.id}
                    testID={`wa-template-${tpl.id}`}
                    style={s.waTemplateCard}
                    onPress={() => {
                      const quote = waMenuQuote;
                      setWaMenuFor(null);
                      if (!quote) return;
                      if (tpl.id === 'teklif_hazir') {
                        doWhatsApp(quote, preview);
                      } else {
                        doWhatsAppTextOnly(quote, preview);
                      }
                    }}
                  >
                    <View style={s.waTemplateHead}>
                      <Ionicons name={tpl.icon as any} size={15} color="#16a34a" />
                      <Text style={s.waTemplateLabel}>{tx(tpl.label)}</Text>
                    </View>
                    <Text style={s.waTemplatePreview} numberOfLines={3}>{preview}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity style={s.waCancelBtn} onPress={() => setWaMenuFor(null)}>
              <Text style={s.waCancelText}>{t('history.s004')}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
      <InvoiceModal quote={invoiceQuote} onClose={() => setInvoiceQuote(null)} />
    </SafeAreaView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  headBlock: { paddingHorizontal: 14, paddingTop: 12 },
  stickyBar: { backgroundColor: theme.colors.surfaceSoft, paddingHorizontal: 14, paddingTop: 4, zIndex: 10 },
  listWrap: { paddingHorizontal: 14, paddingTop: 4 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: theme.colors.textMuted },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  statCard: { flexGrow: 1, flexBasis: '47%', backgroundColor: theme.colors.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: theme.colors.line, ...theme.shadow.sm },
  statLabel: { fontSize: 10.5, color: theme.colors.textMuted, fontWeight: '800', letterSpacing: 0.4 },
  statValue: { fontSize: 20, fontWeight: '900', color: theme.colors.text, marginTop: 2 },
  statSubLabel: { fontSize: 9.5, color: theme.colors.textMuted, marginTop: 2 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.line, paddingHorizontal: 12, gap: 8, ...theme.shadow.sm },
  trashEntryBtn: { width: 42, height: 42, borderRadius: 12, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, alignItems: 'center', justifyContent: 'center', ...theme.shadow.sm },
  searchInput: { flex: 1, paddingVertical: Platform.OS === 'ios' ? 12 : 8, fontSize: 13, color: theme.colors.text },
  // Yatay ScrollView'un DIŞ style'ı web'de kesin bir yükseklik almazsa
  // (sadece flexGrow:0 yeterli değil) içerik üstten/alttan kırpılıyor --
  // önceki "height: 56" bunu çözüyordu, tamamen kaldırmak baloncukların
  // kaybolmasına (görünmez şekilde kırpılmasına) yol açtı. minHeight ile
  // hem kırpılmayı önlüyoruz hem de chip boyu değişse bile taşmıyor.
  filterRowOuter: { flexGrow: 0, minHeight: 62 },
  filterRow: { flexDirection: 'row', flexWrap: 'nowrap', paddingVertical: 12, alignItems: 'center' },
  gorunum: { flexDirection: 'row', backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.lineDark, borderRadius: 18, padding: 2, marginRight: 12 },
  gorunumBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36, paddingHorizontal: 12, borderRadius: 16 },
  filterChip: { minHeight: 36, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.lineDark, alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginRight: 10 },
  filterChipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  filterText: { fontSize: 12, fontWeight: '800', color: theme.colors.textMuted },
  filterTextActive: { color: '#fff' },
  emptyBox: { marginTop: 24, backgroundColor: theme.colors.surface, borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.colors.lineDark, borderRadius: 14, padding: 30, alignItems: 'center', gap: 8 },
  emptyTextBox: { fontSize: 12.5, color: theme.colors.textMuted, textAlign: 'center' },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 18,
    padding: 13,
    paddingTop: 15,
    borderWidth: 1,
    borderColor: theme.colors.line,
    marginBottom: 12,
    overflow: 'hidden',
    ...theme.shadow.sm,
  },
  cardStripe: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  cardTop: { flexDirection: 'row', gap: 11, alignItems: 'flex-start' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5, flexWrap: 'nowrap' },
  metaDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: theme.colors.lineDark, marginHorizontal: 3 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  amountCol: { alignItems: 'flex-end', maxWidth: 168 },
  hNo: { fontSize: 10.5, fontWeight: '800', color: theme.colors.textMuted, letterSpacing: 0.3 },
  hFirma: { fontSize: 14, fontWeight: '900', color: theme.colors.text, marginTop: 2 },
  hProje: { fontSize: 11.5, color: theme.colors.textMuted, marginTop: 1 },
  kuponTag: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 5, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: theme.colors.green + '1F' },
  kuponTagText: { flexShrink: 1, fontSize: 10.5, fontWeight: '800', color: theme.colors.greenText },
  hDate: { fontSize: 10.5, color: theme.colors.textMuted, marginTop: 4 },
  hAmount: { fontSize: 15, fontWeight: '900', color: theme.colors.primary, letterSpacing: -0.3 },
  hAmountEquiv: { fontSize: 9.5, color: theme.colors.textMuted, marginTop: 1 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, borderWidth: 1, marginTop: 8 },
  statusText: { fontSize: 10.5, fontWeight: '800' },
  maliyetRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: theme.colors.line },
  maliyetText: { fontSize: 11, color: theme.colors.text, fontWeight: '700', flexShrink: 1 },
  maliyetTextMuted: { fontSize: 11, color: theme.colors.textMuted, fontWeight: '700' },
  maliyetTextInput: { borderWidth: 1, borderColor: theme.colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: theme.colors.text, minWidth: 200, textAlign: 'center' },
  itemMaliyetRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  itemMaliyetName: { fontSize: 12.5, fontWeight: '800', color: theme.colors.text },
  itemMaliyetSub: { fontSize: 10.5, color: theme.colors.textMuted, marginTop: 2 },
  itemMaliyetInput: { borderWidth: 1, borderColor: theme.colors.line, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, color: theme.colors.text, width: 90, textAlign: 'center' },
  ekstraMaliyetSectionLabel: { fontSize: 11, fontWeight: '800', color: theme.colors.textMuted, letterSpacing: 0.3, marginBottom: 6 },
  realPaymentWarnBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, backgroundColor: theme.colors.redSoft, borderRadius: 10, padding: 10, marginTop: 8, width: '100%' },
  realPaymentWarnText: { flex: 1, fontSize: 11.5, fontWeight: '700', color: theme.colors.red, lineHeight: 16 },
  ekstraMaliyetRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  ekstraMaliyetAciklamaInput: { flex: 1, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12.5, color: theme.colors.text },
  ekstraMaliyetAddBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.colors.primary, marginTop: 8 },
  ekstraMaliyetAddText: { fontSize: 12.5, fontWeight: '800', color: theme.colors.primary },
  maliyetSummaryBox: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.colors.line, gap: 4, width: '100%' },
  maliyetSummaryText: { fontSize: 12.5, fontWeight: '800', color: theme.colors.text, textAlign: 'right' },
  actionBar: { flexDirection: 'row', gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.colors.line },
  actBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 9, paddingHorizontal: 6, backgroundColor: theme.colors.primarySoft, borderRadius: 12, flex: 1, justifyContent: 'center' },
  actBtnIcon: { width: 40, paddingVertical: 9, backgroundColor: theme.colors.redSoft, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actText: { fontSize: 10.5, fontWeight: '800', color: theme.colors.primary, letterSpacing: 0.2 },
  menuOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 30 },
  confirmBox: { backgroundColor: theme.colors.surface, padding: 20, borderRadius: 18, alignItems: 'center', ...theme.shadow.lg },
  confirmIconWrap: { width: 46, height: 46, borderRadius: 23, backgroundColor: theme.colors.redSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  confirmBody: { fontSize: 13, color: theme.colors.textMuted, textAlign: 'center', lineHeight: 19, marginBottom: 4 },
  confirmBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  confirmBtnGhost: { backgroundColor: theme.colors.surfaceSoft },
  confirmBtnGhostText: { color: theme.colors.text, fontWeight: '800', fontSize: 13 },
  confirmBtnDanger: { backgroundColor: theme.colors.red },
  confirmBtnDangerText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  menu: { backgroundColor: theme.colors.surface, padding: 16, borderRadius: 16, gap: 8, ...theme.shadow.lg },
  menuTitle: { fontSize: 14, fontWeight: '900', color: theme.colors.text, marginBottom: 6, textAlign: 'center' },
  menuItem: { padding: 12, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  menuItemText: { fontSize: 13, fontWeight: '800' },
  waMenu: { backgroundColor: theme.colors.surface, padding: 16, borderRadius: 16, ...theme.shadow.lg, maxHeight: '80%' },
  waTemplateCard: { borderWidth: 1, borderColor: theme.colors.line, borderRadius: 12, padding: 12, marginBottom: 10, backgroundColor: theme.colors.surfaceSoft },
  waTemplateHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  waTemplateLabel: { fontSize: 12.5, fontWeight: '900', color: theme.colors.text },
  waTemplatePreview: { fontSize: 11, color: theme.colors.textMuted, lineHeight: 15 },
  waCancelBtn: { marginTop: 4, paddingVertical: 10, alignItems: 'center' },
  waCancelText: { fontSize: 12.5, fontWeight: '800', color: theme.colors.textMuted },
}));
