import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useEffect, useLayoutEffect } from 'react';

export const LUXURY_EASE_CSS = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const LUXURY_EASE_BEZIER = [0.22, 1, 0.36, 1] as const;
export const LUXURY_EASE_GSAP = 'power3.out';

export const MOTION_DURATION = {
  micro: 0.2,
  reveal: 0.72,
  hero: 0.75,
  slow: 0.85,
} as const;

export const MOTION_DISTANCE = {
  heroY: 14,
  revealY: 16,
  parallaxY: 18,
} as const;

export const MOTION_STAGGER = {
  hero: 0.08,
  grid: 0.06,
  list: 0.05,
} as const;

function sampleBezierAxis(t: number, p1: number, p2: number): number {
  const inv = 1 - t;
  return 3 * inv * inv * t * p1 + 3 * inv * t * t * p2 + t * t * t;
}

/**
 * Evaluates a cubic-bezier(x1, y1, x2, y2) curve matching CSS timing functions.
 */
export function createCubicBezierEase(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): gsap.EaseFunction {
  return (progress: number): number => {
    if (progress <= 0) {
      return 0;
    }
    if (progress >= 1) {
      return 1;
    }

    let low = 0;
    let high = 1;
    let mid = progress;

    for (let i = 0; i < 16; i += 1) {
      mid = (low + high) * 0.5;
      const x = sampleBezierAxis(mid, x1, x2);
      if (x < progress) {
        low = mid;
      } else {
        high = mid;
      }
    }

    return sampleBezierAxis(mid, y1, y2);
  };
}

/**
 * Architectural editorial ease matching `--ease-luxury: cubic-bezier(0.22, 1, 0.36, 1)`.
 */
export const LUXURY_EASE: gsap.EaseFunction = createCubicBezierEase(
  LUXURY_EASE_BEZIER[0],
  LUXURY_EASE_BEZIER[1],
  LUXURY_EASE_BEZIER[2],
  LUXURY_EASE_BEZIER[3],
);

let pluginsRegistered = false;

/**
 * Returns true only when executing in a browser environment with DOM access.
 */
export function isBrowserClient(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

/**
 * Checks `(prefers-reduced-motion: reduce)` safely on the client.
 */
export function prefersReducedMotion(): boolean {
  if (!isBrowserClient() || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Returns true when animations should be bypassed (SSR, jsdom without layout APIs, or reduced motion).
 */
export function shouldSkipMotion(): boolean {
  if (
    !isBrowserClient() ||
    typeof window.matchMedia !== 'function' ||
    typeof window.ResizeObserver === 'undefined'
  ) {
    return true;
  }
  return prefersReducedMotion();
}

/**
 * Returns true only on precision pointer devices (desktop mouse/trackpad), excluding touchscreens.
 */
export function isFinePointer(): boolean {
  if (!isBrowserClient() || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: fine)').matches;
}

/**
 * Registers GSAP ScrollTrigger idempotently on the client; safe no-op during SSR.
 */
export function ensureGsapRegistered(): boolean {
  if (!isBrowserClient()) {
    return false;
  }

  if (!pluginsRegistered) {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    pluginsRegistered = true;
  }

  return true;
}

/**
 * Refreshes ScrollTrigger measurements after async content or route layout shifts.
 */
export function refreshScrollTriggers(safe = true): void {
  if (!isBrowserClient() || !pluginsRegistered) {
    return;
  }
  ScrollTrigger.refresh(safe);
}

/**
 * SSR-safe layout effect hook that avoids React server-render warnings.
 */
export const useIsomorphicLayoutEffect = isBrowserClient()
  ? useLayoutEffect
  : useEffect;

export { gsap, ScrollTrigger, SplitText };
