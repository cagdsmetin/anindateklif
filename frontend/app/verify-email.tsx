import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { authTheme } from '@/src/lib/auth-theme';
import StatusCard, { PillButton } from '@/src/components/StatusCard';
import { api } from '@/src/lib/api';
import { useAuth } from '@/src/state/AuthContext';
import { useLanguage } from '@/src/lib/i18n';
import { themedStyles } from '@/src/components/motion';

/**
 * Kayıt sırasında gönderilen e-postadaki bağlantı buraya açılır:
 *   {FRONTEND_BASE_URL}/verify-email?token=...
 * Hem giriş yapılmış hem de yapılmamış durumda çalışır (RouteGuard bu route'u
 * public listede tutuyor) -- kullanıcı linke başka bir cihazdan tıklamış
 * olabilir.
 */
export default function VerifyEmailScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const params = useLocalSearchParams<{ token?: string }>();
  const token = typeof params.token === 'string' ? params.token : '';

  const [status, setStatus] = useState<'checking' | 'ok' | 'error'>('checking');
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      if (!token) {
        setStatus('error');
        setError(t('verifyEmail.s001'));
        return;
      }
      try {
        await api.verifyEmail(token);
        setStatus('ok');
        if (user) {
          try { await refreshUser(); } catch {}
        }
      } catch (e: any) {
        setStatus('error');
        const bodyMsg = (e?.body || '').match(/"detail":\s*"([^"]+)"/)?.[1];
        setError(bodyMsg || t('verifyEmail.s002'));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <StatusCard
      icon={status === 'ok' ? 'checkmark' : status === 'error' ? 'close' : 'mail-outline'}
      tone={status === 'ok' ? 'success' : status === 'error' ? 'error' : 'info'}
      title={t('verifyEmail.s003')}
    >
      <Text style={s.message}>
        {status === 'ok' ? t('verifyEmail.s005') : status === 'error' ? error : t('verifyEmail.s004')}
      </Text>
      {status !== 'checking' && (
        <PillButton
          label={user ? t('verifyEmail.s006') : t('verifyEmail.s007')}
          onPress={() => router.replace(user ? '/(tabs)' : '/login')}
          testID="verify-email-continue"
        />
      )}
    </StatusCard>
  );
}

const s = themedStyles(() => StyleSheet.create({
  message: { color: authTheme.textSoft, fontSize: 14, lineHeight: 20, textAlign: 'center' },
}));
