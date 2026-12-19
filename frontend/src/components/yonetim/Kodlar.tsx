import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { theme } from '@/src/lib/theme';
import { api, AdminKampanyaT, PromoCodeT } from '@/src/lib/api';
import { themedStyles } from '@/src/components/motion';
import CopyButton from '@/src/components/CopyButton';
import { Bos, Cip, Dugme, Durum, Kart, Rozet, Uyari, hataMetni, onayla, sayi, tarih, u } from './ui';
import { useYukle } from './useYukle';

const rakam = (v: string) => v.replace(/\D/g, '').slice(0, 6);

function Alan({ ad, children }: { ad: string; children: React.ReactNode }) {
  return <View style={s.alan}><Text style={s.alanT}>{ad}</Text>{children}</View>;
}

export default function Kodlar() {
  const kod = useYukle(api.listPromoCodes);
  const kam = useYukle(api.adminCampaigns);
  const [msg, setMsg] = useState<{ ok: boolean; metin: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [adet, setAdet] = useState('1');
  const [gun, setGun] = useState('90');
  const [not, setNot] = useState('');
  const [f, setF] = useState<'bos' | 'dolu'>('bos');
  const [k, setK] = useState({ code: '', gun: '30', kisi: '1000' });

  const yap = async (key: string, is: () => Promise<any>, metin: string) => {
    if (busy) return;
    setBusy(key); setMsg(null);
    try { await is(); setMsg({ ok: true, metin }); await Promise.all([kod.yenile(), kam.yenile()]); } catch (e) { setMsg({ ok: false, metin: hataMetni(e) }); } finally { setBusy(''); }
  };
  const iptal = async (c: PromoCodeT) => { if (await onayla('Kodu iptal et', `${c.code} kodu bir daha kullanılamaz.`, 'İptal et', true)) yap(c.code, () => api.adminDeletePromo(c.code), `${c.code} iptal edildi`); };
  const kampanya = (c: AdminKampanyaT, active: boolean) => yap(c.code, () => api.adminPutCampaign(c.code, { duration_days: c.duration_days, max_uses: c.max_uses, active }), `${c.code} ${active ? 'açıldı' : 'kapatıldı'}`);

  if (!kod.veri || !kam.veri) return <Durum yukleniyor={kod.yukleniyor || kam.yukleniyor} hata={kod.hata || kam.hata} tekrar={() => { kod.yenile(); kam.yenile(); }} />;
  const liste = kod.veri.filter((c) => (f === 'dolu' ? c.used : !c.used));
  const adetN = +adet, gunN = +gun, kGun = +k.gun, kKisi = +k.kisi;
  const kOk = /^[A-Z0-9]{4,20}$/.test(k.code) && kGun >= 1 && kGun <= 3650 && kKisi >= 1;

  return (
    <View style={{ gap: 14 }}>
      {msg ? <Uyari metin={msg.metin} ton={msg.ok ? 'yesil' : 'kirmizi'} /> : null}
      <View style={s.kolonlar}>
        <Kart baslik="Tek kullanımlık hediye kodu üret" ikon="gift-outline" style={s.kolon}>
          <View style={s.form}>
            <Alan ad="Adet (en çok 100)"><TextInput style={u.giris} value={adet} onChangeText={(v) => setAdet(rakam(v))} keyboardType="number-pad" testID="kod-adet" /></Alan>
            <Alan ad="Süre (gün)"><TextInput style={u.giris} value={gun} onChangeText={(v) => setGun(rakam(v))} keyboardType="number-pad" /></Alan>
          </View>
          <Alan ad="Not (isteğe bağlı)"><TextInput style={u.giris} value={not} onChangeText={setNot} maxLength={120} placeholder="Kime verileceği" placeholderTextColor={theme.colors.textMuted} /></Alan>
          <View style={s.alt}><Dugme ad="Kod üret" ikon="add" busy={busy === 'uret'} disabled={!!busy || adetN < 1 || adetN > 100 || gunN < 1 || gunN > 3650} testID="kod-uret"
            onPress={() => yap('uret', () => api.createPromoCodes({ count: adetN, duration_days: gunN, note: not.trim() || undefined }), `${adetN} kod üretildi`)} /></View>
        </Kart>
        <Kart baslik="Kampanya kodu ekle veya güncelle" ikon="pricetags-outline" style={s.kolon}>
          <Alan ad="Kod (aynı kodu çok kişi kullanır)"><TextInput style={u.giris} value={k.code} autoCapitalize="characters" onChangeText={(v) => setK({ ...k, code: v.replace(/[ıi]/g, 'I').toUpperCase().replace(/İ/g, 'I').replace(/[^A-Z0-9]/g, '').slice(0, 20) })} placeholder="YENIYIL15" placeholderTextColor={theme.colors.textMuted} testID="kampanya-kod" /></Alan>
          <View style={s.form}>
            <Alan ad="Süre (gün)"><TextInput style={u.giris} value={k.gun} onChangeText={(v) => setK({ ...k, gun: rakam(v) })} keyboardType="number-pad" /></Alan>
            <Alan ad="Kişi sınırı"><TextInput style={u.giris} value={k.kisi} onChangeText={(v) => setK({ ...k, kisi: rakam(v) })} keyboardType="number-pad" /></Alan>
          </View>
          <View style={s.alt}><Dugme ad="Kampanyayı kaydet" ikon="save-outline" busy={busy === 'kam'} disabled={!!busy || !kOk} testID="kampanya-kaydet"
            onPress={() => yap('kam', () => api.adminPutCampaign(k.code, { duration_days: kGun, max_uses: kKisi, active: true }), `${k.code} kaydedildi`)} /></View>
        </Kart>
      </View>

      <Kart baslik="Kampanyalar" ikon="megaphone-outline">
        {!kam.veri.length ? <Bos metin="Kampanya yok." /> : kam.veri.map((c) => (
          <View key={c.code} style={u.satir}>
            <View style={{ flex: 1 }}><Text style={u.ad} selectable>{c.code}</Text><Text style={u.alt}>{c.duration_days} gün Pro, {sayi(c.used)} / {sayi(c.max_uses)} kişi kullandı</Text></View>
            <Rozet ad={c.active ? 'Açık' : 'Kapalı'} ton={c.active ? 'yesil' : 'gri'} />
            <Dugme ad={c.active ? 'Kapat' : 'Aç'} tur="ikincil" busy={busy === c.code} disabled={!!busy} onPress={() => kampanya(c, !c.active)} testID={`kampanya-${c.code}`} />
          </View>
        ))}
      </Kart>

      <Kart baslik="Hediye kodları" ikon="key-outline">
        <View style={[u.grup, { marginBottom: 10 }]}>
          <Cip ad={`Kullanılmamış ${kod.veri.filter((c) => !c.used).length}`} secili={f === 'bos'} onPress={() => setF('bos')} />
          <Cip ad={`Kullanılmış ${kod.veri.filter((c) => c.used).length}`} secili={f === 'dolu'} onPress={() => setF('dolu')} />
        </View>
        {!liste.length ? <Bos metin="Kod yok." /> : liste.map((c) => (
          <View key={c.code} style={u.satir}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={u.ad} selectable>{c.code}</Text>
              <Text style={u.alt}>{c.duration_days} gün{c.note ? `, ${c.note}` : ''}, {c.used ? `${c.used_by_email} kullandı (${tarih(c.used_at)})` : `üretim ${tarih(c.created_at)}`}</Text>
            </View>
            {!c.used ? <><CopyButton text={c.code} /><Dugme ad="İptal et" tur="tehlike" busy={busy === c.code} disabled={!!busy} onPress={() => iptal(c)} testID={`kod-iptal-${c.code}`} /></> : null}
          </View>
        ))}
      </Kart>
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  kolonlar: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'stretch' },
  kolon: { flexGrow: 1, flexBasis: 320, minWidth: 280 },
  form: { flexDirection: 'row', gap: 10 },
  alan: { flex: 1, gap: 5, marginBottom: 10 },
  alanT: { fontSize: 12, fontWeight: '700', color: theme.colors.textSoft },
  alt: { alignItems: 'flex-start', marginTop: 'auto' },
}));
