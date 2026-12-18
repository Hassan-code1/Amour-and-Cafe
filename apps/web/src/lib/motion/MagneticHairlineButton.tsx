import { useEffect, useRef, type ReactNode } from 'react';
import {
  gsap,
  isFinePointer,
  LUXURY_EASE,
  MOTION_DURATION,
  shouldSkipMotion,
} from './gsapSetup';

export type HairlineTone = 'oxblood' | 'brass' | 'olive';

export interface MagneticHairlineButtonProps {
  children: ReactNode;
  strength?: number;
  maxOffset?: number;
  duration?: number;
  showHairline?: boolean;
  hairlineTone?: HairlineTone;
  disabled?: boolean;
  className?: string;
}

const HAIRLINE_TONE_CLASSES: Record<HairlineTone, string> = {
  oxblood: 'bg-oxblood',
  brass: 'bg-aged-brass',
  olive: 'bg-olive-nocturne',
};

/**
 * Restrained architectural magnetic micro-interaction (180ms–220ms) for
 * editorial CTAs and hairline links. Strictly gated to `(pointer: fine)`
 * devices and bypassed under `prefers-reduced-motion: reduce`.
 */
export function MagneticHairlineButton({
  children,
  strength = 0.18,
  maxOffset = 5,
  duration = MOTION_DURATION.micro,
  showHairline = false,
  hairlineTone = 'oxblood',
  disabled = false,
  className = '',
}: MagneticHairlineButtonProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const hairlineRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || disabled || shouldSkipMotion() || !isFinePointer()) {
      return undefined;
    }

    const clampedDuration = Math.min(Math.max(duration, 0.18), 0.25);
    const hairline = hairlineRef.current;

    const ctx = gsap.context(() => {
      const xTo = gsap.quickTo(node, 'x', {
        duration: clampedDuration,
        ease: LUXURY_EASE,
      });
      const yTo = gsap.quickTo(node, 'y', {
        duration: clampedDuration,
        ease: LUXURY_EASE,
      });

      const handlePointerMove = (event: PointerEvent) => {
        if (event.pointerType && event.pointerType !== 'mouse') {
          return;
        }
        const rect = node.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
          return;
        }
        const deltaX = (event.clientX - (rect.left + rect.width * 0.5)) * strength;
        const deltaY = (event.clientY - (rect.top + rect.height * 0.5)) * strength;

        xTo(Math.max(-maxOffset, Math.min(maxOffset, deltaX)));
        yTo(Math.max(-maxOffset, Math.min(maxOffset, deltaY)));
      };

      const handlePointerEnter = () => {
        if (showHairline && hairline) {
          gsap.to(hairline, {
            scaleX: 1,
            duration: clampedDuration,
            ease: LUXURY_EASE,
            overwrite: 'auto',
          });
        }
      };

      const handlePointerLeave = () => {
        xTo(0);
        yTo(0);
        if (showHairline && hairline) {
          gsap.to(hairline, {
            scaleX: 0,
            duration: clampedDuration,
            ease: LUXURY_EASE,
            overwrite: 'auto',
          });
        }
      };

      const handleFocusIn = () => {
        if (showHairline && hairline) {
          gsap.to(hairline, {
            scaleX: 1,
            duration: clampedDuration,
            ease: LUXURY_EASE,
            overwrite: 'auto',
          });
        }
      };

      const handleFocusOut = () => {
        xTo(0);
        yTo(0);
        if (showHairline && hairline) {
          gsap.to(hairline, {
            scaleX: 0,
            duration: clampedDuration,
            ease: LUXURY_EASE,
            overwrite: 'auto',
          });
        }
      };

      node.addEventListener('pointermove', handlePointerMove);
      node.addEventListener('pointerenter', handlePointerEnter);
      node.addEventListener('pointerleave', handlePointerLeave);
      node.addEventListener('focusin', handleFocusIn);
      node.addEventListener('focusout', handleFocusOut);

      return () => {
        node.removeEventListener('pointermove', handlePointerMove);
        node.removeEventListener('pointerenter', handlePointerEnter);
        node.removeEventListener('pointerleave', handlePointerLeave);
        node.removeEventListener('focusin', handleFocusIn);
        node.removeEventListener('focusout', handleFocusOut);
      };
    }, node);

    return () => {
      ctx.revert();
    };
  }, [disabled, duration, maxOffset, showHairline, strength]);

  return (
    <span
      ref={containerRef}
      className={`relative inline-flex items-center ${className}`.trim()}
    >
      {children}
      {showHairline && (
        <span
          ref={hairlineRef}
          aria-hidden="true"
          className={`pointer-events-none absolute right-0 bottom-0 left-0 h-[1px] origin-left scale-x-0 ${HAIRLINE_TONE_CLASSES[hairlineTone]}`}
        />
      )}
    </span>
  );
}
