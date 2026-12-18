import { useRef, type ReactNode } from 'react';
import {
  ensureGsapRegistered,
  gsap,
  MOTION_DISTANCE,
  shouldSkipMotion,
  useIsomorphicLayoutEffect,
} from './gsapSetup';

export interface ParallaxFrameProps {
  children: ReactNode;
  distance?: number;
  overscan?: number;
  scrub?: number | boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * Subtle vertical scrub parallax frame (±18px default) with sharp `2px`
 * editorial clipping and automatic reduced-motion / SSR bypass.
 */
export function ParallaxFrame({
  children,
  distance = MOTION_DISTANCE.parallaxY,
  overscan = 1.08,
  scrub = 0.4,
  disabled = false,
  className = '',
}: ParallaxFrameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    const track = trackRef.current;
    if (
      !container ||
      !track ||
      disabled ||
      distance <= 0 ||
      shouldSkipMotion()
    ) {
      return undefined;
    }

    if (!ensureGsapRegistered()) {
      return undefined;
    }

    const clampedDistance = Math.min(Math.max(distance, 0), 24);
    const mobileDistance = Math.min(clampedDistance, 10);

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add('(min-width: 768px)', () => {
        gsap.fromTo(
          track,
          { y: -clampedDistance, scale: overscan },
          {
            y: clampedDistance,
            scale: overscan,
            ease: 'none',
            scrollTrigger: {
              trigger: container,
              start: 'top bottom',
              end: 'bottom top',
              scrub,
            },
          },
        );
      });

      mm.add('(max-width: 767px)', () => {
        gsap.fromTo(
          track,
          { y: -mobileDistance, scale: Math.min(overscan, 1.05) },
          {
            y: mobileDistance,
            scale: Math.min(overscan, 1.05),
            ease: 'none',
            scrollTrigger: {
              trigger: container,
              start: 'top bottom',
              end: 'bottom top',
              scrub,
            },
          },
        );
      });
    }, container);

    return () => {
      ctx.revert();
    };
  }, [disabled, distance, overscan, scrub]);

  return (
    <div
      ref={containerRef}
      className={`overflow-hidden rounded-[2px] ${className}`.trim()}
    >
      <div ref={trackRef} className="h-full w-full">
        {children}
      </div>
    </div>
  );
}
