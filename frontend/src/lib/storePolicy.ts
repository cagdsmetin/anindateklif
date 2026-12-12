import { Platform } from 'react-native';

// App Store kuralları (3.1.1 / 3.1.3(b)): iOS uygulaması yalnızca mevcut
// hesaplarla giriş yapılan bir "çok platformlu hizmet" istemcisidir.
// iOS'ta yeni firma/işletme kaydı, abonelik ekranı, fiyatlar, hediye kodu
// ve uygulama dışı ödemeye giden hiçbir yol gösterilmez. Android ve web
// bu bayraktan etkilenmez.
export const IOS_STORE_MODE = Platform.OS === 'ios';
