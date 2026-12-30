import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  endConnection, fetchProducts, finishTransaction, getAvailablePurchases, getPendingTransactionsIOS,
  initConnection, purchaseErrorListener, purchaseUpdatedListener, requestPurchase, restorePurchases,
  type Purchase,
} from 'expo-iap';
import { api, type ModulAppleT, type ModulKey } from '@/src/lib/api';
import { themedStyles } from '@/src/components/motion';
import { theme } from '@/src/lib/theme';
import { tx } from '@/src/lib/metin';
import { useApp } from '@/src/state/AppContext';
import { useAuth } from '@/src/state/AuthContext';

const SITE = 'https://www.anindateklif.tr';
const ADLAR: Record<ModulKey, string> = { teklif: 'Teklif', kasa: 'Kasa & Cari', reklam: 'Reklam Merkezi', tasarim3d: '3B Tasarım' };

const urunAdi = (sepet: ModulKey[]) =>
  sepet.length === 4 ? tx('Bütün modüller') : sepet.map((k) => tx(ADLAR[k])).join(' + ');

// Apple'ın App Store'daki fiyatı gösterilir; sunucudaki TL fiyatları burada kullanılmaz.
export default function ModulApple() {
  const router = useRouter();
  const { activeCompany, reloadCompanies } = useApp();
  const { user } = useAuth();
  const cid = activeCompany?.id;
  const [d, setD] = useState<ModulAppleT | null>(null);
  const [fiyat, setFiyat] = useState<Record<string, string>>({});
  const [donem, setDonem] = useState<'aylik' | 'yillik'>('yillik');
  const [bekle, setBekle] = useState('');
  const [mesaj, setMesaj] = useState<{ ok: boolean; m: string } | null>(null);
  const yenile = useRef<() => void>(() => {});

  // Sunucu işlemi yazmadan Apple kuyruğundan düşülmez: yarıda kalırsa bir sonraki açılışta yine gelir.
  const isle = useCallback(async (p: Purchase) => {
    if (!p.purchaseToken) return false;
    await api.modulAppleIslem(p.purchaseToken);
    await finishTransaction({ purchase: p, isConsumable: false });
    return true;
  }, []);

  yenile.current = () => {
    if (!cid) return;
    api.modulApple(cid).then(setD).catch(() => setMesaj({ ok: false, m: tx('Satın alma şu an açılamıyor.') }));
    reloadCompanies().catch(() => {});
  };

  useEffect(() => {
    if (!cid || user?.is_staff) return;
    let canli = true;
    const basarili = purchaseUpdatedListener(async (p) => {
      try {
        await isle(p);
        if (canli) setMesaj({ ok: true, m: tx('Satın alma tamamlandı, modül açıldı.') });
        yenile.current();
      } catch {
        if (canli) setMesaj({ ok: false, m: tx('Ödeme alındı ama onaylanamadı. Birazdan "Satın almaları geri yükle"ye dokunun.') });
      }
      if (canli) setBekle('');
    });
    const hatali = purchaseErrorListener((e) => {
      if (!canli) return;
      setBekle('');
      if (e.code !== 'user-cancelled') setMesaj({ ok: false, m: tx('Satın alma tamamlanamadı.') });
    });
    (async () => {
      try {
        const r = await api.modulApple(cid);
        if (!canli) return;
        setD(r);
        await initConnection();
        const urunler = (await fetchProducts({ skus: r.urunler.map((u) => u.id), type: 'in-app' })) || [];
        if (!canli) return;
        setFiyat(Object.fromEntries(urunler.map((u) => [u.id, u.displayPrice])));
        for (const p of await getPendingTransactionsIOS()) await isle(p as Purchase).catch(() => {});
      } catch {
        if (canli) setMesaj({ ok: false, m: tx('Satın alma şu an açılamıyor.') });
      }
    })();
    return () => { canli = false; basarili.remove(); hatali.remove(); endConnection().catch(() => {}); };
  }, [cid, user?.is_staff, isle]);

  const al = async (id: string) => {
    if (bekle || !d) return;
    setMesaj(null); setBekle(id);
    try {
      await requestPurchase({ request: { apple: { sku: id, appAccountToken: d.kimlik } }, type: 'in-app' });
    } catch {
      setBekle(''); // iptal ve hata purchaseErrorListener'a da düşer
    }
  };

  const geriYukle = async () => {
    if (bekle) return;
    setMesaj(null); setBekle('geri');
    try {
      await restorePurchases();
      let n = 0;
      for (const p of await getAvailablePurchases({ onlyIncludeActiveItemsIOS: false })) {
        if (await isle(p).catch(() => false)) n += 1; // başka hesabın işlemi reddedilir
      }
      setMesaj({ ok: n > 0, m: n > 0 ? tx('Satın almalarınız geri yüklendi.') : tx('Geri yüklenecek satın alma bulunamadı.') });
      yenile.current();
    } catch {
      setMesaj({ ok: false, m: tx('Geri yükleme yapılamadı.') });
    }
    setBekle('');
  };

  const liste = (d?.urunler || []).filter((u) => u.donem === donem && fiyat[u.id]);

  return (
    <SafeAreaView style={s.kap} edges={['top']}>
      <ScrollView contentContainerStyle={s.ic}>
        <View style={s.bas}>
          <TouchableOpacity onPress={() => router.replace('/(tabs)' as any)} hitSlop={12} accessibilityLabel={tx('Geri')}>
            <Ionicons name="chevron-back" size={24} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={s.baslik}>{tx('Modüller')}</Text>
        </View>

        {user?.is_staff ? (
          <Text style={s.alt}>{tx('Satın alma işlemini sadece firma sahibi yapabilir.')}</Text>
        ) : (
          <>
            <View style={s.donemler}>
              {(['yillik', 'aylik'] as const).map((x) => (
                <TouchableOpacity key={x} style={[s.donem, donem === x && s.donemSecili]} onPress={() => setDonem(x)} testID={`apple-donem-${x}`}>
                  <Text style={[s.donemYazi, donem === x && s.donemYaziSecili]}>{x === 'yillik' ? tx('Yıllık') : tx('Aylık')}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {mesaj && <Text style={[s.mesaj, { color: mesaj.ok ? theme.colors.green : theme.colors.red }]}>{mesaj.m}</Text>}
            {!d || (!liste.length && !mesaj) ? <ActivityIndicator style={{ marginTop: 24 }} /> : liste.map((u) => (
              <View key={u.id} style={s.kart}>
                <View style={{ flex: 1 }}>
                  <Text style={s.ad}>{urunAdi(u.sepet)}</Text>
                  <Text style={s.alt}>
                    {u.sepet.includes('tasarim3d') && !u.sepet.includes('teklif') ? tx('Teklif ve sözleşme dahil') + '. ' : ''}
                    {donem === 'yillik' ? tx('1 yıl') : tx('1 ay')}
                  </Text>
                </View>
                <TouchableOpacity style={s.al} onPress={() => al(u.id)} disabled={!!bekle} testID={`apple-al-${u.id}`}>
                  {bekle === u.id ? <ActivityIndicator color="#fff" /> : <Text style={s.alYazi}>{fiyat[u.id]}</Text>}
                </TouchableOpacity>
              </View>
            ))}
            <Text style={s.alt}>{tx('Ödeme Apple hesabınızdan alınır. Süre dolunca kendiliğinden yenilenmez.')}</Text>
            <TouchableOpacity style={s.geri} onPress={geriYukle} disabled={!!bekle} testID="apple-geri-yukle">
              <Text style={s.geriYazi}>{tx('Satın almaları geri yükle')}</Text>
            </TouchableOpacity>
            <View style={s.linkler}>
              <Text style={s.link} onPress={() => Linking.openURL(`${SITE}/kullanim-sartlari.html`)}>{tx('Kullanım şartları')}</Text>
              <Text style={s.link} onPress={() => Linking.openURL(`${SITE}/gizlilik.html`)}>{tx('Gizlilik')}</Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  kap: { flex: 1, backgroundColor: theme.colors.bg },
  ic: { padding: 16, gap: 12 },
  bas: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  baslik: { fontSize: 20, fontWeight: '800', color: theme.colors.text },
  donemler: { flexDirection: 'row', gap: 8 },
  donem: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1.5, borderColor: theme.colors.line, alignItems: 'center', justifyContent: 'center' },
  donemSecili: { borderColor: theme.colors.primary, backgroundColor: theme.colors.surfaceSoft },
  donemYazi: { fontSize: 14, fontWeight: '700', color: theme.colors.textMuted },
  donemYaziSecili: { color: theme.colors.text },
  kart: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.colors.line },
  ad: { fontSize: 15, fontWeight: '800', color: theme.colors.text },
  alt: { fontSize: 12.5, lineHeight: 18, color: theme.colors.textMuted, marginTop: 2 },
  al: { minHeight: 44, minWidth: 104, paddingHorizontal: 14, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.primary },
  alYazi: { color: '#fff', fontSize: 14, fontWeight: '800' },
  mesaj: { fontSize: 13.5, fontWeight: '700' },
  geri: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  geriYazi: { color: theme.colors.primary, fontSize: 14, fontWeight: '800' },
  linkler: { flexDirection: 'row', justifyContent: 'center', gap: 20 },
  link: { fontSize: 12.5, color: theme.colors.textMuted, textDecorationLine: 'underline', paddingVertical: 12 },
}));
