import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { theme } from '@/src/lib/theme';
import { api, AdminFirmaT, AdminModulT } from '@/src/lib/api';
import { themedStyles } from '@/src/components/motion';
import { ModulAnahtar, MODUL_UCU } from './Modul';
import { Bos, Cip, Durum, Kart, MODUL_ADI, Rozet, Uyari, hataMetni, sade, u } from './ui';
import { useYukle } from './useYukle';

const MODULLER = Object.keys(MODUL_ADI) as AdminModulT[];
type Satir = { hesap: AdminFirmaT; id: string; ad: string; moduller: AdminModulT[]; basvurdu: boolean };
const FILTRE: [string, string, (x: Satir) => boolean][] = [
  ['', 'Tümü', () => true],
  ['basvuru', 'Albert Genau başvurusu', (x) => x.basvurdu],
  ...MODULLER.map((m) => [m, MODUL_ADI[m], (x: Satir) => x.moduller.includes(m)] as [string, string, (x: Satir) => boolean]),
];

// Bütün firmaların bayilik ve ek modül anahtarları tek listede. Başvuranlar üstte.
export default function Bayilikler({ firmaAc }: { firmaAc: (id: string) => void }) {
  const { veri, setVeri, hata, yukleniyor, yenile } = useYukle(api.adminFirms);
  const [f, setF] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const [sonuc, setSonuc] = useState<{ ok: boolean; metin: string } | null>(null);
  const satirlar = useMemo(() => (veri || []).flatMap((h) => (h.sirketler || []).map((c): Satir => ({
    hesap: h, id: c.id, ad: c.ad || h.ad || h.email, moduller: c.moduller, basvurdu: c.basvurdu && !c.moduller.includes('albertGenauEnabled'),
  }))).sort((a, b) => Number(b.basvurdu) - Number(a.basvurdu) || a.ad.localeCompare(b.ad, 'tr')), [veri]);

  if (!veri) return <Durum yukleniyor={yukleniyor} hata={hata} tekrar={yenile} />;
  const k = sade(q.trim());
  const liste = satirlar.filter(FILTRE.find((x) => x[0] === f)![2]).filter((x) => !k || sade(`${x.ad} ${x.hesap.ad} ${x.hesap.email}`).includes(k));

  const degis = async (x: Satir, m: AdminModulT, acik: boolean) => {
    if (busy) return;
    setBusy(x.id); setSonuc(null);
    try {
      await MODUL_UCU[m](x.id, acik);
      setVeri((v) => (v || []).map((h) => (h.user_id !== x.hesap.user_id ? h : {
        ...h, sirketler: h.sirketler?.map((c) => (c.id !== x.id ? c : { ...c, moduller: acik ? [...c.moduller, m] : c.moduller.filter((y) => y !== m) })),
      })));
      setSonuc({ ok: true, metin: `${x.ad}: ${MODUL_ADI[m]} ${acik ? 'açıldı' : 'kapatıldı'}` });
    } catch (e) { setSonuc({ ok: false, metin: hataMetni(e) }); } finally { setBusy(''); }
  };

  return (
    <View style={{ gap: 12 }}>
      <TextInput style={u.giris} placeholder="Firma, isim veya e-posta ara" placeholderTextColor={theme.colors.textMuted} value={q} onChangeText={setQ} testID="bayi-ara" />
      <View style={[u.grup, { gap: 6 }]}>
        {FILTRE.map(([key, ad, test]) => <Cip key={key} ad={`${ad} ${satirlar.filter(test).length}`} secili={f === key} onPress={() => setF(key)} testID={`bayi-filtre-${key || 'tumu'}`} />)}
      </View>
      {hata || sonuc ? <Uyari metin={hata || sonuc!.metin} ton={!hata && sonuc?.ok ? 'yesil' : 'kirmizi'} /> : null}
      <Kart baslik="Firmaların modülleri" ikon="cube-outline">
        {!liste.length ? <Bos metin="Bu aramaya uyan firma yok." /> : liste.map((x) => (
          <View key={x.id} style={[u.satir, s.satir]}>
            <TouchableOpacity style={s.firma} onPress={() => firmaAc(x.hesap.user_id)}>
              <Text style={u.ad} numberOfLines={1}>{x.ad}</Text>
              <Text style={u.alt} numberOfLines={1}>{x.hesap.email}</Text>
              {x.basvurdu ? <Rozet ad="Albert Genau bayisi olduğunu bildirdi" ton="sari" /> : null}
            </TouchableOpacity>
            <View style={s.anahtarlar}>
              {MODULLER.map((m) => (
                <View key={m} style={s.anahtar}>
                  <Text style={s.modulAd}>{MODUL_ADI[m]}</Text>
                  <ModulAnahtar m={m} firma={x.ad} acik={x.moduller.includes(m)} disabled={!!busy} degis={(v) => degis(x, m, v)} testID={`bayi-${x.id}-${m}`} />
                </View>
              ))}
            </View>
          </View>
        ))}
      </Kart>
      <Text style={u.alt}>Açtığın modül firmanın menüsünde görünür. Kapattığında firmanın kayıtları silinmez.</Text>
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  satir: { flexWrap: 'wrap', rowGap: 10 },
  firma: { flexGrow: 1, flexBasis: 240, minWidth: 0, gap: 3 },
  anahtarlar: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 8, flexShrink: 1 },
  anahtar: { width: 138, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  modulAd: { fontSize: 12, fontWeight: '700', color: theme.colors.textSoft },
}));
