import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AdminAbonelikT, AdminOzetT, AdminSatirT } from '@/src/lib/api';
import { cb, cbStyles, golge, kutuRenk } from './cb';
import { ABONELIK, Baglanti, Bos, Dugme, Fark, Gir, Ikon, Kart, Kpi, Seg, Uyari, Yuz, kalanGun, once, para, sayi, tarih, u } from './ui';
import { AylikGrafik, Gosterge, Halka, IsiHaritasi, Kivilcim, MiniCubuk, Pay, YatayGrafik } from './grafik';

type Git = (b: string, f?: string) => void;
type Olcu = 'teklif' | 'tahsilat' | 'firma';
const ABONELIK_FILTRE: Record<AdminAbonelikT, string> = { ucretli: 'ucretli', hediye: 'hediye', limitsiz: 'limitsiz', bitmis: 'bitmis', yok: 'ucretsiz' };
const topla = (l: { n: number }[]) => l.reduce((a, x) => a + x.n, 0);
const kisa = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} bin` : sayi(n));

/** İlgilenilmesi gereken hesap sayısı: üstteki hap ve menü rozetleri bunu okur. */
export const bekleyenSayisi = (o?: AdminOzetT | null) => (o ? o.bitiyor.length + o.agBekleyen.length + o.dogrulanmamis.length + o.askida.length + (o.havaleBekleyen || 0) : 0);

function Satirlar({ baslik, ikon, satirlar, yan, firmaAc, tumu }: {
  baslik: string; ikon: Ikon; satirlar: AdminSatirT[]; yan: (x: AdminSatirT) => string; firmaAc: (id: string) => void; tumu?: () => void;
}) {
  return (
    <View>
      <View style={s.grupBas}>
        <Ionicons name={ikon} size={16} color={cb().muted} />
        <Text style={[u.kartT, { flex: 1 }]}>{baslik}</Text>
        {tumu ? <Baglanti ad="Tümü" onPress={tumu} /> : null}
      </View>
      {satirlar.slice(0, 6).map((x) => (
        <TouchableOpacity key={x.user_id} style={u.satir} onPress={() => firmaAc(x.user_id)}>
          <Yuz ad={x.ad} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={u.ad} numberOfLines={1}>{x.ad}</Text>
            <Text style={u.alt} numberOfLines={1}>{x.email}</Text>
          </View>
          <Text style={u.alt}>{yan(x)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

/** Yan pencerenin içeriği: süresi biten, başvuran, doğrulamayan ve askıdaki hesaplar. */
export function Bekleyenler({ o, git, firmaAc }: { o: AdminOzetT; git: Git; firmaAc: (id: string) => void }) {
  if (!bekleyenSayisi(o)) return <Text style={[u.alt, { fontSize: 14 }]}>Şu an bekleyen bir iş yok.</Text>;
  return (
    <>
      {o.havaleBekleyen ? (
        <View>
          <View style={s.grupBas}>
            <Ionicons name="hourglass-outline" size={16} color={cb().muted} />
            <Text style={[u.kartT, { flex: 1 }]}>Onay bekleyen havale ({o.havaleBekleyen})</Text>
            <Baglanti ad="Aç" onPress={() => git('odemeler')} testID="ozet-havale" />
          </View>
          <Text style={u.alt}>Para hesaba geçtiyse Ödemeler bölümünden onayla; onaylamadan modül açılmaz.</Text>
        </View>
      ) : null}
      {o.bitiyor.length ? <Satirlar baslik={`Süresi 7 gün içinde bitiyor (${o.bitiyor.length})`} ikon="hourglass-outline" satirlar={o.bitiyor} yan={(x) => `${kalanGun(x.bitis)} gün`} firmaAc={firmaAc} tumu={() => git('firmalar', 'bitiyor')} /> : null}
      {o.agBekleyen.length ? <Satirlar baslik={`Albert Genau başvurusu (${o.agBekleyen.length})`} ikon="flag-outline" satirlar={o.agBekleyen} yan={() => 'Onay bekliyor'} firmaAc={firmaAc} tumu={() => git('bayilikler')} /> : null}
      {o.dogrulanmamis.length ? <Satirlar baslik={`E-postasını doğrulamadı (${o.dogrulanmamis.length})`} ikon="mail-unread-outline" satirlar={o.dogrulanmamis} yan={(x) => tarih(x.kayit)} firmaAc={firmaAc} tumu={() => git('firmalar', 'dogrulanmamis')} /> : null}
      {o.askida.length ? <Satirlar baslik={`Askıdaki hesaplar (${o.askida.length})`} ikon="pause-circle-outline" satirlar={o.askida} yan={() => 'Askıda'} firmaAc={firmaAc} tumu={() => git('firmalar', 'askida')} /> : null}
    </>
  );
}

export default function Ozet({ o, git, firmaAc, hedefAc, yenile }: { o: AdminOzetT; git: Git; firmaAc: (id: string) => void; hedefAc: () => void; yenile: () => void }) {
  const [olcu, setOlcu] = useState<Olcu>('teklif');
  const c = cb();
  const okyanus = kutuRenk('ocean');
  const cur = o.gelirAylik && !('TRY' in o.gelirAylik) ? Object.keys(o.gelirAylik)[0] || 'TRY' : 'TRY';
  const aylar = o.teklifAylik || [];
  const gelirSeri = o.gelirAylik?.[cur] || aylar.map((x) => ({ gun: x.gun, n: 0 }));
  const buAyGelir = gelirSeri.length ? gelirSeri[gelirSeri.length - 1].n : 0;
  const kayit7 = topla(o.kayitSerisi.slice(-7)), kayitOnce = topla(o.kayitSerisi.slice(-14, -7));
  const teklif7 = topla(o.teklifSerisi.slice(-7)), teklifOnce = topla(o.teklifSerisi.slice(-14, -7));
  const ucretli = o.abonelik.ucretli, hedef = o.hedef || 0;
  const olculer: Record<Olcu, { baslik: string; seri: { gun: string; n: number }[]; yaz: (n: number) => string; birim: string; ozet: string }> = {
    teklif: { baslik: 'Aylık teklif', seri: aylar, yaz: sayi, birim: 'Teklif', ozet: `Son 12 ay toplamı ${sayi(topla(aylar))}` },
    tahsilat: { baslik: 'Aylık tahsilat', seri: gelirSeri, yaz: (n) => para(Math.round(n), cur), birim: 'Tahsilat', ozet: `Son 12 ay toplamı ${para(Math.round(topla(gelirSeri)), cur)}` },
    firma: { baslik: 'Toplam firma', seri: o.firmaAylik || [], yaz: sayi, birim: 'Firma', ozet: `Bugün ${sayi(o.firma)} firma` },
  };
  const m = olculer[olcu];

  return (
    <View style={{ gap: 16 }}>
      {o.odemeTestModu ? <Uyari ton="sari" metin="Ödeme sistemi test modunda: müşterilerden gerçek tahsilat yapılmıyor. Canlıya geçmek için iyzico canlı anahtarlarını Railway'e girmen gerekiyor." /> : null}
      <View style={s.bar}>
        <Text style={u.alt}>Yöneticinin kendi hesabı sayılara katılmaz.</Text>
        <View style={{ marginLeft: 'auto' }}><Dugme ad="Yenile" ikon="refresh" tur="ikincil" onPress={yenile} testID="ozet-yenile" /></View>
      </View>

      <View style={s.k4} accessibilityLabel="Özet">
        <Kpi i={0} renk="sky" ad="Firma" deger={o.firma} yaz={sayi} link="Firmaları gör" git={() => git('firmalar')}
          ipucu="Kayıtlı firma hesabı. Karşılaştırma: son 7 gündeki yeni kayıtlar, ondan önceki 7 güne göre."
          alt={(r) => <Fark a={kayit7} b={kayitOnce} r={r} bos={`Son 7 günde ${sayi(kayit7)} yeni`} />}
          sekil={o.firmaAylik ? (r) => <MiniCubuk l={o.firmaAylik!.slice(-3).map((x) => x.n)} r={r} /> : undefined} />
        <Kpi i={1} renk="mint" ad="Bu ayın tahsilatı" deger={buAyGelir} yaz={(n) => para(Math.round(n), cur)} link="Ödemeleri gör" git={() => git('odemeler')}
          ipucu="Bu ay kaydedilen gerçek ödemeler. Test ödemeleri sayılmaz."
          alt={(r) => <Text style={[u.alt, { color: r.faint }]}>Toplam {Object.entries(o.gelir).map(([k, n]) => para(n, k)).join(' + ') || para(0, cur)}</Text>}
          sekil={(r) => <Kivilcim l={gelirSeri.slice(-8).map((x) => x.n)} r={r} />} />
        <Kpi i={2} renk="lemon" ad="Ücretli abone" deger={ucretli} yaz={sayi} link="Aboneleri gör" git={() => git('firmalar', 'aboneler')}
          ipucu="Halka, firmaların kaçının ücretli abone olduğunu gösterir."
          alt={(r) => <Text style={[u.alt, { color: r.faint }]}>{sayi(o.abonelik.hediye)} hediye, {sayi(o.abonelik.limitsiz)} limitsiz</Text>}
          sekil={(r) => <Halka o={o.firma ? ucretli / o.firma : 0} r={r} />} />
        <Kpi i={3} renk="coral" ad="Son 7 günde teklif" deger={teklif7} yaz={sayi} link="Aktif firmaları gör" git={() => git('firmalar', 'aktif')}
          ipucu="Firmaların son 7 günde hazırladığı teklifler, ondan önceki 7 güne göre. Çubuklar son 10 gün."
          alt={(r) => <Fark a={teklif7} b={teklifOnce} r={r} bos={`30 günde ${sayi(o.teklif30)} teklif`} />}
          sekil={(r) => <MiniCubuk ince l={o.teklifSerisi.slice(-10).map((x) => x.n)} r={r} />} />
      </View>

      <View style={s.izg}>
        <Gir i={1} style={[s.hedef, { backgroundColor: okyanus.bg }]} testID="hedef-kart">
          <Text style={[u.kartT, { color: okyanus.text, flex: 0 }]} accessibilityRole="header">Ücretli abone hedefi</Text>
          <Gosterge oran={hedef ? (ucretli / hedef) * 100 : 0} var_={hedef > 0} r={okyanus} />
          <Text style={[s.hedefB, { color: okyanus.text }]}>{hedef ? (ucretli >= hedef ? 'Hedef tamam' : `Hedefe ${sayi(hedef - ucretli)} abone kaldı`) : 'Bir abone hedefi gir'}</Text>
          <Text style={[u.alt, { color: okyanus.faint }]}>{hedef ? `Şu an ${sayi(ucretli)} ücretli abone var, hedef ${sayi(hedef)}.` : `Şu an ${sayi(ucretli)} ücretli abone var.`}</Text>
          <Baglanti ad={hedef ? 'Hedefi değiştir' : 'Hedef gir'} onPress={hedefAc} renk={okyanus.muted} style={{ marginTop: 'auto', paddingTop: 14 }} testID="hedef-degis" />
        </Gir>

        {aylar.length ? (
          <Gir i={2} style={[u.kart, golge(), s.ciro]} testID="aylik-kart">
            <View style={u.kartBas}>
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 0 }}>
                <Text style={[u.kartT, { flex: 0 }]} accessibilityRole="header" numberOfLines={1}>{m.baslik}</Text>
                <Text style={u.alt} numberOfLines={1}>{m.ozet}</Text>
              </View>
              <View style={{ flexShrink: 0 }}><Seg ad="Ölçü" secenekler={[['teklif', 'Teklif'], ['tahsilat', 'Tahsilat'], ['firma', 'Firma']]} deger={olcu} sec={setOlcu} /></View>
            </View>
            {m.seri.length ? <AylikGrafik key={olcu} seri={m.seri} yaz={m.yaz} kisa={kisa} birim={m.birim} /> : <Bos metin="Bu ölçü için veri yok." />}
          </Gir>
        ) : null}

        {o.teklifSaat ? (
          <Gir i={3} style={[u.kart, golge(), s.isi]} testID="isi-kart">
            <Text style={[u.kartT, { flex: 0, marginBottom: 6 }]} accessibilityRole="header">Teklifler ne zaman hazırlanıyor</Text>
            <IsiHaritasi h={o.teklifSaat} birim="teklif" bos="Teklif hazırlandıkça dolacak" />
          </Gir>
        ) : null}

        <Gir i={4} style={[u.kart, golge(), s.pay]} testID="grafik-abonelik">
          <Text style={[u.kartT, { flex: 0, marginBottom: 14 }]} accessibilityRole="header">Abonelik dağılımı</Text>
          <Pay toplam={`${sayi(o.firma)} firma`} alt={`${sayi(o.aktif30)} firma son 30 günde aktif, ${sayi(o.personel)} personel hesabı`}
            satirlar={(Object.keys(ABONELIK) as AdminAbonelikT[]).map((k) => ({ key: k, ad: ABONELIK[k].ad, n: o.abonelik[k], onPress: () => git('firmalar', ABONELIK_FILTRE[k]) }))} />
        </Gir>
      </View>

      <View style={s.izg}>
        {o.enCokTeklif ? <YatayGrafik baslik="En çok teklif hazırlayanlar, son 30 gün" birim="teklif" bos="Son 30 günde teklif hazırlanmadı." testID="grafik-en-cok"
          satirlar={o.enCokTeklif.map((x) => ({ key: x.user_id, ad: x.ad, n: x.n, onPress: () => firmaAc(x.user_id) }))} /> : null}
        <YatayGrafik baslik="Açık ek modüller" birim="firma" bos="Modül yok." satirlar={o.moduller.map((x) => ({ key: x.key, ad: x.ad, n: x.n, onPress: () => git('firmalar', x.key) }))} />
        <Kart style={s.son}>
          <Satirlar baslik="Son kayıtlar" ikon="person-add-outline" satirlar={o.sonKayitlar} yan={(x) => once(x.kayit)} firmaAc={firmaAc} tumu={() => git('firmalar')} />
          {!o.sonKayitlar.length ? <Bos metin="Henüz kayıt yok." /> : null}
        </Kart>
      </View>
      <Text style={[u.alt, { color: c.faint }]}>Saatler Türkiye saatine göredir.</Text>
    </View>
  );
}

const s = cbStyles(() => StyleSheet.create({
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  k4: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  izg: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'stretch' },
  hedef: { flexGrow: 1, flexBasis: 300, minWidth: 260, borderRadius: 22, padding: 20 },
  hedefB: { fontSize: 14, fontWeight: '600', marginTop: 18, marginBottom: 4 },
  ciro: { flexGrow: 2.4, flexBasis: 520, minWidth: 280 },
  isi: { flexGrow: 7, flexBasis: 420, minWidth: 280 },
  pay: { flexGrow: 5, flexBasis: 340, minWidth: 280 },
  son: { flexGrow: 1, flexBasis: 320, minWidth: 280 },
  grupBas: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34, marginBottom: 4 },
}));
