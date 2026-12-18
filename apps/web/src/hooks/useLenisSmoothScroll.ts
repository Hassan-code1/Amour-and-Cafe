import Lenis from 'lenis';
import { type RefObject } from 'react';
import {
  ensureGsapRegistered,
  gsap,
  isBrowserClient,
  refreshScrollTriggers,
  ScrollTrigger,
  shouldSkipMotion,
  useIsomorphicLayoutEffect,
} from '../lib/motion';

export interface UseLenisSmoothScrollOptions {
  scopeRef?: RefObject<HTMLElement | null>;
  enabled?: boolean;
}

/**
 * Mounts Lenis smooth scrolling synchronized to GSAP's ticker and ScrollTrigger.
 * Automatically bypassed during SSR, in jsdom, and under `prefers-reduced-motion`.
 */
export function useLenisSmoothScroll({
  scopeRef,
  enabled = true,
}: UseLenisSmoothScrollOptions = {}): void {
  useIsomorphicLayoutEffect(() => {
    if (
      !enabled ||
      !isBrowserClient() ||
      shouldSkipMotion() ||
      typeof window.ResizeObserver === 'undefined'
    ) {
      return undefined;
    }

    if (!ensureGsapRegistered()) {
      return undefined;
    }

    let isDisposed = false;
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      autoToggle: true,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      respectReducedMotion: true,
      prevent: (node) =>
        Boolean(node.closest('[role="dialog"], [data-lenis-prevent]')),
    });

    const handleLenisScroll = () => {
      ScrollTrigger.update();
    };
    lenis.on('scroll', handleLenisScroll);

    const handleTicker = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(handleTicker);
    gsap.ticker.lagSmoothing(0);

    let refreshTimer: number | undefined;
    const scheduleRefresh = () => {
      if (isDisposed) {
        return;
      }
      if (refreshTimer !== undefined) {
        window.clearTimeout(refreshTimer);
      }
      refreshTimer = window.setTimeout(() => {
        if (isDisposed) {
          return;
        }
        lenis.resize();
        refreshScrollTriggers(true);
      }, 60);
    };

    if ('fonts' in document) {
      void document.fonts.ready.then(() => {
        scheduleRefresh();
      });
    }

    const container = scopeRef?.current ?? document;
    const images = Array.from(container.querySelectorAll('img'));
    const cleanupImageListeners: Array<() => void> = [];

    for (const img of images) {
      if (!img.complete) {
        const onFinish = () => {
          scheduleRefresh();
        };
        img.addEventListener('load', onFinish, { once: true });
        img.addEventListener('error', onFinish, { once: true });
        cleanupImageListeners.push(() => {
          img.removeEventListener('load', onFinish);
          img.removeEventListener('error', onFinish);
        });
      }
    }

    const initFrame = window.requestAnimationFrame(() => {
      scheduleRefresh();
    });

    return () => {
      isDisposed = true;
      window.cancelAnimationFrame(initFrame);
      if (refreshTimer !== undefined) {
        window.clearTimeout(refreshTimer);
      }
      for (const removeListener of cleanupImageListeners) {
        removeListener();
      }
      gsap.ticker.remove(handleTicker);
      lenis.off('scroll', handleLenisScroll);
      lenis.destroy();
    };
  }, [enabled, scopeRef]);
}
