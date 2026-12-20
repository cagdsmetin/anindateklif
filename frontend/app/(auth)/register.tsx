import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { IOS_STORE_MODE } from '@/src/lib/storePolicy';
import { authTheme, authRadius, authSpacing } from '@/src/lib/auth-theme';
import { BrandLogo } from '@/src/components/BrandLogo';
import { LanguageFlagSwitcher } from '@/src/components/LanguageFlagSwitcher';
import SayfaZemin from '@/src/components/asistan-figur/SayfaZemin';
import BlackHoleBackground from '@/src/components/BlackHoleBackground';
import { CAMPAIGN_STORAGE_KEY, useAuth } from '@/src/state/AuthContext';
import GoogleSignInButton from '@/src/components/GoogleSignInButton';
import { storage } from '@/src/utils/storage';
import { ApiError } from '@/src/lib/api';
import {
  evaluatePassword,
  isPasswordValid,
  PASSWORD_RULE_LABELS,
  PasswordRuleKey,
} from '@/src/utils/password-validation';
import { useLanguage, type Lang } from '@/src/lib/i18n';
import { MotionInput, MotionScrollView, themedStyles } from '@/src/components/motion';
import { tx } from '@/src/lib/metin';

// iOS: yeni firma kaydı uygulamada yapılmaz (App Store 3.1.1); giriş ekranına dön.
// Gizlilik metni hesabın dilinde açılır (İtalyancada İngilizce sayfa).
const gizlilikAdresi = (dil: Lang) => `https://www.anindateklif.co/${{ tr: 'gizlilik', de: 'de/datenschutz', en: 'en/privacy', it: 'en/privacy' }[dil]}.html`;

export default function RegisterScreen() {
  if (IOS_STORE_MODE) return <Redirect href="/login" />;
  return <RegisterScreenInner />;
}

function RegisterScreenInner() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const { register } = useAuth();
  // Masaüstü web'de form artık tüm genişliğe yayılıp mobil oranlarda ortada
  // kalmıyor -- daha önce burada hiçbir width>=900 ayrımı yoktu (bir
  // geliştirici arkadaşın eleştirisi buydu). Projenin diğer yerlerinde
  // (TopHeader, (tabs)/_layout) zaten kullanılan aynı eşiği burada da
  // uyguluyoruz: içeriği sabit genişlikte bir karta alıp ortalıyoruz.
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 900;

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // /hediye sayfasından gelindiyse kayıtla birlikte 1 ay Pro tanımlanacağını göster.
  const [campaign, setCampaign] = useState('');
  useEffect(() => {
    storage.getItem<string>(CAMPAIGN_STORAGE_KEY, '').then((c) => setCampaign(c || ''));
  }, []);

  const pwStatus = useMemo(() => evaluatePassword(password), [password]);
  const pwValid = useMemo(() => isPasswordValid(password), [password]);

  const phoneDigits = phone.replace(/\D/g, '');
  const canSubmit =
    name.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    (phoneDigits.length === 0 || phoneDigits.length >= 10) &&
    pwValid &&
    acceptedTerms;

  const onSubmit = async () => {
    if (busy) return;
    setError(null);
    if (!canSubmit) {
      if (!acceptedTerms) setError(t('register.s001'));
      else if (!pwValid) setError(t('register.s002'));
      else if (phoneDigits.length > 0 && phoneDigits.length < 10) setError(t('register.s003'));
      else setError(t('register.s004'));
      return;
    }
    setBusy(true);
    try {
      await register({
        email: email.trim().toLowerCase(),
        password,
        name: name.trim(),
        phone: phone.trim(),
      });
    } catch (e: any) {
      // Debug on native: `adb logcat | grep ReactNativeJS` will show this.
      // eslint-disable-next-line no-console
      console.warn('[register] failed', { kind: e?.kind, status: e?.status, msg: e?.message });

      if (e instanceof ApiError) {
        if (e.kind === 'network') {
          setError(t('register.s005'));
        } else if (e.kind === 'timeout') {
          setError(t('register.s006'));
        } else if (e.status === 409) {
          const bodyMsg409 = (e.body || '').match(/"detail":\s*"([^"]+)"/)?.[1];
          setError(bodyMsg409 || t('register.s007'));
        } else if (e.status === 400) {
          const bodyMsg400 = (e.body || '').match(/"detail":\s*"([^"]+)"/)?.[1];
          setError(bodyMsg400 || tx('Bilgileri kontrol edin'));
        } else if (e.status === 422) {
          // Backend validation — try to surface the reason (password rules etc.)
          const bodyMsg = (e.body || '').match(/"detail":\s*"([^"]+)"/)?.[1];
          setError(bodyMsg || tx('Bilgileri kontrol edin'));
        } else if (typeof e.status === 'number' && e.status >= 500) {
          setError(t('register.s008'));
        } else {
          setError(tx('Kayıt başarısız ({0}). Tekrar deneyin.', e.status || '?'));
        }
      } else {
        const msg = String(e?.message || '');
        setError(msg ? tx('Kayıt başarısız: {0}', msg) : t('register.s009'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.container} edges={['top', 'bottom']}>
      <View style={s.bgWrap} pointerEvents="none">
        <BlackHoleBackground centerX={0.5} spread={1.4} />
      </View>
      <SayfaZemin acik={false} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <MotionScrollView
          contentContainerStyle={[s.scroll, isDesktopWeb && s.scrollDesktop]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {isDesktopWeb && (
            <TouchableOpacity style={s.backHome} onPress={() => router.push('/landing')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="arrow-back" size={15} color={authTheme.textMuted} />
              <Text style={s.backHomeText}>{t('landing.s001')} {t('landing.s002')}</Text>
            </TouchableOpacity>
          )}
          <View style={isDesktopWeb ? s.desktopCard : undefined}>
            <View style={s.langRow}>
              <LanguageFlagSwitcher />
            </View>
            <View style={s.logoWrap}>
              <BrandLogo size={76} />
            </View>
            <Text style={s.title}>{t('register.s010')}</Text>
            <Text style={s.subtitle}>{t('register.s011')}</Text>
            {!!campaign && (
              <View style={s.giftBanner}>
                <Ionicons name="gift" size={16} color="#fff" />
                <Text style={s.giftText}>{tx('Üye olunca 1 ay Pro hediyeniz hesabınıza tanımlanacak')}</Text>
              </View>
            )}

            {error ? (
              <View style={s.errorBox}>
                <Ionicons name="alert-circle" size={16} color={authTheme.danger} />
                <Text style={s.errorText}>{error}</Text>
              </View>
            ) : null}

            <InputRow icon="person-outline" placeholder={t('register.s012')} value={name} onChangeText={setName} autoCapitalize="words" testID="reg-name" />
            <InputRow
              icon="call-outline"
              placeholder={t('register.s013')}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              testID="reg-phone"
            />
            <InputRow
              icon="mail-outline"
              placeholder={t('register.s014')}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              testID="reg-email"
            />
            <InputRow
              icon="lock-closed-outline"
              placeholder={t('register.s015')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPw}
              autoCapitalize="none"
              testID="reg-password"
              trailing={
                <TouchableOpacity onPress={() => setShowPw((v) => !v)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={authTheme.textMuted} />
                </TouchableOpacity>
              }
            />

            <PasswordChecklist status={pwStatus} />

            <TouchableOpacity
              style={s.terms}
              onPress={() => setAcceptedTerms((v) => !v)}
              activeOpacity={0.7}
              testID="reg-terms"
            >
              <View style={[s.checkbox, acceptedTerms && s.checkboxOn]}>
                {acceptedTerms ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
              </View>
              <Text style={s.termsText}>
                {t('register.s016')}{' '}<Text style={s.termsLink} accessibilityRole="link" onPress={() => Linking.openURL(gizlilikAdresi(lang))}>{t('register.s017')}</Text>{' '}{tx('ve')}{' '}
                <Text style={s.termsLink} accessibilityRole="link" onPress={() => Linking.openURL('https://www.anindateklif.co/kullanim-sartlari.html')}>{t('register.s018')}</Text> {t('register.s019')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.9}
              style={[s.cta, (busy || !canSubmit) && s.ctaDisabled]}
              onPress={onSubmit}
              disabled={busy}
              testID="reg-submit"
            >
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.ctaText}>{t('register.s020')}</Text>}
            </TouchableOpacity>

            <GoogleSignInButton onError={setError} />

            <View style={s.footer}>
              <Text style={s.footerText}>{t('register.s021')}{' '}</Text>
              <TouchableOpacity onPress={() => router.replace('/login')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={s.footerLink}>{t('register.s022')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </MotionScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function PasswordChecklist({ status }: { status: Record<PasswordRuleKey, boolean> }) {
  const { t } = useLanguage();
  const RULES: PasswordRuleKey[] = ['lower', 'upper', 'digit', 'symbol', 'length'];
  return (
    <View style={s.pwBlock}>
      <Text style={s.pwTitle}>{t('register.s023')}</Text>
      <View style={s.pwList}>
        {RULES.map((k) => (
          <View key={k} style={s.pwRow}>
            <Ionicons
              name={status[k] ? 'checkmark-circle' : 'ellipse-outline'}
              size={14}
              color={status[k] ? authTheme.success : authTheme.textMuted}
              style={{ marginRight: 6 }}
            />
            <Text style={[s.pwText, status[k] && { color: authTheme.textSoft }]}>
              {tx(PASSWORD_RULE_LABELS[k])}
            </Text>
          </View>
        ))}
      </View>
      <Text style={s.pwHint}>{t('register.s024')}</Text>
    </View>
  );
}

function InputRow({
  icon,
  trailing,
  ...rest
}: React.ComponentProps<typeof TextInput> & {
  icon: keyof typeof Ionicons.glyphMap;
  trailing?: React.ReactNode;
}) {
  return (
    <View style={s.inputRow}>
      <Ionicons name={icon} size={20} color={authTheme.primary} style={{ marginRight: 10 }} />
      <MotionInput {...rest} placeholderTextColor={authTheme.textMuted} style={s.input} />
      {trailing ? <View style={{ marginLeft: 8 }}>{trailing}</View> : null}
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  container: { flex: 1, backgroundColor: authTheme.bg, position: 'relative', overflow: 'hidden' },
  bgWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  scroll: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24 },
  scrollDesktop: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  backHome: {
    width: '100%', maxWidth: 440, marginBottom: 14,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  backHomeText: { color: authTheme.textMuted, fontSize: 13, fontWeight: '600' },
  desktopCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: authTheme.card,
    borderColor: authTheme.cardBorder,
    borderWidth: 1,
    borderRadius: authRadius.xl,
    paddingHorizontal: 36,
    paddingVertical: 32,
    ...Platform.select({ web: { boxShadow: '0 24px 60px rgba(0,0,0,0.45)' } as any }),
  },
  langRow: { alignItems: 'center', marginBottom: 10 },
  logoWrap: { alignItems: 'center', marginBottom: 14 },
  title: { color: authTheme.text, fontSize: 26, fontWeight: '900', textAlign: 'center', marginBottom: 4 },
  subtitle: { color: authTheme.textMuted, fontSize: 14, textAlign: 'center', marginBottom: 20 },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(239,68,68,0.10)',
    borderColor: 'rgba(239,68,68,0.35)', borderWidth: 1,
    borderRadius: authRadius.md, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 12,
  },
  errorText: { color: authTheme.danger, fontSize: 13, fontWeight: '600', flex: 1 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: authTheme.card, borderColor: authTheme.cardBorder, borderWidth: 1,
    borderRadius: authRadius.lg, paddingHorizontal: 14, height: 56, marginBottom: 12,
  },
  input: { flex: 1, color: authTheme.text, fontSize: 15, paddingVertical: 0, ...Platform.select({ web: { outlineWidth: 0 } as any }) },
  pwBlock: {
    marginTop: 4, marginBottom: 14,
    backgroundColor: authTheme.bgSoft,
    borderColor: authTheme.line, borderWidth: 1, borderRadius: authRadius.md,
    padding: 12,
  },
  pwTitle: { color: authTheme.text, fontWeight: '800', fontSize: 13, marginBottom: 8 },
  pwList: { flexDirection: 'row', flexWrap: 'wrap' },
  pwRow: { flexDirection: 'row', alignItems: 'center', marginRight: 12, marginBottom: 6, minWidth: '30%' },
  pwText: { color: authTheme.textMuted, fontSize: 12 },
  pwHint: { color: authTheme.textMuted, fontSize: 11, marginTop: 4, fontStyle: 'italic' },
  terms: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 18 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 1.5,
    borderColor: authTheme.cardBorder, backgroundColor: 'transparent',
    alignItems: 'center', justifyContent: 'center', marginTop: 2,
  },
  checkboxOn: { backgroundColor: authTheme.primaryBg, borderColor: authTheme.primary },
  termsText: { color: authTheme.textMuted, fontSize: 12.5, flex: 1, lineHeight: 18 },
  termsLink: { color: authTheme.link, fontWeight: '700' },
  cta: {
    backgroundColor: authTheme.primaryBg, borderRadius: authRadius.xl, paddingVertical: 16,
    alignItems: 'center', justifyContent: 'center',
    ...Platform.select({
      ios: { shadowColor: authTheme.primary, shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
      android: { elevation: 6 },
    }),
  },
  ctaDisabled: { opacity: 0.55 },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
  footer: { marginTop: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  footerText: { color: authTheme.textMuted, fontSize: 13 },
  footerLink: { color: authTheme.link, fontSize: 13, fontWeight: '700' },
  giftBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: authTheme.gold, borderRadius: authRadius.md, paddingHorizontal: 14, paddingVertical: 10, marginTop: authSpacing.md, marginBottom: authSpacing.md },
  giftText: { color: '#fff', fontWeight: '700', fontSize: 13, flex: 1 },
}));
