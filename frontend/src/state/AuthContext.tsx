import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getSessionToken, setSessionToken, getAdminReturnToken, setAdminReturnToken, UserT } from '@/src/lib/api';
import { storage } from '@/src/utils/storage';
import { exchangeGoogleCode } from '@/src/lib/google';

type LoginArgs = { email: string; password: string };
type RegisterArgs = { email: string; password: string; name: string; phone: string };
const LANG_STORAGE_KEY = 'app_language';
// /hediye sayfasından gelen kampanya kodu: kayıtta sunucuya gider, mevcut
// üye giriş yaparsa girişten hemen sonra kullanılır (bkz. app/hediye.tsx).
export const CAMPAIGN_STORAGE_KEY = 'pending_campaign';

type AuthState = {
  loading: boolean;
  user: UserT | null;
  login: (args: LoginArgs) => Promise<void>;
  loginWithGoogleCode: (code: string) => Promise<void>;
  loginWithApple: (identityToken: string, fullName?: string) => Promise<void>;
  register: (args: RegisterArgs) => Promise<void>;
  acceptInvite: (token: string, name: string, password: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  updateUser: (patch: Partial<UserT>) => Promise<UserT>;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
  enterAsCustomer: (userId: string) => Promise<string>;
  returnToOwnAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserT | null>(null);

  const bootstrap = useCallback(async () => {
    try {
      const token = await getSessionToken();
      if (token) {
        // BUG FIX: eskiden burada api.me() attigi HERHANGI bir hatada
        // (ag hatasi, zaman asimi, sunucu 5xx, CORS...) token siliniyor ve
        // kullanici login ekranina atiliyordu. Bu, art arda hizli sayfa
        // yenilemede ("peş peşe refresh") veya sunucunun anlik yavaslamasinda
        // gecerli bir oturumu bosuna gecersiz kilip kullaniciyi "atiyordu".
        // Simdi: gecici hatalarda (ag/timeout/5xx) kisa araliklarla birkac
        // kez tekrar denenir ve token SAKLANIR; sadece backend GERCEKTEN
        // 401 (token gecersiz/suresi dolmus) donerse oturum kapatilir.
        let me: UserT | null = null;
        let lastErr: any = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            me = await api.me();
            break;
          } catch (e: any) {
            lastErr = e;
            if (e?.kind === 'http' && e?.status === 401) break; // gercek yetki hatasi, tekrar deneme yok
            if (attempt < 2) await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          }
        }
        if (me) {
          setUser(me);
        } else if (lastErr?.kind === 'http' && lastErr?.status === 401) {
          // Geçersiz token'ı api katmanı (dropSessionToken) zaten bıraktı.
          setUser(null);
        }
        // else: agsal/gecici bir sorun -- token'i SAKLA (user null kalir,
        // bu oturumda login ekrani gorunebilir ama sifre tekrar sorulmadan
        // bir sonraki basarili acilista oturum kendiliginden geri gelir).
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  // Şifreyle ya da Google ile girişten sonra ortak adımlar: token'ı sakla,
  // /hediye sayfasından kalan kampanya kodunu kullan, kullanıcıyı yükle.
  const finishLogin = useCallback(async (res: { access_token: string; user: UserT }) => {
    try {
      await setSessionToken(res.access_token);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn('[auth] token storage failed, using in-memory session', e);
    }
    let loggedIn = res.user;
    const campaign = await storage.getItem<string>(CAMPAIGN_STORAGE_KEY, '');
    if (campaign) {
      try {
        await api.redeemPromoCode(campaign);
        loggedIn = await api.me();
      } catch {}
      await storage.removeItem(CAMPAIGN_STORAGE_KEY);
    }
    setUser(loggedIn);
  }, []);

  const login = useCallback(async ({ email, password }: LoginArgs) => {
    // eslint-disable-next-line no-console
    console.log('[auth] login attempt', { email });
    const res: { access_token: string; user: UserT } = await api.login({ email, password });
    await finishLogin(res);
  }, [finishLogin]);

  const loginWithGoogleCode = useCallback(async (code: string) => {
    await finishLogin(await exchangeGoogleCode(code));
  }, [finishLogin]);

  const loginWithApple = useCallback(async (identityToken: string, fullName?: string) => {
    await finishLogin(await api.appleLogin({ identityToken, fullName }));
  }, [finishLogin]);

  const register = useCallback(async ({ email, password, name, phone }: RegisterArgs) => {
    // Debug hook: `adb logcat *:S ReactNativeJS:V` shows this on Android APK.
    // eslint-disable-next-line no-console
    console.log('[auth] register attempt', { email });
    let guestLang = 'tr';
    try { guestLang = (await storage.getItem<string>(LANG_STORAGE_KEY, '')) || 'tr'; } catch {}
    const campaign = (await storage.getItem<string>(CAMPAIGN_STORAGE_KEY, '')) || undefined;
    const res: { access_token: string; user: UserT } = await api.register({ email, password, name, phone, language: guestLang, campaign });
    if (campaign) await storage.removeItem(CAMPAIGN_STORAGE_KEY);
    try {
      await setSessionToken(res.access_token);
    } catch (e) {
      // Token storage failure MUST NOT block sign-in — keep the token in memory
      // (getSessionToken() will still find it via the module-level `tokenCache`)
      // and let the user continue. On next app launch they'll have to log in again.
      // eslint-disable-next-line no-console
      console.warn('[auth] token storage failed, using in-memory session', e);
    }
    setUser(res.user);
  }, []);

  const acceptInvite = useCallback(async (token: string, name: string, password: string) => {
    const res: { access_token: string; user: UserT } = await api.acceptInvite(token, { name, password });
    try {
      await setSessionToken(res.access_token);
    } catch (e) {
      console.warn('[auth] token storage failed, using in-memory session', e);
    }
    setUser(res.user);
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    await api.forgotPassword(email);
  }, []);

  const resetPassword = useCallback(async (token: string, newPassword: string) => {
    await api.resetPassword(token, newPassword);
  }, []);

  const updateUser = useCallback(async (patch: Partial<UserT>) => {
    const updated: UserT = await api.updateMe(patch as any);
    setUser(updated);
    return updated;
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me: UserT = await api.me();
      setUser(me);
    } catch {
      // ignore
    }
  }, []);

  const signOut = useCallback(async () => {
    try { await api.logout(); } catch {}
    await setSessionToken(null);
    setUser(null);
  }, []);

  // Admin "Müşteri olarak gir": kendi (admin) oturum token'ını bir kenara
  // kaldırıp, backend'in ürettiği kısa süreli/audit'li müşteri token'ına
  // geçer. Şifre görülmez/sorulmaz.
  const enterAsCustomer = useCallback(async (userId: string) => {
    const currentToken = await getSessionToken();
    const res: { access_token: string; user: UserT; company_name: string } = await api.impersonateCustomer(userId);
    if (currentToken) {
      await setAdminReturnToken(currentToken);
    }
    await setSessionToken(res.access_token);
    setUser(res.user);
    return res.company_name;
  }, []);

  // Destek modundan çıkıp admin kendi hesabına geri döner.
  const returnToOwnAccount = useCallback(async () => {
    const returnToken = await getAdminReturnToken();
    try { await api.endImpersonation(); } catch {}
    await setAdminReturnToken(null);
    if (returnToken) {
      await setSessionToken(returnToken);
      try {
        const me: UserT = await api.me();
        setUser(me);
        return;
      } catch {
        // Admin'in kendi token'ı da geçersizse (ör. süresi dolmuş) düz çıkış yap.
      }
    }
    await setSessionToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      loading, user, login, loginWithGoogleCode, loginWithApple, register, acceptInvite, forgotPassword, resetPassword, updateUser, refreshUser, signOut,
      enterAsCustomer, returnToOwnAccount,
    }),
    [loading, user, login, loginWithGoogleCode, loginWithApple, register, acceptInvite, forgotPassword, resetPassword, updateUser, refreshUser, signOut, enterAsCustomer, returnToOwnAccount]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
