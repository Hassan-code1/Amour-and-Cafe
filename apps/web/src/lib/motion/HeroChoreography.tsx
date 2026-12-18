import { useRef, type ReactNode } from 'react';
import {
  gsap,
  LUXURY_EASE,
  MOTION_DISTANCE,
  MOTION_DURATION,
  MOTION_STAGGER,
  shouldSkipMotion,
  useIsomorphicLayoutEffect,
} from './gsapSetup';

export interface HeroChoreographyProps {
  children: ReactNode;
  delay?: number;
  duration?: number;
  stagger?: number;
  y?: number;
  disabled?: boolean;
  className?: string;
}

/**
 * Clean mount choreography targeting `[data-hero-item]` and `[data-hero-frame]`
 * descendants. Keeps above-the-fold LCP elements immediately paintable (`opacity: 1`
 * on `[data-hero-frame]`, `0.01 -> 1` on `[data-hero-item]`) and renders fully
 * visible under SSR, jsdom tests, and `prefers-reduced-motion: reduce`.
 */
export function HeroChoreography({
  children,
  delay = 0.04,
  duration = MOTION_DURATION.hero,
  stagger = MOTION_STAGGER.hero,
  y = MOTION_DISTANCE.heroY,
  disabled = false,
  className = '',
}: HeroChoreographyProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || disabled || shouldSkipMotion()) {
      return undefined;
    }

    const ctx = gsap.context(() => {
      const items = Array.from(root.querySelectorAll('[data-hero-item]'));
      const frames = Array.from(root.querySelectorAll('[data-hero-frame]'));

      if (items.length > 0) {
        gsap.from(items, {
          y,
          opacity: 0.01,
          duration,
          delay,
          stagger,
          ease: LUXURY_EASE,
          clearProps: 'transform,opacity',
        });
      }

      if (frames.length > 0) {
        gsap.from(frames, {
          y: Math.min(y, 12),
          scale: 1.025,
          duration: MOTION_DURATION.slow,
          delay,
          ease: LUXURY_EASE,
          clearProps: 'transform',
        });
      }
    }, root);

    return () => {
      ctx.revert();
    };
  }, [delay, disabled, duration, stagger, y]);

  return (
    <div ref={rootRef} className={className}>
      {children}
    </div>
  );
}
