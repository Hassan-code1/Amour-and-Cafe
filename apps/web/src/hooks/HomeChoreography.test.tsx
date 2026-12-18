import { PROVISIONAL_PUBLIC_SETTINGS } from '@cafe/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../App';
import { ScrollTrigger } from '../lib/motion';

function getRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
}

function mockFetchDefaults() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = getRequestUrl(input);
    if (url.includes('/menu')) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            data: {
              categories: [],
              items: [],
              availableDietaryTags: [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    }
    return Promise.resolve(
      new Response(JSON.stringify({ data: PROVISIONAL_PUBLIC_SETTINGS }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });
}

function mockBrowserMotionAPIs(reducedMotion: boolean) {
  const originalResizeObserver = globalThis.ResizeObserver;
  const originalMatchMedia = window.matchMedia.bind(window);

  class MockResizeObserver implements ResizeObserver {
    observe = () => {};
    unobserve = () => {};
    disconnect = () => {};
  }

  globalThis.ResizeObserver = MockResizeObserver;

  window.matchMedia = vi.fn((query: string): MediaQueryList => {
    const mql = originalMatchMedia(query);
    const matches = query.includes('prefers-reduced-motion: reduce')
      ? reducedMotion
      : query.includes('prefers-reduced-motion: no-preference')
        ? !reducedMotion
        : query.includes('min-width: 1024px') ||
          query.includes('min-width: 768px') ||
          query.includes('pointer: fine');

    Object.defineProperty(mql, 'matches', {
      configurable: true,
      get: () => matches,
    });
    return mql;
  });

  return () => {
    globalThis.ResizeObserver = originalResizeObserver;
    window.matchMedia = originalMatchMedia;
  };
}

describe('HomePage Noomo GSAP & Lenis choreography', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.className = '';
    document.head.innerHTML = '';
    document.title = '';
  });

  it('renders all preserved Home sections, data-anim markers, and sibling MobileNavDrawer', async () => {
    mockFetchDefaults();

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppShell />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: /Amour and Cafe/i }),
    ).toBeInTheDocument();

    expect(
      document.querySelector('[data-anim-section="hero"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-anim-section="space"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-anim-section="craft"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-anim-section="band"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-anim-section="voices"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-anim-section="visit"]'),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-anim-cursor-pill]'),
    ).toBeInTheDocument();
    expect(
      document.querySelectorAll('[data-anim-photo-hover]').length,
    ).toBe(3);

    // MobileNavDrawer mounts outside <header> so header transforms/backdrop-filter never clip it
    fireEvent.click(
      screen.getByRole('button', { name: /open navigation menu/i }),
    );
    const dialog = await screen.findByRole('dialog', {
      name: /site navigation/i,
    });
    expect(dialog.closest('header')).toBeNull();
  });

  it('bypasses pins, Lenis, and ScrollTriggers when prefers-reduced-motion: reduce is active', async () => {
    mockFetchDefaults();
    const restore = mockBrowserMotionAPIs(true);

    try {
      render(
        <MemoryRouter initialEntries={['/']}>
          <AppShell />
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { level: 1, name: /Amour and Cafe/i }),
        ).toBeInTheDocument();
      });

      expect(document.documentElement.classList.contains('lenis')).toBe(false);
      expect(
        document.querySelector('[data-testimonials-pinned="true"]'),
      ).toBeNull();
      expect(ScrollTrigger.getAll().length).toBe(0);
    } finally {
      restore();
    }
  });

  it('initializes Lenis & ScrollTrigger on Home and cleans up pins and Lenis cleanly on Home -> Menu -> Home', async () => {
    mockFetchDefaults();
    const restore = mockBrowserMotionAPIs(false);

    try {
      render(
        <MemoryRouter initialEntries={['/']}>
          <AppShell />
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(
          document.querySelector('[data-testimonials-pinned="true"]'),
        ).not.toBeNull();
      });

      expect(document.documentElement.classList.contains('lenis')).toBe(true);
      expect(ScrollTrigger.getAll().length).toBeGreaterThan(0);

      // Navigate Home -> Menu
      const menuLinks = screen.getAllByRole('link', { name: /^Menu$/i });
      const firstMenuLink = menuLinks[0];
      expect(firstMenuLink).toBeDefined();
      if (firstMenuLink) {
        fireEvent.click(firstMenuLink);
      }

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { level: 1, name: /^Menu$/i }),
        ).toBeInTheDocument();
      });

      expect(document.documentElement.classList.contains('lenis')).toBe(false);
      expect(
        document.querySelector('[data-testimonials-pinned="true"]'),
      ).toBeNull();
      expect(document.querySelector('.pin-spacer')).toBeNull();

      // Navigate Menu -> Home
      const homeLinks = screen.getAllByRole('link', { name: /^Home$/i });
      const firstHomeLink = homeLinks[0];
      expect(firstHomeLink).toBeDefined();
      if (firstHomeLink) {
        fireEvent.click(firstHomeLink);
      }

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { level: 1, name: /Amour and Cafe/i }),
        ).toBeInTheDocument();
      });
      expect(document.documentElement.classList.contains('lenis')).toBe(true);
      expect(
        document.querySelector('[data-testimonials-pinned="true"]'),
      ).not.toBeNull();
    } finally {
      restore();
    }
  });
});
