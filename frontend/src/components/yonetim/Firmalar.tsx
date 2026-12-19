import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { api, AdminFirmaT, AdminModulT, DeletedAccountT } from '@/src/lib/api';
import { themedStyles } from '@/src/components/motion';
import { ABONELIK, Bos, Cip, Dugme, Durum, Kart, MODUL_ADI, Rozet, Uyari, hataMetni, kalanGun, once, sade, sayi, tarih, u } from './ui';
import { useYukle } from './useYukle';

const AY = 30 * 86400000;
const aktif = (f: AdminFirmaT) => !!f.sonGorulme && Date.now() - new Date(f.sonGorulme).getTime() < AY;
const modulF = (m: AdminModulT) => (f: AdminFirmaT) => f.moduller.includes(m);
const FILTRE: [string, string, (f: AdminFirmaT) => boolean][] = [
  ['', 'Tümü', () => true],
  ['aboneler', 'Aboneliği olan', (f) => f.abonelik === 'ucretli' || f.abonelik === 'hediye' || f.abonelik === 'limitsiz'],
  ['ucretli', 'Ücretli', (f) => f.abonelik === 'ucretli'],
  ['hediye', 'Hediye', (f) => f.abonelik === 'hediye'],
  ['abonesiz', 'Aboneliksiz', (f) => f.abonelik === 'yok' || f.abonelik === 'bitmis'],
  ['limitsiz', 'Limitsiz', (f) => f.abonelik === 'limitsiz'],
  ['bitmis', 'Süresi bitti', (f) => f.abonelik === 'bitmis'],
  ['ucretsiz', 'Hiç abone olmadı', (f) => f.abonelik === 'yok'],
  ['bitiyor', 'Bitiyor', (f) => f.bitiyor],
  ['aktif', 'Son 30 gün aktif', aktif],
  ['pasif', '30+ gündür yok', (f) => !aktif(f)],
  ['ag', 'AG başvurusu', (f) => f.agBekliyor],
  ['dogrulanmamis', 'Doğrulanmamış', (f) => f.dogrulanmamis],
  ['askida', 'Askıda', (f) => f.askida],
  ...(Object.keys(MODUL_ADI) as AdminModulT[]).map((m) => [m, MODUL_ADI[m], modulF(m)] as [string, string, (f: AdminFirmaT) => boolean]),
];
const SIRA: [string, string, (a: AdminFirmaT, b: AdminFirmaT) => number][] = [
  ['yeni', 'En yeni', (a, b) => (b.kayit || '').localeCompare(a.kayit || '')],
  ['gorulme', 'Son görülme', (a, b) => (b.sonGorulme || '').localeCompare(a.sonGorulme || '')],
  ['teklif', 'En çok teklif', (a, b) => b.teklif - a.teklif],
  ['bitis', 'Bitişi yakın', (a, b) => (a.bitis || '9').localeCompare(b.bitis || '9')],
];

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
    <View style={[u.grup, { gap: 5 }]}>
      <Rozet ad={f.bitiyor ? `${a.ad}, ${kalanGun(f.bitis)} gün` : a.ad} ton={f.bitiyor ? 'sari' : a.ton} />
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
          <Dugme ad="Geri al" ikon="arrow-undo-outline" tur="ikincil" busy={busy === d.user_id} disabled={!!busy} onPress={() => geriAl(d)} testID={`admin-restore-${d.user_id}`} />
        </View>
      ))}
    </Kart>
  );
}

export default function Firmalar({ ilkFiltre, firmaAc, filtreDegisti }: { ilkFiltre?: string; firmaAc: (id: string) => void; filtreDegisti: (f: string) => void }) {
  const { veri, hata, yukleniyor, yenile } = useYukle(api.adminFirms);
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
  return (
    <View style={{ gap: 12 }}>
      {hata ? <Uyari metin={hata} /> : null}
      <View style={u.grup}>
        <TextInput style={[u.giris, { flexGrow: 1, flexBasis: 240 }]} placeholder="Firma, isim, e-posta veya telefon ara" placeholderTextColor={theme.colors.textMuted} value={q} onChangeText={setQ} testID="firma-ara" />
        <Dugme ad="Yenile" ikon="refresh" tur="ikincil" onPress={yenile} />
        {Platform.OS === 'web' ? <Dugme ad="Excel'e aktar" ikon="download-outline" tur="ikincil" onPress={() => csvIndir(liste)} disabled={!liste.length} testID="firma-csv" /> : null}
      </View>
      <View style={[u.grup, { gap: 6 }]}>
        {FILTRE.map(([k, ad, test]) => <Cip key={k} ad={`${ad} ${veri.filter(test).length}`} secili={filtre[0] === k} onPress={() => filtreDegisti(k)} testID={`filtre-${k || 'tumu'}`} />)}
      </View>
      <View style={[u.grup, { gap: 14 }]}>
        <Text style={[u.alt, { fontWeight: '700' }]}>{sayi(liste.length)} firma</Text>
        {SIRA.map(([k, ad]) => (
          <TouchableOpacity key={k} onPress={() => setSira(k)} hitSlop={8}><Text style={[s.sira, sira === k && s.siraA]}>{ad}</Text></TouchableOpacity>
        ))}
      </View>

      <View style={[u.kart, { paddingVertical: 4 }]}>
        {genis && liste.length ? (
          <View style={[s.tr, { borderTopWidth: 0 }]}>
            {['Firma', 'Durum', 'Teklif (bu ay)', 'Personel', 'Son görülme', 'Kayıt'].map((h, i) => <Text key={h} style={[s.th, s[`k${i}` as 'k0']]}>{h}</Text>)}
            <View style={{ width: 16 }} />
          </View>
        ) : null}
        {!liste.length ? <Bos metin="Bu aramaya uyan firma yok." /> : null}
        {liste.slice(0, adet).map((f, i) => (
          <TouchableOpacity key={f.user_id} style={[s.tr, !genis && i === 0 && { borderTopWidth: 0 }]} onPress={() => firmaAc(f.user_id)} testID={`firma-${f.user_id}`}>
            <View style={[genis ? s.k0 : { flex: 1 }, { minWidth: 0, gap: 3 }]}>
              <Text style={u.ad} numberOfLines={1}>{f.firma || f.ad || f.email}</Text>
              <Text style={u.alt} numberOfLines={1}>{[f.email, f.telefon].filter(Boolean).join(', ')}</Text>
              {!genis ? (
                <>
                  <Etiketler f={f} />
                  <Text style={u.alt}>{sayi(f.teklif)} teklif, {sayi(f.personel)} personel, {once(f.sonGorulme).toLocaleLowerCase('tr')}</Text>
                </>
              ) : null}
            </View>
            {genis ? (
              <>
                <View style={s.k1}><Etiketler f={f} /></View>
                <Text style={[s.td, s.k2]}>{sayi(f.teklif)} ({sayi(f.teklifAy)})</Text>
                <Text style={[s.td, s.k3]}>{sayi(f.personel)}</Text>
                <Text style={[s.td, s.k4]}>{once(f.sonGorulme)}</Text>
                <Text style={[s.td, s.k5]}>{tarih(f.kayit)}</Text>
              </>
            ) : null}
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>
        ))}
      </View>
      {liste.length > adet ? <Dugme ad={`Daha fazla göster (${liste.length - adet})`} tur="ikincil" onPress={() => setAdet(adet + 100)} /> : null}
      <Silinenler degisti={yenile} />
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  sira: { fontSize: 12.5, fontWeight: '700', color: theme.colors.textMuted },
  siraA: { color: theme.colors.primary, textDecorationLine: 'underline' },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.colors.line },
  th: { fontSize: 12, fontWeight: '700', color: theme.colors.textMuted },
  td: { fontSize: 13, color: theme.colors.text },
  k0: { flex: 3 }, k1: { flex: 2.4 }, k2: { flex: 1.1 }, k3: { flex: 0.8 }, k4: { flex: 1.2 }, k5: { flex: 1 },
}));
