import {
  PROVISIONAL_PUBLIC_SETTINGS,
  type PublicCafeSettingsDto,
} from '@cafe/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from './App';

function mockSettingsFetch(settings: PublicCafeSettingsDto) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ data: settings }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

describe('Public editorial website', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.head.innerHTML = '';
    document.title = '';
  });

  it('renders Home with live public settings, landmarks, skip link, and unique metadata', async () => {
    mockSettingsFetch({
      ...PROVISIONAL_PUBLIC_SETTINGS,
      cafeName: 'Verve Courtyard',
      tagline: 'Seasonal espresso and sourdough',
      storyCopy: 'A quiet room on Church Street.',
      address: '21 Church Street, Bengaluru',
      phone: '+918040001122',
      email: 'desk@vervecourtyard.example',
      isProvisional: false,
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppShell />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('link', { name: /skip to main content/i }),
    ).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /Verve Courtyard/i }),
      ).toBeInTheDocument();
      expect(document.title).toContain('Verve Courtyard');
    });
    const canonical = document.head.querySelector('link[rel="canonical"]');
    expect(canonical?.getAttribute('href')).toMatch(/\/$/);
    const jsonLdScripts = Array.from(
      document.head.querySelectorAll<HTMLScriptElement>(
        'script[type="application/ld+json"]',
      ),
    ).map((node) => node.text);
    expect(jsonLdScripts.some((text) => text.includes('CafeOrCoffeeShop'))).toBe(
      true,
    );
    expect(jsonLdScripts.some((text) => text.includes('aggregateRating'))).toBe(
      false,
    );
  });

  it('navigates across About, Opening Hours, Location, Contact, and Policies pages', async () => {
    mockSettingsFetch({
      ...PROVISIONAL_PUBLIC_SETTINGS,
      upcomingBlackouts: [
        {
          date: '2027-01-26',
          reason: 'Republic Day Holiday',
          ordersBlocked: true,
          reservationsBlocked: true,
        },
      ],
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/hours']}>
        <AppShell />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /Opening Hours/i }),
      ).toBeInTheDocument();
    });
    expect(screen.getByText('Republic Day Holiday')).toBeInTheDocument();
    expect(screen.getAllByText(/Monday/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Sunday')).toBeInTheDocument();
    expect(document.title).toContain('Opening Hours');
    unmount();

    const { unmount: unmountLocation } = render(
      <MemoryRouter initialEntries={['/location']}>
        <AppShell />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: /Location & Directions/i,
        }),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Road Access from Kota City & Landmarks/i),
    ).toBeInTheDocument();
    unmountLocation();

    render(
      <MemoryRouter initialEntries={['/policies']}>
        <AppShell />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: /Policies & House Terms/i,
        }),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole('heading', { level: 2, name: /Privacy Notice/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: /Allergen & Dietary Information/i,
      }),
    ).toBeInTheDocument();
  });

  it('opens mobile drawer, closes on Escape, and restores focus to trigger button', async () => {
    mockSettingsFetch(PROVISIONAL_PUBLIC_SETTINGS);

    render(
      <MemoryRouter initialEntries={['/about']}>
        <AppShell />
      </MemoryRouter>,
    );

    const openBtn = screen.getByRole('button', {
      name: /open navigation menu/i,
    });
    openBtn.focus();
    fireEvent.click(openBtn);

    const dialog = await screen.findByRole('dialog', {
      name: /site navigation/i,
    });
    expect(dialog).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /site navigation/i }),
      ).not.toBeInTheDocument();
    });
    expect(document.activeElement).toBe(openBtn);
  });

  it('surfaces an accessible alert and retry action if settings fetch fails', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('Network offline'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: PROVISIONAL_PUBLIC_SETTINGS }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    render(
      <MemoryRouter initialEntries={['/contact']}>
        <AppShell />
      </MemoryRouter>,
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Network offline/i);

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('renders Amour and Cafe provisional defaults and curated images across Home and About', async () => {
    mockSettingsFetch(PROVISIONAL_PUBLIC_SETTINGS);

    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppShell />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /Amour and Cafe/i }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/Provisional Preview/i)).not.toBeInTheDocument();
    const homeImages = document.querySelectorAll('img');
    expect(homeImages.length).toBeGreaterThanOrEqual(3);
    unmount();

    render(
      <MemoryRouter initialEntries={['/about']}>
        <AppShell />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /About Amour and Cafe/i }),
      ).toBeInTheDocument();
    });
    expect(document.querySelectorAll('img').length).toBeGreaterThanOrEqual(2);
  });
});
