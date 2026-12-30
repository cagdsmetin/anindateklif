import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { tx } from '@/src/lib/metin';
import type { ServiceT } from '@/src/lib/api';
import { alpha, themedStyles } from '@/src/components/motion';
import { gorunumListesi, gunKalan, SERVIS_GORUNUMLERI, ServisGorunum } from '@/src/lib/servisDurum';

const balonBilgi = (g: ServisGorunum): { ad: string; icon: keyof typeof Ionicons.glyphMap; renk: string } => {
  switch (g) {
    case 'devam': return { ad: tx('Devam eden servis'), icon: 'construct', renk: theme.colors.modules.servis };
    case 'garantiVar': return { ad: tx('Garanti sürüyor'), icon: 'shield-checkmark', renk: '#16A34A' };
    case 'garantiYakin': return { ad: tx('Garanti bitiyor'), icon: 'time', renk: '#D97706' };
    case 'garantiBitti': return { ad: tx('Garanti bitti'), icon: 'shield-outline', renk: '#DC2626' };
    default: return { ad: tx('Teslim tutanağı'), icon: 'clipboard', renk: '#2563EB' };
  }
};

function satir(svc: ServiceT, g: ServisGorunum): string {
  const ad = svc.musFirma || svc.musYetkili || svc.baslik || '-';
  if (g === 'devam' || g === 'tutanak') return ad;
  const d = gunKalan(svc.garantiBitis) ?? 0;
  if (d === 0) return tx('{0} · bugün bitiyor', ad);
  return d > 0 ? tx('{0} · {1} gün kaldı', ad, d) : tx('{0} · {1} gün önce', ad, -d);
}

/** Durum balonları: her balonda sayı ve ilk iki kaydın kimin olduğu görünür. */
export default function ServisBalonlari({ services, secili, onSec }: {
  services: ServiceT[]; secili?: ServisGorunum | null; onSec: (g: ServisGorunum) => void;
}) {
  return (
    <View style={s.wrap}>
      {SERVIS_GORUNUMLERI.map((g) => {
        const { ad, icon, renk } = balonBilgi(g);
        const list = gorunumListesi(services, g);
        const on = secili === g;
        return (
          <TouchableOpacity
            key={g}
            activeOpacity={0.85}
            onPress={() => onSec(g)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${ad}: ${list.length}`}
            testID={`svc-balon-${g}`}
            style={[s.balon, { borderColor: on ? renk : alpha(renk, 0.3) }, on && { backgroundColor: alpha(renk, 0.1) }]}
          >
            <View style={s.ust}>
              <View style={[s.ikon, { backgroundColor: alpha(renk, 0.14) }]}>
                <Ionicons name={icon} size={16} color={renk} />
              </View>
              <Text style={[s.sayi, { color: renk }]} testID={`svc-balon-sayi-${g}`}>{list.length}</Text>
            </View>
            <Text style={s.ad} numberOfLines={2}>{ad}</Text>
            {list.slice(0, 2).map((x) => (
              <Text key={x.id} style={s.kayit} numberOfLines={2}>{satir(x, g)}</Text>
            ))}
            {list.length > 2 ? <Text style={s.kayit}>{tx('+{0} kayıt daha', list.length - 2)}</Text> : null}
            {list.length === 0 ? <Text style={s.kayit}>{tx('Kayıt yok')}</Text> : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const s = themedStyles(() => StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  balon: { flexGrow: 1, flexBasis: 130, minWidth: 0, backgroundColor: theme.colors.surface, borderRadius: 24, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12, ...theme.shadow.sm },
  ust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ikon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  sayi: { fontSize: 24, fontWeight: '900' },
  ad: { fontSize: 12.5, fontWeight: '900', color: theme.colors.text, marginTop: 6, marginBottom: 2 },
  kayit: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2 },
}));
