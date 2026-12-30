import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { theme } from '@/src/lib/theme';
import { api, AdminHavaleT } from '@/src/lib/api';
import { themedStyles } from '@/src/components/motion';
import { Bos, Dugme, Durum, Kart, Uyari, hataMetni, onayla, para, tarih, u } from './ui';
import { useYukle } from './useYukle';

type Talep = AdminHavaleT['talepler'][number];

// Havale/EFT: onay bekleyen talepler ve müşteriye gösterilen banka hesabı.
export default function Havale({ firmaAc, degisti }: { firmaAc: (id: string) => void; degisti: () => void }) {
  const { veri, hata, yukleniyor, yenile } = useYukle(api.adminHavale);
  const [h, setH] = useState<AdminHavaleT['hesap'] | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; metin: string } | null>(null);
  const [red, setRed] = useState<{ kod: string; neden: string } | null>(null);
  useEffect(() => { if (veri) setH((x) => x || veri.hesap); }, [veri]);

  const yap = async (key: string, is: () => Promise<any>, metin: string) => {
    if (busy) return;
    setBusy(key); setMsg(null);
    try { await is(); setMsg({ ok: true, metin }); setRed(null); degisti(); } catch (e) { setMsg({ ok: false, metin: hataMetni(e) }); } finally { await yenile(); setBusy(''); }
  };
  const onay = async (t: Talep) => {
    const sure = t.donem === 'yillik' ? '1 yıl' : '1 ay';
    if (await onayla('Para hesaba geçti mi?', `${t.firma}\n${para(t.tutar, 'TRY')}, açıklama ${t.kod}\n\nOnaylarsan ${t.moduller.join(' + ')} ${sure} açılır.`, 'Onayla ve aç')) {
      yap(t.kod, () => api.adminHavaleKarar(t.kod, 'onayla'), `${t.firma}: ${t.moduller.join(' + ')} ${sure} açıldı`);
    }
  };

  if (!veri || !h) return <Durum yukleniyor={yukleniyor || !hata} hata={hata} tekrar={yenile} />;
  const alan = (k: 'iban' | 'unvan' | 'banka', ad: string, ornek: string) => (
    <View style={s.alan}>
      <Text style={u.alt}>{ad}</Text>
      <TextInput style={u.giris} value={h[k]} onChangeText={(v) => setH({ ...h, [k]: v })} placeholder={ornek} placeholderTextColor={theme.colors.textMuted}
        autoCapitalize={k === 'iban' ? 'characters' : 'words'} accessibilityLabel={ad} testID={`havale-${k}`} />
    </View>
  );
  return (
    <>
      {msg ? <Uyari metin={msg.metin} ton={msg.ok ? 'yesil' : 'kirmizi'} /> : null}
      <Kart baslik={`Onay bekleyen havaleler (${veri.talepler.length})`} ikon="hourglass-outline" testID="havale-talepler">
        {!veri.talepler.length ? <Bos metin="Bekleyen havale yok." /> : veri.talepler.map((t) => (
          <View key={t.kod} style={s.talep} testID={`havale-${t.kod}`}>
            <View style={s.ust}>
              <View style={s.bilgi}>
                <Text style={u.ad} onPress={() => firmaAc(t.user_id)}>{t.firma}</Text>
                <Text style={u.alt}>{t.moduller.join(' + ')}, {t.donem === 'yillik' ? 'yıllık' : 'aylık'}. {tarih(t.tarih, true)}</Text>
                <Text style={u.alt}>{[t.email, t.telefon].filter(Boolean).join(', ')}</Text>
                <Text style={u.alt} selectable>Fatura: {[t.fatura.kimlik_no, t.fatura.adres, t.fatura.sehir, t.fatura.posta].filter(Boolean).join(', ')}</Text>
              </View>
              <View>
                <Text style={s.tutar}>{para(t.tutar, 'TRY')}</Text>
                <Text style={u.ad} selectable>{t.kod}</Text>
              </View>
            </View>
            {red?.kod === t.kod ? (
              <View style={{ gap: 8 }}>
                <TextInput style={u.giris} value={red.neden} onChangeText={(v) => setRed({ kod: t.kod, neden: v })} maxLength={300} placeholder="Neden (müşteriye gösterilir, isteğe bağlı)" placeholderTextColor={theme.colors.textMuted} accessibilityLabel="Ret nedeni" />
                <View style={u.grup}>
                  <Dugme ad="Talebi reddet" tur="tehlike" busy={busy === t.kod} disabled={!!busy} onPress={() => yap(t.kod, () => api.adminHavaleKarar(t.kod, 'reddet', red.neden), `${t.firma}: talep reddedildi`)} testID="havale-red-tamam" />
                  <Dugme ad="Vazgeç" tur="ikincil" onPress={() => setRed(null)} />
                </View>
              </View>
            ) : (
              <View style={u.grup}>
                <Dugme ad="Para geldi, aç" ikon="checkmark" busy={busy === t.kod} disabled={!!busy} onPress={() => onay(t)} testID={`havale-onay-${t.kod}`} />
                <Dugme ad="Reddet" tur="ikincil" disabled={!!busy} onPress={() => setRed({ kod: t.kod, neden: '' })} testID={`havale-red-${t.kod}`} />
              </View>
            )}
          </View>
        ))}
      </Kart>
      <Kart baslik="Havale hesabı" ikon="business-outline">
        <View style={s.form}>
          {alan('iban', 'IBAN', 'TR ile başlayan 26 hane')}
          {alan('unvan', 'Alıcı unvanı', 'Bankadaki hesap adı')}
          {alan('banka', 'Banka (isteğe bağlı)', '')}
        </View>
        <View style={s.anahtar}>
          <Switch value={h.aktif} onValueChange={(v) => setH({ ...h, aktif: v })} trackColor={{ false: theme.colors.lineDark, true: theme.colors.primary }} thumbColor="#fff"
            {...({ activeThumbColor: '#fff' } as object)} accessibilityLabel="Havale/EFT seçeneğini müşterilere göster" testID="havale-aktif" />
          <Text style={[u.ad, { flex: 1 }]}>Havale/EFT seçeneğini müşterilere göster</Text>
          <Dugme ad="Kaydet" ikon="save-outline" busy={busy === 'hesap'} disabled={!!busy} testID="havale-kaydet"
            onPress={() => yap('hesap', () => api.adminHavaleHesap(h), h.aktif ? 'Kaydedildi. Müşteriler havale seçeneğini görüyor.' : 'Kaydedildi. Havale seçeneği gizli.')} />
        </View>
        <Text style={u.alt}>Hesabı değiştirirsen bekleyen talepler eski IBAN ile kalır.</Text>
      </Kart>
    </>
  );
}

const s = themedStyles(() => StyleSheet.create({
  talep: { gap: 12, paddingVertical: 14, borderTopWidth: 1, borderTopColor: theme.colors.line },
  ust: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  bilgi: { flexGrow: 1, flexShrink: 1, flexBasis: 240, minWidth: 0, gap: 3 },
  tutar: { fontSize: 18, fontWeight: '800', color: theme.colors.text },
  form: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  alan: { flexGrow: 1, flexBasis: 240, gap: 5 },
  anahtar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginVertical: 12 },
}));
