// 3B Tasarım ekinin kaleme iliştirdiği model. Üretildiği yer: public/tasarim3d
// (üç boyutlu sayfa). Görseller JPEG dataURL, çizimler SVG metnidir.
export type Tasarim3dModeli = {
  kind: '3d';
  spec: Record<string, unknown>;
  satirlar: [string, string][];
  svg: { plan: string; on: string; yan: string; duvar?: string };
  gorsel: string;
  /** Müşterinin fotoğrafına yerleştirilmiş görüntü (alındıysa). */
  render?: string | null;
  /** Farklı açılardan çekilmiş görseller (JPEG dataURL), teklif PDF'ine eklenir. */
  acilar?: { ad: string; src: string }[];
  uyarilar?: string[];
};

/** Yalnız gömülü JPEG kabul edilir; başka her şey PDF'e hiç girmez. */
export const guvenliJpeg = (s: unknown): string | null =>
  typeof s === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s) ? s : null;

/** SVG, PDF'e <img> olarak konur: resim bağlamında betik çalışmaz. */
export const svgResim = (s: unknown): string | null =>
  typeof s === 'string' && s.startsWith('<svg') ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}` : null;
