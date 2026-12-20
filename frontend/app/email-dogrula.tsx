import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { authTheme, authRadius } from '@/src/lib/auth-theme';
import StatusCard, { PillButton, TextLink } from '@/src/components/StatusCard';
import { api } from '@/src/lib/api';
import { useAuth } from '@/src/state/AuthContext';
import { useLanguage } from '@/src/lib/i18n';
import { themedStyles } from '@/src/components/motion';

// Yeni kayıt, e-postasındaki bağlantıya tıklayana kadar burada bekler.

const TEXTS = {
  tr: {
    title: 'E-postanızı doğrulayın', sent: 'Doğrulama bağlantısı gönderdik:',
    hint: 'Bağlantıya tıkladıktan sonra program açılır. Gelmediyse Spam / Gereksiz klasörüne bakın.',
    check: 'Doğruladım, devam et', notYet: 'Henüz doğrulanmamış görünüyor.', resend: 'Bağlantıyı yeniden gönder',
    resent: 'Yeniden gönderildi.', wrong: 'Adresi yanlış mı yazdınız?', save: 'Adresi değiştir ve gönder',
    out: 'Çıkış yap', fail: 'İşlem yapılamadı, tekrar deneyin.',
  },
  en: {
    title: 'Verify your email', sent: 'We sent a verification link to:',
    hint: 'The app opens after you click the link. If you can’t find it, check your spam folder.',
    check: 'I verified, continue', notYet: 'It does not look verified yet.', resend: 'Send the link again',
    resent: 'Sent again.', wrong: 'Typed the wrong address?', save: 'Change address and send',
    out: 'Sign out', fail: 'Something went wrong, please try again.',
  },
  de: {
    title: 'Bestätigen Sie Ihre E-Mail-Adresse', sent: 'Wir haben einen Bestätigungslink gesendet an:',
    hint: 'Nach dem Klick auf den Link öffnet sich die App. Prüfen Sie sonst auch den Spam-Ordner.',
    check: 'Bestätigt, weiter', notYet: 'Noch nicht bestätigt.', resend: 'Link erneut senden',
    resent: 'Erneut gesendet.', wrong: 'Falsche Adresse?', save: 'Adresse ändern und senden',
    out: 'Abmelden', fail: 'Das hat nicht geklappt. Bitte versuchen Sie es erneut.',
  },
  it: {
    title: 'Verificate la vostra email', sent: 'Abbiamo inviato un link di verifica a:',
    hint: 'L’app si apre dopo aver cliccato il link. Se non lo trovate, controllate lo spam.',
    check: 'Ho verificato, continua', notYet: 'Non risulta ancora verificata.', resend: 'Invia di nuovo il link',
    resent: 'Inviato di nuovo.', wrong: 'Indirizzo sbagliato?', save: 'Cambia indirizzo e invia',
    out: 'Esci', fail: 'Operazione non riuscita, riprovate.',
  },
};

export default function EmailDogrulaScreen() {
  const { user, refreshUser, signOut } = useAuth();
  const { lang } = useLanguage();
  const tx = TEXTS[lang] || TEXTS.tr;
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [editing, setEditing] = useState(false);

  // Bağlantı başka sekmede/cihazda tıklanınca kendiliğinden ilerlesin.
  useEffect(() => {
    const timer = setInterval(() => { refreshUser().catch(() => {}); }, 6000);
    return () => clearInterval(timer);
  }, [refreshUser]);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    if (busy) return;
    setBusy(true);
    setMsg('');
    try {
      await fn();
      setMsg(done);
    } catch (e: any) {
      let detail = tx.fail;
      try { detail = JSON.parse(e.body).detail || detail; } catch {}
      setMsg(typeof detail === 'string' ? detail : tx.fail);
    }
    setBusy(false);
  };

  return (
    <StatusCard icon="mail-unread-outline" title={tx.title}>
      <Text style={s.text}>{tx.sent}</Text>
      <Text style={s.email} selectable>{user?.email}</Text>
      <Text style={s.muted}>{tx.hint}</Text>
      {msg ? <Text style={s.msg} testID="verify-msg">{msg}</Text> : null}
      <PillButton label={tx.check} disabled={busy} testID="verify-check" onPress={() => run(refreshUser, tx.notYet)} />
      <TextLink label={tx.resend} disabled={busy} testID="verify-resend" onPress={() => run(api.resendVerificationEmail, tx.resent)} />
      <TextLink label={tx.wrong} testID="verify-edit" onPress={() => setEditing(!editing)} />
      {editing ? (
        <View style={s.editRow}>
          <TextInput
            style={s.input}
            value={newEmail}
            onChangeText={setNewEmail}
            placeholder={lang === 'tr' ? 'ornek@firma.com' : 'name@company.com'}
            placeholderTextColor={authTheme.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            testID="verify-new-email"
          />
          <TextLink
            label={tx.save}
            disabled={busy || !newEmail.includes('@')}
            testID="verify-change"
            onPress={() => run(async () => {
              await api.changeUnverifiedEmail(newEmail.trim());
              setNewEmail('');
              setEditing(false);
              await refreshUser();
            }, tx.resent)}
          />
        </View>
      ) : null}
      <TouchableOpacity onPress={signOut} testID="verify-signout">
        <Text style={s.out}>{tx.out}</Text>
      </TouchableOpacity>
    </StatusCard>
  );
}

const s = themedStyles(() => StyleSheet.create({
  text: { fontSize: 13.5, color: authTheme.textSoft, textAlign: 'center' },
  email: { fontSize: 14.5, fontWeight: '800', color: '#fff', textAlign: 'center' },
  muted: { fontSize: 12.5, lineHeight: 18, color: authTheme.textMuted, textAlign: 'center' },
  msg: { fontSize: 13, fontWeight: '700', color: authTheme.goldLight, textAlign: 'center' },
  editRow: { alignSelf: 'stretch', gap: 6 },
  input: {
    borderWidth: 1, borderColor: authTheme.cardBorder, borderRadius: authRadius.md, backgroundColor: authTheme.card,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#fff', textAlign: 'center',
  },
  out: { color: authTheme.textMuted, fontWeight: '700', fontSize: 12.5, paddingTop: 6 },
}));
