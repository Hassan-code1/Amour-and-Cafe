import { useCallback, useRef, type ReactNode } from 'react';
import {
  ensureGsapRegistered,
  gsap,
  LUXURY_EASE,
  MOTION_DISTANCE,
  MOTION_DURATION,
  MOTION_STAGGER,
  shouldSkipMotion,
  useIsomorphicLayoutEffect,
} from './gsapSetup';

export type EditorialRevealElement = 'div' | 'section' | 'article' | 'aside';

export interface EditorialRevealProps {
  children: ReactNode;
  as?: EditorialRevealElement;
  delay?: number;
  y?: number;
  duration?: number;
  clip?: boolean;
  staggerSelector?: string;
  stagger?: number;
  start?: string;
  once?: boolean;
  refreshKey?: string | number;
  disabled?: boolean;
  className?: string;
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

/**
 * Editorial scroll-reveal primitive powered by GSAP ScrollTrigger.
 * Guarantees zero stuck `opacity: 0` elements across SSR, jsdom tests,
 * hash-anchor jumps, and `prefers-reduced-motion: reduce`.
 */
export function EditorialReveal({
  children,
  as = 'div',
  delay = 0,
  y = MOTION_DISTANCE.revealY,
  duration = MOTION_DURATION.reveal,
  clip = false,
  staggerSelector,
  stagger = MOTION_STAGGER.grid,
  start = 'top 88%',
  once = true,
  refreshKey,
  disabled = false,
  className = '',
  id,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: EditorialRevealProps) {
  const rootRef = useRef<HTMLElement | null>(null);

  const setRootRef = useCallback((node: HTMLElement | null) => {
    rootRef.current = node;
  }, []);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || disabled || shouldSkipMotion()) {
      return undefined;
    }

    // If the user navigated via hash anchor or refreshed below this block, keep it immediately visible.
    const rect = root.getBoundingClientRect();
    if (rect.bottom < 0) {
      return undefined;
    }

    if (!ensureGsapRegistered()) {
      return undefined;
    }

    const ctx = gsap.context(() => {
      const targets: Element[] = staggerSelector
        ? Array.from(root.querySelectorAll(staggerSelector))
        : [root];

      if (targets.length === 0) {
        return;
      }

      const fromVars: gsap.TweenVars = {
        opacity: 0,
        y,
        duration,
        delay,
        ease: LUXURY_EASE,
        immediateRender: false,
        clearProps: clip ? 'transform,opacity,clipPath' : 'transform,opacity',
        scrollTrigger: {
          trigger: root,
          start,
          once,
        },
      };

      if (clip) {
        fromVars.clipPath = 'inset(0% 0% 100% 0% round 2px)';
      }

      if (staggerSelector && targets.length > 1) {
        fromVars.stagger = stagger;
      }

      gsap.from(targets, fromVars);
    }, root);

    return () => {
      ctx.revert();
    };
  }, [
    clip,
    delay,
    disabled,
    duration,
    once,
    refreshKey,
    stagger,
    staggerSelector,
    start,
    y,
  ]);

  const Tag = as;

  return (
    <Tag
      ref={setRootRef}
      id={id}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={className}
    >
      {children}
    </Tag>
  );
}
