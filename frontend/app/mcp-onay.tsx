import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { api } from '@/src/lib/api';
import { useAuth } from '@/src/state/AuthContext';
import { useApp } from '@/src/state/AppContext';
import { themedStyles } from '@/src/components/motion';
import { rememberMcpRequest, clearMcpRequest } from '@/src/lib/mcp-return';
import { tx } from '@/src/lib/metin';

// Yapay zekâ asistanı bağlanırken tarayıcıda açılan izin sayfası.

const KNOWN_HOSTS = ['claude.ai', 'claude.com', 'chatgpt.com', 'chat.openai.com', 'gemini.google.com'];

export default function McpOnayScreen() {
  const router = useRouter();
  const { req } = useLocalSearchParams<{ req?: string }>();
  const { user, loading } = useAuth();
  const { activeCompany } = useApp();
  const [info, setInfo] = useState<{ clientName: string; redirectHost: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Başka bir sitenin içine gömülüp gizlice tıklatılmasın.
  const framed = Platform.OS === 'web' && typeof window !== 'undefined' && window.top !== window.self;

  useEffect(() => {
    if (loading || !user || !req) return;
    clearMcpRequest();
    api.mcpRequest(req).then(setInfo).catch(() => setError(tx('Bağlantı isteğinin süresi dolmuş. Asistanınızdan yeniden bağlanın.')));
  }, [loading, user, req]);

  const answer = async (allow: boolean) => {
    if (!req || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = allow ? await api.mcpApprove(req, activeCompany!.id) : await api.mcpDeny(req);
      window.location.assign(res.redirectUrl);
    } catch (e: any) {
      let msg = tx('İşlem yapılamadı, asistanınızdan yeniden bağlanın.');
      try { msg = JSON.parse(e.body).detail || msg; } catch {}
      setError(msg);
      setBusy(false);
    }
  };

  const login = () => {
    if (req) rememberMcpRequest(req);
    router.replace('/login');
  };

  const known = !!info && KNOWN_HOSTS.includes(info.redirectHost);

  return (
    <ScrollView style={s.container} contentContainerStyle={s.body}>
      <View style={s.card}>
        <Text style={s.title}>{tx('Asistan bağlantısı')}</Text>
        {framed || Platform.OS !== 'web' || !req ? (
          <Text style={s.text}>{tx('Bu sayfa yalnız asistanınızın açtığı tarayıcı penceresinde kullanılır.')}</Text>
        ) : loading ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : !user ? (
          <>
            <Text style={s.text}>{tx('Devam etmek için Anında Teklif hesabınıza giriş yapın.')}</Text>
            <TouchableOpacity style={s.primaryBtn} onPress={login} testID="mcp-login">
              <Text style={s.primaryBtnText}>{tx('Giriş yap')}</Text>
            </TouchableOpacity>
          </>
        ) : error ? (
          <Text style={s.warn} testID="mcp-error">{error}</Text>
        ) : !info || !activeCompany ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : (
          <>
            <Text style={s.text}>
              <Text style={s.bold}>{info.clientName}</Text>, <Text style={s.bold}>{activeCompany.sirketAdi}</Text>{' '}{tx('firmasının müşterilerini ve tekliflerini okumak, kataloğa bakmak ve yeni teklif kaydetmek istiyor. Silme ve düzenleme yapamaz.')}
            </Text>
            <Text style={s.muted}>{tx('İzin şu adrese gidecek:')}{' '}{info.redirectHost}</Text>
            {!known ? (
              <Text style={s.warn}>{tx('Bu tanıdığımız bir asistan adresi değil. Bağlantıyı siz başlatmadıysanız reddedin.')}</Text>
            ) : (
              <Text style={s.muted}>{tx('Bu bağlantıyı siz başlatmadıysanız reddedin.')}</Text>
            )}
            <TouchableOpacity style={s.primaryBtn} onPress={() => answer(true)} disabled={busy} testID="mcp-allow">
              <Text style={s.primaryBtnText}>{tx('İzin ver')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.secondaryBtn} onPress={() => answer(false)} disabled={busy} testID="mcp-deny">
              <Text style={s.secondaryBtnText}>{tx('Reddet')}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.surfaceSoft },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  card: {
    width: '100%', maxWidth: 440, gap: 12, padding: 20, borderRadius: 16,
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.line,
  },
  title: { fontSize: 19, fontWeight: '800', color: theme.colors.text },
  text: { fontSize: 14.5, lineHeight: 21, color: theme.colors.text },
  bold: { fontWeight: '800' },
  muted: { fontSize: 12.5, color: theme.colors.textMuted },
  warn: { fontSize: 13.5, lineHeight: 19, color: '#DC2626', fontWeight: '700' },
  primaryBtn: { alignItems: 'center', backgroundColor: theme.colors.primary, borderRadius: 12, paddingVertical: 13 },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  secondaryBtn: { alignItems: 'center', borderWidth: 1, borderColor: theme.colors.lineDark, borderRadius: 12, paddingVertical: 12 },
  secondaryBtnText: { color: theme.colors.textMuted, fontWeight: '700', fontSize: 13.5 },
}));
