import React from 'react';
import type { ParticleAgentProps } from './types';

// iOS/Android uygulamasında WebGL tuvali yok; yerine yedek öğe (simge) çizilir.
// Parçacıklı sürüm ParticleAgent.web.tsx, Metro uzantıya göre kendisi seçer.
export default function ParticleAgent({ fallback = null }: ParticleAgentProps) {
  return <>{fallback}</>;
}
