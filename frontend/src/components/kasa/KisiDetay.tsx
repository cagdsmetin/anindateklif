import React, { useState } from 'react';
import { Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { theme } from '@/src/lib/theme';
import type { CompanyT } from '@/src/lib/api';
import { fill, statusLabel, useLanguage } from '@/src/lib/i18n';
import { SheetModal, themedStyles } from '@/src/components/motion';
import { shareReceiptPdf } from '@/src/lib/receipt';
import type { Hareket, Kisi } from '@/src/lib/kasa/cari';
import type { Islem } from '@/src/lib/kasa/komut';
import { ISLEMLER, islemRenk, para, SilDugme, trGun } from './ortak';

// Kişinin hesabı: bakiye, tek dokunuşla yeni hareket, hatırlatma ve geçmiş.
export default function KisiDetay({ kisi, firma, kisitli, onKapat, onIslem, onSil, onHatirlat, mesaj }: {
  kisi: Kisi; firma: CompanyT; kisitli: boolean; onKapat: () => void; onIslem: (i: Islem) => void;
  onSil: (h: Hareket) => Promise<void>; onHatirlat: (k: Kisi) => void; mesaj: (m: string) => void;
}) {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [adet, setAdet] = useState(50);
  const git = (yol: any) => { onKapat(); router.push(yol); };
  const borclu = kisi.bakiyeler.some((b) => b.tutar > 0);
  const Dugme = ({ ikon, ad, onPress, testID }: { ikon: keyof typeof Ionicons.glyphMap; ad: string; onPress: () => void; testID?: string }) => (
    <TouchableOpacity style={s.ikincil} onPress={onPress} accessibilityRole="button" testID={testID}>
      <Ionicons name={ikon} size={16} color={theme.colors.primary} /><Text style={s.ikincilYazi}>{ad}</Text>
    </TouchableOpacity>
  );
  return (
    <SheetModal visible onClose={onKapat} title={kisi.ad} subtitle={kisi.telefon || undefined} scroll maxHeightPct={0.92} accent={theme.colors.modules.tahsilat} testID="kisi">
      <View testID="kisi-bakiye">
        {kisi.bakiyeler.length ? kisi.bakiyeler.map((b) => (
          <Text key={b.paraBirimi} style={[s.bakiye, { color: b.tutar > 0 ? theme.colors.greenText : theme.colors.redText }]}>{para(b.tutar, b.paraBirimi)} <Text style={s.bakiyeAlt}>{b.tutar > 0 ? t('kc.sanaBorclu') : t('kc.senBorclu')}</Text></Text>
        )) : <Text style={s.bakiye}>₺0 <Text style={s.bakiyeAlt}>{t('kc.kapali')}</Text></Text>}
        {kisi.geciken.map((b) => <Text key={b.paraBirimi} style={s.gec}>{fill(t('kc.gecikti'), { t: para(b.tutar, b.paraBirimi) })}</Text>)}
      </View>
      <View style={s.dortlu}>
        {ISLEMLER.filter((x) => !kisitli || x.key === 'aldim' || x.key === 'alacak').map((x) => {
          const r = islemRenk(x.key);
          return <TouchableOpacity key={x.key} style={[s.islem, { backgroundColor: r.zemin }]} onPress={() => onIslem(x.key)} accessibilityRole="button" testID={`kisi-${x.key}`}><Text style={[s.islemYazi, { color: r.yazi }]}>{t(`kc.${x.key}`)}</Text></TouchableOpacity>;
        })}
      </View>
      <View style={s.ikinciller}>
        {borclu ? <Dugme ikon="logo-whatsapp" ad={t('kc.hatirlat')} onPress={() => onHatirlat(kisi)} testID="kisi-hatirlat" /> : null}
        {kisi.telefon ? <Dugme ikon="call-outline" ad={t('kc.ara')} onPress={() => { Linking.openURL(`tel:${kisi.telefon.replace(/\s+/g, '')}`).catch(() => mesaj(t('kc.telYok'))); }} /> : null}
        {kisi.hareketler.some((h) => h.defter === 'tahsilat') ? <Dugme ikon="document-text-outline" ad={t('kc.tamEkstre')} onPress={() => git({ pathname: '/customer-ledger', params: { customerId: kisi.customerId, musteriAdi: kisi.hareketler.find((h) => h.tahsilat)?.tahsilat?.musteriAdi || kisi.ad, musteriTelefon: kisi.telefon } })} /> : null}
        {kisi.tedarikciId && !kisitli ? <Dugme ikon="cube-outline" ad={t('kc.tedSayfa')} onPress={() => git({ pathname: '/tedarikci-cari', params: { tedarikciId: kisi.tedarikciId } })} /> : null}
      </View>
      {kisi.hareketler.slice(0, adet).map((h) => {
        const r = islemRenk(h.islem);
        return (
          <View key={h.id} style={s.satir} testID={`hareket-${h.id}`}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.ad} numberOfLines={2}>{t(`kc.${h.islem}`)}{h.notlar ? ` · ${h.notlar}` : ''}</Text>
              <Text style={s.alt}>{trGun(h.tarih)}{h.vade ? ` · ${fill(t('kc.vadeli'), { d: trGun(h.vade) })}` : ''}{(h.islem === 'aldim' || h.islem === 'verdim') && h.yontem ? ` · ${statusLabel(lang, h.yontem)}` : ''}{h.otomatik ? ` · ${t('kc.teklifOto')}` : ''}</Text>
            </View>
            <Text style={[s.tutar, { color: r.yazi }]}>{para(h.tutar, h.paraBirimi)}</Text>
            {h.islem === 'aldim' && h.tahsilat ? (
              <TouchableOpacity style={s.ikon} accessibilityRole="button" accessibilityLabel={t('kc.makbuz')} onPress={() => shareReceiptPdf(firma, h.tahsilat!).then(() => { if (Platform.OS === 'web') mesaj(t('receipt.downloaded')); }).catch((e) => mesaj(t('receipt.err') + (e?.message || '')))}>
                <Ionicons name="receipt-outline" size={17} color={theme.colors.textMuted} />
              </TouchableOpacity>
            ) : null}
            {!kisitli ? <SilDugme onSil={() => onSil(h)} testID={`hareket-sil-${h.id}`} /> : null}
          </View>
        );
      })}
      {kisi.hareketler.length > adet ? <TouchableOpacity style={s.ikincil} onPress={() => setAdet(adet + 100)} accessibilityRole="button" testID="kisi-daha"><Text style={s.ikincilYazi}>{t('kc.dahaFazla')}</Text></TouchableOpacity> : null}
    </SheetModal>
  );
}

const s = themedStyles(() => StyleSheet.create({
  bakiye: { fontSize: 25, fontWeight: '800', color: theme.colors.text },
  bakiyeAlt: { fontSize: 14, fontWeight: '600', color: theme.colors.textMuted },
  gec: { fontSize: 13, fontWeight: '700', color: theme.colors.goldText, marginTop: 4 },
  dortlu: { flexDirection: 'row', gap: 6, marginTop: 14 },
  islem: { flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  islemYazi: { fontSize: 14, fontWeight: '800' },
  ikinciller: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10, marginBottom: 12 },
  ikincil: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: theme.colors.line },
  ikincilYazi: { fontSize: 13, fontWeight: '700', color: theme.colors.primary },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, borderTopWidth: 1, borderTopColor: theme.colors.line },
  ad: { fontSize: 14, fontWeight: '700', color: theme.colors.text },
  alt: { fontSize: 12, color: theme.colors.textMuted, marginTop: 2 },
  tutar: { fontSize: 14.5, fontWeight: '800' },
  ikon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
}));
