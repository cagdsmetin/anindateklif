import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { api } from '@/src/lib/api';
import { Bos, Cip, Durum, Ikon, Kart, tarih, u } from './ui';
import { useYukle } from './useYukle';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';

const TUR: Record<string, [string, Ikon]> = {
  abonelik: ['Abonelik', 'ribbon-outline'], hesap: ['Hesap', 'lock-closed-outline'], modul: ['Modül', 'cube-outline'], destek: ['Destek girişi', 'log-in-outline'],
  kod: ['Kod', 'gift-outline'], duyuru: ['Duyuru', 'megaphone-outline'], not: ['Not', 'document-text-outline'], sistem: ['Sistem', 'server-outline'],
};

export default function Kayitlar({ firmaAc }: { firmaAc: (id: string) => void }) {
  const { veri, hata, yukleniyor, yenile } = useYukle(api.adminAudit);
  const [f, setF] = useState('');
  if (!veri) return <Durum yukleniyor={yukleniyor} hata={hata} tekrar={yenile} />;
  const liste = veri.filter((x) => !f || x.action === f);
  return (
    <View style={{ gap: 12 }}>
      <View style={u.grup}>
        <Cip ad="Tümü" secili={!f} onPress={() => setF('')} />
        {Object.entries(TUR).map(([k, [ad]]) => <Cip key={k} ad={ad} secili={f === k} onPress={() => setF(k)} />)}
      </View>
      <Kart baslik="Panelden yapılan son 200 işlem" ikon="list-outline">
        {!liste.length ? <Bos metin="Kayıt yok." /> : liste.map((x) => (
          <TouchableOpacity key={x.id} style={u.satir} disabled={!x.target_user_id} onPress={() => firmaAc(x.target_user_id!)}>
            <Ionicons name={TUR[x.action]?.[1] || 'ellipse-outline'} size={17} color={theme.colors.textSoft} />
            <View style={{ flex: 1 }}><Text style={u.ad}>{x.summary}</Text><Text style={u.alt}>{x.admin_email}, {tarih(x.at, true)}</Text></View>
          </TouchableOpacity>
        ))}
      </Kart>
    </View>
  );
}
