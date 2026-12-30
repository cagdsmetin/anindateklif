import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { api, AdminAbonelikT, AdminSatirT } from '@/src/lib/api';
import { themedStyles } from '@/src/components/motion';
import { ABONELIK, Bos, CubukGrafik, Durum, Ikon, Kart, Uyari, YatayGrafik, kalanGun, once, para, sayi, tarih, u } from './ui';
import { useYukle } from './useYukle';

type Git = (b: string, f?: string) => void;
const ABONELIK_FILTRE: Record<AdminAbonelikT, string> = { ucretli: 'ucretli', hediye: 'hediye', limitsiz: 'limitsiz', bitmis: 'bitmis', yok: 'ucretsiz' };

function Sayi({ ad, deger, alt, onPress }: { ad: string; deger: string; alt: string; onPress?: () => void }) {
  return (
    <TouchableOpacity style={[u.kart, s.sayi]} onPress={onPress} disabled={!onPress}>
      <Text style={s.sayiAd}>{ad}</Text>
      <Text style={s.deger} numberOfLines={1} adjustsFontSizeToFit>{deger}</Text>
      <Text style={u.alt}>{alt}</Text>
    </TouchableOpacity>
  );
}

function Liste({ baslik, ikon, satirlar, yan, firmaAc, tumu }: {
  baslik: string; ikon: Ikon; satirlar: AdminSatirT[]; yan: (x: AdminSatirT) => string; firmaAc: (id: string) => void; tumu?: () => void;
}) {
  return (
    <Kart baslik={baslik} ikon={ikon} style={s.yarim} sag={tumu ? <TouchableOpacity onPress={tumu} hitSlop={10}><Text style={s.tumu}>Tümü</Text></TouchableOpacity> : undefined}>
      {satirlar.slice(0, 6).map((x) => (
        <TouchableOpacity key={x.user_id} style={u.satir} onPress={() => firmaAc(x.user_id)}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={u.ad} numberOfLines={1}>{x.ad}</Text>
            <Text style={u.alt} numberOfLines={1}>{x.email}</Text>
          </View>
          <Text style={s.yan}>{yan(x)}</Text>
          <Ionicons name="chevron-forward" size={15} color={theme.colors.textMuted} />
        </TouchableOpacity>
      ))}
    </Kart>
  );
}

export default function Ozet({ git, firmaAc }: { git: Git; firmaAc: (id: string) => void }) {
  const { veri: o, hata, yukleniyor, yenile } = useYukle(api.adminOverview);
  if (!o) return <Durum yukleniyor={yukleniyor} hata={hata} tekrar={yenile} />;
  const gelir = Object.entries(o.gelir);
  const isVar = o.bitiyor.length + o.agBekleyen.length + o.dogrulanmamis.length + o.askida.length + (o.havaleBekleyen || 0) > 0;
  return (
    <View style={{ gap: 14 }}>
      {o.odemeTestModu ? <Uyari ton="sari" metin="Ödeme sistemi test modunda: müşterilerden gerçek tahsilat yapılmıyor. Canlıya geçmek için iyzico canlı anahtarlarını Railway'e girmen gerekiyor." /> : null}
      <View style={s.izgara}>
        <Sayi ad="Firma" deger={sayi(o.firma)} alt={`Son 7 günde ${sayi(o.yeni7)} yeni`} onPress={() => git('firmalar')} />
        <Sayi ad="Son 30 günde aktif" deger={sayi(o.aktif30)} alt={`Tüm firmalara oranı %${o.firma ? Math.round((o.aktif30 / o.firma) * 100) : 0}`} onPress={() => git('firmalar', 'aktif')} />
        <Sayi ad="Ücretli abone" deger={sayi(o.abonelik.ucretli)} alt={`${sayi(o.abonelik.hediye)} hediye, ${sayi(o.abonelik.limitsiz)} limitsiz`} onPress={() => git('firmalar', 'ucretli')} />
        <Sayi ad="Tahsilat" deger={gelir.length ? gelir.map(([c, n]) => para(n, c)).join(' + ') : '₺0'} alt="Kayıtlı gerçek ödemeler" onPress={() => git('odemeler')} />
        <Sayi ad="Teklif (30 gün)" deger={sayi(o.teklif30)} alt={`Toplam ${sayi(o.teklifToplam)}`} />
        <Sayi ad="Personel hesabı" deger={sayi(o.personel)} alt="Tüm firmalarda" />
      </View>

      <Text style={s.bolum}>İlgilenmen gerekenler</Text>
      {!isVar ? <Kart><Bos metin="Şu an bekleyen bir iş yok." /></Kart> : (
        <View style={s.yanyana}>
          {o.havaleBekleyen ? (
            <Kart baslik={`Onay bekleyen havale (${o.havaleBekleyen})`} ikon="hourglass-outline" style={s.yarim} sag={<TouchableOpacity onPress={() => git('odemeler')} hitSlop={10} testID="ozet-havale"><Text style={s.tumu}>Aç</Text></TouchableOpacity>}>
              <Text style={u.alt}>Para hesaba geçtiyse Ödemeler bölümünden onayla; onaylamadan modül açılmaz.</Text>
            </Kart>
          ) : null}
          {o.bitiyor.length ? <Liste baslik={`Süresi 7 gün içinde bitiyor (${o.bitiyor.length})`} ikon="hourglass-outline" satirlar={o.bitiyor} yan={(x) => `${kalanGun(x.bitis)} gün`} firmaAc={firmaAc} tumu={() => git('firmalar', 'bitiyor')} /> : null}
          {o.agBekleyen.length ? <Liste baslik={`Albert Genau başvurusu (${o.agBekleyen.length})`} ikon="flag-outline" satirlar={o.agBekleyen} yan={() => 'Onay bekliyor'} firmaAc={firmaAc} tumu={() => git('bayilikler')} /> : null}
          {o.dogrulanmamis.length ? <Liste baslik={`E-postasını doğrulamadı (${o.dogrulanmamis.length})`} ikon="mail-unread-outline" satirlar={o.dogrulanmamis} yan={(x) => tarih(x.kayit)} firmaAc={firmaAc} tumu={() => git('firmalar', 'dogrulanmamis')} /> : null}
          {o.askida.length ? <Liste baslik={`Askıdaki hesaplar (${o.askida.length})`} ikon="pause-circle-outline" satirlar={o.askida} yan={() => 'Askıda'} firmaAc={firmaAc} tumu={() => git('firmalar', 'askida')} /> : null}
        </View>
      )}

      <Text style={s.bolum}>Grafikler</Text>
      <View style={s.yanyana}>
        <CubukGrafik baslik="Yeni firma kayıtları" seri={o.kayitSerisi} ozet={`Son 30 günde ${sayi(o.yeni30)} kayıt`} yaz={(n) => `${sayi(n)} kayıt`} />
        <CubukGrafik baslik="Hazırlanan teklifler" seri={o.teklifSerisi} ozet={`Son 30 günde ${sayi(o.teklif30)} teklif`} yaz={(n) => `${sayi(n)} teklif`} />
        {o.firmaAylik ? <CubukGrafik baslik="Toplam firma, son 12 ay" seri={o.firmaAylik} ozet={`Bugün ${sayi(o.firma)} firma`} yaz={(n) => `${sayi(n)} firma`} testID="grafik-firma-aylik" /> : null}
        {o.teklifAylik ? <CubukGrafik baslik="Aylık teklif, son 12 ay" seri={o.teklifAylik} ozet={`Bu ay ${sayi(o.teklifAylik[o.teklifAylik.length - 1].n)} teklif`} yaz={(n) => `${sayi(n)} teklif`} testID="grafik-teklif-aylik" /> : null}
        {Object.entries(o.gelirAylik || {}).map(([c, seri]) => (
          <CubukGrafik key={c} baslik={`Aylık tahsilat (${c}), son 12 ay`} seri={seri} ozet={`Bu ay ${para(seri[seri.length - 1].n, c)}`} yaz={(n) => para(n, c)} testID="grafik-gelir" />
        ))}
      </View>
      <View style={s.yanyana}>
        <YatayGrafik baslik="Abonelik dağılımı" birim="firma" bos="Henüz firma yok." testID="grafik-abonelik" satirlar={(Object.keys(ABONELIK) as AdminAbonelikT[]).map((k) => ({
          key: k, ad: ABONELIK[k].ad, n: o.abonelik[k], onPress: () => git('firmalar', ABONELIK_FILTRE[k]),
        }))} />
        {o.enCokTeklif ? <YatayGrafik baslik="En çok teklif hazırlayanlar, son 30 gün" birim="teklif" bos="Son 30 günde teklif hazırlanmadı." testID="grafik-en-cok"
          satirlar={o.enCokTeklif.map((x) => ({ key: x.user_id, ad: x.ad, n: x.n, onPress: () => firmaAc(x.user_id) }))} /> : null}
        <YatayGrafik baslik="Açık ek modüller" birim="firma" bos="Modül yok." satirlar={o.moduller.map((m) => ({ key: m.key, ad: m.ad, n: m.n, onPress: () => git('firmalar', m.key) }))} />
      </View>

      <View style={s.yanyana}>
        <Liste baslik="Son kayıtlar" ikon="person-add-outline" satirlar={o.sonKayitlar} yan={(x) => once(x.kayit)} firmaAc={firmaAc} tumu={() => git('firmalar')} />
      </View>
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  izgara: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sayi: { flexGrow: 1, flexBasis: 160, minWidth: 150, gap: 4 },
  sayiAd: { fontSize: 12.5, fontWeight: '700', color: theme.colors.textSoft },
  deger: { fontSize: 26, fontWeight: '800', color: theme.colors.text },
  yanyana: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'flex-start' },
  yarim: { flexGrow: 1, flexBasis: 320, minWidth: 280 },
  bolum: { fontSize: 16, fontWeight: '800', color: theme.colors.text, marginTop: 8 },
  yan: { fontSize: 12, fontWeight: '700', color: theme.colors.textSoft },
  tumu: { fontSize: 12.5, fontWeight: '800', color: theme.colors.primary },
}));
