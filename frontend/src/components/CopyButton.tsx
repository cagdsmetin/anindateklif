import React, { useState } from 'react';
import { Platform, Share, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/src/lib/theme';
import { themedStyles } from '@/src/components/motion';
import { tx } from '@/src/lib/metin';

// Tek dokunuşla kopyala. Telefonda pano modülü yok: sistemin paylaşım
// penceresi açılır (içinde "Kopyala" var).
export default function CopyButton({ text, testID }: { text: string; testID?: string }) {
  const [state, setState] = useState<'' | 'ok' | 'fail'>('');
  const web = Platform.OS === 'web';

  const press = async () => {
    try {
      if (web) await navigator.clipboard.writeText(text);
      else await Share.share({ message: text });
      if (web) setState('ok');
    } catch {
      setState('fail');
    }
    setTimeout(() => setState(''), 2000);
  };

  return (
    <TouchableOpacity style={s.btn} onPress={press} testID={testID} accessibilityLabel={tx('Kopyala: {0}', text)}>
      <Ionicons
        name={state === 'ok' ? 'checkmark' : web ? 'copy-outline' : 'share-outline'}
        size={14}
        color={theme.colors.primary}
      />
      <Text style={s.text}>
        {state === 'ok' ? tx('Kopyalandı') : state === 'fail' ? tx('Elle seçin') : web ? tx('Kopyala') : tx('Paylaş')}
      </Text>
    </TouchableOpacity>
  );
}

const s = themedStyles(() => StyleSheet.create({
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: theme.colors.primary,
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
  },
  text: { color: theme.colors.primary, fontSize: 12, fontWeight: '800' },
}));
