import type { ReactNode } from 'react';

/** Zemin şekli: yapay zekâ ve sesli bölümlerde insan, öbür sayfalarda pergolalı ev. */
export type ZeminSekli = 'ev' | 'insan';

/** Figürün gösterebildiği durumlar. */
export type ParticleAgentState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'research'
  | 'review'
  | 'analyse'
  | 'voice'
  | 'reading'
  | 'speaking'
  | 'error'
  | 'asleep'
  | 'streaming'
  /** Yalnız beyinden kalbe akan veri; arka planda kullanılır. */
  | 'flow';

export interface ParticleAgentProps {
  state?: ParticleAgentState;
  /** Boştayken baş imleci izlesin mi. */
  followCursor?: boolean;
  height: number;
  /** Telefonda WebView zemini çizilmesin (web'de tuval zaten saydam). */
  saydam?: boolean;
  /** Sayfa zemini: akış yavaştır, `nabiz()` çağrıldıkça hızlanır. */
  zemin?: boolean;
  /** Açık renkli zeminde koyu tanecik. */
  acik?: boolean;
  sekil?: ZeminSekli;
  /** WebGL yoksa ve yerel uygulamada bunun yerine çizilen öğe. */
  fallback?: ReactNode;
}
