import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View,
} from 'react-native';
import Animated, { Easing, FadeIn, SlideInDown, SlideInRight, useReducedMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { statusColor, theme } from '@/src/lib/theme';
import { themedStyles } from '@/src/components/motion';
import CopyButton from '@/src/components/CopyButton';
import { ServiceT } from '@/src/lib/api';
import { fmtMoney } from '@/src/lib/tedarikci';
import { statusLabel, useLanguage } from '@/src/lib/i18n';
import { tx } from '@/src/lib/metin';

// Servis kaydının ayrıntı paneli: geniş ekranda sağdan, telefonda alttan açılır.
// Atama penceresi listede kalır (iOS'ta pencere üstüne pencere açılmıyor).

const DURUMLAR = ['Açık', 'Devam ediyor', 'Tamamlandı', 'İptal'];

function gun(iso?: string): string {
  const m = (iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso || '';
}

function an(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return gun(iso);
  const iki = (n: number) => String(n).padStart(2, '0');
  return `${iki(d.getDate())}.${iki(d.getMonth() + 1)}.${d.getFullYear()} ${iki(d.getHours())}:${iki(d.getMinutes())}`;
}

type Props = {
  servis: ServiceT | null;
  onClose: () => void;
  onEdit: (id: string) => void;
  onRemind: (svc: ServiceT) => void;
  onStatus: (id: string, durum: string) => Promise<void>;
  onNote: (id: string, metin: string) => Promise<void>;
};

export default function ServisDetay({ servis, ...rest }: Props) {
  return (
    <Modal visible={!!servis} transparent animationType="none" onRequestClose={rest.onClose} statusBarTranslucent>
      {servis ? <Panel key={servis.id} svc={servis} {...rest} /> : null}
    </Modal>
  );
}

function Panel({ svc, onClose, onEdit, onRemind, onStatus, onNote }: Omit<Props, 'servis'> & { svc: ServiceT }) {
  const { lang } = useLanguage();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const genis = width >= 700;
  const [not, setNot] = useState('');
  const [mesgul, setMesgul] = useState('');
  const [hata, setHata] = useState('');
  const c = statusColor(svc.durum);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const yap = async (ad: string, is: () => Promise<void>) => {
    if (mesgul) return;
    setMesgul(ad);
    setHata('');
    try {
      await is();
    } catch (e: any) {
      setHata(e?.message || tx('İşlem kaydedilemedi, tekrar deneyin.'));
    } finally {
      setMesgul('');
    }
  };

  const notEkle = () => {
    const m = not.trim();
    if (m) yap('not', async () => { await onNote(svc.id, m); setNot(''); });
  };

  const musteri = [svc.musFirma, svc.musYetkili].filter(Boolean).join(' · ');
  const bilgiler: [string, string][] = ([
    [tx('Müşteri'), musteri],
    [tx('Telefon'), svc.musTelefon],
    [tx('Ürün'), svc.urun],
    [tx('Tutar'), svc.tutar ? fmtMoney(svc.tutar) : ''],
    [tx('Servis tarihi'), gun(svc.servisTarihi)],
    [tx('Tamamlanma'), gun(svc.tamamlanmaTarihi)],
    [tx('Garanti bitişi'), gun(svc.garantiBitis)],
    [tx('Sonraki bakım'), gun(svc.bakimTarihi)],
    [tx('Görevli'), svc.atananAd],
  ] as [string, string | undefined][]).filter((b): b is [string, string] => !!b[1]);

  // Bu özellikten önce açılmış kayıtlarda "oluşturuldu" satırı yok; tarihten türetilir.
  const kayitli = svc.islemler || [];
  const gecmis = (kayitli.some((i) => i.tur === 'olustu') || kayitli.length >= 200
    ? kayitli
    : [{ id: 'ilk', tarih: svc.createdAt, tur: 'olustu', metin: '', kim: '' }, ...kayitli]
  ).slice().reverse();
  const yaz = (tur: string, metin: string) =>
    tur === 'olustu' ? tx('Kayıt oluşturuldu')
      : tur === 'durum' ? tx('Durum: {0}', statusLabel(lang, metin))
        : tur === 'atama' ? (metin ? tx('Görevli: {0}', metin) : tx('Görevli kaldırıldı'))
          : tur === 'tutanak' ? tx('Teslim tutanağı hazırlandı: {0}', metin)
            : metin;
  const ikon = (tur: string) =>
    (tur === 'olustu' ? 'add' : tur === 'durum' ? 'swap-horizontal' : tur === 'atama' ? 'person' : tur === 'tutanak' ? 'clipboard' : 'chatbubble') as any;

  const giris = genis ? SlideInRight : SlideInDown;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[s.root, genis ? s.rootGenis : s.rootDar]}
      testID="servis-detay"
    >
      <Animated.View style={StyleSheet.absoluteFill} entering={reduced ? undefined : FadeIn.duration(180)}>
        <Pressable style={[StyleSheet.absoluteFill, s.perde]} onPress={onClose} accessibilityLabel={tx('Kapat')} />
      </Animated.View>
      <Animated.View
        style={[s.panel, genis ? s.panelGenis : [s.panelDar, { paddingBottom: insets.bottom }]]}
        entering={reduced ? undefined : giris.duration(340).easing(Easing.bezier(0.19, 1, 0.22, 1).factory())}
      >
        <View style={s.bas}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.ust}>{tx('Servis kaydı')}</Text>
            <Text style={s.baslik}>{svc.baslik}</Text>
            <View style={[s.rozet, { backgroundColor: c.bg, borderColor: c.border }]}>
              <Text style={[s.rozetYazi, { color: c.text }]}>{statusLabel(lang, svc.durum)}</Text>
            </View>
          </View>
          <TouchableOpacity style={s.kapat} onPress={onClose} testID="servis-detay-kapat" accessibilityLabel={tx('Kapat')}>
            <Ionicons name="close" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>

        <ScrollView style={s.kaydir} contentContainerStyle={s.govde} keyboardShouldPersistTaps="handled">
          <Text style={s.bolum}>{tx('Bilgiler')}</Text>
          <View style={s.kutu}>
            {bilgiler.map(([ad, deger], i) => (
              <View key={ad} style={[s.satir, i > 0 && s.satirCizgi]}>
                <Text style={s.ad}>{ad}</Text>
                <Text style={s.deger} selectable>{deger}</Text>
              </View>
            ))}
            {svc.musTelefon ? (
              <View style={[s.telRow, s.satirCizgi]}>
                <TouchableOpacity
                  style={s.ara}
                  onPress={() => Linking.openURL(`tel:${svc.musTelefon.replace(/[^\d+]/g, '')}`).catch(() => {})}
                  testID="servis-detay-ara"
                >
                  <Ionicons name="call-outline" size={14} color="#fff" />
                  <Text style={s.araYazi}>{tx('Ara')}</Text>
                </TouchableOpacity>
                <CopyButton text={svc.musTelefon} testID="servis-detay-kopyala" />
              </View>
            ) : null}
          </View>
          {svc.aciklama ? <Text style={s.aciklama} selectable>{svc.aciklama}</Text> : null}

          <Text style={s.bolum}>{tx('Durumu değiştir')}</Text>
          <View style={s.durumlar}>
            {DURUMLAR.map((d) => {
              const dc = statusColor(d);
              const secili = d === svc.durum;
              return (
                <TouchableOpacity
                  key={d}
                  testID={`servis-detay-durum-${d}`}
                  disabled={secili || !!mesgul}
                  onPress={() => yap(d, () => onStatus(svc.id, d))}
                  style={[s.durum, secili && { backgroundColor: dc.bg, borderColor: dc.text }]}
                >
                  {mesgul === d ? <ActivityIndicator size="small" color={dc.text} /> : (
                    <Text style={[s.durumYazi, secili && { color: dc.text }]}>{statusLabel(lang, d)}</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={s.bolum}>{tx('İşlem geçmişi')}</Text>
          <View style={s.notRow}>
            <TextInput
              style={s.not}
              value={not}
              onChangeText={setNot}
              placeholder={tx('Yapılan işlemi yazın')}
              placeholderTextColor={theme.colors.textMuted}
              multiline
              maxLength={2000}
              testID="servis-detay-not"
            />
            <TouchableOpacity
              style={[s.ekle, (!not.trim() || !!mesgul) && { opacity: 0.45 }]}
              disabled={!not.trim() || !!mesgul}
              onPress={notEkle}
              testID="servis-detay-not-ekle"
            >
              {mesgul === 'not' ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.ekleYazi}>{tx('Ekle')}</Text>}
            </TouchableOpacity>
          </View>
          {hata ? <Text style={s.hata}>{hata}</Text> : null}
          {gecmis.map((i, idx) => (
            <View key={i.id} style={s.olay}>
              <View style={s.olaySol}>
                <View style={s.olayIkon}><Ionicons name={ikon(i.tur)} size={12} color={theme.colors.primary} /></View>
                {idx < gecmis.length - 1 ? <View style={s.olayCizgi} /> : null}
              </View>
              <View style={s.olayGovde}>
                <Text style={s.olayMetin} selectable>{yaz(i.tur, i.metin)}</Text>
                <Text style={s.olayAlt}>{[an(i.tarih), i.kim].filter(Boolean).join(' · ')}</Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={s.alt}>
          <TouchableOpacity style={[s.altBtn, s.altIkincil]} onPress={() => onEdit(svc.id)} testID="servis-detay-duzenle">
            <Ionicons name="pencil-outline" size={16} color={theme.colors.primary} />
            <Text style={[s.altYazi, { color: theme.colors.primary }]}>{tx('Düzenle')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.altBtn, s.altAna]} onPress={() => onRemind(svc)} testID="servis-detay-haber">
            <Ionicons name="logo-whatsapp" size={16} color="#fff" />
            <Text style={[s.altYazi, { color: '#fff' }]}>{tx('Müşteriye yaz')}</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const s = themedStyles(() => StyleSheet.create({
  root: { flex: 1 },
  rootGenis: { flexDirection: 'row', justifyContent: 'flex-end' },
  rootDar: { justifyContent: 'flex-end' },
  perde: { backgroundColor: 'rgba(8,11,20,0.5)' },
  panel: { backgroundColor: theme.colors.surface, overflow: 'hidden', ...theme.shadow.lg },
  panelGenis: { width: 440, height: '100%', borderTopLeftRadius: 22, borderBottomLeftRadius: 22 },
  panelDar: { width: '100%', maxHeight: '92%', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  bas: { flexDirection: 'row', gap: 12, padding: 18, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  ust: { fontSize: 12, fontWeight: '700', color: theme.colors.textMuted },
  baslik: { fontSize: 19, fontWeight: '800', color: theme.colors.text, marginTop: 2 },
  rozet: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginTop: 8 },
  rozetYazi: { fontSize: 12, fontWeight: '800' },
  kapat: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  kaydir: { flexGrow: 0, flexShrink: 1 },
  govde: { padding: 18, paddingTop: 4 },
  bolum: { fontSize: 13, fontWeight: '800', color: theme.colors.text, marginTop: 16, marginBottom: 8 },
  kutu: { borderWidth: 1, borderColor: theme.colors.line, borderRadius: 14, paddingHorizontal: 14 },
  satir: { flexDirection: 'row', gap: 12, paddingVertical: 11 },
  satirCizgi: { borderTopWidth: 1, borderTopColor: theme.colors.line },
  ad: { width: 112, fontSize: 13, color: theme.colors.textMuted },
  deger: { flex: 1, fontSize: 13.5, fontWeight: '700', color: theme.colors.text, textAlign: 'right' },
  telRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingVertical: 10 },
  ara: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: theme.colors.primaryDark, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
  araYazi: { color: '#fff', fontSize: 12, fontWeight: '800' },
  aciklama: { fontSize: 13.5, lineHeight: 20, color: theme.colors.textSoft, marginTop: 12 },
  durumlar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  durum: { minHeight: 40, minWidth: 74, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.lineDark, alignItems: 'center', justifyContent: 'center' },
  durumYazi: { fontSize: 13, fontWeight: '700', color: theme.colors.textSoft },
  notRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end', marginBottom: 14 },
  not: { flex: 1, minHeight: 44, maxHeight: 120, borderWidth: 1, borderColor: theme.colors.lineDark, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14, color: theme.colors.text, backgroundColor: theme.colors.surfaceSoft },
  ekle: { height: 44, minWidth: 68, borderRadius: 12, backgroundColor: theme.colors.primaryDark, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  ekleYazi: { color: '#fff', fontSize: 13.5, fontWeight: '800' },
  hata: { color: theme.colors.red, fontSize: 13, marginBottom: 12 },
  olay: { flexDirection: 'row', gap: 11 },
  olaySol: { alignItems: 'center', width: 24 },
  olayIkon: { width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  olayCizgi: { flex: 1, width: 1, backgroundColor: theme.colors.line, marginVertical: 3 },
  olayGovde: { flex: 1, paddingBottom: 15, paddingTop: 3 },
  olayMetin: { fontSize: 13.5, lineHeight: 19, color: theme.colors.text, fontWeight: '600' },
  olayAlt: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  alt: { flexDirection: 'row', gap: 10, padding: 14, borderTopWidth: 1, borderTopColor: theme.colors.line },
  altBtn: { flex: 1, minHeight: 48, borderRadius: 13, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' },
  altIkincil: { backgroundColor: theme.colors.primarySoft },
  altAna: { backgroundColor: '#15803D' },
  altYazi: { fontSize: 14, fontWeight: '800' },
}));
