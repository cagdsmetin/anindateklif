import type { Ref } from 'react';

export type SahneVideoRef = { sar: (sn: number) => void };
export type SahneVideoProps = { ref?: Ref<SahneVideoRef>; onZaman: (sn: number) => void; etiket: string };

export const SAHNE_MP4 = '/gorsel/3b-giris.mp4?v=2';
export const SAHNE_POSTER = '/gorsel/3b-giris.jpg?v=2';
// Sahnenin kenarları sayfanın lacivertinde erisin, kutu gibi durmasın.
export const SAHNE_MASKE = 'radial-gradient(ellipse 50% 50% at 50% 52%, #000 68%, transparent 100%)';
