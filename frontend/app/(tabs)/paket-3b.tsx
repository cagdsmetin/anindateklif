import React from 'react';
import { Platform } from 'react-native';
import { Redirect } from 'expo-router';

// Eski adres (site ve e-posta bağlantıları): satın alma tek ekranda, Modüller'de.
export default function Paket3b() {
  return <Redirect href={(Platform.OS === 'web' ? '/(tabs)/moduller?ek=tasarim3d' : '/(tabs)') as any} />;
}
