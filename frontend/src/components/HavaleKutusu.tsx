import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { type HavaleTalebiT } from '@/src/lib/api';
import { tx } from '@/src/lib/metin';

const SEMBOL = { TRY: '', EUR: '€', USD: '$' };
const tutarYaz = (n: number, para: HavaleTalebiT['para']) => {
  const sayi = n.toFixed(Number.isInteger(n) ? 0 : 2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return para === 'TRY' ? `${sayi} TL` : `${SEMBOL[para]}${n.toFixed(2)}`;
};

// Açık havale talebi (yalnız web): gönderilecek hesaplar, tutar ve açıklama kodu. Her zeminde koyu kart.
export default function HavaleKutusu({ t, ne, hata, bekle, iptal, yenile }: { t: HavaleTalebiT; ne: string; hata: string; bekle: boolean; iptal: () => void; yenile: () => void }) {
  const cok = t.hesaplar.length > 1;
  return (
    <View style={s.kutu} testID="modul-havale-kutu">
      <Text style={s.bas} accessibilityRole="header">{tx('Havale bekleniyor')}</Text>
      <Text style={s.yazi}>{ne}</Text>
      <Satir ad={tx('Tutar')} deger={tutarYaz(t.tutar, t.para)} kopya={String(t.tutar)} />
      <Satir ad={tx('Açıklama')} deger={t.kod} />
      <Satir ad={tx('Alıcı')} deger={t.unvan} />
      {cok ? <Text style={s.yazi}>{tx('Aşağıdaki hesaplardan birine gönderin.')}</Text> : null}
      {t.hesaplar.map((h) => (
        <View key={h.iban} style={cok ? s.hesap : { gap: 10 }}>
          {h.banka ? <Satir ad={tx('Banka')} deger={h.banka} kopya="" ilk={cok} /> : null}
          <Satir ad="IBAN" deger={h.iban.replace(/(.{4})(?=.)/g, '$1 ')} kopya={h.iban} ilk={cok && !h.banka} />
          {h.swift ? <Satir ad="SWIFT / BIC" deger={h.swift} /> : null}
        </View>
      ))}
      <Text style={s.yazi}>{t.para === 'TRY'
        ? tx('Açıklamaya yalnız bu kodu yazın, ödemenizi onunla buluyoruz. Para hesaba geçip onaylanınca modülünüz açılır ve bildirim gelir.')
        : tx('Açıklamaya yalnız bu kodu yazın. Banka masrafları gönderene ait olmalı (OUR); tutar eksik gelirse abonelik açılamaz. Para hesaba geçip onaylanınca aboneliğiniz başlar ve bildirim gelir.')}</Text>
      {hata ? <Text style={s.hata}>{hata}</Text> : null}
      <View style={s.alt}>
        <TouchableOpacity onPress={yenile} disabled={bekle} style={s.dokun} accessibilityRole="button" testID="modul-havale-yenile"><Text style={s.bag}>{tx('Durumu yenile')}</Text></TouchableOpacity>
        <TouchableOpacity onPress={iptal} disabled={bekle} style={s.dokun} accessibilityRole="button" testID="modul-havale-iptal"><Text style={s.bag}>{tx('Talebi iptal et')}</Text></TouchableOpacity>
      </View>
    </View>
  );
}

function Satir({ ad, deger, kopya = deger, ilk }: { ad: string; deger: string; kopya?: string; ilk?: boolean }) {
  const [durum, setDurum] = useState('');
  const kopyala = async () => {
    try { await navigator.clipboard.writeText(kopya); setDurum(tx('Kopyalandı')); } catch { setDurum(tx('Elle seçin')); }
    setTimeout(() => setDurum(''), 2000);
  };
  return (
    <View style={[s.satir, ilk && { borderTopWidth: 0, paddingTop: 0 }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.ad}>{ad}</Text>
        <Text style={s.deger} selectable>{deger}</Text>
      </View>
      {kopya ? <TouchableOpacity onPress={kopyala} style={s.dokun} accessibilityRole="button" accessibilityLabel={tx('Kopyala: {0}', ad)}><Text style={s.bag}>{durum || tx('Kopyala')}</Text></TouchableOpacity> : null}
    </View>
  );
}

const s = StyleSheet.create({
  kutu: { gap: 10, padding: 16, borderRadius: 15, borderWidth: 1, borderColor: '#5B66B8', backgroundColor: '#131A2A' },
  bas: { color: '#fff', fontSize: 18, fontWeight: '800' },
  yazi: { color: '#D5DBEA', fontSize: 14, lineHeight: 20 },
  hesap: { gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#2A3348' },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 9, borderTopWidth: 1, borderTopColor: '#2A3348' },
  ad: { color: '#A3AEC6', fontSize: 13 },
  deger: { color: '#fff', fontSize: 16, lineHeight: 23, fontWeight: '800' },
  dokun: { minHeight: 40, justifyContent: 'center' },
  bag: { color: '#A5B4FC', fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  hata: { color: '#FCA5A5', fontSize: 14, fontWeight: '700' },
  alt: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
});
