import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { theme } from '@/src/lib/theme';
import { tx } from '@/src/lib/metin';
import { useApp } from '@/src/state/AppContext';
import TopHeader from '@/src/components/TopHeader';
import TarihSec from '@/src/components/TarihSec';
import { api, CustomerT, QuoteT, ServiceT, TutanakGirdiT, TutanakKontrolT, TutanakT } from '@/src/lib/api';
import { bosTutanak, bugunIso, buildTutanakPdfHtml, GARANTI_YIL, KONTROL_LISTELERI, trTarih, tutanakFromQuote, yilEkle } from '@/src/lib/tutanak';
import { htmlToPdfObjectUrlWeb } from '@/src/lib/pdf-web';
import { downloadFileWeb } from '@/src/lib/web-download';
import { BubbleButton, MotionInput, MotionScrollView, Reveal, ScreenHero, themedStyles } from '@/src/components/motion';

// Teslim tutanağı: Servis ve Garanti'den açılır. Onaylanan tekliften ya da boş
// başlar; kaydedilince sunucu bağlı servis kaydını açar, garantiyi teslim
// tarihinden başlatır ve ilk bakımı bir yıl sonraya yazar. Müşteri takibi
// Servis ve Garanti listesinden yürür; buradan PDF alınıp kaşe-imza için basılır.

type Draft = TutanakGirdiT & { id?: string; tutanakNo?: string };

const KONTROL_SECENEK: { v: TutanakKontrolT; ad: string }[] = [
  { v: 'u', ad: 'Uygun' },
  { v: 'd', ad: 'Değil' },
  { v: 'y', ad: 'Yok' },
];

const norm = (x: string) => (x || '').trim().toLocaleLowerCase('tr-TR');

function errMsg(e: any, fallback: string) {
  try {
    const parsed = JSON.parse(e?.body || '');
    if (parsed?.detail) return typeof parsed.detail === 'string' ? parsed.detail : fallback;
  } catch {}
  return e?.message || fallback;
}

function draftFromService(svc: ServiceT): Draft {
  return {
    ...bosTutanak(),
    serviceId: svc.id,
    musFirma: svc.musFirma || '', musYetkili: svc.musYetkili || '', musTelefon: svc.musTelefon || '',
    projeAdi: svc.baslik || '', teslimAlan: svc.musYetkili || '',
    kalemler: [{ urun: svc.urun || '', ozellik: '', adet: '1', seri: '' }],
  };
}

export default function TutanakScreen() {
  const { activeCompany, quotes, services, customers, reloadServices, reloadCustomers, showToast } = useApp();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; quoteId?: string; serviceId?: string }>();
  const color = theme.colors.modules.servis;

  const [list, setList] = useState<TutanakT[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [quotePicker, setQuotePicker] = useState(false);
  const [custOpen, setCustOpen] = useState(false);
  // Takvim hangi alan için açık
  const [takvim, setTakvim] = useState<{ baslik: string; deger: string; yaz: (v: string) => void } | null>(null);

  const approvedQuotes = useMemo(() => quotes.filter((q) => q.durum === 'Onaylandı'), [quotes]);
  const companyId = activeCompany?.id;

  const load = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      setList(await api.listTutanaklar(companyId));
    } catch (e: any) {
      showToast(errMsg(e, tx('Tutanaklar alınamadı')));
    } finally {
      setLoading(false);
    }
  }, [companyId, showToast]);

  useEffect(() => { load(); }, [load]);

  const startFromQuote = (q: QuoteT) => {
    setQuotePicker(false);
    setDraft(tutanakFromQuote(q));
  };

  // Servis ekranından ya da Geçmiş'teki tekliften gelindiyse: kayıtlı tutanağı aç,
  // yoksa o teklif / servis kaydından doldurulmuş yeni bir taslak başlat.
  useEffect(() => {
    const { id, quoteId, serviceId } = params;
    if ((!id && !quoteId && !serviceId) || loading || !companyId) return;
    const kayitli = list.find((t) => (id && t.id === id) || (quoteId && t.quoteId === quoteId) || (serviceId && t.serviceId === serviceId));
    if (kayitli) setDraft({ ...kayitli });
    else if (quoteId) {
      const q = quotes.find((x) => x.id === quoteId);
      if (q) startFromQuote(q);
    } else if (serviceId) {
      const svc = services.find((x) => x.id === serviceId);
      if (svc) setDraft(draftFromService(svc));
    }
    router.setParams({ id: '', quoteId: '', serviceId: '' } as any);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, params.quoteId, params.serviceId, loading]);

  const patch = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));

  // Müşteri alanı: yazdıkça kayıtlı müşterilerden öneri; seçince bilgiler dolar.
  // Listede yoksa elle yazılır, kaydedince müşteri listesine eklenir.
  const custSuggestions = useMemo(() => {
    if (!custOpen || !draft) return [];
    const q = norm(draft.musFirma);
    return (q ? customers.filter((c) => norm(c.firma).includes(q) || norm(c.yetkili).includes(q)) : customers).slice(0, 8);
  }, [custOpen, draft, customers]);
  const pickCustomer = (c: CustomerT) => {
    patch({
      musFirma: c.firma, musYetkili: c.yetkili || '', musTelefon: c.telefon || '', musEmail: c.email || '',
      montajAdresi: draft?.montajAdresi || c.adres || '', teslimAlan: draft?.teslimAlan || c.yetkili || '',
    });
    setCustOpen(false);
  };

  const save = async (): Promise<Draft | null> => {
    if (!draft || !companyId) return null;
    if (!draft.musFirma.trim()) { showToast(tx('Müşteri adını girin')); return null; }
    setSaving(true);
    try {
      const { id, tutanakNo, ...govde } = draft;
      const body = { ...govde, garantiYil: govde.garantiYil || GARANTI_YIL, companyId };
      const yeniMusteri = !id && !customers.some((c) => norm(c.firma) === norm(govde.musFirma));
      const saved = id ? await api.updateTutanak(id, body) : await api.createTutanak(body);
      setDraft({ ...saved });
      setList((l) => [saved, ...l.filter((t) => t.id !== saved.id)]);
      reloadServices().catch(() => {});
      if (yeniMusteri) reloadCustomers().catch(() => {});
      showToast(tx('Tutanak kaydedildi. Garanti {0} tarihine kadar geçerli.', trTarih(saved.garantiBitis)));
      return { ...saved };
    } catch (e: any) {
      showToast(errMsg(e, tx('Kaydedilemedi')));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const doDelete = (d: Draft) => {
    const run = async () => {
      if (!d.id) { setDraft(null); return; }
      try {
        await api.deleteTutanak(d.id);
        setList((l) => l.filter((x) => x.id !== d.id));
        setDraft(null);
        reloadServices().catch(() => {});
        showToast(tx('Tutanak silindi'));
      } catch (e: any) { showToast(errMsg(e, tx('Silinemedi'))); }
    };
    const soru = tx('Bu tutanak silinsin mi? Servis ve garanti kaydı silinmez.');
    if (Platform.OS === 'web') {
      if (window.confirm(soru)) run();
      return;
    }
    Alert.alert(tx('Tutanağı sil'), soru, [
      { text: tx('Vazgeç'), style: 'cancel' },
      { text: tx('Sil'), style: 'destructive', onPress: run },
    ]);
  };

  // PDF, kaydedilmiş tutanaktan alınır: tutanak numarası ve garanti kaydı sunucuda oluşur.
  const sharePdf = async () => {
    if (!draft || !activeCompany || pdfBusy) return;
    setPdfBusy(true);
    try {
      const guncel = await save();
      if (!guncel) return;
      const html = buildTutanakPdfHtml(activeCompany, guncel);
      const safe = (guncel.musFirma || 'Musteri').replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 40);
      const fileName = `Teslim_Tutanagi_${safe}.pdf`;
      if (Platform.OS === 'web') {
        const url = await htmlToPdfObjectUrlWeb(html);
        await downloadFileWeb(url, fileName);
        showToast(tx('PDF indirildi'));
      } else {
        const { uri } = await Print.printToFileAsync({ html, base64: false });
        let finalUri = uri;
        try {
          finalUri = uri.substring(0, uri.lastIndexOf('/') + 1) + fileName;
          await FileSystem.moveAsync({ from: uri, to: finalUri });
        } catch { finalUri = uri; }
        await Sharing.shareAsync(finalUri, { mimeType: 'application/pdf', dialogTitle: tx('Teslim Tutanağı'), UTI: 'com.adobe.pdf' });
      }
    } catch (e: any) {
      showToast(errMsg(e, tx('PDF oluşturulamadı')));
    } finally {
      setPdfBusy(false);
    }
  };

  if (!activeCompany) {
    return (
      <SafeAreaView style={s.container} edges={['top']}>
        <TopHeader title={tx('Teslim Tutanağı')} />
        <View style={s.empty}><Text style={s.emptyText}>{tx('Önce bir firma seçin.')}</Text></View>
      </SafeAreaView>
    );
  }

  // ---------------- FORM ----------------
  if (draft) {
    const d = draft;
    const garantiBitis = yilEkle(d.teslimTarihi, d.garantiYil);
    const alan = (label: string, value: string, onChange: (v: string) => void, opts: { ph?: string; flex?: number; width?: number; kb?: any; testID?: string } = {}) => (
      <View style={opts.width ? { width: opts.width } : { flex: opts.flex ?? 1 }}>
        <Text style={s.label}>{label}</Text>
        <MotionInput style={s.input} value={value} onChangeText={onChange} placeholder={opts.ph ?? '—'} placeholderTextColor="#94a3b8" keyboardType={opts.kb} testID={opts.testID} />
      </View>
    );
    const tarih = (label: string, value: string, yaz: (v: string) => void, testID?: string) => (
      <View style={{ flex: 1, minWidth: 132 }}>
        <Text style={s.label}>{label}</Text>
        <TouchableOpacity style={[s.input, s.tarihBtn]} onPress={() => setTakvim({ baslik: label, deger: value, yaz })} testID={testID} accessibilityRole="button">
          <Ionicons name="calendar-outline" size={15} color={color} />
          <Text style={[s.tarihText, !value && { color: '#94a3b8' }]}>{value ? trTarih(value) : tx('Tarih seç')}</Text>
        </TouchableOpacity>
      </View>
    );
    const kutu = (label: string, on: boolean, onPress: () => void, testID?: string) => (
      <TouchableOpacity key={label} style={[s.chip, on && { backgroundColor: color, borderColor: color }]} onPress={onPress} testID={testID}>
        <Ionicons name={on ? 'checkbox' : 'square-outline'} size={14} color={on ? '#fff' : theme.colors.textMuted} />
        <Text style={[s.chipText, on && { color: '#fff' }]}>{label}</Text>
      </TouchableOpacity>
    );
    const setKalem = (i: number, p: Partial<Draft['kalemler'][number]>) =>
      patch({ kalemler: d.kalemler.map((k, j) => (j === i ? { ...k, ...p } : k)) });
    const setEksik = (i: number, p: Partial<Draft['eksikler'][number]>) =>
      patch({ eksikler: d.eksikler.map((k, j) => (j === i ? { ...k, ...p } : k)) });
    const toggleListe = (id: string) =>
      patch({ urunTipleri: d.urunTipleri.includes(id) ? d.urunTipleri.filter((x) => x !== id) : [...d.urunTipleri, id] });
    const setKontrol = (key: string, v: TutanakKontrolT) => {
      const yeni = { ...d.kontroller };
      if (yeni[key] === v) delete yeni[key]; else yeni[key] = v;
      patch({ kontroller: yeni });
    };
    const hepsiUygun = (id: string, adet: number) => {
      const yeni = { ...d.kontroller };
      for (let i = 0; i < adet; i++) yeni[`${id}-${i}`] = 'u';
      patch({ kontroller: yeni });
    };

    return (
      <SafeAreaView style={s.container} edges={['top']}>
        <TopHeader title={tx('Teslim Tutanağı')} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <MotionScrollView contentContainerStyle={[s.page, { paddingBottom: insets.bottom + 100 }]} keyboardShouldPersistTaps="handled">
            <TouchableOpacity style={s.backRow} onPress={() => setDraft(null)} testID="tutanak-back">
              <Ionicons name="arrow-back" size={18} color={theme.colors.text} />
              <Text style={s.backText}>{tx('Tutanaklar')}</Text>
              <Text style={s.fromQuote}>{[d.tutanakNo, d.teklifNo ? `${tx('Teklif')} ${d.teklifNo}` : ''].filter(Boolean).join(' · ')}</Text>
            </TouchableOpacity>

            <View style={[s.card, s.garantiCard]} testID="tutanak-garanti">
              <Ionicons name="shield-checkmark" size={20} color={color} />
              <View style={{ flex: 1 }}>
                <Text style={s.garantiTitle}>{tx('{0} yıl garanti: {1} tarihine kadar', d.garantiYil, trTarih(garantiBitis) || '—')}</Text>
                <Text style={s.hintLeft}>{tx('Kaydedince garanti teslim tarihinden başlar; müşteri Servis ve Garanti listesine eklenir ve sıradaki yıllık bakım yazılır. Eski işler için geçmiş bir teslim tarihi seçebilir, garanti süresini elle değiştirebilirsiniz.')}</Text>
              </View>
            </View>

            <View style={s.card}>
              <Text style={s.cardH}>{tx('MÜŞTERİ')}</Text>
              <View style={s.row2}>
                {alan(tx('AD SOYAD / UNVAN'), d.musFirma, (v) => { patch({ musFirma: v }); setCustOpen(true); }, { testID: 'tutanak-musteri' })}
                {alan(tx('YETKİLİ'), d.musYetkili, (v) => patch({ musYetkili: v }))}
              </View>
              {customers.length > 0 && (
                <TouchableOpacity style={s.ekle} onPress={() => setCustOpen((v) => !v)} testID="tutanak-musteri-sec">
                  <Ionicons name="people-outline" size={15} color={color} />
                  <Text style={[s.ekleText, { color }]}>{tx('Kayıtlı müşterilerden seç')}</Text>
                  <Ionicons name={custOpen ? 'chevron-up' : 'chevron-down'} size={14} color={color} />
                </TouchableOpacity>
              )}
              {custOpen && customers.length > 0 && (
                <View style={s.suggestBox}>
                  {custSuggestions.length === 0 ? (
                    <Text style={[s.hintLeft, { padding: 10 }]}>{tx('Eşleşen kayıtlı müşteri yok; kaydedince yeni müşteri olarak eklenir.')}</Text>
                  ) : custSuggestions.map((c) => (
                    <TouchableOpacity key={c.id} style={s.suggestRow} onPress={() => pickCustomer(c)} testID={`tutanak-cust-${c.id}`}>
                      <Ionicons name="person-circle-outline" size={20} color={color} />
                      <View style={{ flex: 1 }}>
                        <Text style={s.rowTitle} numberOfLines={1}>{c.firma}</Text>
                        <Text style={s.rowSub} numberOfLines={1}>{[c.yetkili, c.telefon, c.adres].filter(Boolean).join(' · ') || '—'}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <View style={s.row2}>
                {alan(tx('TELEFON'), d.musTelefon, (v) => patch({ musTelefon: v }), { kb: 'phone-pad' })}
                {alan(tx('E-POSTA'), d.musEmail, (v) => patch({ musEmail: v }), { kb: 'email-address' })}
              </View>
              <Text style={s.label}>{tx('MÜŞTERİ TÜRÜ')}</Text>
              <View style={s.chipRow}>
                {kutu(tx('Bireysel (tüketici)'), d.musTur === 'tuketici', () => patch({ musTur: d.musTur === 'tuketici' ? '' : 'tuketici' }), 'tutanak-tur-tuketici')}
                {kutu(tx('İşletme (tacir)'), d.musTur === 'isletme', () => patch({ musTur: d.musTur === 'isletme' ? '' : 'isletme' }), 'tutanak-tur-isletme')}
              </View>
            </View>

            <View style={s.card}>
              <Text style={s.cardH}>{tx('PROJE VE TESLİM')}</Text>
              {alan(tx('PROJE ADI'), d.projeAdi, (v) => patch({ projeAdi: v }))}
              {alan(tx('MONTAJ ADRESİ'), d.montajAdresi, (v) => patch({ montajAdresi: v }))}
              <View style={s.row2}>
                {tarih(tx('MONTAJ BAŞLANGIÇ'), d.montajBaslangic, (v) => patch({ montajBaslangic: v }))}
                {tarih(tx('MONTAJ BİTİŞ'), d.montajBitis, (v) => patch({ montajBitis: v }))}
              </View>
              <View style={s.row2}>
                {tarih(tx('TESLİM TARİHİ'), d.teslimTarihi, (v) => patch({ teslimTarihi: v || bugunIso() }), 'tutanak-teslim-tarihi')}
                {alan(tx('SAAT'), d.teslimSaati, (v) => patch({ teslimSaati: v }), { ph: '16:30', width: 100 })}
              </View>
              <View style={s.row2}>
                {alan(tx('GARANTİ (YIL)'), String(d.garantiYil || ''), (v) => patch({ garantiYil: Math.min(25, Math.max(0, parseInt(v, 10) || 0)) }), { kb: 'numeric', width: 110, testID: 'tutanak-garanti-yil' })}
              </View>
            </View>

            <View style={s.card}>
              <Text style={s.cardH}>{tx('TESLİM EDİLEN İŞLER')}</Text>
              {d.kalemler.map((k, i) => (
                <View key={i} style={s.kalem}>
                  <View style={s.row2}>
                    {alan(tx('ÜRÜN / SİSTEM'), k.urun, (v) => setKalem(i, { urun: v }), { flex: 2, testID: `tutanak-kalem-${i}` })}
                    {alan(tx('ADET'), k.adet, (v) => setKalem(i, { adet: v }), { width: 70 })}
                    <TouchableOpacity style={s.sil} onPress={() => patch({ kalemler: d.kalemler.filter((_, j) => j !== i) })} accessibilityLabel={tx('Kalemi sil')}>
                      <Ionicons name="close" size={18} color={theme.colors.red} />
                    </TouchableOpacity>
                  </View>
                  {alan(tx('MODEL, ÖLÇÜ, RENK, KUMAŞ / CAM'), k.ozellik, (v) => setKalem(i, { ozellik: v }))}
                  {alan(tx('MOTOR / KUMANDA SERİ NO'), k.seri, (v) => setKalem(i, { seri: v }))}
                </View>
              ))}
              <TouchableOpacity style={s.ekle} onPress={() => patch({ kalemler: [...d.kalemler, { urun: '', ozellik: '', adet: '1', seri: '' }] })} testID="tutanak-kalem-ekle">
                <Ionicons name="add" size={16} color={color} />
                <Text style={[s.ekleText, { color }]}>{tx('Kalem ekle')}</Text>
              </TouchableOpacity>
            </View>

            <View style={s.card}>
              <Text style={s.cardH}>{tx('MÜŞTERİYE TESLİM EDİLENLER')}</Text>
              <View style={s.row2}>
                {alan(tx('KUMANDA (ADET)'), d.kumandaAdet, (v) => patch({ kumandaAdet: v }), { kb: 'numeric' })}
                {alan(tx('ANAHTAR (ADET)'), d.anahtarAdet, (v) => patch({ anahtarAdet: v }), { kb: 'numeric' })}
                {alan(tx('FATURA NO'), d.faturaNo, (v) => patch({ faturaNo: v }), { flex: 2 })}
              </View>
              <View style={[s.chipRow, { marginTop: 10 }]}>
                {kutu(tx('Kullanım ve bakım kılavuzu'), d.kilavuzVerildi, () => patch({ kilavuzVerildi: !d.kilavuzVerildi }))}
                {kutu(tx('Garanti belgesi'), d.garantiBelgesiVerildi, () => patch({ garantiBelgesiVerildi: !d.garantiBelgesiVerildi }))}
                {kutu(tx('Kullanım eğitimi verildi'), d.egitimVerildi, () => patch({ egitimVerildi: !d.egitimVerildi }))}
              </View>
            </View>

            <View style={s.card}>
              <Text style={s.cardH}>{tx('EKSİK VE KUSURLAR')}</Text>
              <Text style={s.hintLeft}>{tx('Eksik varsa teslim yine yapılır; servis kaydı eksik tamamlanana kadar “Devam ediyor” kalır.')}</Text>
              {d.eksikler.map((e, i) => (
                <View key={i} style={s.row2}>
                  {alan(tx('AÇIKLAMA'), e.aciklama, (v) => setEksik(i, { aciklama: v }), { flex: 2, testID: `tutanak-eksik-${i}` })}
                  {tarih(tx('TAMAMLANACAĞI TARİH'), e.tarih, (v) => setEksik(i, { tarih: v }))}
                  <TouchableOpacity style={s.sil} onPress={() => patch({ eksikler: d.eksikler.filter((_, j) => j !== i) })} accessibilityLabel={tx('Eksiği sil')}>
                    <Ionicons name="close" size={18} color={theme.colors.red} />
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity style={s.ekle} onPress={() => patch({ eksikler: [...d.eksikler, { aciklama: '', tarih: '' }] })} testID="tutanak-eksik-ekle">
                <Ionicons name="add" size={16} color={color} />
                <Text style={[s.ekleText, { color }]}>{tx('Eksik ekle')}</Text>
              </TouchableOpacity>
            </View>

            <View style={s.card}>
              <Text style={s.cardH}>{tx('TESLİM KONTROLLERİ (İSTEĞE BAĞLI)')}</Text>
              <Text style={s.hintLeft}>{tx('İstediğiniz kontrol listesini ekleyin. Hiçbirini seçmezseniz bu bölüm tutanağa girmez.')}</Text>
              <View style={[s.chipRow, { marginTop: 10 }]}>
                {KONTROL_LISTELERI.map((l) => kutu(l.baslik, d.urunTipleri.includes(l.id), () => toggleListe(l.id), `tutanak-liste-${l.id}`))}
              </View>
              {KONTROL_LISTELERI.filter((l) => d.urunTipleri.includes(l.id)).map((l) => (
                <View key={l.id} style={s.liste}>
                  <View style={s.listeHead}>
                    <Text style={s.listeTitle}>{l.baslik}</Text>
                    <TouchableOpacity onPress={() => hepsiUygun(l.id, l.maddeler.length)} testID={`tutanak-hepsi-${l.id}`}>
                      <Text style={[s.ekleText, { color }]}>{tx('Tümü uygun')}</Text>
                    </TouchableOpacity>
                  </View>
                  {l.maddeler.map((m, i) => {
                    const key = `${l.id}-${i}`;
                    return (
                      <View key={key} style={s.madde}>
                        <Text style={s.maddeText}>{m}</Text>
                        <View style={s.ucluk}>
                          {KONTROL_SECENEK.map((o) => {
                            const on = d.kontroller[key] === o.v;
                            const renk = o.v === 'u' ? theme.colors.greenText : o.v === 'd' ? theme.colors.red : theme.colors.textMuted;
                            return (
                              <TouchableOpacity key={o.v} style={[s.uc, on && { backgroundColor: renk, borderColor: renk }]} onPress={() => setKontrol(key, o.v)} testID={`tutanak-k-${key}-${o.v}`}>
                                <Text style={[s.ucText, on && { color: '#fff' }]}>{o.ad}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>

            <View style={s.card}>
              <Text style={s.cardH}>{tx('NOTLAR VE MÜŞTERİ GÖRÜŞÜ')}</Text>
              <Text style={s.label}>{tx('NOTLAR')}</Text>
              <MotionInput style={[s.input, s.cok]} multiline value={d.notlar} onChangeText={(v) => patch({ notlar: v })} placeholder={tx('Tutanağa basılacak notlar')} placeholderTextColor="#94a3b8" testID="tutanak-notlar" />
              <Text style={s.label}>{tx('MÜŞTERİNİN GÖRÜŞ VE ÇEKİNCELERİ')}</Text>
              <MotionInput style={[s.input, s.cok]} multiline value={d.gorus} onChangeText={(v) => patch({ gorus: v })} placeholder={tx('Müşteri elle de yazabilir')} placeholderTextColor="#94a3b8" />
              <View style={[s.chipRow, { marginTop: 10 }]}>
                {kutu(tx('Müşteri fotoğraf paylaşımına izin verdi'), d.fotoRiza, () => patch({ fotoRiza: !d.fotoRiza }))}
              </View>
            </View>

            <View style={s.card}>
              <Text style={s.cardH}>{tx('İMZALAR')}</Text>
              <View style={s.row2}>
                {alan(tx('TESLİM EDEN'), d.teslimEden, (v) => patch({ teslimEden: v }))}
                {alan(tx('GÖREVİ'), d.teslimEdenGorev, (v) => patch({ teslimEdenGorev: v }))}
              </View>
              <View style={s.row2}>
                {alan(tx('TESLİM ALAN'), d.teslimAlan, (v) => patch({ teslimAlan: v }))}
                {alan(tx('UNVAN / YAKINLIK'), d.teslimAlanUnvan, (v) => patch({ teslimAlanUnvan: v }))}
              </View>
              <View style={[s.chipRow, { marginTop: 10 }]}>
                {kutu(tx('Kaşe-imzalı nüsha teslim alındı'), d.imzalandi, () => patch({ imzalandi: !d.imzalandi }), 'tutanak-imzalandi')}
              </View>
              <Text style={s.hintLeft}>{tx('PDF’i iki nüsha yazdırın; firma kaşe ve imzası ile müşteri imzası kâğıt üzerinde atılır.')}</Text>
            </View>

            <View style={s.actions}>
              <View style={{ flex: 1 }}>
                <BubbleButton icon="checkmark-done" label={saving ? tx('Kaydediliyor…') : tx('Kaydet')} color={color} size="lg" loading={saving} onPress={save} testID="tutanak-save" />
              </View>
              <TouchableOpacity style={s.iconAct} onPress={sharePdf} disabled={pdfBusy || saving} testID="tutanak-pdf">
                {pdfBusy ? <ActivityIndicator size="small" color={color} /> : <Ionicons name="share-outline" size={20} color={color} />}
                <Text style={[s.iconActText, { color }]}>PDF</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.iconAct} onPress={() => doDelete(d)} testID="tutanak-delete">
                <Ionicons name="trash-outline" size={20} color={theme.colors.red} />
                <Text style={[s.iconActText, { color: theme.colors.red }]}>{tx('Sil')}</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.hint}>{tx('Tutanak metni genel bir şablondur, hukuki danışmanlık değildir.')}</Text>
          </MotionScrollView>
        </KeyboardAvoidingView>
        <TarihSec
          acik={!!takvim}
          deger={takvim?.deger || ''}
          baslik={takvim?.baslik || ''}
          onSec={(v) => takvim?.yaz(v)}
          onKapat={() => setTakvim(null)}
        />
      </SafeAreaView>
    );
  }

  // ---------------- LİSTE ----------------
  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <TopHeader title={tx('Teslim Tutanağı')} />
      <MotionScrollView contentContainerStyle={[s.page, { paddingBottom: insets.bottom + 100 }]} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={s.backRow} onPress={() => router.push('/(tabs)/services' as any)} testID="tutanak-to-services">
          <Ionicons name="arrow-back" size={18} color={theme.colors.text} />
          <Text style={s.backText}>{tx('Servis ve Garanti')}</Text>
        </TouchableOpacity>
        <ScreenHero
          icon="clipboard"
          title={tx('Teslim Tutanağı')}
          subtitle={activeCompany.sirketAdi}
          color={color}
          stats={[
            { label: tx('TOPLAM'), value: list.length },
            { label: tx('İMZALI'), value: list.filter((t) => t.imzalandi).length, tone: '#6EE7B7' },
          ]}
        />

        <View style={s.row2}>
          <TouchableOpacity style={[s.bigBtn, { backgroundColor: color }]} onPress={() => setQuotePicker((v) => !v)} testID="tutanak-from-quote">
            <Ionicons name="swap-horizontal" size={18} color="#fff" />
            <Text style={s.bigBtnText}>{tx('Tekliften Oluştur')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.bigBtn, s.bigBtnGhost]} onPress={() => setDraft(bosTutanak())} testID="tutanak-new">
            <Ionicons name="add" size={18} color={color} />
            <Text style={[s.bigBtnText, { color }]}>{tx('Boş Tutanak')}</Text>
          </TouchableOpacity>
        </View>

        {quotePicker && (
          <View style={[s.card, { marginTop: 10 }]}>
            <Text style={s.label}>{tx('ONAYLANAN TEKLİFLER')}</Text>
            {approvedQuotes.length === 0 ? (
              <Text style={s.emptyText}>{tx('Henüz onaylanmış teklif yok.')}</Text>
            ) : (
              approvedQuotes.slice(0, 30).map((q) => {
                const var_ = list.find((t) => t.quoteId === q.id);
                return (
                  <TouchableOpacity key={q.id} style={s.quoteRow} onPress={() => (var_ ? setDraft({ ...var_ }) : startFromQuote(q))} testID={`tutanak-quote-${q.id}`}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.rowTitle} numberOfLines={1}>{q.musFirma || '—'}</Text>
                      <Text style={s.rowSub}>{q.teklifNo} · {q.tarih}{var_ ? ` · ${tx('tutanağı var')}` : ''}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        )}

        <Text style={s.sectionH}>{tx('TUTANAKLARIM')}</Text>
        {loading ? (
          <ActivityIndicator color={color} style={{ marginTop: 20 }} />
        ) : list.length === 0 ? (
          <View style={s.emptyBox}>
            <Ionicons name="clipboard-outline" size={30} color={theme.colors.textMuted} />
            <Text style={s.emptyText}>{tx('Henüz tutanak yok. Onaylanan bir tekliften tek dokunuşla oluşturun; garanti kendiliğinden başlar.')}</Text>
          </View>
        ) : (
          list.map((t, i) => (
            <Reveal key={t.id} variant={i % 2 === 0 ? 'left' : 'right'} distance={14}>
              <TouchableOpacity style={s.listRow} onPress={() => setDraft({ ...t })} testID={`tutanak-row-${t.id}`}>
                <View style={[s.listIcon, { backgroundColor: color + '1A' }]}>
                  <Ionicons name="clipboard" size={18} color={color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle} numberOfLines={1}>{t.musFirma || t.projeAdi || '—'}</Text>
                  <Text style={s.rowSub} numberOfLines={1}>
                    {t.tutanakNo} · {tx('Teslim')} {trTarih(t.teslimTarihi)} · {tx('Garanti')} {trTarih(t.garantiBitis)}
                  </Text>
                </View>
                <View style={[s.badge, { backgroundColor: t.imzalandi ? theme.colors.greenSoft : theme.colors.goldSoft }]}>
                  <Text style={[s.badgeText, { color: t.imzalandi ? theme.colors.greenText : theme.colors.goldText }]}>{t.imzalandi ? tx('İmzalı') : tx('İmza bekliyor')}</Text>
                </View>
              </TouchableOpacity>
            </Reveal>
          ))
        )}
      </MotionScrollView>
    </SafeAreaView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent' },
  page: { padding: 14, width: '100%', maxWidth: 880, alignSelf: 'center' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: theme.colors.textMuted, fontSize: 12.5, textAlign: 'center' },
  emptyBox: { marginTop: 4, backgroundColor: theme.colors.surface, borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.colors.lineDark, borderRadius: 12, padding: 26, alignItems: 'center', gap: 8 },
  sectionH: { fontSize: 11, fontWeight: '900', color: theme.colors.text, marginTop: 20, marginBottom: 8, paddingBottom: 5, borderBottomWidth: 2, borderBottomColor: theme.colors.modules.servis, letterSpacing: 0.5 },
  card: { backgroundColor: theme.colors.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.line, padding: 14, marginTop: 12, ...theme.shadow.sm },
  cardH: { fontSize: 11.5, fontWeight: '900', color: theme.colors.text, letterSpacing: 0.5 },
  garantiCard: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: theme.colors.goldSoft, borderColor: theme.colors.gold },
  garantiTitle: { fontSize: 13.5, fontWeight: '900', color: theme.colors.text },
  label: { fontSize: 10, fontWeight: '800', color: theme.colors.textSoft, marginBottom: 6, marginTop: 8, letterSpacing: 0.4 },
  input: { backgroundColor: theme.colors.surfaceSoft, borderWidth: 1.5, borderColor: theme.colors.lineDark, borderRadius: 14, paddingHorizontal: 12, paddingVertical: Platform.OS === 'ios' ? 12 : 9, fontSize: 13.5, color: theme.colors.text },
  cok: { minHeight: 70, textAlignVertical: 'top' },
  row2: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.lineDark, backgroundColor: theme.colors.surface },
  chipText: { fontSize: 12, fontWeight: '700', color: theme.colors.textMuted },
  kalem: { paddingBottom: 10, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  sil: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.redSoft },
  ekle: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 10, minHeight: 36, paddingVertical: 6 },
  ekleText: { fontSize: 12.5, fontWeight: '800' },
  liste: { marginTop: 14, borderTopWidth: 1, borderTopColor: theme.colors.line, paddingTop: 10 },
  listeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  listeTitle: { fontSize: 13, fontWeight: '900', color: theme.colors.text },
  madde: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: theme.colors.line, flexWrap: 'wrap' },
  maddeText: { flex: 1, minWidth: 160, fontSize: 12.5, color: theme.colors.text },
  ucluk: { flexDirection: 'row', gap: 4 },
  uc: { minWidth: 52, minHeight: 32, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.lineDark, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.surface },
  ucText: { fontSize: 11, fontWeight: '800', color: theme.colors.textMuted },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  iconAct: { alignItems: 'center', justifyContent: 'center', width: 58, height: 52, borderRadius: 12, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line },
  iconActText: { fontSize: 10.5, fontWeight: '800', marginTop: 2 },
  hint: { fontSize: 11, marginTop: 10, textAlign: 'center', color: theme.colors.textMuted },
  hintLeft: { fontSize: 11.5, color: theme.colors.textMuted, marginTop: 4 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  backText: { fontSize: 14, fontWeight: '800', color: theme.colors.text },
  fromQuote: { marginLeft: 'auto', fontSize: 11, fontWeight: '800', color: theme.colors.textMuted },
  bigBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 12, marginTop: 14 },
  bigBtnGhost: { backgroundColor: theme.colors.surface, borderWidth: 1.5, borderColor: theme.colors.lineDark },
  bigBtnText: { color: '#fff', fontWeight: '900', fontSize: 13.5 },
  quoteRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  listRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, borderRadius: 12,
    borderWidth: 1, borderColor: theme.colors.line, padding: 14, marginBottom: 10, ...theme.shadow.sm,
  },
  listIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14, fontWeight: '800', color: theme.colors.text },
  rowSub: { fontSize: 11.5, color: theme.colors.textMuted, marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  tarihBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  tarihText: { fontSize: 13.5, color: theme.colors.text, fontWeight: '600' },
  suggestBox: { marginTop: 6, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 12, backgroundColor: theme.colors.surface, overflow: 'hidden' },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
}));
