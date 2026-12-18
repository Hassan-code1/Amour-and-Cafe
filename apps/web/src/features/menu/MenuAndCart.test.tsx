import {
  PROVISIONAL_MENU_CATALOG,
  PROVISIONAL_PUBLIC_SETTINGS,
  type MenuCatalogDto,
} from '@cafe/shared';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../../App';
import { CART_STORAGE_KEY } from '../../app/cart-store';

function getRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
}

function mockApiResponses(menuCatalog: MenuCatalogDto = PROVISIONAL_MENU_CATALOG) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = getRequestUrl(input);
    if (url.includes('/public/settings')) {
      return Promise.resolve(
        new Response(JSON.stringify({ data: PROVISIONAL_PUBLIC_SETTINGS }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }
    if (url.includes('/menu')) {
      return Promise.resolve(
        new Response(JSON.stringify({ data: menuCatalog }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }
    return Promise.resolve(new Response('Not Found', { status: 404 }));
  });
}

describe('Menu browsing, item customization, and persistent cart', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.head.innerHTML = '';
    document.title = '';
  });

  it('displays loading, error with retry, category/search/owner-tag filters, and sold-out state', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation((input) => {
        const url = getRequestUrl(input);
        if (url.includes('/public/settings')) {
          return Promise.resolve(
            new Response(JSON.stringify({ data: PROVISIONAL_PUBLIC_SETTINGS }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }
        return Promise.reject(new Error('Menu service unavailable'));
      });

    render(
      <MemoryRouter initialEntries={['/menu']}>
        <AppShell />
      </MemoryRouter>,
    );

    const errorAlert = await screen.findByRole('alert');
    expect(errorAlert).toHaveTextContent(/Unable to load the menu/i);

    fetchSpy.mockRestore();
    mockApiResponses();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    expect(
      await screen.findByRole('heading', {
        level: 3,
        name: 'House Latte',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 3,
        name: 'Cold Brew Reserve',
      }),
    ).toBeInTheDocument();

    // Sold-out item is clearly marked and cannot be added
    const soldOutButton = screen.getByRole('button', {
      name: /Currently Sold Out/i,
    });
    expect(soldOutButton).toBeDisabled();

    // Dietary filters come only from owner-provided tags in catalog
    expect(screen.getByRole('button', { name: 'Vegan' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Vegetarian' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Keto' }),
    ).not.toBeInTheDocument();

    // Filter by dietary tag
    fireEvent.click(screen.getByRole('button', { name: 'Vegan' }));
    expect(
      screen.queryByRole('heading', {
        level: 3,
        name: 'House Latte',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 3,
        name: 'Single-Origin Pour Over',
      }),
    ).toBeInTheDocument();

    // Search producing empty state + reset
    const searchInput = screen.getByLabelText(/Search Menu/i);
    fireEvent.change(searchInput, { target: { value: 'nonexistentdish' } });
    expect(
      screen.getByText(/No menu items match your filters/i),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Reset All Filters/i }),
    );
    expect(
      screen.getByRole('heading', {
        level: 3,
        name: 'House Latte',
      }),
    ).toBeInTheDocument();
  });

  it('enforces option min/max validation, updates transparent price preview, and restores focus on Escape', async () => {
    mockApiResponses();

    render(
      <MemoryRouter initialEntries={['/menu']}>
        <AppShell />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', {
      level: 3,
      name: 'House Latte',
    });

    const customizeButtons = screen.getAllByRole('button', {
      name: /Customize & Add/i,
    });
    const latteCustomizeBtn = customizeButtons[0];
    expect(latteCustomizeBtn).toBeDefined();
    if (!latteCustomizeBtn) return;

    latteCustomizeBtn.focus();
    fireEvent.click(latteCustomizeBtn);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('House Latte');

    // Close with Escape and verify focus returns
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(document.activeElement).toBe(latteCustomizeBtn);

    // Re-open and test required validation + price preview
    fireEvent.click(latteCustomizeBtn);
    const activeDialog = await screen.findByRole('dialog');

    // Submit without selecting required options
    fireEvent.click(
      within(activeDialog).getByRole('button', { name: /Add to Cart/i }),
    );
    expect(
      within(activeDialog).getByText(/Please select an option for Milk Choice/i),
    ).toBeInTheDocument();

    // Unavailable option is disabled
    expect(
      within(activeDialog).getByLabelText(/Seasonal Cardamom Foam/i),
    ).toBeDisabled();

    // Select Oat Milk (+45), Large (+50), Extra Espresso Shot (+60), Qty 2
    fireEvent.click(within(activeDialog).getByLabelText(/Oat Milk/i));
    fireEvent.click(within(activeDialog).getByLabelText(/Large \(360 ml\)/i));
    fireEvent.click(
      within(activeDialog).getByLabelText(/Extra Espresso Shot/i),
    );
    fireEvent.click(
      within(activeDialog).getByRole('button', { name: /Increase quantity/i }),
    );

    // (240 + 45 + 50 + 60) * 2 = 395 * 2 = 790
    expect(
      within(activeDialog).getByRole('button', {
        name: /Add to Cart — ₹790/i,
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      within(activeDialog).getByRole('button', {
        name: /Add to Cart — ₹790/i,
      }),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Verify persisted in localStorage
    const savedRaw = window.localStorage.getItem(CART_STORAGE_KEY);
    expect(savedRaw).not.toBeNull();
    expect(savedRaw).toContain('House Latte');
  });

  it('persists cart across refresh and reconciles price and availability changes', async () => {
    const pourOver = PROVISIONAL_MENU_CATALOG.items.find(
      (item) => item.slug === 'placeholder-pour-over',
    );
    const croissant = PROVISIONAL_MENU_CATALOG.items.find(
      (item) => item.slug === 'placeholder-butter-croissant',
    );
    expect(pourOver).toBeDefined();
    expect(croissant).toBeDefined();
    if (!pourOver || !croissant) return;

    // Seed persisted localStorage cart at old prices
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        items: [
          {
            lineId: 'persisted-pourover',
            menuItemId: pourOver.id,
            menuItemSlug: pourOver.slug,
            itemName: pourOver.name,
            unitBasePricePaise: pourOver.basePricePaise,
            selectedOptions: [],
            quantity: 1,
            addedAt: '2026-12-14T10:00:00.000Z',
          },
          {
            lineId: 'persisted-croissant',
            menuItemId: croissant.id,
            menuItemSlug: croissant.slug,
            itemName: croissant.name,
            unitBasePricePaise: croissant.basePricePaise,
            selectedOptions: [],
            quantity: 2,
            addedAt: '2026-12-14T10:01:00.000Z',
          },
        ],
      }),
    );

    // Backend returns updated menu: Pour Over became sold out; Croissant price rose from ₹180 to ₹210
    const updatedCatalog: MenuCatalogDto = {
      ...PROVISIONAL_MENU_CATALOG,
      items: PROVISIONAL_MENU_CATALOG.items.map((item) => {
        if (item.id === pourOver.id) {
          return { ...item, isAvailable: false };
        }
        if (item.id === croissant.id) {
          return { ...item, basePricePaise: 21000 };
        }
        return item;
      }),
    };

    mockApiResponses(updatedCatalog);

    render(
      <MemoryRouter initialEntries={['/about']}>
        <AppShell />
      </MemoryRouter>,
    );

    const openCartBtn = await screen.findByRole('button', {
      name: /Open cart, 3 items/i,
    });
    fireEvent.click(openCartBtn);

    const cartDrawer = await screen.findByRole('dialog', { name: /Cart/i });
    expect(
      within(cartDrawer).getByText(/Menu prices changed since items were added/i),
    ).toBeInTheDocument();
    expect(
      within(cartDrawer).getByText(/Currently sold out/i),
    ).toBeInTheDocument();
    expect(
      within(cartDrawer).getByRole('button', {
        name: `Increase quantity of ${pourOver.name}`,
      }),
    ).toBeDisabled();

    // Croissant: 2 * ₹210 = ₹420 (sold out Pour Over excluded from subtotal)
    expect(
      within(cartDrawer).getAllByText('₹420').length,
    ).toBeGreaterThanOrEqual(2);

    // Remove sold-out Pour Over
    fireEvent.click(
      within(cartDrawer).getByRole('button', {
        name: `Remove ${pourOver.name} from cart`,
      }),
    );
    expect(
      within(cartDrawer).queryByText(pourOver.name),
    ).not.toBeInTheDocument();

    // Increment Croissant quantity from 2 to 3 -> ₹630
    fireEvent.click(
      within(cartDrawer).getByRole('button', {
        name: `Increase quantity of ${croissant.name}`,
      }),
    );
    expect(
      within(cartDrawer).getAllByText('₹630').length,
    ).toBeGreaterThanOrEqual(2);
  });
});
