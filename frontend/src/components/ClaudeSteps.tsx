import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { themedStyles } from '@/src/components/motion';
import CopyButton from '@/src/components/CopyButton';

// Claude'a bağlanma adımlarının resimli anlatımı. Çizimler temsilidir:
// ekran görüntüsü yerine küçük pencere taslakları, basılacak yer işaretli.

function Hit({ label, icon }: { label: string; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={s.hitRow}>
      <View style={s.hit}>
        {icon ? <Ionicons name={icon} size={13} color="#fff" /> : null}
        <Text style={s.hitText}>{label}</Text>
      </View>
      <Ionicons name="arrow-back" size={16} color={theme.colors.primary} />
      <Text style={s.hitHint}>buraya basın</Text>
    </View>
  );
}

function Item({ label }: { label: string }) {
  return <Text style={s.item}>{label}</Text>;
}

function Field({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <View style={{ gap: 3 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <View style={s.fieldRow}>
        <Text style={s.field} selectable>{value}</Text>
        <CopyButton text={value} testID={testID} />
      </View>
    </View>
  );
}

const SAMPLE = 'Anında Teklif’te bekleyen tekliflerim hangileri?';

export default function ClaudeSteps({ url }: { url: string }) {
  const steps: { text: string; window: string; body: React.ReactNode }[] = [
    {
      text: 'Bilgisayarda claude.ai’ye girin. Ayarlar (ya da Özelleştir) → Bağlayıcılar (Connectors).',
      window: 'claude.ai · Ayarlar',
      body: (<><Item label="Genel" /><Item label="Hesap" /><Hit label="Bağlayıcılar" icon="apps" /></>),
    },
    {
      text: '“Özel bağlayıcı ekle” (Add custom connector) seçeneğine basın.',
      window: 'claude.ai · Bağlayıcılar',
      body: (<><Item label="Google Drive" /><Item label="Gmail" /><Hit label="Özel bağlayıcı ekle" icon="add" /></>),
    },
    {
      text: 'Ad ve adresi aşağıdaki gibi doldurup “Ekle”ye basın.',
      window: 'Özel bağlayıcı ekle',
      body: (<><Field label="Ad" value="Anında Teklif" testID="copy-name" /><Field label="Adres (URL)" value={url} testID="copy-url" /><Hit label="Ekle" /></>),
    },
    {
      text: 'Listede Anında Teklif’in yanındaki “Bağlan” (Connect) düğmesine basın.',
      window: 'claude.ai · Bağlayıcılar',
      body: (<><Item label="Anında Teklif" /><Hit label="Bağlan" icon="link" /></>),
    },
    {
      text: 'Açılan sayfada giriş yapın, firma adını kontrol edip “İzin ver”e basın.',
      window: 'Anında Teklif · Asistan bağlantısı',
      body: (<><Item label="Claude, firmanız için erişim istiyor." /><Hit label="İzin ver" icon="checkmark" /></>),
    },
    {
      text: 'Yeni sohbet açın, Anında Teklif’in açık olduğuna bakıp isteğinizi yazın.',
      window: 'claude.ai · Yeni sohbet',
      body: (
        <>
          <View style={s.toggleRow}>
            <Ionicons name="add-circle-outline" size={16} color={theme.colors.textMuted} />
            <Text style={[s.item, { flex: 1 }]}>Anında Teklif</Text>
            <Ionicons name="toggle" size={24} color={theme.colors.primary} />
          </View>
          <Text style={s.bubble}>{SAMPLE}</Text>
          <View style={{ alignSelf: 'flex-end' }}><CopyButton text={SAMPLE} testID="copy-sample" /></View>
        </>
      ),
    },
  ];

  return (
    <View style={{ gap: 16 }}>
      {steps.map((step, i) => (
        <View key={step.text} style={{ gap: 8 }} testID={`claude-step-${i + 1}`}>
          <View style={s.stepRow}>
            <Text style={s.stepNo}>{i + 1}</Text>
            <Text style={s.stepText}>{step.text}</Text>
          </View>
          <View style={s.window}>
            <View style={s.bar}>
              <View style={s.dot} /><View style={s.dot} /><View style={s.dot} />
              <Text style={s.barText} numberOfLines={1}>{step.window}</Text>
            </View>
            <View style={s.body}>{step.body}</View>
          </View>
        </View>
      ))}
      <Text style={s.note}>Çizimler temsilidir; Claude’un ekranı biraz farklı görünebilir.</Text>
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  stepRow: { flexDirection: 'row', gap: 10 },
  stepNo: { width: 18, fontSize: 13.5, fontWeight: '800', color: theme.colors.primary },
  stepText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: theme.colors.text },
  window: {
    marginLeft: 28, maxWidth: 440, borderWidth: 1, borderColor: theme.colors.lineDark, borderRadius: 12,
    overflow: 'hidden', backgroundColor: theme.colors.surface,
  },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7,
    backgroundColor: theme.colors.surfaceSoft, borderBottomWidth: 1, borderBottomColor: theme.colors.line,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: theme.colors.lineDark },
  barText: { flex: 1, marginLeft: 6, fontSize: 11, fontWeight: '700', color: theme.colors.textMuted },
  body: { padding: 12, gap: 8 },
  item: { fontSize: 12.5, color: theme.colors.textMuted },
  hitRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  hit: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.primary,
    borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7,
  },
  hitText: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
  hitHint: { fontSize: 11.5, fontWeight: '700', color: theme.colors.primary },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: theme.colors.textMuted },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  field: {
    flex: 1, minWidth: 0, fontSize: 12, color: theme.colors.text, borderWidth: 1, borderColor: theme.colors.line, borderRadius: 8,
    paddingHorizontal: 9, paddingVertical: 7,
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bubble: {
    alignSelf: 'flex-end', fontSize: 12.5, color: '#fff', backgroundColor: theme.colors.primary,
    borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8, overflow: 'hidden',
  },
  note: { fontSize: 12, color: theme.colors.textMuted },
}));
