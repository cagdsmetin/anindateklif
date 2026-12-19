import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/src/lib/theme';
import { useAppTheme } from '@/src/lib/theme-context';
import { themedStyles } from '@/src/components/motion';
import { para, Rapor } from '@/src/lib/reklam';

// Günlük harcama. Güne dokununca / üzerine gelince tutar üst satırda yazılır.
const YUK = 120;
const gunAdi = (t: string) => new Date(`${t}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

export default function HarcamaGrafik({ gunler, paraBirimi }: { gunler: Rapor['gunler']; paraBirimi: string }) {
  const { mode } = useAppTheme();
  const renk = mode === 'dark' ? { meta: '#338ced', google: '#e76624' } : { meta: '#257de0', google: '#f47230' };
  const [sec, setSec] = useState<number | null>(null);
  const enCok = Math.max(...gunler.map((g) => g.meta + g.google), 0);
  if (!gunler.length || enCok <= 0) return null;
  const g = sec === null ? null : gunler[sec];
  const iki = gunler.some((x) => x.meta > 0) && gunler.some((x) => x.google > 0);
  const bosluk = gunler.length > 31 ? 1 : gunler.length > 10 ? 2 : 8;

  return (
    <View style={s.kart} testID="reklam-grafik">
      <View style={s.ust}>
        <Text style={s.baslik}>{g ? gunAdi(g.tarih) : 'Günlük harcama'}</Text>
        <Text style={s.deger}>{g ? para(g.meta + g.google, paraBirimi) : `En çok ${para(enCok, paraBirimi)}`}</Text>
      </View>
      {iki ? (
        <View style={s.gosterge}>
          {(['meta', 'google'] as const).map((p) => (
            <View key={p} style={s.gostergeSatir}>
              <View style={[s.nokta, { backgroundColor: renk[p] }]} />
              <Text style={s.kucuk}>{p === 'meta' ? 'Facebook ve Instagram' : 'Google'}{g ? `: ${para(g[p], paraBirimi)}` : ''}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={[s.alan, { gap: bosluk }]}>
        {gunler.map((x, i) => {
          const top = x.meta + x.google;
          return (
            <Pressable key={x.tarih} style={s.sutun} onPress={() => setSec(sec === i ? null : i)} onHoverIn={() => setSec(i)} onHoverOut={() => setSec(null)}
              accessibilityLabel={`${gunAdi(x.tarih)}: ${para(top, paraBirimi)}`}>
              <View style={[s.cubuk, { opacity: sec === null || sec === i ? 1 : 0.4 }]}>
                {x.google > 0 ? <View style={{ height: Math.max(2, (x.google / enCok) * YUK), backgroundColor: renk.google, marginBottom: x.meta > 0 ? 2 : 0 }} /> : null}
                {x.meta > 0 ? <View style={{ height: Math.max(2, (x.meta / enCok) * YUK), backgroundColor: renk.meta }} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={s.ust}>
        <Text style={s.kucuk}>{gunAdi(gunler[0].tarih)}</Text>
        <Text style={s.kucuk}>{gunAdi(gunler[gunler.length - 1].tarih)}</Text>
      </View>
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  kart: { backgroundColor: theme.colors.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.line, padding: 16, gap: 10 },
  ust: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  baslik: { fontSize: 15, fontWeight: '800', color: theme.colors.text },
  deger: { fontSize: 14, fontWeight: '700', color: theme.colors.textSoft, fontVariant: ['tabular-nums'] },
  gosterge: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  gostergeSatir: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nokta: { width: 10, height: 10, borderRadius: 3 },
  kucuk: { fontSize: 12.5, color: theme.colors.textMuted },
  alan: { height: YUK + 4, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  sutun: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  cubuk: { width: '100%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4, overflow: 'hidden' },
}));
