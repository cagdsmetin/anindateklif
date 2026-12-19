import type { ReactNode } from 'react';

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
  | 'streaming';

export interface ParticleAgentProps {
  state?: ParticleAgentState;
  /** Boştayken baş imleci izlesin mi. */
  followCursor?: boolean;
  height: number;
  /** WebGL yoksa ve yerel uygulamada bunun yerine çizilen öğe. */
  fallback?: ReactNode;
}
