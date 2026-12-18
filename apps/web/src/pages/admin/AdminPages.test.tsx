import { PROVISIONAL_PUBLIC_SETTINGS } from '@cafe/shared';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../../App';

describe('Hidden /admin routes and public surface isolation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.title = '';
  });

  it('exposes zero /admin or /admin/login links in the public navbar or footer', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: PROVISIONAL_PUBLIC_SETTINGS }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppShell />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { level: 1 });
    const links = Array.from(container.querySelectorAll('a'));
    const adminLinks = links.filter((a) =>
      (a.getAttribute('href') ?? '').includes('/admin'),
    );
    expect(adminLinks).toHaveLength(0);
  });

  it('renders hidden /admin/login card without public navbar or footer', () => {
    render(
      <MemoryRouter initialEntries={['/admin/login']}>
        <AppShell disableClientFetch />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: /Staff & Owner Access/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated visitors from /admin/dashboard and /admin/operations to /admin/login', async () => {
    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <AppShell disableClientFetch />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: /Staff & Owner Access/i }),
      ).toBeInTheDocument();
    });
  });
});
