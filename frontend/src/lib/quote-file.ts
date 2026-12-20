import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as XLSX from 'xlsx';
import { tx } from '@/src/lib/metin';

// Asistana eklenen Excel / Word / metin dosyasını düz metne çevirir. Dosya
// sunucuya gönderilmez, yalnız içindeki yazı gider.

/** Sunucudaki sınırla aynı. Aşılırsa kesilmez, kullanıcıya söylenir. */
export const QUOTE_FILE_MAX_CHARS = 20000;

/** word/document.xml -> satırlar; tablo hücreleri sekmeyle ayrılır. */
export function docxXmlToText(xml: string): string {
  return xml
    // Hücre içindeki paragraf sonu yeni satır açmasın.
    .replace(/<w:tc>[\s\S]*?<\/w:tc>/g, (tc) => tc.replace(/<\/w:p>/g, ' ') + '\t')
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<w:br\/>|<\/w:p>|<\/w:tr>/g, '\n')
    // Yalnız metin düğümleri kalır (alan kodları, silinen metin vb. atılır).
    .replace(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<[^>]+>|[^<\t\n]+/g, (_m, text) => text ?? '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .split('\n').map((l) => l.replace(/[ \t]+$/g, '')).filter((l) => l.trim()).join('\n');
}

// raw: sayılar biçimsiz gelir (1250.5), ABD binlik ayracıyla karışmaz.
export function workbookToText(wb: XLSX.WorkBook): string {
  return wb.SheetNames.map((name) => {
    const rows = XLSX.utils.sheet_to_json<any[]>(wb.Sheets[name], { header: 1, raw: true, defval: '' });
    const lines = rows
      .map((r) => r.map((c) => String(c ?? '').replace(/\s+/g, ' ').trim()).join('\t').replace(/\t+$/, ''))
      .filter((l) => l.trim());
    if (!lines.length) return '';
    return (wb.SheetNames.length > 1 ? `[Sayfa: ${name}]\n` : '') + lines.join('\n');
  }).filter(Boolean).join('\n');
}

/** Dosya seçer; iptal edilirse null. Okunamayan dosyada Error fırlatır. */
export async function pickQuoteFile(): Promise<{ name: string; text: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const name = asset.name || 'dosya';
  const ext = name.toLowerCase().split('.').pop() || '';
  const webFile: any = Platform.OS === 'web' ? (asset as any).file : null;
  if (!['xlsx', 'xls', 'docx', 'csv', 'txt'].includes(ext)) throw new Error(tx('Excel, Word (.docx), CSV veya metin dosyası seçin'));
  let text: string;
  if (ext === 'csv' || ext === 'txt') {
    text = webFile ? await webFile.text() : await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.UTF8 });
  } else {
    const data = webFile
      ? new Uint8Array(await webFile.arrayBuffer())
      : await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
    const type = webFile ? 'array' : 'base64';
    if (ext === 'docx') {
      const zip = XLSX.CFB.read(data as any, { type: type === 'array' ? 'buffer' : 'base64' });
      const doc = XLSX.CFB.find(zip, '/word/document.xml');
      if (!doc?.content) throw new Error(tx('Word dosyası okunamadı'));
      text = docxXmlToText(new TextDecoder('utf-8').decode(new Uint8Array(doc.content as any)));
    } else {
      text = workbookToText(XLSX.read(data, { type }));
    }
  }
  text = text.trim();
  if (!text) throw new Error(tx('Dosyada yazı bulunamadı'));
  if (text.length > QUOTE_FILE_MAX_CHARS) throw new Error(tx('Dosya çok uzun, listeyi parçalara bölün'));
  return { name, text };
}
