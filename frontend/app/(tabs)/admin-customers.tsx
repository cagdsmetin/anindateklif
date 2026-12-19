import React from 'react';
import { Redirect } from 'expo-router';

// Eski adres: ekran Yönetim Paneli'ne taşındı.
export default function EskiAdres() {
  return <Redirect href={'/(tabs)/yonetim?b=firmalar' as any} />;
}
