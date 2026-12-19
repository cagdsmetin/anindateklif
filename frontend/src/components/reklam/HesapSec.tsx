import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { api } from '@/src/lib/api';
import { SheetModal, themedStyles } from '@/src/components/motion';
import { Platform_, sayfaAc, Secenekler } from '@/src/lib/reklam';

// Hesap bağlandıktan sonra "hangi sayfa, hangi reklam hesabı" seçimi.
export default function HesapSec({ platform, companyId, secili, onClose, onDone }: {
  platform: Platform_ | null; companyId: string; secili?: { hesapId?: string; sayfaId?: string };
  onClose: () => void; onDone: () => void;
}) {
  const [sec, setSec] = useState<Secenekler | null>(null);
  const [hesap, setHesap] = useState('');
  const [sayfa, setSayfa] = useState('');
  const [hata, setHata] = useState('');
  const [mesgul, setMesgul] = useState(false);
  const [tur, setTur] = useState(0);

  useEffect(() => {
    if (!platform) return;
    let iptal = false;
    setSec(null); setHata(''); setHesap(secili?.hesapId || ''); setSayfa(secili?.sayfaId || '');
    api.reklam(`secenekler/${platform}/${companyId}`).then((r: Secenekler) => {
      if (iptal) return;
      setSec(r);
      const acik = r.hesaplar.filter((h) => h.acik);
      if (!secili?.hesapId && acik.length === 1) setHesap(acik[0].id);
      if (!secili?.sayfaId && r.sayfalar.length === 1) setSayfa(r.sayfalar[0].id);
    }).catch((e: any) => { if (!iptal) setHata(e?.message || 'Hesaplar alınamadı.'); });
    return () => { iptal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform, companyId, tur]);

  const kaydet = async () => {
    setMesgul(true); setHata('');
    try {
      await api.reklam(`sec/${platform}`, 'POST', { companyId, hesapId: hesap, sayfaId: sayfa });
      onDone();
    } catch (e: any) { setHata(e?.message || 'Kaydedilemedi.'); } finally { setMesgul(false); }
  };

  const satir = (id: string, ad: string, alt: string, acikMi: boolean, seciliMi: boolean, bas: () => void) => (
    <TouchableOpacity key={id} style={[s.satir, seciliMi && s.satirSecili, !acikMi && { opacity: 0.5 }]} onPress={bas} disabled={!acikMi}
      accessibilityRole="radio" accessibilityState={{ checked: seciliMi, disabled: !acikMi }} testID={`reklam-sec-${id}`}>
      <Ionicons name={seciliMi ? 'radio-button-on' : 'radio-button-off'} size={21} color={seciliMi ? theme.colors.primary : theme.colors.textMuted} />
      <View style={{ flex: 1 }}>
        <Text style={s.ad}>{ad}</Text>
        {alt ? <Text style={s.alt}>{alt}</Text> : null}
      </View>
    </TouchableOpacity>
  );

  const meta = platform === 'meta';
  const hazir = !!hesap && (!meta || !!sayfa);
  return (
    <SheetModal visible={!!platform} onClose={onClose} scroll title={meta ? 'Hangi sayfa ve hesap?' : 'Hangi Google Ads hesabı?'}
      footer={sec && sec.hesaplar.length ? (
        <TouchableOpacity style={[s.dugme, (!hazir || mesgul) && { opacity: 0.45 }]} onPress={kaydet} disabled={!hazir || mesgul} testID="reklam-sec-kaydet">
          {mesgul ? <ActivityIndicator color="#fff" /> : <Text style={s.dugmeYazi}>Kaydet</Text>}
        </TouchableOpacity>
      ) : undefined}>
      <View style={{ gap: 8, paddingBottom: 12 }}>
        {!sec && !hata ? <ActivityIndicator color={theme.colors.primary} style={{ margin: 24 }} /> : null}
        {hata ? <Text style={s.hata}>{hata}</Text> : null}
        {sec && meta ? (
          <>
            <Text style={s.baslik}>Facebook sayfası</Text>
            {sec.sayfalar.map((p) => satir(p.id, p.ad, p.igAdi ? `Instagram: @${p.igAdi}` : 'Bağlı Instagram hesabı yok', true, sayfa === p.id, () => setSayfa(p.id)))}
            {!sec.sayfalar.length ? <Bos yazi="Facebook sayfanız görünmüyor. Reklam vermek için bir işletme sayfası gerekir." dugme="Sayfa aç" url="https://www.facebook.com/pages/create" yenile={() => setTur((n) => n + 1)} /> : null}
            <Text style={s.baslik}>Reklam hesabı</Text>
          </>
        ) : null}
        {sec?.hesaplar.map((h) => satir(h.id, h.ad, h.acik ? `${h.id} · ${h.paraBirimi}` : 'Bu hesap kapalı', h.acik, hesap === h.id, () => setHesap(h.id)))}
        {sec && !sec.hesaplar.length ? (
          <Bos yazi="Reklam hesabınız yok. Ücretsiz açın, sonra buraya dönüp “Açtım, yenile”ye basın." dugme="Hesap aç" url={meta ? 'https://www.facebook.com/adsmanager' : 'https://ads.google.com'} yenile={() => setTur((n) => n + 1)} />
        ) : null}
      </View>
    </SheetModal>
  );
}

function Bos({ yazi, dugme, url, yenile }: { yazi: string; dugme: string; url: string; yenile: () => void }) {
  return (
    <View style={s.bos}>
      <Text style={s.alt}>{yazi}</Text>
      <TouchableOpacity onPress={() => sayfaAc(url)} accessibilityRole="link"><Text style={s.link}>{dugme}</Text></TouchableOpacity>
      <TouchableOpacity onPress={yenile} style={s.bosDugme} accessibilityRole="button" testID="reklam-sec-yenile"><Text style={s.link}>Açtım, yenile</Text></TouchableOpacity>
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  baslik: { fontSize: 14, fontWeight: '800', color: theme.colors.text, marginTop: 8 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.line, backgroundColor: theme.colors.surface },
  satirSecili: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primarySoft },
  ad: { fontSize: 15, fontWeight: '700', color: theme.colors.text },
  alt: { fontSize: 13, lineHeight: 18, color: theme.colors.textMuted },
  hata: { fontSize: 14, lineHeight: 20, color: theme.colors.redText, backgroundColor: theme.colors.redSoft, padding: 12, borderRadius: 10, overflow: 'hidden' },
  bos: { gap: 8, padding: 14, borderRadius: 12, backgroundColor: theme.colors.surfaceSoft },
  bosDugme: { minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontWeight: '800', color: theme.colors.primary },
  dugme: { height: 52, borderRadius: 14, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  dugmeYazi: { color: '#fff', fontSize: 16, fontWeight: '800' },
}));
