import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { api } from '@/src/lib/api';
import type { McpInfoT } from '@/src/lib/api';
import { useApp } from '@/src/state/AppContext';
import { themedStyles } from '@/src/components/motion';
import CopyButton from '@/src/components/CopyButton';
import { LOCALES, getLang } from '@/src/lib/i18n';
import { tx } from '@/src/lib/metin';

// Müşterinin kendi yapay zekâ asistanını bağladığı yer. Claude tek düğme:
// Claude'un resmî "ekle" linki adı ve adresi hazır doldurur. Diğerlerinde
// adres elle yapıştırılır, o yüzden kapalı bölümde durur. Gemini ve Muse'un
// ülke kısıtı Aralık 2026 itibarıyla (support.google.com/gemini/answer/17209137).

const claudeAddUrl = (url: string) =>
  `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent('Anında Teklif')}&connectorUrl=${encodeURIComponent(url)}`;

const GUIDES: { key: string; title: string; note: string; steps: string[] }[] = [
  {
    key: 'chatgpt',
    title: 'ChatGPT',
    note: 'chatgpt.com (web). Hesap planınıza göre bu seçenek görünmeyebilir.',
    steps: [
      'Bilgisayarda chatgpt.com adresine girin.',
      'Eklentiler (Plugins) bölümünde + işaretine, ardından "Add custom MCP server" seçeneğine basın. Göremiyorsanız Ayarlar → Uygulamalar → Geliştirici modunu açın.',
      'Ad: Anında Teklif. Adres alanına yukarıdaki adresi yapıştırın, giriş yöntemi OAuth.',
      'Açılan sayfada Anında Teklif hesabınızla "İzin ver"e basın.',
    ],
  },
  {
    key: 'grok',
    title: 'Grok',
    note: 'grok.com (web). Hesap planınıza göre bu seçenek görünmeyebilir.',
    steps: [
      'Bilgisayarda grok.com/connectors adresine girin.',
      '"New Connector", ardından "Custom" seçeneğine basın.',
      'Yukarıdaki adresi yapıştırın.',
      'Açılan sayfada Anında Teklif hesabınızla "İzin ver"e basın.',
    ],
  },
  {
    key: 'perplexity',
    title: 'Perplexity',
    note: 'Ücretli Perplexity hesabı gerekir.',
    steps: [
      'Bilgisayarda Perplexity ayarlarında Connectors bölümünü açın.',
      '"+ Custom connector", ardından "Remote" seçeneğine basın.',
      'Ad: Anında Teklif. Yukarıdaki adresi yapıştırın, giriş yöntemi OAuth.',
      'Açılan sayfada Anında Teklif hesabınızla "İzin ver"e basın.',
    ],
  },
  {
    key: 'gemini',
    title: 'Gemini',
    note: 'Google bu özelliği şu an yalnız ABD’de ve İngilizce açıyor; Türkiye’den bağlanamaz. Açılınca adımlar şöyle:',
    steps: [
      'Bilgisayarda gemini.google.com adresine girin.',
      'Ayarlar → Bağlı Uygulamalar → Özel uygulamalar bölümünü açın.',
      'Yukarıdaki adresi yapıştırıp ilerleyin.',
      'Açılan sayfada Anında Teklif hesabınızla "İzin ver"e basın.',
    ],
  },
  {
    key: 'meta',
    title: 'Meta AI (Muse)',
    note: 'Meta’nın bağlantı açan uygulaması Muse şu an yalnız ABD ve Kanada’da; Türkiye’den bağlanamaz. Reklam fikri için Yeni reklam ekranındaki hazır soruyu kopyalayıp Meta AI’ye sorabilirsiniz.',
    steps: [],
  },
];

const EXAMPLES = [
  'Bu hafta bekleyen tekliflerim hangileri?',
  'Katalogda zip perde fiyatı nedir?',
  'Ahmet Yılmaz’a 3 adet sürme cam, tanesi 1.250 TL teklif hazırla.',
  'Kataloğuma ve reklam sonuçlarıma bak, bu ay için 3 reklam fikri ver. Beğendiğimi taslak yap.',
];

// 3B Tasarım eki açık firmada gösterilir (araçlar da yalnız orada açılır).
const DRAW_EXAMPLES = [
  '6’ya 4 bioklimatik çiz, önü zip perde, antrasit, LED olsun.',
  'Aynısını 7 metre yap, %25 kârla fiyatını hesapla.',
  'Bu çizimi Ahmet Yılmaz’a TL teklif olarak kaydet.',
];

export default function AiBaglantiScreen() {
  const router = useRouter();
  const { activeCompany, showToast } = useApp();
  const [info, setInfo] = useState<McpInfoT | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState('');
  const [confirmId, setConfirmId] = useState('');
  const [other, setOther] = useState(false);
  const [waiting, setWaiting] = useState(false);

  const load = useCallback(() => {
    if (!activeCompany?.id) return;
    setError('');
    api.mcpInfo(activeCompany.id).then(setInfo).catch(() => setError(tx('Bilgiler alınamadı, tekrar deneyin.')));
  }, [activeCompany?.id]);
  useFocusEffect(load);

  const connected = !!info?.connections.length;
  // Claude açıldıktan sonra bağlantı gelince sayfa kendiliğinden "Bağlandı"ya döner.
  useEffect(() => {
    if (!waiting || connected || !activeCompany?.id) return;
    const id = activeCompany.id;
    const t = setInterval(() => { api.mcpInfo(id).then(setInfo).catch(() => {}); }, 4000);
    const stop = setTimeout(() => setWaiting(false), 10 * 60 * 1000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [waiting, connected, activeCompany?.id]);

  const connectClaude = () => {
    if (!info) return;
    setWaiting(true);
    Linking.openURL(claudeAddUrl(info.url)).catch(() => showToast(tx('Claude açılamadı')));
  };

  const copy = async () => {
    if (!info) return;
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(info.url);
        showToast(tx('Adres kopyalandı'));
      } else {
        await Share.share({ message: info.url });
      }
    } catch {
      showToast(tx('Kopyalanamadı, adresi elle seçip kopyalayın'));
    }
  };

  const disconnect = async (id: string) => {
    if (confirmId !== id) { setConfirmId(id); return; }
    setConfirmId('');
    try {
      await api.mcpDisconnect(activeCompany!.id, id);
      showToast(tx('Bağlantı kesildi'));
      load();
    } catch {
      showToast(tx('Bağlantı kesilemedi'));
    }
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.headerBtn} accessibilityLabel={tx('Geri')}>
          <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>{tx('Yapay Zekâ Bağlantısı')}</Text>
        <View style={s.headerBtn} />
      </View>

      <ScrollView contentContainerStyle={s.body}>
        <Text style={s.lead}>
          {activeCompany?.tasarim3dPaketi ? tx('Claude’a yazın; çizsin, teklifinizi hazırlasın.') : tx('Claude’a yazın; teklifinizi hazırlasın.')}
        </Text>

        {error ? (
          <TouchableOpacity style={s.card} onPress={load}>
            <Text style={s.warn}>{error}</Text>
          </TouchableOpacity>
        ) : !info ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 24 }} />
        ) : !info.enabled ? (
          <View style={s.card} testID="mcp-locked">
            <Text style={s.cardTitle}>{tx('Bu firma için açık değil')}</Text>
            {Platform.OS !== 'ios' && <Text style={s.muted}>{tx('Yapay zekâ bağlantısı “Asistanla Teklif” paketinin parçasıdır.')}</Text>}
            {Platform.OS !== 'ios' ? (
              <TouchableOpacity
                style={s.primaryBtn}
                onPress={() => Linking.openURL('https://wa.me/905415858988?text=' + encodeURIComponent('Asistanla Teklif paketini açtırmak istiyorum.'))}
              >
                <Ionicons name="logo-whatsapp" size={18} color="#fff" />
                <Text style={s.primaryBtnText}>{tx('Paketi açtırmak için yazın')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <>
            <View style={[s.card, s.hero]}>
              {connected ? (
                <>
                  <View style={s.okIcon}><Ionicons name="checkmark" size={30} color="#fff" /></View>
                  <Text style={s.heroTitle} testID="mcp-connected">{tx('Bağlandı')}</Text>
                  <Text style={s.heroText}>{tx('Claude’da yeni sohbet açın, aşağıdaki örneklerden birini yapıştırın.')}</Text>
                  <TouchableOpacity style={s.bigBtn} onPress={() => Linking.openURL('https://claude.ai/new')} testID="mcp-open-claude">
                    <Text style={s.bigBtnText}>{tx('Claude’u aç')}</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity style={s.bigBtn} onPress={connectClaude} testID="mcp-connect-claude">
                    <Ionicons name="link" size={20} color="#fff" />
                    <Text style={s.bigBtnText}>{tx('Claude’a bağla')}</Text>
                  </TouchableOpacity>
                  <Text style={s.heroText}>{tx('Claude açılır, bilgiler hazır dolu gelir. Sırayla:')}</Text>
                  <View style={s.pills}>
                    {[tx('Ekle'), tx('Bağlan'), tx('İzin ver')].map((x, i) => (
                      <React.Fragment key={x}>
                        {i ? <Ionicons name="arrow-forward" size={15} color={theme.colors.textMuted} /> : null}
                        <Text style={s.pill}>{x}</Text>
                      </React.Fragment>
                    ))}
                  </View>
                  {waiting ? (
                    <View style={s.waitRow}><ActivityIndicator size="small" color={theme.colors.primary} /><Text style={s.muted}>{tx('Bağlantı bekleniyor…')}</Text></View>
                  ) : (
                    <Text style={s.muted}>{Platform.OS === 'web' ? tx('Bir kez yapılır. Ücretsiz Claude hesabı da olur.') : tx('Bir kez yapılır. Bilgisayardan yapmanız daha kolaydır.')}</Text>
                  )}
                </>
              )}
            </View>

            <Text style={s.section}>{tx('Örnek istekler')}</Text>
            <View style={s.card}>
              {(activeCompany?.tasarim3dPaketi ? DRAW_EXAMPLES : EXAMPLES).map((e, i) => (
                <View key={e} style={s.exampleRow}>
                  <Text style={[s.example, { flex: 1 }]} selectable>“{e}”</Text>
                  <CopyButton text={e} testID={`copy-example-${i}`} />
                </View>
              ))}
            </View>

            {connected ? <Text style={s.section}>{tx('Açık bağlantılar')}</Text> : null}
            {info.connections.map((c) => (
              <View key={c.id} style={[s.card, s.connRow]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{c.client_name || 'Asistan'}</Text>
                  <Text style={s.muted}>
                    {c.account_email} · {new Date(c.createdAt).toLocaleDateString('tr-TR')}
                    {c.lastUsedAt ? tx(' · son kullanım {0}', new Date(c.lastUsedAt).toLocaleDateString(LOCALES[getLang()])) : ''}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => disconnect(c.id)} testID={`mcp-disconnect-${c.id}`}>
                  <Text style={s.danger}>{confirmId === c.id ? tx('Emin misiniz?') : tx('Bağlantıyı kes')}</Text>
                </TouchableOpacity>
              </View>
            ))}

            <TouchableOpacity style={s.otherRow} onPress={() => setOther(!other)} testID="mcp-other" accessibilityRole="button">
              <Text style={s.otherText}>{tx('Başka yapay zekâ kullanıyorum')}</Text>
              <Ionicons name={other ? 'chevron-up' : 'chevron-down'} size={16} color={theme.colors.textMuted} />
            </TouchableOpacity>
            {other ? (
              <>
                <View style={s.card}>
                  <Text style={s.cardTitle}>{tx('Bağlantı adresiniz')}</Text>
                  <Text style={s.url} selectable testID="mcp-url">{info.url}</Text>
                  <TouchableOpacity style={s.primaryBtn} onPress={copy} testID="mcp-copy">
                    <Ionicons name={Platform.OS === 'web' ? 'copy-outline' : 'share-outline'} size={18} color="#fff" />
                    <Text style={s.primaryBtnText}>{Platform.OS === 'web' ? tx('Adresi kopyala') : tx('Adresi paylaş')}</Text>
                  </TouchableOpacity>
                </View>
                {GUIDES.map((g) => (
                  <View key={g.key} style={s.card}>
                    <TouchableOpacity style={s.guideHead} onPress={() => setOpen(open === g.key ? '' : g.key)} testID={`mcp-guide-${g.key}`}>
                      <Text style={s.cardTitle}>{g.title}</Text>
                      <Ionicons name={open === g.key ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.textMuted} />
                    </TouchableOpacity>
                    {open === g.key ? (
                      <View style={{ gap: 8, marginTop: 8 }}>
                        <Text style={s.muted}>{tx(g.note)}</Text>
                        {g.steps.map((step, i) => (
                          <View key={step} style={s.stepRow}>
                            <Text style={s.stepNo}>{i + 1}</Text>
                            <Text style={s.stepText}>{tx(step)}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ))}
              </>
            ) : null}
            <Text style={s.muted}>{tx('Asistan silme ve düzenleme yapamaz. Kullanım kendi asistan hesabınızın hakkından düşer.')}</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surfaceSoft },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: theme.colors.line,
  },
  headerBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: theme.colors.text },
  body: { padding: 16, gap: 10, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  lead: { fontSize: 18, lineHeight: 25, fontWeight: '800', color: theme.colors.text, textAlign: 'center', marginVertical: 6 },
  hero: { alignItems: 'center', gap: 12, paddingVertical: 22 },
  heroTitle: { fontSize: 20, fontWeight: '800', color: theme.colors.text },
  heroText: { fontSize: 14, lineHeight: 20, color: theme.colors.text, textAlign: 'center' },
  okIcon: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#16A34A', alignItems: 'center', justifyContent: 'center' },
  bigBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, alignSelf: 'stretch', maxWidth: 420, width: '100%', marginHorizontal: 'auto',
    backgroundColor: theme.colors.primary, borderRadius: 14, paddingVertical: 17,
  },
  bigBtnText: { color: '#fff', fontWeight: '800', fontSize: 17 },
  pills: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap' },
  pill: {
    fontSize: 13.5, fontWeight: '800', color: theme.colors.primary, borderWidth: 1, borderColor: theme.colors.primary,
    borderRadius: 9, paddingHorizontal: 12, paddingVertical: 6, overflow: 'hidden',
  },
  waitRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  otherRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, marginTop: 6 },
  otherText: { fontSize: 13.5, fontWeight: '700', color: theme.colors.textMuted },
  section: { fontSize: 14, fontWeight: '800', color: theme.colors.text, marginTop: 10 },
  card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 14, padding: 14, gap: 8 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: theme.colors.text },
  muted: { fontSize: 12.5, lineHeight: 18, color: theme.colors.textMuted },
  warn: { fontSize: 13.5, color: theme.colors.text },
  url: { fontSize: 13.5, fontWeight: '700', color: theme.colors.primary },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: theme.colors.primary, borderRadius: 12, paddingVertical: 12,
  },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 13.5 },
  guideHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepRow: { flexDirection: 'row', gap: 10 },
  stepNo: { width: 18, fontSize: 13.5, fontWeight: '800', color: theme.colors.primary },
  stepText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: theme.colors.text },
  exampleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  example: { fontSize: 13.5, color: theme.colors.text, lineHeight: 20 },
  connRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  danger: { color: '#DC2626', fontWeight: '800', fontSize: 12.5 },
}));
