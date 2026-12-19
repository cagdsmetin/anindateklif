import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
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
import { useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { api } from '@/src/lib/api';
import type { AssistantActionT, AssistantQuoteDraftT, SystemTypeDefT } from '@/src/lib/api';
import { useApp } from '@/src/state/AppContext';
import ParticleAgent from '@/src/components/asistan-figur/ParticleAgent';
import type { ParticleAgentState } from '@/src/components/asistan-figur/types';
import { useLanguage } from '@/src/lib/i18n';
import { themedStyles } from '@/src/components/motion';
import { pickQuoteFile } from '@/src/lib/quote-file';

type ChatMsg = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  action?: AssistantActionT | null;
  actionApplied?: boolean;
  actionDismissed?: boolean;
  quoteDraft?: AssistantQuoteDraftT | null;
};

const FALLBACK_SYSTEM_NAMES = ['Cam Balkon', 'Pergola'];

/**
 * Firmanın kendi sistemTipleri (Katalog yapılandırıcısında tanımladığı ürün/
 * sistem adları) ve katalog kategorileri kullanılarak, o firmanın sektörüne
 * özel öneri chip'leri üretilir. Hiç veri yoksa (yeni firma) genel
 * gölgelendirme örnekleri gösterilir -- ama firma kendi ürünlerini
 * (ör. sadece 'Pergola') tanımladıysa artık 'Cam Balkon' değil 'Pergola'
 * örneği gösterilir.
 */
function buildSuggestions(t: (k: string) => string, sistemTipleri?: { name: string }[], catalog?: { kategori: string }[]) {
  const fromSystems = (sistemTipleri || []).map((s) => (s.name || '').trim()).filter(Boolean);
  const fromCatalog = Array.from(new Set((catalog || []).map((c) => (c.kategori || '').trim()).filter(Boolean)));
  const pool = fromSystems.length ? fromSystems : fromCatalog.length ? fromCatalog : FALLBACK_SYSTEM_NAMES;
  const primary = pool[0] || FALLBACK_SYSTEM_NAMES[0];
  const secondary = pool[1] || pool[0] || FALLBACK_SYSTEM_NAMES[1];

  return [
    t('assistant.s001'),
    `${primary} için teklif kalemi metni öner`,
    `${secondary} için müşteriden alınacak ölçü/detay listesi hazırla`,
    t('assistant.s002'),
  ];
}

const FIELD_TYPE_LABEL: Record<string, string> = {
  text: 'Metin',
  number: 'Sayı',
  select: 'Liste',
  checkbox: 'Onay',
};

function newId() {
  return 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
}
const uid = () => 'x-' + Date.now() + Math.random().toString(36).slice(2, 8);

export default function AssistantScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const { activeCompany, updateCompany, showToast, catalog, setPendingAssistantQuote } = useApp();

  const suggestions = useMemo(
    () => buildSuggestions(t, activeCompany?.sistemTipleri, catalog),
    [activeCompany?.sistemTipleri, catalog]
  );

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [kbInset, setKbInset] = useState(0);
  // Cevaptan sonra figürün kısa süre gösterdiği sonuç.
  const [sonuc, setSonuc] = useState<'speaking' | 'error' | null>(null);
  useEffect(() => {
    if (!sonuc) return;
    const z = setTimeout(() => setSonuc(null), 4000);
    return () => clearTimeout(z);
  }, [sonuc]);
  const figur: ParticleAgentState = sending ? 'thinking' : sonuc ?? (file ? 'reading' : input.trim() ? 'listening' : 'idle');
  const figurKucuk = messages.length > 0 || kbInset > 0;

  // Web'de mobil klavye açıldığında görünür alanı (visualViewport) küçültür;
  // bu değişikliği izleyip alt gönderim çubuğunu klavyenin üstünde tutuyoruz,
  // aksi halde gönder butonu klavyenin arkasında kalıp görünmez oluyordu.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const vv: any = (typeof window !== 'undefined' && (window as any).visualViewport) || null;
    if (!vv) return;
    const onResize = () => {
      const offset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKbInset(offset);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 50);
    };
    vv.addEventListener('resize', onResize);
    vv.addEventListener('scroll', onResize);
    return () => {
      vv.removeEventListener('resize', onResize);
      vv.removeEventListener('scroll', onResize);
    };
  }, []);

  const attach = async () => {
    try {
      const picked = await pickQuoteFile();
      if (picked) setFile(picked);
    } catch (e: any) {
      showToast(e?.message || 'Dosya okunamadı');
    }
  };

  const send = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    const attached = textOverride ? null : file;
    if ((!text && !attached) || sending) return;
    const userMsg: ChatMsg = { id: newId(), role: 'user', text: [attached ? `📎 ${attached.name}` : '', text].filter(Boolean).join('\n') };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setFile(null);
    setSending(true);
    setSonuc(null);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    try {
      // Devam istekleri ("adedi 3 yap") için son mesajlar da gider.
      const history = messages.slice(-6).map((m) => ({
        role: m.role,
        text: m.quoteDraft ? `${m.text}\nHazırlanan taslak: ${JSON.stringify(m.quoteDraft.items.map((k) => ({ urunAdi: k.urunAdi, adet: k.adet, birim: k.birim, birimFiyat: k.fiyatParaBirimi ? 0 : k.birimFiyat, aciklama: k.aciklama })))} Para birimi: ${m.quoteDraft.paraBirimi} İskonto: ${m.quoteDraft.iskonto} Müşteri: ${m.quoteDraft.musteri.firma}` : m.text,
      }));
      const res = await api.assistantChat({ message: text, companyId: activeCompany?.id, history, dosyaAdi: attached?.name, dosyaMetni: attached?.text });
      const reply = (res && res.reply) || t('assistant.s005');
      setMessages((prev) => [...prev, { id: newId(), role: 'assistant', text: reply, action: res?.action || null, quoteDraft: res?.quoteDraft || null }]);
      setSonuc('speaking');
    } catch (e: any) {
      // Gönderilemeyen yazı ve dosya kaybolmasın.
      if (attached) { setFile(attached); setInput(text); }
      let msg = t('assistant.s006');
      if (e?.status === 503) msg = t('assistant.s007');
      else if (e?.body) {
        try {
          const parsed = JSON.parse(e.body);
          if (parsed?.detail) msg = parsed.detail;
        } catch {}
      }
      setMessages((prev) => [...prev, { id: newId(), role: 'assistant', text: msg }]);
      setSonuc('error');
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    }
  };

  const applyAction = async (msgId: string, action: AssistantActionT) => {
    if (!activeCompany) { showToast(t('assistant.s008')); return; }
    setApplyingId(msgId);
    try {
      const sys: SystemTypeDefT = {
        id: uid(),
        name: action.name,
        fields: action.fields.map((f) => ({ id: uid(), label: f.label, type: f.type, options: f.options || [] })),
      };
      const next = [...(activeCompany.sistemTipleri || []), sys];
      await updateCompany(activeCompany.id, { sistemTipleri: next });
      setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, actionApplied: true } : m)));
      showToast(`'${action.name}' Katalog'a eklendi`);
    } catch (e: any) {
      showToast('Hata: ' + (e?.message || ''));
    } finally {
      setApplyingId(null);
    }
  };

  const dismissAction = (msgId: string) => {
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, actionDismissed: true } : m)));
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.headerBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} testID="assistant-back">
          <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>{t('assistant.s009')}</Text>
        <TouchableOpacity onPress={() => router.push('/(tabs)/ai-baglanti' as any)} style={s.headerBtn} testID="assistant-connect" accessibilityLabel="Yapay zekâ bağlantısı">
          <Ionicons name="link" size={22} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>
      <View style={s.divider} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined} keyboardVerticalOffset={8}>
        {Platform.OS === 'web' ? (
          <View style={s.figurKutu} testID={`assistant-figur-${figur}`}>
            <ParticleAgent
              state={figur}
              height={figurKucuk ? 112 : 240}
              fallback={<View style={s.figurYedek}><Ionicons name="sparkles" size={30} color="#93C5FD" /></View>}
            />
          </View>
        ) : null}
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, width: '100%' }}
          showsVerticalScrollIndicator={false}
        >
          {messages.length === 0 ? (
            <View style={s.emptyWrap}>
              {Platform.OS !== 'web' ? (
                <View style={s.emptyIcon}>
                  <Ionicons name="sparkles" size={30} color={theme.colors.primary} />
                </View>
              ) : null}
              <Text style={s.emptyTitle}>{t('assistant.s010')}</Text>
              <Text style={s.emptyText}>
                {t('assistant.s011')}</Text>
              <View style={s.suggestWrap}>
                {suggestions.map((sug) => (
                  <TouchableOpacity key={sug} style={s.suggestChip} onPress={() => send(sug)} testID="assistant-suggestion">
                    <Text style={s.suggestChipText}>{sug}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            messages.map((m) => (
              <View key={m.id}>
                <View style={[s.bubbleRow, m.role === 'user' ? s.bubbleRowUser : s.bubbleRowAssistant]}>
                  <View style={[s.bubble, m.role === 'user' ? s.bubbleUser : s.bubbleAssistant]}>
                    <Text style={[s.bubbleText, m.role === 'user' && s.bubbleTextUser]}>{m.text}</Text>
                  </View>
                </View>
                {m.quoteDraft ? (
                  <View style={s.actionCard} testID={`assistant-quote-${m.id}`}>
                    <View style={s.actionHeaderRow}>
                      <Ionicons name="document-text-outline" size={16} color={theme.colors.primary} />
                      <Text style={s.actionTitle} numberOfLines={2}>
                        Teklif taslağı{m.quoteDraft.musteri.firma ? ` · ${m.quoteDraft.musteri.firma}` : ''}
                        {m.quoteDraft.musteri.kayitli ? ' (kayıtlı müşteri)' : ''}
                      </Text>
                    </View>
                    <View style={s.actionFieldList}>
                      {m.quoteDraft.items.map((k, i) => (
                        <View key={`${m.id}-k-${i}`} style={s.actionFieldRow}>
                          <Text style={s.actionFieldLabel}>{k.adet} {k.birim} · {k.urunAdi}</Text>
                          <Text style={s.actionFieldOptions}>
                            {k.birimFiyat ? `${k.birimFiyat.toLocaleString('tr-TR')} ${k.fiyatParaBirimi || m.quoteDraft!.paraBirimi}` : 'fiyat yok'}
                          </Text>
                        </View>
                      ))}
                      {m.quoteDraft.iskonto ? <Text style={s.actionFieldOptions}>İskonto: %{m.quoteDraft.iskonto}</Text> : null}
                    </View>
                    <TouchableOpacity
                      style={s.quoteBtn}
                      onPress={() => { setPendingAssistantQuote(m.quoteDraft!); router.push('/(tabs)/teklif'); }}
                      testID={`assistant-open-quote-${m.id}`}
                    >
                      <Ionicons name="arrow-forward-circle" size={16} color="#fff" />
                      <Text style={s.actionApplyBtnText}>Teklife aktar</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
                {m.action && !m.actionDismissed ? (
                  <View style={s.actionCard} testID={`assistant-action-${m.id}`}>
                    {m.actionApplied ? (
                      <View style={s.actionAppliedRow}>
                        <Ionicons name="checkmark-circle" size={18} color={theme.colors.green} />
                        <Text style={s.actionAppliedText} numberOfLines={2}>
                          '{m.action.name}{t('assistant.s013')}</Text>
                        <TouchableOpacity onPress={() => router.push('/(tabs)/catalog')} testID={`assistant-goto-catalog-${m.id}`}>
                          <Text style={s.actionGotoLink}>{t('assistant.s014')}</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <>
                        <View style={s.actionHeaderRow}>
                          <Ionicons name="cube-outline" size={16} color={theme.colors.modules.katalog} />
                          <Text style={s.actionTitle} numberOfLines={2}>{t('assistant.s015')}{m.action.name}</Text>
                        </View>
                        <View style={s.actionFieldList}>
                          {m.action.fields.map((f, i) => (
                            <View key={`${m.id}-f-${i}`} style={s.actionFieldRow}>
                              <Text style={s.actionFieldLabel} numberOfLines={1}>{f.label}</Text>
                              <View style={s.actionFieldTypeBadge}>
                                <Text style={s.actionFieldTypeText}>{FIELD_TYPE_LABEL[f.type] || f.type}</Text>
                              </View>
                              {f.type === 'select' && f.options.length > 0 ? (
                                <Text style={s.actionFieldOptions} numberOfLines={1}>{f.options.join(', ')}</Text>
                              ) : null}
                            </View>
                          ))}
                        </View>
                        <View style={s.actionBtnRow}>
                          <TouchableOpacity
                            style={s.actionApplyBtn}
                            onPress={() => applyAction(m.id, m.action!)}
                            disabled={applyingId === m.id}
                            testID={`assistant-apply-action-${m.id}`}
                          >
                            {applyingId === m.id ? (
                              <ActivityIndicator size="small" color="#fff" />
                            ) : (
                              <>
                                <Ionicons name="add-circle" size={16} color="#fff" />
                                <Text style={s.actionApplyBtnText}>{t('assistant.s016')}</Text>
                              </>
                            )}
                          </TouchableOpacity>
                          <TouchableOpacity style={s.actionDismissBtn} onPress={() => dismissAction(m.id)} testID={`assistant-dismiss-action-${m.id}`}>
                            <Text style={s.actionDismissBtnText}>{t('assistant.s017')}</Text>
                          </TouchableOpacity>
                        </View>
                      </>
                    )}
                  </View>
                ) : null}
              </View>
            ))
          )}
          {sending ? (
            <View style={[s.bubbleRow, s.bubbleRowAssistant]}>
              <View style={[s.bubble, s.bubbleAssistant, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                <ActivityIndicator size="small" color={theme.colors.primary} />
                <Text style={s.bubbleText}>{t('assistant.s018')}</Text>
              </View>
            </View>
          ) : null}
        </ScrollView>

        {file ? (
          <View style={s.fileChip} testID="assistant-file">
            <Ionicons name="document-attach-outline" size={16} color={theme.colors.primary} />
            <Text style={s.fileChipText} numberOfLines={1}>{file.name}</Text>
            <TouchableOpacity onPress={() => setFile(null)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} accessibilityLabel="Dosyayı kaldır">
              <Ionicons name="close" size={16} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>
        ) : null}
        <View style={[s.inputBar, { paddingBottom: (insets.bottom || 12) + 10, marginBottom: kbInset }]}>
          <TouchableOpacity style={s.attachBtn} onPress={attach} disabled={sending} testID="assistant-attach" accessibilityLabel="Excel veya Word dosyası ekle">
            <Ionicons name="attach" size={22} color={theme.colors.primary} />
          </TouchableOpacity>
          <TextInput
            value={input}
            onChangeText={setInput}
            onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100)}
            placeholder={t('assistant.s019')}
            placeholderTextColor="#94a3b8"
            style={s.input}
            multiline
            returnKeyType="default"
            testID="assistant-input"
          />
          <TouchableOpacity
            style={[s.sendBtn, ((!input.trim() && !file) || sending) && s.sendBtnDisabled]}
            onPress={() => send()}
            disabled={(!input.trim() && !file) || sending}
            testID="assistant-send"
          >
            <Ionicons name="send" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surfaceSoft },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: theme.colors.surfaceSoft,
  },
  headerBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: theme.colors.text, letterSpacing: 0.1 },
  divider: { height: 1, backgroundColor: theme.colors.line },
  // Figür ışıktan oluşur; açık temada da koyu zeminde durur.
  figurKutu: { marginHorizontal: 16, marginTop: 12, borderRadius: 20, overflow: 'hidden', backgroundColor: '#0B1220' },
  figurYedek: { paddingVertical: 28, alignItems: 'center' },
  emptyWrap: { alignItems: 'center', paddingTop: Platform.OS === 'web' ? 12 : 40, paddingHorizontal: 8 },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: theme.colors.text, marginBottom: 8, textAlign: 'center' },
  emptyText: { fontSize: 14, color: theme.colors.textMuted, textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  suggestWrap: { width: '100%', gap: 10 },
  suggestChip: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.line,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  suggestChipText: { color: theme.colors.primary, fontWeight: '700', fontSize: 13.5 },
  bubbleRow: { flexDirection: 'row', marginBottom: 12, width: '100%' },
  bubbleRowUser: { justifyContent: 'flex-end' },
  bubbleRowAssistant: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '82%', flexShrink: 1, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14 },
  bubbleUser: { backgroundColor: theme.colors.primary, borderBottomRightRadius: 4 },
  bubbleAssistant: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 14.5, color: theme.colors.text, lineHeight: 20, flexShrink: 1 },
  bubbleTextUser: { color: '#fff' },
  actionCard: {
    width: '100%',
    marginTop: -4,
    marginBottom: 14,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.primaryBorder,
    borderRadius: 14,
    padding: 12,
  },
  actionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  actionTitle: { fontSize: 13, fontWeight: '800', color: theme.colors.text, flexShrink: 1 },
  actionFieldList: { gap: 6, marginBottom: 10 },
  actionFieldRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  actionFieldLabel: { fontSize: 12.5, fontWeight: '700', color: theme.colors.text, flexShrink: 1 },
  actionFieldTypeBadge: { backgroundColor: theme.colors.surfaceSoft, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  actionFieldTypeText: { fontSize: 10, fontWeight: '700', color: theme.colors.textMuted },
  actionFieldOptions: { fontSize: 11, color: theme.colors.textMuted, flexShrink: 1 },
  attachBtn: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.surface,
  },
  fileChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line,
  },
  fileChipText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: theme.colors.text },
  quoteBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: theme.colors.primary, borderRadius: 10, paddingVertical: 10,
  },
  actionBtnRow: { flexDirection: 'row', gap: 8 },
  actionApplyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: theme.colors.modules.katalog,
    borderRadius: 10,
    paddingVertical: 10,
  },
  actionApplyBtnText: { color: '#fff', fontWeight: '800', fontSize: 12.5 },
  actionDismissBtn: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.lineDark },
  actionDismissBtnText: { color: theme.colors.textMuted, fontWeight: '700', fontSize: 12.5 },
  actionAppliedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionAppliedText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: theme.colors.text },
  actionGotoLink: { fontSize: 12.5, fontWeight: '800', color: theme.colors.primary },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: theme.colors.surfaceSoft,
    borderTopWidth: 1,
    borderTopColor: theme.colors.line,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14.5,
    color: theme.colors.text,
    ...(Platform.OS === 'web' ? ({ outlineWidth: 0 } as any) : {}),
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.5 },
}));
