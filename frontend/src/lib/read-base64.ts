import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

/** DocumentPicker ile seçilen dosyayı base64 olarak okur. Web'de expo-file-system
 *  çalışmadığı için tarayıcının File nesnesi (ya da data/blob adresi) kullanılır. */
export async function pickedFileBase64(asset: { uri: string; file?: Blob }): Promise<string> {
  if (Platform.OS !== 'web') {
    return FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
  }
  const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
