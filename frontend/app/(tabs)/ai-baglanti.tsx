import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Platform, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { api } from '@/src/lib/api';
import type { McpInfoT } from '@/src/lib/api';
import { useApp } from '@/src/state/AppContext';
import { themedStyles } from '@/src/components/motion';
import ClaudeSteps from '@/src/components/ClaudeSteps';
import CopyButton from '@/src/components/CopyButton';

// Müşterinin kendi yapay zekâ asistanını (Claude, ChatGPT, Gemini) bağladığı
// yer: adres, adım adım anlatım ve açık bağlantılar.

const GUIDES: { key: string; title: string; note: string; steps: string[] }[] = [
  {
    key: 'claude',
    title: 'Claude',
    note: 'claude.ai (ücretsiz planda tek özel bağlantı eklenebiliyor)',
    steps: [], // resimli anlatım: ClaudeSteps
  },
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
    key: 'gemini',
    title: 'Gemini',
    note: 'Google bu özelliği her ülkede açmıyor; Türkiye hesabında görünmeyebilir.',
    steps: [
      'Bilgisayarda gemini.google.com adresine girin.',
      'Ayarlar → Bağlı Uygulamalar → Özel uygulamalar bölümünü açın.',
      'Yukarıdaki adresi yapıştırıp ilerleyin.',
      'Açılan sayfada Anında Teklif hesabınızla "İzin ver"e basın.',
    ],
  },
];

const EXAMPLES = [
  'Bu hafta bekleyen tekliflerim hangileri?',
  'Katalogda zip perde fiyatı nedir?',
  'Ahmet Yılmaz’a 3 adet sürme cam, tanesi 1.250 TL teklif hazırla.',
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
  const [open, setOpen] = useState('claude');
  const [confirmId, setConfirmId] = useState('');

  const load = useCallback(() => {
    if (!activeCompany?.id) return;
    setError('');
    api.mcpInfo(activeCompany.id).then(setInfo).catch(() => setError('Bilgiler alınamadı, tekrar deneyin.'));
  }, [activeCompany?.id]);
  useFocusEffect(load);

  const copy = async () => {
    if (!info) return;
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(info.url);
        showToast('Adres kopyalandı');
      } else {
        await Share.share({ message: info.url });
      }
    } catch {
      showToast('Kopyalanamadı, adresi elle seçip kopyalayın');
    }
  };

  const disconnect = async (id: string) => {
    if (confirmId !== id) { setConfirmId(id); return; }
    setConfirmId('');
    try {
      await api.mcpDisconnect(activeCompany!.id, id);
      showToast('Bağlantı kesildi');
      load();
    } catch {
      showToast('Bağlantı kesilemedi');
    }
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.headerBtn} accessibilityLabel="Geri">
          <Ionicons name="arrow-back" size={22} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>Yapay Zekâ Bağlantısı</Text>
        <View style={s.headerBtn} />
      </View>

      <ScrollView contentContainerStyle={s.body}>
        <Text style={s.lead}>
          Kullandığınız yapay zekâ asistanını Anında Teklif’e bağlayın; müşteri arasın, tekliflerinizi listelesin ve
          istediğiniz teklifi sizin yerinize kaydetsin.{activeCompany?.tasarim3dPaketi ? ' Anlattığınız tasarımı 3B çizip teklife de ekler.' : ''} Silme ve
          düzenleme yapamaz. Kullanım kendi asistan hesabınızdan yürür: ücretsiz hesapta ücretsiz hakkınız, Pro veya Max’te
          üyeliğinizin hakkı kullanılır.
        </Text>

        {error ? (
          <TouchableOpacity style={s.card} onPress={load}>
            <Text style={s.warn}>{error}</Text>
          </TouchableOpacity>
        ) : !info ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 24 }} />
        ) : !info.enabled ? (
          <View style={s.card} testID="mcp-locked">
            <Text style={s.cardTitle}>Bu firma için açık değil</Text>
            {Platform.OS !== 'ios' && <Text style={s.muted}>Yapay zekâ bağlantısı “Asistanla Teklif” paketinin parçasıdır.</Text>}
            {Platform.OS !== 'ios' ? (
              <TouchableOpacity
                style={s.primaryBtn}
                onPress={() => Linking.openURL('https://wa.me/905415858988?text=' + encodeURIComponent('Asistanla Teklif paketini açtırmak istiyorum.'))}
              >
                <Ionicons name="logo-whatsapp" size={18} color="#fff" />
                <Text style={s.primaryBtnText}>Paketi açtırmak için yazın</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <>
            <View style={s.card}>
              <Text style={s.cardTitle}>1. Bağlantı adresiniz</Text>
              <Text style={s.url} selectable testID="mcp-url">{info.url}</Text>
              <TouchableOpacity style={s.primaryBtn} onPress={copy} testID="mcp-copy">
                <Ionicons name={Platform.OS === 'web' ? 'copy-outline' : 'share-outline'} size={18} color="#fff" />
                <Text style={s.primaryBtnText}>{Platform.OS === 'web' ? 'Adresi kopyala' : 'Adresi paylaş'}</Text>
              </TouchableOpacity>
            </View>

            <Text style={s.section}>2. Asistanınıza ekleyin</Text>
            {GUIDES.map((g) => (
              <View key={g.key} style={s.card}>
                <TouchableOpacity style={s.guideHead} onPress={() => setOpen(open === g.key ? '' : g.key)} testID={`mcp-guide-${g.key}`}>
                  <Text style={s.cardTitle}>{g.title}</Text>
                  <Ionicons name={open === g.key ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.textMuted} />
                </TouchableOpacity>
                {open === g.key ? (
                  <View style={{ gap: 8, marginTop: 8 }}>
                    <Text style={s.muted}>{g.note}</Text>
                    {g.key === 'claude' ? <ClaudeSteps url={info.url} /> : null}
                    {g.steps.map((step, i) => (
                      <View key={step} style={s.stepRow}>
                        <Text style={s.stepNo}>{i + 1}</Text>
                        <Text style={s.stepText}>{step}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ))}
            <Text style={s.muted}>
              Menü adları zamanla değişebilir. Ücret ve plan koşulları ilgili asistanın kendi şirketine aittir.
            </Text>

            <Text style={s.section}>3. Deneyin</Text>
            <View style={s.card}>
              {[...(activeCompany?.tasarim3dPaketi ? DRAW_EXAMPLES : []), ...EXAMPLES].map((e, i) => (
                <View key={e} style={s.exampleRow}>
                  <Text style={[s.example, { flex: 1 }]} selectable>“{e}”</Text>
                  <CopyButton text={e} testID={`copy-example-${i}`} />
                </View>
              ))}
              <Text style={s.muted}>Kaydetmeden önce asistanın gösterdiği özeti kontrol edin.</Text>
            </View>

            <Text style={s.section}>Açık bağlantılar</Text>
            {info.connections.length === 0 ? <Text style={s.muted}>Henüz bağlı asistan yok.</Text> : null}
            {info.connections.map((c) => (
              <View key={c.id} style={[s.card, s.connRow]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{c.client_name || 'Asistan'}</Text>
                  <Text style={s.muted}>
                    {c.account_email} · {new Date(c.createdAt).toLocaleDateString('tr-TR')}
                    {c.lastUsedAt ? ` · son kullanım ${new Date(c.lastUsedAt).toLocaleDateString('tr-TR')}` : ''}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => disconnect(c.id)} testID={`mcp-disconnect-${c.id}`}>
                  <Text style={s.danger}>{confirmId === c.id ? 'Emin misiniz?' : 'Bağlantıyı kes'}</Text>
                </TouchableOpacity>
              </View>
            ))}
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
  lead: { fontSize: 14.5, lineHeight: 21, color: theme.colors.text },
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
