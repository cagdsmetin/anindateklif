import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { api, AdminHavaleT } from '@/src/lib/api';
import { cb, cbStyles } from './cb';
import { Bos, Dugme, Durum, Kart, Uyari, hataMetni, onayla, para, tarih, u } from './ui';
import { useYukle } from './useYukle';

type Talep = AdminHavaleT['talepler'][number];
type Hesap = AdminHavaleT['hesap']['hesaplar'][number];
const PARALAR = [['TRY', 'TL'], ['EUR', 'Euro'], ['USD', 'Dolar']] as const;
const BOS: Hesap = { para: 'TRY', iban: '', banka: '', swift: '' };

// Havale/EFT: onay bekleyen talepler ve müşteriye gösterilen banka hesabı.
export default function Havale({ firmaAc, degisti }: { firmaAc: (id: string) => void; degisti: () => void }) {
  const { veri, hata, yukleniyor, yenile } = useYukle(api.adminHavale);
  const [h, setH] = useState<AdminHavaleT['hesap'] | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; metin: string } | null>(null);
  const [red, setRed] = useState<{ kod: string; neden: string } | null>(null);
  useEffect(() => { if (veri) setH((x) => x || { ...veri.hesap, hesaplar: veri.hesap.hesaplar.length ? veri.hesap.hesaplar : [BOS] }); }, [veri]);

  const yap = async (key: string, is: () => Promise<any>, metin: string) => {
    if (busy) return;
    setBusy(key); setMsg(null);
    try { await is(); setMsg({ ok: true, metin }); setRed(null); degisti(); } catch (e) { setMsg({ ok: false, metin: hataMetni(e) }); } finally { await yenile(); setBusy(''); }
  };
  const onay = async (t: Talep) => {
    const sure = t.donem === 'yillik' ? '1 yıl' : '1 ay';
    if (await onayla('Para hesaba geçti mi?', `${t.firma}\n${para(t.tutar, t.para)}, açıklama ${t.kod}\n\nOnaylarsan ${t.moduller.join(' + ')} ${sure} açılır.`, 'Onayla ve aç')) {
      yap(t.kod, () => api.adminHavaleKarar(t.kod, 'onayla'), `${t.firma}: ${t.moduller.join(' + ')} ${sure} açıldı`);
    }
  };

  if (!veri || !h) return <Durum yukleniyor={yukleniyor || !hata} hata={hata} tekrar={yenile} />;
  const yaz = (i: number, d: Partial<Hesap>) => setH({ ...h, hesaplar: h.hesaplar.map((x, k) => (k === i ? { ...x, ...d } : x)) });
  const alan = (ad: string, value: string, onChange: (v: string) => void, ornek: string, testID: string, buyuk = false) => (
    <View style={s.alan}>
      <Text style={u.alt}>{ad}</Text>
      <TextInput style={u.giris} value={value} onChangeText={onChange} placeholder={ornek} placeholderTextColor={cb().faint}
        autoCapitalize={buyuk ? 'characters' : 'words'} accessibilityLabel={ad} testID={testID} />
    </View>
  );
  const kaydet = () => {
    const dolu = h.hesaplar.filter((x) => x.iban.trim() || x.banka.trim() || x.swift.trim());
    yap('hesap', () => api.adminHavaleHesap({ ...h, hesaplar: dolu }), h.aktif ? 'Kaydedildi. Müşteriler havale seçeneğini görüyor.' : 'Kaydedildi. Havale seçeneği gizli.');
  };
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
                <Text style={s.tutar}>{para(t.tutar, t.para)}</Text>
                <Text style={u.ad} selectable>{t.kod}</Text>
              </View>
            </View>
            {red?.kod === t.kod ? (
              <View style={{ gap: 8 }}>
                <TextInput style={u.giris} value={red.neden} onChangeText={(v) => setRed({ kod: t.kod, neden: v })} maxLength={300} placeholder="Neden (müşteriye gösterilir, isteğe bağlı)" placeholderTextColor={cb().faint} accessibilityLabel="Ret nedeni" />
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
      <Kart baslik="Havale hesapları" ikon="business-outline">
        {alan('Alıcı unvanı (bütün hesaplar için)', h.unvan, (v) => setH({ ...h, unvan: v }), 'Bankadaki hesap adı', 'havale-unvan')}
        {h.hesaplar.map((x, i) => (
          <View key={i} style={s.hesap} testID={`havale-hesap-${i}`}>
            <View style={s.hesapUst}>
              {PARALAR.map(([k, ad]) => (
                <TouchableOpacity key={k} onPress={() => yaz(i, { para: k })} style={[s.para, x.para === k && s.paraSecili]} accessibilityRole="radio" accessibilityState={{ checked: x.para === k }} testID={`havale-para-${i}-${k}`}>
                  <Text style={[u.ad, x.para === k && { color: '#fff' }]}>{ad}</Text>
                </TouchableOpacity>
              ))}
              <View style={{ flex: 1 }} />
              <TouchableOpacity onPress={() => setH({ ...h, hesaplar: h.hesaplar.filter((_, k) => k !== i) })} style={s.sil} accessibilityRole="button" accessibilityLabel={`${i + 1}. hesabı kaldır`} testID={`havale-sil-${i}`}>
                <Text style={s.silYazi}>Kaldır</Text>
              </TouchableOpacity>
            </View>
            <View style={s.form}>
              {alan('Banka', x.banka, (v) => yaz(i, { banka: v }), 'Banka adı', `havale-banka-${i}`)}
              {alan('IBAN', x.iban, (v) => yaz(i, { iban: v }), 'TR ile başlayan 26 hane', `havale-iban-${i}`, true)}
              {x.para !== 'TRY' ? alan('SWIFT kodu', x.swift, (v) => yaz(i, { swift: v }), 'Bankandan öğren, 8 ya da 11 karakter', `havale-swift-${i}`, true) : null}
            </View>
            {x.para !== 'TRY' && !x.swift.trim() ? <Text style={s.uyari}>SWIFT kodu yazılana kadar bu hesap müşteriye gösterilmez.</Text> : null}
          </View>
        ))}
        {h.hesaplar.length < 12 ? <View style={[u.grup, { marginTop: 12 }]}><Dugme ad="Hesap ekle" ikon="add" tur="ikincil" onPress={() => setH({ ...h, hesaplar: [...h.hesaplar, BOS] })} testID="havale-ekle" /></View> : null}
        <View style={s.anahtar}>
          <Switch value={h.aktif} onValueChange={(v) => setH({ ...h, aktif: v })} trackColor={{ false: cb().line2, true: cb().primary }} thumbColor="#fff"
            {...({ activeThumbColor: '#fff' } as object)} accessibilityLabel="Havale/EFT seçeneğini müşterilere göster" testID="havale-aktif" />
          <Text style={[u.ad, { flex: 1 }]}>Havale/EFT seçeneğini müşterilere göster</Text>
          <Dugme ad="Kaydet" ikon="save-outline" busy={busy === 'hesap'} disabled={!!busy} testID="havale-kaydet"
            onPress={kaydet} />
        </View>
        <Text style={u.alt}>TL hesapları Türkiye’deki müşteriye, euro ve dolar hesapları yurt dışındaki yıllık aboneliğe gösterilir. Hesap değişince bekleyen talepler eski IBAN ile kalır.</Text>
      </Kart>
    </>
  );
}

const s = cbStyles((c) => StyleSheet.create({
  talep: { gap: 12, paddingVertical: 14, borderTopWidth: 1, borderTopColor: c.line },
  ust: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  bilgi: { flexGrow: 1, flexShrink: 1, flexBasis: 240, minWidth: 0, gap: 3 },
  tutar: { fontSize: 18, fontWeight: '700', color: c.text },
  form: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  hesap: { gap: 10, padding: 12, marginTop: 12, borderRadius: 12, borderWidth: 1, borderColor: c.line },
  hesapUst: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  para: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: c.line2 },
  paraSecili: { backgroundColor: c.primary, borderColor: c.primary },
  sil: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 6 },
  silYazi: { fontSize: 14, fontWeight: '600', color: c.muted, textDecorationLine: 'underline' },
  uyari: { fontSize: 13, lineHeight: 18, color: c.text },
  alan: { flexGrow: 1, flexBasis: 240, gap: 5 },
  anahtar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginVertical: 12 },
}));
