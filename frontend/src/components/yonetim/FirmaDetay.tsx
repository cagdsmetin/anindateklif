import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import { api, AdminFirmaDetayT, AdminModulT } from '@/src/lib/api';
import { useAuth } from '@/src/state/AuthContext';
import { themedStyles } from '@/src/components/motion';
import BroadcastCard from '@/src/components/BroadcastCard';
import { OdemeSatiri } from './Odemeler';
import { ABONELIK, Bos, Cip, CubukGrafik, Dugme, Durum, Kart, MODUL_ADI, PLAN_ADI, Rozet, Uyari, hataMetni, kalanGun, once, onayla, sayi, tarih, u } from './ui';
import { useYukle } from './useYukle';

const SAYILAR: [string, string][] = [['teklif', 'Teklif'], ['musteri', 'Müşteri'], ['servis', 'Servis'], ['katalog', 'Ürün'], ['kasa', 'Kasa kaydı'], ['tahsilat', 'Tahsilat'], ['sozlesme', 'Sözleşme'], ['fatura', 'Fatura']];
const MODUL_UCU: Record<AdminModulT, (id: string, on: boolean) => Promise<any>> = {
  albertGenauEnabled: api.adminSetAlbertGenauEnabled, zipPerdeEnabled: api.adminSetZipPerdeEnabled,
  asistanPaketi: api.adminSetAsistanPaketi, tasarim3dPaketi: api.adminSetTasarim3dPaketi,
};

function Bilgi({ ad, deger }: { ad: string; deger: string }) {
  return <View style={s.bilgi}><Text style={u.alt}>{ad}</Text><Text style={s.bilgiD} selectable>{deger}</Text></View>;
}

export default function FirmaDetay({ id, kapat }: { id: string; kapat: () => void }) {
  const router = useRouter();
  const { enterAsCustomer } = useAuth();
  const { veri: d, hata, yukleniyor, yenile } = useYukle<AdminFirmaDetayT>(() => api.adminFirm(id));
  const [busy, setBusy] = useState('');
  const [sonuc, setSonuc] = useState<{ ok: boolean; metin: string } | null>(null);
  const [gun, setGun] = useState('30');
  const [not, setNot] = useState('');
  const [mesajAcik, setMesajAcik] = useState(false);
  const kayitliNot = d?.not;
  useEffect(() => { setNot(kayitliNot || ''); }, [kayitliNot]);

  // Tek kapı: onay → işlem → sonuç → tazele. Aynı anda tek işlem.
  const yap = async (anahtar: string, is: () => Promise<any>, soru?: [string, string, string, boolean?], basari?: string) => {
    if (busy || (soru && !(await onayla(...soru)))) return;
    setBusy(anahtar); setSonuc(null);
    try {
      const r = await is();
      setSonuc({ ok: true, metin: r?.mesaj || basari || 'Kaydedildi' });
      await yenile();
    } catch (e) { setSonuc({ ok: false, metin: hataMetni(e) }); } finally { setBusy(''); }
  };

  const geri = <TouchableOpacity style={s.geri} onPress={kapat} testID="firma-kapat"><Ionicons name="chevron-back" size={16} color={theme.colors.primary} /><Text style={s.geriT}>Firmalar</Text></TouchableOpacity>;
  if (!d) return <View style={{ gap: 12 }}>{geri}<Durum yukleniyor={yukleniyor} hata={hata} tekrar={yenile} /></View>;

  const ad = d.firmalar.find((f) => f.sirketAdi)?.sirketAdi || d.ad || d.email;
  const ab = ABONELIK[d.abonelik];
  const gunN = parseInt(gun, 10);
  const gunOk = gunN >= 1 && gunN <= 3650;
  const abone = (islem: Parameters<typeof api.adminFirmSubscription>[1]['islem'], g?: number) => () => api.adminFirmSubscription(id, { islem, gun: g });
  const hesap = (islem: Parameters<typeof api.adminFirmAccount>[1]['islem']) => () => api.adminFirmAccount(id, { islem });
  const tel = d.telefon.replace(/\D/g, '').replace(/^0(?=5\d{9}$)/, '90').replace(/^(?=5\d{9}$)/, '90');

  const gir = async () => {
    if (busy || !(await onayla('Destek girişi', `"${ad}" hesabına şifre sormadan 30 dakikalık destek erişimi açılacak. Giriş kayıt altına alınır.`, 'Gir'))) return;
    setBusy('gir'); setSonuc(null);
    try { await enterAsCustomer(id); router.replace('/(tabs)'); } catch (e) { setSonuc({ ok: false, metin: hataMetni(e) }); setBusy(''); }
  };
  const sil = async () => {
    if (busy || !(await onayla('Hesabı sil', `"${ad}" hesabı hemen giriş yapamaz hale gelir. Veriler 30 gün saklanır, bu sürede geri alabilirsin. 30 gün sonra kalıcı silinir.`, 'Sil', true))) return;
    setBusy('sil'); setSonuc(null);
    try { await api.adminDeleteCustomer(id); kapat(); } catch (e) { setSonuc({ ok: false, metin: hataMetni(e) }); setBusy(''); }
  };

  return (
    <View style={{ gap: 14 }}>
      {geri}
      <Kart>
        <View style={[u.grup, { justifyContent: 'space-between', gap: 14 }]}>
          <View style={{ flexGrow: 1, flexBasis: 260, gap: 6 }}>
            <Text style={s.baslik}>{ad}</Text>
            <Text style={u.alt} selectable>{[d.ad, d.email, d.telefon].filter(Boolean).join(', ')}</Text>
            <View style={u.grup}>
              <Rozet ad={ab.ad} ton={ab.ton} />
              {d.askida ? <Rozet ad="Askıda" ton="kirmizi" /> : null}
              {d.silindi ? <Rozet ad="Silinmiş" ton="kirmizi" /> : null}
              {d.dogrulanmamis ? <Rozet ad="E-posta doğrulanmamış" ton="sari" /> : null}
            </View>
          </View>
          <View style={[u.grup, { flexShrink: 1 }]}>
            {tel.length >= 10 ? <Dugme ad="WhatsApp" ikon="logo-whatsapp" tur="ikincil" onPress={() => Linking.openURL(`https://wa.me/${tel}`)} /> : null}
            <Dugme ad="Bildirim gönder" ikon="notifications-outline" tur="ikincil" onPress={() => setMesajAcik((v) => !v)} />
            <Dugme ad="Müşteri olarak gir" ikon="log-in-outline" busy={busy === 'gir'} disabled={!!busy} onPress={gir} testID="firma-gir" />
          </View>
        </View>
      </Kart>
      {sonuc ? <Uyari metin={sonuc.metin} ton={sonuc.ok ? 'yesil' : 'kirmizi'} /> : null}
      {hata ? <Uyari metin={hata} /> : null}
      {mesajAcik ? <BroadcastCard hedefKullanici={{ id, ad }} /> : null}

      <View style={s.kolonlar}>
        <View style={s.kolon}>
          <Kart baslik="Abonelik" ikon="ribbon-outline">
            <View style={s.bilgiler}>
              <Bilgi ad="Durum" deger={ab.ad} />
              <Bilgi ad="Plan" deger={PLAN_ADI[d.plan || ''] || '–'} />
              <Bilgi ad="Bitiş" deger={d.bitis ? `${tarih(d.bitis)}${kalanGun(d.bitis) > 0 ? ` (${kalanGun(d.bitis)} gün)` : ''}` : '–'} />
              <Bilgi ad="Otomatik yenileme" deger={d.otoYenileme ? 'Açık' : 'Kapalı'} />
              <Bilgi ad="Bu ay teklif hakkı" deger={`${d.kotaKullanilan} / ${d.kotaLimit} kullanıldı`} />
            </View>
            <Text style={s.etiket}>Pro süresi ekle</Text>
            <View style={u.grup}>
              {['7', '30', '90', '365'].map((g) => <Cip key={g} ad={`${g} gün`} secili={gun === g} onPress={() => setGun(g)} />)}
              <TextInput style={[u.giris, { width: 76 }]} value={gun} onChangeText={(v) => setGun(v.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" accessibilityLabel="Gün sayısı" testID="gun" />
              <Dugme ad="Ekle" ikon="add" busy={busy === 'uzat'} disabled={!!busy || !gunOk} testID="sure-ekle"
                onPress={() => yap('uzat', abone('uzat', gunN), ['Pro süresi ekle', `"${ad}" hesabına ücretsiz ${gunN} gün Pro eklenecek.`, 'Ekle'])} />
            </View>
            <View style={[u.grup, { marginTop: 12 }]}>
              <Dugme ad="Teklif hakkını sıfırla" tur="ikincil" busy={busy === 'kota'} disabled={!!busy || !d.kotaKullanilan} onPress={() => yap('kota', abone('kota_sifirla'))} />
              {d.otoYenileme ? <Dugme ad="Otomatik yenilemeyi kapat" tur="tehlike" busy={busy === 'yen'} disabled={!!busy}
                onPress={() => yap('yen', abone('yenileme_kapat'), ['Otomatik yenilemeyi kapat', 'Müşterinin kartından bir daha çekim yapılmaz. Ödenmiş süresi sonuna kadar sürer.', 'Kapat', true])} /> : null}
              {d.abonelik === 'ucretli' || d.abonelik === 'hediye' ? <Dugme ad="Pro'yu şimdi bitir" tur="tehlike" busy={busy === 'bitir'} disabled={!!busy}
                onPress={() => yap('bitir', abone('bitir'), ["Pro'yu bitir", `"${ad}" hesabının Pro erişimi hemen sona erer. Para iadesi yapılmaz.`, 'Bitir', true])} /> : null}
            </View>
          </Kart>

          <Kart baslik="Ek modüller" ikon="cube-outline">
            {!d.firmalar.length ? <Bos metin="Bu hesap henüz firma bilgisi girmemiş." /> : null}
            {d.firmalar.map((f) => (
              <View key={f.id}>
                {d.firmalar.length > 1 ? <Text style={s.etiket}>{f.sirketAdi || 'Adsız firma'}</Text> : null}
                {(Object.keys(MODUL_ADI) as AdminModulT[]).map((m) => (
                  <View key={m} style={u.satir}>
                    <Text style={[u.ad, { flex: 1 }]}>{MODUL_ADI[m]}</Text>
                    {m === 'albertGenauEnabled' && f.albertGenauClaimed && !f[m] ? <Rozet ad="Başvurdu" ton="sari" /> : null}
                    <Switch value={f[m]} disabled={!!busy} onValueChange={(v) => yap(m, () => MODUL_UCU[m](f.id, v), undefined, `${MODUL_ADI[m]} ${v ? 'açıldı' : 'kapatıldı'}`)}
                      trackColor={{ false: theme.colors.lineDark, true: theme.colors.primary }} thumbColor="#fff" {...({ activeThumbColor: '#fff' } as object)} testID={`modul-${m}`} accessibilityLabel={MODUL_ADI[m]} />
                  </View>
                ))}
              </View>
            ))}
          </Kart>

          <Kart baslik="Yönetici notu" ikon="document-text-outline">
            <TextInput style={[u.giris, { minHeight: 84, paddingVertical: 10, textAlignVertical: 'top' }]} multiline value={not} onChangeText={setNot} maxLength={4000}
              placeholder="Yalnız sen görürsün: görüşme, söz verilen indirim, takip tarihi" placeholderTextColor={theme.colors.textMuted} testID="not" />
            <View style={{ alignItems: 'flex-start', marginTop: 10 }}>
              <Dugme ad="Notu kaydet" tur="ikincil" busy={busy === 'not'} disabled={!!busy || not.trim() === (d.not || '')} onPress={() => yap('not', () => api.adminFirmNote(id, not), undefined, 'Not kaydedildi')} testID="not-kaydet" />
            </View>
          </Kart>
        </View>

        <View style={s.kolon}>
          <Kart baslik="Kullanım" ikon="stats-chart-outline">
            <View style={s.bilgiler}>
              {SAYILAR.map(([k, e]) => <Bilgi key={k} ad={e} deger={sayi(d.sayilar[k])} />)}
              <Bilgi ad="Kayıt" deger={tarih(d.kayit)} />
              <Bilgi ad="Son görülme" deger={once(d.sonGorulme)} />
              <Bilgi ad="Giriş" deger={[d.sifreli ? 'Şifre' : '', ...d.girisYontemi].filter(Boolean).join(', ') || '–'} />
            </View>
          </Kart>

          {d.teklifAylik ? <View style={{ flexDirection: 'row' }}><CubukGrafik baslik="Aylık teklif, son 12 ay" seri={d.teklifAylik} ozet={`Bu ay ${sayi(d.teklifAylik[d.teklifAylik.length - 1].n)} teklif`} yaz={(n) => `${sayi(n)} teklif`} testID="grafik-firma-teklif" /></View> : null}

          <Kart baslik="Hesap ve güvenlik" ikon="lock-closed-outline">
            {d.askida ? <View style={{ marginBottom: 10 }}><Uyari metin={`Hesap askıda.${d.askiNedeni ? ` Neden: ${d.askiNedeni}` : ''}`} /></View> : null}
            <View style={u.grup}>
              <Dugme ad="Şifre sıfırlama maili gönder" tur="ikincil" busy={busy === 'sifre'} disabled={!!busy} onPress={() => yap('sifre', hesap('sifre_maili'), ['Şifre sıfırlama', `${d.email} adresine şifre sıfırlama bağlantısı gönderilecek.`, 'Gönder'])} />
              {d.dogrulanmamis ? (
                <>
                  <Dugme ad="Doğrulama mailini tekrar gönder" tur="ikincil" busy={busy === 'dog'} disabled={!!busy} onPress={() => yap('dog', hesap('dogrulama_maili'))} />
                  <Dugme ad="E-postayı elle onayla" tur="ikincil" busy={busy === 'onay'} disabled={!!busy} onPress={() => yap('onay', hesap('eposta_onayla'), ['E-postayı onayla', `${d.email} adresinin bu kişiye ait olduğundan eminsen onayla.`, 'Onayla'])} />
                </>
              ) : null}
              <Dugme ad="Tüm oturumları kapat" tur="ikincil" busy={busy === 'otur'} disabled={!!busy} onPress={() => yap('otur', hesap('oturumlari_kapat'), ['Oturumları kapat', 'Hesap sahibi tüm cihazlarda yeniden giriş yapmak zorunda kalır.', 'Kapat', true])} />
              {d.askida
                ? <Dugme ad="Hesabı yeniden aç" busy={busy === 'aski'} disabled={!!busy} onPress={() => yap('aski', hesap('askidan_al'))} testID="askidan-al" />
                : <Dugme ad="Hesabı askıya al" tur="tehlike" busy={busy === 'aski'} disabled={!!busy} testID="askiya-al"
                    onPress={() => yap('aski', hesap('askiya_al'), ['Hesabı askıya al', `"${ad}" ve tüm personeli giriş yapamaz. Veriler silinmez, istediğin an açabilirsin.`, 'Askıya al', true])} />}
              <Dugme ad="Hesabı sil" ikon="trash-outline" tur="tehlike" busy={busy === 'sil'} disabled={!!busy} onPress={sil} testID="firma-sil" />
            </View>
          </Kart>

          <Kart baslik={`Personel (${d.personel.length})`} ikon="people-outline">
            {!d.personel.length ? <Bos metin="Personel eklenmemiş." /> : d.personel.map((p) => (
              <View key={p.user_id} style={u.satir}>
                <View style={{ flex: 1, minWidth: 0 }}><Text style={u.ad} numberOfLines={1}>{p.name || p.email}</Text><Text style={u.alt} numberOfLines={1}>{p.email}, {once(p.last_seen_at).toLocaleLowerCase('tr')}</Text></View>
                <Rozet ad={p.staff_role === 'admin' ? 'Yönetici' : 'Personel'} ton="gri" />
              </View>
            ))}
          </Kart>

          <Kart baslik="Ödemeler" ikon="card-outline">
            {!d.odemeler.length ? <Bos metin="Ödeme kaydı yok." /> : d.odemeler.map((o, i) => <OdemeSatiri key={i} o={o} />)}
          </Kart>

          <Kart baslik="Bu hesapta yapılan işlemler" ikon="list-outline">
            {!d.islemler.length ? <Bos metin="Henüz işlem yapılmamış." /> : d.islemler.map((x) => (
              <View key={x.id} style={u.satir}><Text style={[s.islem, { flex: 1 }]}>{x.summary}</Text><Text style={u.alt}>{tarih(x.at, true)}</Text></View>
            ))}
          </Kart>
        </View>
      </View>
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  geri: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 32 },
  geriT: { fontSize: 13.5, fontWeight: '800', color: theme.colors.primary },
  baslik: { fontSize: 20, fontWeight: '800', color: theme.colors.text },
  kolonlar: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'flex-start' },
  kolon: { flexGrow: 1, flexShrink: 1, flexBasis: 400, minWidth: 280, gap: 14 },
  bilgiler: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, columnGap: 12 },
  bilgi: { flexGrow: 1, flexBasis: 120, gap: 2 },
  bilgiD: { fontSize: 14, fontWeight: '700', color: theme.colors.text },
  etiket: { fontSize: 12.5, fontWeight: '800', color: theme.colors.textSoft, marginTop: 16, marginBottom: 8 },
  islem: { fontSize: 12.5, color: theme.colors.text, lineHeight: 18 },
}));
