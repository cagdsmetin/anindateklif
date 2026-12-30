import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { api, AdminOdemeT } from '@/src/lib/api';
import { Bos, Cip, Dugme, Durum, Kart, PLAN_ADI, Rozet, Ton, Uyari, para, tarih, u } from './ui';
import { useYukle } from './useYukle';
import Havale from './Havale';

const DURUM: Record<string, [string, Ton]> = { paid: ['Ödendi', 'yesil'], failed: ['Başarısız', 'kirmizi'], pending: ['Tamamlanmadı', 'gri'],
  havale_bekliyor: ['Havale bekliyor', 'sari'], havale_isleniyor: ['Havale bekliyor', 'sari'], reddedildi: ['Reddedildi', 'kirmizi'], iptal: ['İptal edildi', 'gri'], refunded: ['İade edildi', 'gri'],
};

export function OdemeSatiri({ o, onPress }: { o: AdminOdemeT; onPress?: () => void }) {
  const [ad, ton] = DURUM[o.durum || ''] || [o.durum || '–', 'gri' as Ton];
  return (
    <TouchableOpacity style={u.satir} onPress={onPress} disabled={!onPress}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {o.firma ? <Text style={u.ad} numberOfLines={1}>{o.firma}</Text> : null}
        <Text style={u.alt}>{PLAN_ADI[o.plan || ''] || o.plan || 'Plan yok'}{o.otomatik ? ', otomatik yenilenen' : ''}{o.havaleKodu ? `, havale ${o.havaleKodu}` : ''}, {tarih(o.tarih, true)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 5 }}>
        <Text style={u.ad}>{para(o.tutar, o.para)}</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {o.tur !== 'gercek' ? <Rozet ad={o.tur === 'test' ? 'Test' : 'Türü belirsiz'} ton="sari" /> : null}
          <Rozet ad={ad} ton={ton} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function Odemeler({ firmaAc }: { firmaAc: (id: string) => void }) {
  const { veri, hata, yukleniyor, yenile } = useYukle(api.adminPayments);
  const [f, setF] = useState('');
  if (!veri) return <Durum yukleniyor={yukleniyor} hata={hata} tekrar={yenile} />;
  const liste = veri.odemeler.filter((o) => !f || o.durum === f);
  return (
    <View style={{ gap: 12 }}>
      <Havale firmaAc={firmaAc} degisti={yenile} />
      {veri.testModu ? <Uyari ton="sari" metin="iyzico test modunda. Aşağıdaki ödemeler gerçek para değil." /> : null}
      <View style={u.grup}>
        {[['', 'Tümü'], ['paid', 'Ödendi'], ['failed', 'Başarısız'], ['pending', 'Tamamlanmadı']].map(([k, ad]) => (
          <Cip key={k} ad={`${ad} ${veri.odemeler.filter((o) => !k || o.durum === k).length}`} secili={f === k} onPress={() => setF(k)} />
        ))}
        <Dugme ad="Yenile" ikon="refresh" tur="ikincil" onPress={yenile} />
      </View>
      <Kart baslik="Bütün ödemeler" ikon="card-outline">
        {!liste.length ? <Bos metin="Ödeme kaydı yok." /> : liste.map((o, i) => <OdemeSatiri key={i} o={o} onPress={o.user_id && o.firma !== 'Silinmiş hesap' ? () => firmaAc(o.user_id!) : undefined} />)}
      </Kart>
      <Text style={u.alt}>Otomatik yenilenen aboneliklerin ilk ödemesi burada görünür. Sonraki dönem çekimleri iyzico panelindedir. Kart iadesi de iyzico panelinden yapılır.</Text>
    </View>
  );
}
