import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

// Tahsilat artık Kasa ekranının "Alacak – Verecek" bölümü. Eski bağlantılar
// (bildirimler, panel, yer imleri) bozulmasın diye adres yönlendirilir.
export default function TahsilatYonlendir() {
  const { yontem } = useLocalSearchParams<{ yontem?: string }>();
  return <Redirect href={{ pathname: '/(tabs)/kasa', params: yontem ? { bolum: 'kasa', yontem } : { bolum: 'cari' } } as any} />;
}
