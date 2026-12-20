import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { Modul, yerelTanima } from './tanima-yerel';

// Konuşmayı yazıya çeviren tek kapı. Web'de tarayıcının kendi tanıması,
// telefonda iOS/Android'in tanıması (1.2.0 ve sonrası) kullanılır. Daha eski
// mağaza sürümlerinde modül yoktur: Tanima null olur, ekranlar klavye
// mikrofonuna yönlendirir. Arayüz tarayıcıdakiyle aynıdır.

const bul = (): any => {
  if (Platform.OS === 'web') return typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null : null;
  const modul = requireOptionalNativeModule<Modul>('ExpoSpeechRecognition');
  return modul ? yerelTanima(modul) : null;
};

export const Tanima: any = bul();
export const sesVar = !!Tanima;

const izinYok = Platform.OS === 'web' ? 'Mikrofon izni kapalı. Tarayıcı ayarından açıp tekrar deneyin.' : 'Mikrofon izni kapalı. Telefon ayarlarından Anında Teklif için açın.';
export const SES_HATA: Record<string, string> = {
  'not-allowed': izinYok,
  'service-not-allowed': Platform.OS === 'web' ? izinYok : 'Telefonunuzun ses tanıması kapalı. Ayarlardan açın ya da yazarak deneyin.',
  'no-speech': 'Ses duyamadım, tekrar basıp konuşun.',
  'speech-timeout': 'Ses duyamadım, tekrar basıp konuşun.',
  'audio-capture': 'Mikrofon bulunamadı.',
  'language-not-supported': 'Telefonunuzda Türkçe ses tanıma yok.',
  busy: 'Mikrofon meşgul, birazdan tekrar deneyin.',
  interrupted: 'Dinleme yarıda kesildi, tekrar basıp konuşun.',
  network: 'Ses tanıma için internet gerekiyor.',
};
