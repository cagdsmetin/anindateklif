import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { SAHNE_MASKE, SAHNE_MP4, SAHNE_POSTER, type SahneVideoProps } from './types';

export type { SahneVideoRef } from './types';

export default function SahneVideo({ ref, onZaman, etiket }: SahneVideoProps) {
  const video = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = true; // React "muted" özniteliğini yazmıyor; yazılmazsa otomatik oynatma engellenir
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {});
    const izle = () => onZaman(v.currentTime);
    v.addEventListener('timeupdate', izle);
    return () => v.removeEventListener('timeupdate', izle);
  }, [onZaman]);

  useImperativeHandle(ref, () => ({
    sar: (sn) => {
      const v = video.current;
      if (!v) return;
      v.currentTime = sn + 0.05;
      v.play().catch(() => {});
    },
  }), []);

  return (
    <video
      ref={video} src={SAHNE_MP4} poster={SAHNE_POSTER} muted loop playsInline preload="auto" aria-label={etiket}
      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', WebkitMaskImage: SAHNE_MASKE, maskImage: SAHNE_MASKE }}
    />
  );
}
