import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { api, AdminAbonelikT, AdminFirmaT, AdminModulT, DeletedAccountT } from '@/src/lib/api';
import { cb, golge } from './cb';
import { ABONELIK, Ara, Baglanti, Bos, Cip, Dugme, Durum, Gir, Kart, Kutu, MODUL_ADI, Nokta, Rozet, Seg, Uyari, Yuz, hataMetni, kalanGun, once, sade, sayi, tarih, u } from './ui';
import { useYukle } from './useYukle';

const AY = 30 * 86400000;
const aktif = (f: AdminFirmaT) => !!f.sonGorulme && Date.now() - new Date(f.sonGorulme).getTime() < AY;
const modulF = (m: AdminModulT) => (f: AdminFirmaT) => f.moduller.includes(m);
type Suzgec = [string, string, (f: AdminFirmaT) => boolean];
// Üstteki şerit: en çok bakılan dört görünüm. Geri kalanı altında hap olarak durur.
const ANA: Suzgec[] = [
  ['', 'Tümü', () => true],
  ['aboneler', 'Aboneliği olan', (f) => f.abonelik === 'ucretli' || f.abonelik === 'hediye' || f.abonelik === 'limitsiz'],
  ['abonesiz', 'Aboneliksiz', (f) => f.abonelik === 'yok' || f.abonelik === 'bitmis'],
  ['bitiyor', 'Bitiyor', (f) => f.bitiyor],
];
const DIGER: Suzgec[] = [
  ['ucretli', 'Ücretli', (f) => f.abonelik === 'ucretli'],
  ['hediye', 'Hediye', (f) => f.abonelik === 'hediye'],
  ['limitsiz', 'Limitsiz', (f) => f.abonelik === 'limitsiz'],
  ['bitmis', 'Süresi bitti', (f) => f.abonelik === 'bitmis'],
  ['ucretsiz', 'Hiç abone olmadı', (f) => f.abonelik === 'yok'],
  ['aktif', 'Son 30 gün aktif', aktif],
  ['pasif', '30+ gündür yok', (f) => !aktif(f)],
  ['ag', 'AG başvurusu', (f) => f.agBekliyor],
  ['dogrulanmamis', 'Doğrulanmamış', (f) => f.dogrulanmamis],
  ['askida', 'Askıda', (f) => f.askida],
  ...(Object.keys(MODUL_ADI) as AdminModulT[]).map((m) => [m, MODUL_ADI[m], modulF(m)] as Suzgec),
];
const FILTRE = [...ANA, ...DIGER];
const SIRA: [string, string, (a: AdminFirmaT, b: AdminFirmaT) => number][] = [
  ['yeni', 'En yeni', (a, b) => (b.kayit || '').localeCompare(a.kayit || '')],
  ['gorulme', 'Son görülme', (a, b) => (b.sonGorulme || '').localeCompare(a.sonGorulme || '')],
  ['teklif', 'En çok teklif', (a, b) => b.teklif - a.teklif],
  ['bitis', 'Bitişi yakın', (a, b) => (a.bitis || '9').localeCompare(b.bitis || '9')],
];
const aboneRengi = (a: AdminAbonelikT) => { const c = cb(); return { ucretli: c.up, hediye: c.sea, limitsiz: c.primary, bitmis: c.warn, yok: c.faint }[a]; };

// Excel formülü gibi çalışabilecek hücreler metne çevrilir.
const hucre = (v: any) => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"`; };
function csvIndir(l: AdminFirmaT[]) {
  const bas = ['Firma', 'Yetkili', 'E-posta', 'Telefon', 'Kayıt', 'Son görülme', 'Abonelik', 'Bitiş', 'Teklif', 'Personel', 'Modüller'];
  const sat = l.map((f) => [f.firma, f.ad, f.email, f.telefon, tarih(f.kayit), tarih(f.sonGorulme), ABONELIK[f.abonelik].ad, tarih(f.bitis), f.teklif, f.personel, f.moduller.map((m) => MODUL_ADI[m]).join(', ')]);
  const url = URL.createObjectURL(new Blob(['\ufeff' + [bas, ...sat].map((r) => r.map(hucre).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = `firmalar-${new Date().toLocaleDateString('sv-SE')}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Etiketler({ f }: { f: AdminFirmaT }) {
  const a = ABONELIK[f.abonelik];
  return (
    <View style={[u.grup, { gap: 6 }]}>
      <Nokta ad={f.bitiyor ? `${a.ad}, ${kalanGun(f.bitis)} gün` : a.ad} renk={f.bitiyor ? cb().warn : aboneRengi(f.abonelik)} />
      {f.askida ? <Rozet ad="Askıda" ton="kirmizi" /> : null}
      {f.agBekliyor ? <Rozet ad="AG başvurusu" ton="sari" /> : null}
      {f.dogrulanmamis ? <Rozet ad="Doğrulanmamış" ton="sari" /> : null}
      {f.not ? <Rozet ad="Not var" ton="gri" /> : null}
    </View>
  );
}

function Silinenler({ degisti }: { degisti: () => void }) {
  const [l, setL] = useState<DeletedAccountT[]>([]);
  const [busy, setBusy] = useState('');
  const [hata, setHata] = useState('');
  const yukle = useCallback(() => api.listDeletedAccounts().then(setL).catch((e) => setHata(hataMetni(e))), []);
  useEffect(() => { yukle(); }, [yukle]);
  const geriAl = async (d: DeletedAccountT) => {
    setBusy(d.user_id); setHata('');
    try { await api.adminRestoreCustomer(d.user_id); await yukle(); degisti(); } catch (e) { setHata(hataMetni(e)); } finally { setBusy(''); }
  };
  if (!l.length && !hata) return null;
  return (
    <Kart baslik={`Silinen hesaplar (${l.length})`} ikon="trash-bin-outline">
      {hata ? <Uyari metin={hata} /> : null}
      {l.map((d) => (
        <View key={d.user_id} style={u.satir}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={u.ad} numberOfLines={1}>{d.company_name || d.name || d.email}</Text>
            <Text style={u.alt}>{d.email}, {d.days_left} gün sonra kalıcı silinecek</Text>
          </View>
          <Dugme ad="Geri al" ikon="arrow-undo-outline" tur="ikincil" kucuk busy={busy === d.user_id} disabled={!!busy} onPress={() => geriAl(d)} testID={`admin-restore-${d.user_id}`} />
        </View>
      ))}
    </Kart>
  );
}

const KOLON = [3, 2.4, 1.1, 0.8, 1.2, 1];

export default function Firmalar({ ilkFiltre, firmaAc, filtreDegisti, tetik }: { ilkFiltre?: string; firmaAc: (id: string) => void; filtreDegisti: (f: string) => void; tetik?: number }) {
  const { veri, hata, yukleniyor, yenile } = useYukle(api.adminFirms, tetik);
  const { width } = useWindowDimensions();
  const genis = width >= 1100;
  const [q, setQ] = useState('');
  const [sira, setSira] = useState('yeni');
  const [adet, setAdet] = useState(50);
  const filtre = FILTRE.find((x) => x[0] === (ilkFiltre || '')) || FILTRE[0];

  const liste = useMemo(() => {
    const k = sade(q.trim());
    const rakam = k.replace(/\D/g, '');
    return (veri || []).filter(filtre[2])
      .filter((f) => !k || sade([f.firma, f.ad, f.email, ...f.personelEposta].join(' ')).includes(k) || (rakam.length >= 4 && f.telefon.replace(/\D/g, '').includes(rakam)))
      .sort(SIRA.find((x) => x[0] === sira)![2]);
  }, [veri, q, sira, filtre]);

  if (!veri) return <Durum yukleniyor={yukleniyor} hata={hata} tekrar={yenile} />;
  const say = (k: string) => veri.filter(FILTRE.find((x) => x[0] === k)![2]).length;
  return (
    <View style={{ gap: 16 }}>
      {hata ? <Uyari metin={hata} /> : null}
      <View style={[u.grup, { gap: 16, alignItems: 'stretch' }]} accessibilityLabel="Firma özeti">
        <Kutu i={0} ad="Firma" deger={veri.length} alt={`${sayi(say('aktif'))} firma son 30 günde aktif`} />
        <Kutu i={1} ad="Aboneliği olan" deger={say('aboneler')} alt={`${sayi(say('ucretli'))} ücretli, ${sayi(say('hediye'))} hediye`} />
        <Kutu i={2} ad="Süresi bitiyor" deger={say('bitiyor')} alt="7 gün içinde, otomatik yenilemesi yok" />
        <Kutu i={3} ad="Bu ay hazırlanan teklif" deger={veri.reduce((a, f) => a + f.teklifAy, 0)} alt={`Toplam ${sayi(veri.reduce((a, f) => a + f.teklif, 0))} teklif`} />
      </View>

      <View style={[u.grup, { gap: 10 }]}>
        <Seg ad="Görünüm" secenekler={ANA.map(([k, ad, test]) => [k, ad, veri.filter(test).length] as [string, string, number])} deger={filtre[0]} sec={filtreDegisti} />
        <View style={[u.grup, { marginLeft: 'auto', flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 0, justifyContent: 'flex-end' }]}>
          <Ara deger={q} degis={setQ} ipucu="Firma, isim, e-posta ya da telefon" testID="firma-ara" />
          <Dugme ad="Yenile" ikon="refresh" tur="ikincil" onPress={yenile} />
          {Platform.OS === 'web' ? <Dugme ad="Excel için indir" ikon="download-outline" onPress={() => csvIndir(liste)} disabled={!liste.length} testID="firma-csv" /> : null}
        </View>
      </View>
      <View style={[u.grup, { gap: 6 }]}>
        {DIGER.map(([k, ad, test]) => <Cip key={k} ad={`${ad} ${veri.filter(test).length}`} secili={filtre[0] === k} onPress={() => filtreDegisti(filtre[0] === k ? '' : k)} testID={`filtre-${k}`} />)}
      </View>
      <View style={[u.grup, { gap: 14 }]}>
        <Text style={[u.alt, { fontWeight: '600', color: cb().text }]}>{sayi(liste.length)} firma</Text>
        {SIRA.map(([k, ad]) => <Baglanti key={k} ad={ad} onPress={() => setSira(k)} renk={sira === k ? cb().text : cb().faint} />)}
      </View>

      <Gir i={4} style={[u.tablo, golge()]}>
        {genis && liste.length ? (
          <View style={u.thSatir}>
            {['Firma', 'Durum', 'Teklif (bu ay)', 'Personel', 'Son görülme', 'Kayıt'].map((h, i) => <Text key={h} style={[u.th, { flex: KOLON[i] }, (i === 2 || i === 3) && { textAlign: 'right' }]}>{h}</Text>)}
          </View>
        ) : null}
        {!liste.length ? <Bos baslik={veri.length ? 'Bu seçimde firma yok' : 'Henüz firma yok'} metin={veri.length ? 'Başka bir görünüm seçin ya da aramayı temizleyin.' : 'Üye olan firmalar burada listelenir.'} /> : null}
        {liste.slice(0, adet).map((f, i) => {
          const ad = f.firma || f.ad || f.email;
          return (
            <Pressable key={f.user_id} onPress={() => firmaAc(f.user_id)} testID={`firma-${f.user_id}`} accessibilityRole="button" accessibilityLabel={`${ad}, ${ABONELIK[f.abonelik].ad}`}
              style={({ hovered }: { hovered?: boolean }) => [u.tr, i === 0 && { borderTopWidth: 0 }, !genis && { alignItems: 'flex-start', paddingVertical: 12 }, hovered && { backgroundColor: cb().surface2 }]}>
              <View style={[u.kisi, { flex: genis ? KOLON[0] : 1 }]}>
                <Yuz ad={ad} />
                <View style={{ flex: 1, minWidth: 0, gap: genis ? 0 : 4 }}>
                  <Text style={u.ad} numberOfLines={1}>{ad}</Text>
                  <Text style={u.alt} numberOfLines={1}>{[f.email, f.telefon].filter(Boolean).join(', ')}</Text>
                  {!genis ? (
                    <>
                      <Etiketler f={f} />
                      <Text style={u.alt}>{sayi(f.teklif)} teklif, {sayi(f.personel)} personel, {once(f.sonGorulme).toLocaleLowerCase('tr')}</Text>
                    </>
                  ) : null}
                </View>
              </View>
              {genis ? (
                <>
                  <View style={{ flex: KOLON[1] }}><Etiketler f={f} /></View>
                  <Text style={[u.td, { flex: KOLON[2], textAlign: 'right', fontWeight: '600' }]}>{sayi(f.teklif)} <Text style={u.tdSoluk}>({sayi(f.teklifAy)})</Text></Text>
                  <Text style={[u.td, { flex: KOLON[3], textAlign: 'right' }]}>{sayi(f.personel)}</Text>
                  <Text style={[u.tdSoluk, { flex: KOLON[4] }]}>{once(f.sonGorulme)}</Text>
                  <Text style={[u.tdSoluk, { flex: KOLON[5] }]}>{tarih(f.kayit)}</Text>
                </>
              ) : null}
            </Pressable>
          );
        })}
      </Gir>
      {liste.length > adet ? <View style={{ alignItems: 'flex-start' }}><Dugme ad={`Daha fazla göster (${liste.length - adet})`} tur="ikincil" onPress={() => setAdet(adet + 100)} /></View> : null}
      <Silinenler degisti={yenile} />
    </View>
  );
}
