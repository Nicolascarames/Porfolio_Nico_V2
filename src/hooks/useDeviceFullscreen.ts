import { flushSync } from 'react-dom';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { prefersReducedMotion } from './useReducedMotion';

/**
 * Amplía el contenedor del dispositivo (#tablet-frame) desde su sitio hasta
 * ocupar la pantalla, y lo devuelve a su hueco (port de
 * Diseño_claude_desing/reality404-v2/components/DeviceFullscreen/preview.html).
 *
 * Diferencias con la demo, a propósito: el bisel lo dibuja `device-frame`
 * (que no se toca), así que no se anima padding/border-radius; y como en modo
 * inline su alto sale del ancho vía aspect-ratio, el destino es el mayor
 * rectángulo con la proporción `aspect` que cabe en el viewport, centrado.
 * Se anima left/top/width/height con WAAPI: el iframe se redimensiona de
 * verdad, nunca con transform: scale.
 */

const DURATION = 640; // --duration-slow
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'; // --ease-liquid

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

function measure(el: Element): Box {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

/** Caja (viewport) que ocupa el dispositivo ampliado con esa proporción. */
export function fitViewport(aspect: number, fill = false): Box {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // fill: todo el viewport de borde a borde (marco 'mock', config/sections.ts).
  if (fill) return { left: 0, top: 0, width: vw, height: vh };
  const width = Math.min(vw, vh * aspect);
  const height = width / aspect;
  return { left: (vw - width) / 2, top: (vh - height) / 2, width, height };
}

function toStyle(b: Box) {
  return { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` };
}

/**
 * Cómo entra el dispositivo al ampliarse:
 * - sin entry: crece desde su hueco en la página (botón "Pantalla completa").
 * - 'from': sale de la caja `box` (la tarjeta de proyecto pulsada) con escala
 *   uniforme y fundido (elegido 2026-11-18).
 */
export type FullscreenEntry = { kind: 'from'; box: Box };

export interface DeviceFullscreenApi {
  isFull: boolean;
  expand: (entry?: FullscreenEntry) => void;
  collapse: () => void;
  /** Botón "Salir" de la HUD: recibe el foco al terminar de ampliar. */
  exitRef: RefObject<HTMLButtonElement>;
  /** Solo modo floating: el dispositivo es visible (ampliado o animando la vuelta). */
  shown: boolean;
}

export interface DeviceFullscreenOptions {
  /**
   * Sin tablet inline: el dispositivo está oculto hasta expand() y, al cerrar,
   * vuela de vuelta a la caja de entrada (con fundido) y se oculta de nuevo.
   */
  floating?: boolean;
}

export function useDeviceFullscreen(
  deviceRef: RefObject<HTMLElement>,
  slotRef: RefObject<HTMLElement>,
  aspect: number,
  fill = false,
  { floating = false }: DeviceFullscreenOptions = {},
): DeviceFullscreenApi {
  const [isFull, setIsFull] = useState(false);
  const [shown, setShown] = useState(false);
  const floatingRef = useRef(floating);
  floatingRef.current = floating;
  const returnBox = useRef<Box | null>(null);
  const full = useRef(false);
  const busy = useRef(false);
  const prevFocus = useRef<HTMLElement | null>(null);
  const aspectRef = useRef(aspect);
  aspectRef.current = aspect;
  const fillRef = useRef(fill);
  fillRef.current = fill;
  const exitRef = useRef<HTMLButtonElement>(null);

  const lockScroll = (on: boolean) => {
    const html = document.documentElement.style;
    html.overflow = on ? 'hidden' : '';
    html.scrollbarGutter = on ? 'stable' : '';
  };

  const expand = useCallback((entry?: FullscreenEntry) => {
    const dev = deviceRef.current;
    const slot = slotRef.current;
    if (!dev || !slot || full.current || busy.current) return;
    busy.current = true;
    full.current = true;
    setIsFull(true);
    if (floatingRef.current) {
      setShown(true);
      returnBox.current = entry?.box ?? null;
    }
    prevFocus.current = document.activeElement as HTMLElement | null;

    const from = floatingRef.current ? null : measure(dev);
    // Reserva el hueco para que la página no salte mientras está ampliado.
    if (from) {
      slot.style.width = `${from.width}px`;
      slot.style.height = `${from.height}px`;
    }
    lockScroll(true);
    const to = fitViewport(aspectRef.current, fillRef.current);
    Object.assign(dev.style, { position: 'fixed', zIndex: '1000', margin: '0' }, toStyle(to));

    const finish = () => {
      busy.current = false;
      exitRef.current?.focus({ preventScroll: true });
    };
    if (prefersReducedMotion()) return finish();
    if (!entry && !from) {
      dev.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DURATION, easing: EASE }).onfinish = finish;
    } else if (!entry && from) {
      dev.animate([toStyle(from), toStyle(to)], { duration: DURATION, easing: EASE }).onfinish = finish;
    } else {
      // Escala uniforme (sin deformar) desde el centro de la tarjeta.
      const b = entry!.box;
      const s = Math.min(b.width / to.width, b.height / to.height);
      const dx = b.left + b.width / 2 - (to.left + to.width / 2);
      const dy = b.top + b.height / 2 - (to.top + to.height / 2);
      dev.animate(
        [
          { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(${s})` },
          { opacity: 1, offset: 0.35 },
          { opacity: 1, transform: 'none' },
        ],
        { duration: DURATION, easing: EASE },
      ).onfinish = finish;
    }
  }, [deviceRef, slotRef]);

  const collapse = useCallback(() => {
    const dev = deviceRef.current;
    const slot = slotRef.current;
    if (!dev || !slot || !full.current || busy.current) return;
    busy.current = true;
    setIsFull(false);
    lockScroll(false);

    if (floatingRef.current) {
      const hide = () => {
        flushSync(() => setShown(false));
        dev.style.cssText = '';
        full.current = false;
        busy.current = false;
        returnBox.current = null;
        const prev = prevFocus.current;
        if (prev && prev !== document.body && prev !== exitRef.current && document.contains(prev)) {
          prev.focus({ preventScroll: true });
        }
      };
      if (prefersReducedMotion()) return hide();
      const fs = measure(dev);
      const b = returnBox.current;
      const frames: Keyframe[] = [{ opacity: 1, transform: 'none' }];
      if (b) {
        const s = Math.min(b.width / fs.width, b.height / fs.height);
        const dx = b.left + b.width / 2 - (fs.left + fs.width / 2);
        const dy = b.top + b.height / 2 - (fs.top + fs.height / 2);
        frames.push({ opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(${s})` });
      } else {
        frames.push({ opacity: 0, transform: 'none' });
      }
      const anim = dev.animate(frames, { duration: DURATION * 0.85, easing: EASE, fill: 'forwards' });
      anim.onfinish = () => {
        dev.style.opacity = '0';
        anim.cancel();
        hide();
      };
      return;
    }

    // Si la página se movió por debajo (p. ej. scrollToId o el puente de
    // rueda del iframe), recoloca el hueco a la vista antes de volver:
    // borde inferior con el del viewport, igual que scrollToId align 'bottom'.
    let slotBox = measure(slot);
    const slotBottom = slotBox.top + slotBox.height;
    if (slotBox.top < 0 || slotBottom > window.innerHeight) {
      window.scrollTo({ top: window.scrollY + slotBottom - window.innerHeight, behavior: 'instant' });
      slotBox = measure(slot);
    }

    const from = measure(dev);
    Object.assign(dev.style, toStyle(slotBox));

    const finish = () => {
      dev.style.cssText = '';
      slot.style.cssText = '';
      full.current = false;
      busy.current = false;
      const prev = prevFocus.current;
      const back =
        prev && prev !== document.body && prev !== exitRef.current && document.contains(prev) ? prev : dev;
      back.focus({ preventScroll: true });
    };
    if (prefersReducedMotion()) return finish();
    dev.animate([toStyle(from), toStyle(slotBox)], { duration: DURATION * 0.85, easing: EASE }).onfinish = finish;
  }, [deviceRef, slotRef]);

  // Esc para salir; reencaje al redimensionar o al cambiar tablet ↔ móvil.
  useEffect(() => {
    if (!isFull) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') collapse();
    };
    const refit = () => {
      const dev = deviceRef.current;
      if (dev && full.current && !busy.current) Object.assign(dev.style, toStyle(fitViewport(aspectRef.current, fillRef.current)));
    };
    // Con el foco dentro del iframe, Esc no llega aquí: el contenido (Desktop_Nav
    // keyBridge) lo reenvía por postMessage. Se valida event.source contra el
    // contentWindow del iframe (directo o dentro del shadowRoot de <device-frame>).
    const onMessage = (e: MessageEvent) => {
      const d = e.data;
      if (!d || d.source !== 'device-frame-content' || d.type !== 'key' || d.key !== 'Escape') return;
      const dev = deviceRef.current;
      if (!dev || !e.source) return;
      const roots: ParentNode[] = [dev];
      if (dev.shadowRoot) roots.push(dev.shadowRoot);
      dev.querySelectorAll('device-frame').forEach((f) => f.shadowRoot && roots.push(f.shadowRoot));
      const ok = roots.some((r) =>
        Array.from(r.querySelectorAll('iframe')).some((f) => f.contentWindow === e.source),
      );
      if (ok) collapse();
    };
    refit();
    document.addEventListener('keydown', onKey);
    window.addEventListener('message', onMessage);
    window.addEventListener('resize', refit);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMessage);
      window.removeEventListener('resize', refit);
    };
  }, [isFull, aspect, collapse, deviceRef]);

  // Si el componente se desmonta ampliado, no dejar la página bloqueada.
  useEffect(() => () => lockScroll(false), []);

  return { isFull, expand, collapse, exitRef, shown };
}
