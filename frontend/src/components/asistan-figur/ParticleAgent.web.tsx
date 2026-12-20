import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createFigure, fitFigure, type FigureEngine, type PointerState } from './motor';
import { sekilKur } from './sekil';
import { nabizDinle } from './nabiz';
import type { ParticleAgentProps } from './types';

// Web sürümü; telefon uygulamasında ParticleAgent.tsx devreye girer.
const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void) {
  const query = window.matchMedia(REDUCED_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false,
  );
}

export default function ParticleAgent({ state = 'idle', followCursor = true, height, zemin = false, acik = false, sekil = 'insan', fallback = null }: ParticleAgentProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<FigureEngine | null>(null);
  const pointer = useRef<PointerState>({ x: 0, y: 0, on: false });
  const loudness = useRef(0);
  const last = useRef(state);
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);
  /** Tarayıcı WebGL bağlamını geri verdiğinde motoru yeniden kurdurur. */
  const [round, setRound] = useState(0);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (sekil === 'ev') {
      const ev = sekilKur(el, { reduced, acik });
      if (!ev) {
        setFailed(true);
        return;
      }
      const birak = nabizDinle((guc) => ev.hareket(guc));
      const olc = () => ev.setFrame(el.clientWidth, el.clientHeight);
      const izle = new ResizeObserver(olc);
      izle.observe(el);
      olc();
      const kayip = (event: Event) => event.preventDefault();
      const geldi = () => setRound((n) => n + 1);
      el.addEventListener('webglcontextlost', kayip);
      el.addEventListener('webglcontextrestored', geldi);
      return () => {
        birak();
        izle.disconnect();
        el.removeEventListener('webglcontextlost', kayip);
        el.removeEventListener('webglcontextrestored', geldi);
        ev.destroy();
      };
    }
    const figure = createFigure(el, { reduced, pointer, level: loudness, zemin, acik });
    if (!figure) {
      setFailed(true);
      return;
    }
    engine.current = figure;

    const measure = () => fitFigure(figure, el);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();

    const lost = (event: Event) => event.preventDefault();
    const restored = () => setRound((n) => n + 1);
    el.addEventListener('webglcontextlost', lost);
    el.addEventListener('webglcontextrestored', restored);

    return () => {
      observer.disconnect();
      el.removeEventListener('webglcontextlost', lost);
      el.removeEventListener('webglcontextrestored', restored);
      figure.destroy();
      engine.current = null;
    };
  }, [reduced, round, zemin, acik, sekil]);

  useEffect(() => (zemin ? nabizDinle((guc) => engine.current?.hareket(guc)) : undefined), [zemin]);

  useEffect(() => {
    engine.current?.setState(state);
    // Dinlemeye geçiş ve iş bitişi yüzden yayılan bir ışık halkasıyla belli olur.
    if (last.current !== state && (state === 'listening' || state === 'speaking')) engine.current?.ripple(1);
    last.current = state;
  }, [state, reduced, round, zemin, acik]);

  const resting = followCursor && state === 'idle';
  useEffect(() => {
    if (!resting) pointer.current = { ...pointer.current, on: false };
  }, [resting]);

  if (failed) return <>{fallback}</>;

  return (
    <div
      style={{ position: 'relative', width: '100%', height, overflow: 'hidden' }}
      onPointerMove={(event) => {
        if (event.pointerType === 'touch') return;
        pointer.current = { x: event.clientX, y: event.clientY, on: resting };
      }}
      onPointerLeave={() => {
        pointer.current = { ...pointer.current, on: false };
      }}
    >
      <canvas
        ref={canvas}
        aria-hidden
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
      />
    </div>
  );
}
