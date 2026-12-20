import React, { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme, statusColor } from '@/src/lib/theme';
import { useLanguage, statusLabel } from '@/src/lib/i18n';
import { themedStyles } from '@/src/components/motion';
import type { QuoteT } from '@/src/lib/api';

// Teklif panosu: her durum bir sütun; başlıkta adet ve toplam tutar.
// Bilgisayarda kart sürüklenerek, telefonda karttaki "Taşı" ile durum değişir.
// Onay/ret uyarıları ve yetki kontrolü çağıran ekrandadır (onTasi).
const ILK = 30;

export type PanoSutun = { durum: string; liste: QuoteT[]; toplam: string; ek: string };

export default function TeklifPanosu({ sutunlar, kazanma, onAc, onMenu, onTasi, tutar }: {
  sutunlar: PanoSutun[];
  /** Sonuçlanan tekliflerin yüzde kaçı onaylandı; sonuçlanan yoksa null. */
  kazanma: number | null;
  onAc: (id: string) => void;
  onMenu: (id: string) => void;
  onTasi: (id: string, durum: string) => void;
  tutar: (q: QuoteT) => string;
}) {
  const { t, lang } = useLanguage();
  const { width } = useWindowDimensions();
  const [acik, setAcik] = useState<Record<string, number>>({});
  const [ustunde, setUstunde] = useState<string | null>(null);
  const toplamAdet = sutunlar.reduce((a, x) => a + x.liste.length, 0);
  const [yer, setYer] = useState(0);
  // Dördü sığıyorsa yan yana doldurur; sığmıyorsa yana kaydırılır.
  const en = yer >= 900 ? (yer - 36) / 4 : Math.min(270, width * 0.8);
  return (
    <View onLayout={(e) => setYer(e.nativeEvent.layout.width)}>
      <View style={s.huni}>
        <View style={s.cubuk}>
          {sutunlar.map((x) => (x.liste.length ? (
            <View key={x.durum} style={{ flex: x.liste.length / (toplamAdet || 1), backgroundColor: statusColor(x.durum).text }} />
          ) : null))}
        </View>
        <Text style={s.huniYazi}>{kazanma == null ? t('history.p04') : t('history.p03').replace('{n}', String(kazanma))}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={Platform.OS === 'web'} contentContainerStyle={s.sira} nestedScrollEnabled>
        {sutunlar.map((x) => {
          const c = statusColor(x.durum), n = acik[x.durum] || ILK;
          return (
            <Birakma key={x.durum} durum={x.durum} onTasi={onTasi} onUst={setUstunde}
              style={[s.sutun, { width: en, borderTopColor: c.text }, ustunde === x.durum && { backgroundColor: c.bg }]}>
              <View style={s.bas} testID={`pano-sutun-${x.durum}`}>
                <View style={s.basUst}>
                  <Text style={s.basAd} numberOfLines={1}>{statusLabel(lang, x.durum)}</Text>
                  <View style={[s.adet, { backgroundColor: c.bg }]}><Text style={[s.adetYazi, { color: c.text }]}>{x.liste.length}</Text></View>
                </View>
                <Text style={s.toplam} numberOfLines={1} adjustsFontSizeToFit>{x.toplam}</Text>
                {x.ek ? <Text style={s.ek} numberOfLines={1}>{x.ek}</Text> : null}
              </View>
              {x.liste.length === 0 ? <Text style={s.bos}>{t('history.p05')}</Text> : null}
              {x.liste.slice(0, n).map((q) => (
                <Kart key={q.id} id={q.id}>
                  <TouchableOpacity onPress={() => onAc(q.id)} style={{ flex: 1, minWidth: 0 }} testID={`pano-kart-${q.id}`} accessibilityRole="button">
                    <Text style={s.firma} numberOfLines={1}>{q.musFirma || q.musYetkili || '—'}</Text>
                    {q.projeAdi ? <Text style={s.proje} numberOfLines={1}>{q.projeAdi}</Text> : null}
                    <Text style={s.tutar} numberOfLines={1}>{tutar(q)}</Text>
                    <Text style={s.alt} numberOfLines={1}>{q.teklifNo} · {(q.tarih || '').split('-').reverse().join('.')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => onMenu(q.id)} style={s.tasi} testID={`pano-tasi-${q.id}`} accessibilityRole="button" accessibilityLabel={t('history.s027')}>
                    <Ionicons name="swap-horizontal" size={16} color={theme.colors.textMuted} />
                  </TouchableOpacity>
                </Kart>
              ))}
              {x.liste.length > n ? (
                <TouchableOpacity style={s.daha} onPress={() => setAcik((a) => ({ ...a, [x.durum]: n + ILK }))}>
                  <Text style={s.dahaYazi}>{t('history.p06').replace('{n}', String(x.liste.length - n))}</Text>
                </TouchableOpacity>
              ) : null}
            </Birakma>
          );
        })}
      </ScrollView>
    </View>
  );
}

// react-native-web sürükleme olaylarını geçirmediği için DOM düğümüne doğrudan bağlanır.
const TUR = 'text/x-teklif';
function Kart({ id, children }: { id: string; children: React.ReactNode }) {
  const ref = useRef<View>(null);
  useEffect(() => {
    const el = ref.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !el?.addEventListener) return;
    el.draggable = true; el.style.cursor = 'grab';
    const f = (e: DragEvent) => { e.dataTransfer?.setData(TUR, id); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; };
    el.addEventListener('dragstart', f);
    return () => el.removeEventListener('dragstart', f);
  }, [id]);
  return <View ref={ref} style={s.kart}>{children}</View>;
}
function Birakma({ durum, onTasi, onUst, style, children }: { durum: string; onTasi: (id: string, d: string) => void; onUst: (d: string | null) => void; style: any; children: React.ReactNode }) {
  const ref = useRef<View>(null);
  const son = useRef({ onTasi, onUst });
  useEffect(() => { son.current = { onTasi, onUst }; });
  useEffect(() => {
    const el = ref.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !el?.addEventListener) return;
    const uzeri = (e: DragEvent) => { if (!e.dataTransfer?.types.includes(TUR)) return; e.preventDefault(); son.current.onUst(durum); };
    const cik = (e: DragEvent) => { if (!el.contains(e.relatedTarget as Node | null)) son.current.onUst(null); };
    const birak = (e: DragEvent) => { const id = e.dataTransfer?.getData(TUR); if (!id) return; e.preventDefault(); son.current.onUst(null); son.current.onTasi(id, durum); };
    el.addEventListener('dragover', uzeri); el.addEventListener('dragleave', cik); el.addEventListener('drop', birak);
    return () => { el.removeEventListener('dragover', uzeri); el.removeEventListener('dragleave', cik); el.removeEventListener('drop', birak); };
  }, [durum]);
  return <View ref={ref} style={style}>{children}</View>;
}

const s = themedStyles(() => StyleSheet.create({
  huni: { gap: 6, marginBottom: 12 },
  cubuk: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2, backgroundColor: theme.colors.surfaceSoft },
  huniYazi: { fontSize: 12, color: theme.colors.textMuted, fontWeight: '700' },
  sira: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingBottom: 12 },
  sutun: { backgroundColor: theme.colors.surfaceSoft, borderRadius: 16, borderTopWidth: 4, padding: 10, gap: 8 },
  bas: { gap: 2, paddingHorizontal: 4, paddingBottom: 4 },
  basUst: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  basAd: { flexShrink: 1, fontSize: 13, fontWeight: '800', color: theme.colors.text },
  adet: { minWidth: 26, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, alignItems: 'center' },
  adetYazi: { fontSize: 12, fontWeight: '900' },
  toplam: { fontSize: 18, fontWeight: '900', color: theme.colors.text },
  ek: { fontSize: 11, color: theme.colors.textMuted },
  bos: { fontSize: 12, color: theme.colors.textMuted, textAlign: 'center', paddingVertical: 18 },
  kart: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, backgroundColor: theme.colors.surface, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.line, padding: 11 },
  firma: { fontSize: 13.5, fontWeight: '800', color: theme.colors.text },
  proje: { fontSize: 12, color: theme.colors.textMuted, marginTop: 1 },
  tutar: { fontSize: 14, fontWeight: '900', color: theme.colors.text, marginTop: 5 },
  alt: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2 },
  tasi: { width: 44, height: 44, marginRight: -6, marginTop: -6, alignItems: 'center', justifyContent: 'center' },
  daha: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  dahaYazi: { fontSize: 12.5, fontWeight: '800', color: theme.colors.primary },
}));
