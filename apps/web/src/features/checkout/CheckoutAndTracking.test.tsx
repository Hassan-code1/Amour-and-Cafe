import {
  PROVISIONAL_MENU_CATALOG,
  PROVISIONAL_PUBLIC_SETTINGS,
  type PublicOrderTrackingDto,
} from '@cafe/shared';
import {
  fireEvent,
  render,
  screen,
  waitFor,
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

describe('Guest checkout and order tracking UI', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.head.innerHTML = '';
    document.title = '';
  });

  it('validates dine-in table label, submits order without client prices, clears cart, and renders tracking without phone/notes', async () => {
    const pourOver = PROVISIONAL_MENU_CATALOG.items.find(
      (item) => item.slug === 'placeholder-pour-over',
    );
    expect(pourOver).toBeDefined();
    if (!pourOver) return;

    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        items: [
          {
            lineId: 'checkout-line-1',
            menuItemId: pourOver.id,
            menuItemSlug: pourOver.slug,
            itemName: pourOver.name,
            unitBasePricePaise: pourOver.basePricePaise,
            selectedOptions: [],
            quantity: 2,
            addedAt: '2026-12-14T10:00:00.000Z',
          },
        ],
      }),
    );

    const trackedOrder: PublicOrderTrackingDto = {
      orderNumber: 'ORD-20261214-CAFE01',
      trackingToken: 'tok_high_entropy_tracking_token_000001',
      fulfilmentType: 'DINE_IN',
      tableLabel: 'T4',
      customerName: 'Ananya Sen',
      status: 'PENDING',
      paymentMethod: 'PAY_AT_COUNTER',
      paymentStatus: 'UNPAID',
      currency: 'INR',
      subtotalPaise: 49524,
      taxPaise: 2476,
      totalPaise: 52000,
      estimatedReadyAt: '2026-12-14T10:20:00.000Z',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
      items: [
        {
          id: 'order-item-1',
          itemNameSnapshot: pourOver.name,
          unitBasePricePaise: pourOver.basePricePaise,
          selectedOptionsSnapshot: [],
          quantity: 2,
          lineTotalPaise: 52000,
        },
      ],
    };

    let capturedOrderPayload: Record<string, unknown> | null = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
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
          new Response(JSON.stringify({ data: PROVISIONAL_MENU_CATALOG }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.endsWith('/orders') && init?.method === 'POST') {
        const bodyText = typeof init.body === 'string' ? init.body : '{}';
        capturedOrderPayload = JSON.parse(bodyText) as Record<
          string,
          unknown
        >;
        return Promise.resolve(
          new Response(JSON.stringify({ data: trackedOrder }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.includes('/orders/track/tok_high_entropy_tracking_token_000001')) {
        return Promise.resolve(
          new Response(JSON.stringify({ data: trackedOrder }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      return Promise.resolve(new Response('Not Found', { status: 404 }));
    });

    render(
      <MemoryRouter initialEntries={['/checkout']}>
        <AppShell />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Confirm Your Order/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Pay at Counter \/ Pickup/i)).toBeInTheDocument();

    // Switch to Dine-In and submit without table label -> shows validation error
    fireEvent.click(screen.getByLabelText(/Dine-In \/ Table/i));
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: 'Ananya Sen' },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: '9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Kitchen \/ Preparation Notes/i), {
      target: { value: 'Staff only allergy note' },
    });

    fireEvent.click(
      screen.getByRole('button', { name: /Place Order \(Pay at Counter\)/i }),
    );

    expect(
      await screen.findByText(/Please enter your table label for dine-in orders/i),
    ).toBeInTheDocument();

    // Provide table label and submit
    fireEvent.change(screen.getByLabelText(/Table Label/i), {
      target: { value: 'T4' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Place Order \(Pay at Counter\)/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: /Order ORD-20261214-CAFE01/i,
        }),
      ).toBeInTheDocument();
    });

    // Verify request payload did NOT send prices/totals/status
    expect(capturedOrderPayload).not.toBeNull();
    const sent = capturedOrderPayload as unknown as Record<string, unknown>;
    expect(sent.totalPaise).toBeUndefined();
    expect(sent.subtotalPaise).toBeUndefined();
    expect(sent.fulfilmentType).toBe('DINE_IN');
    expect(sent.tableLabel).toBe('T4');
    expect(typeof sent.idempotencyKey).toBe('string');

    // Cart cleared from localStorage
    expect(window.localStorage.getItem(CART_STORAGE_KEY)).toBeNull();

    // Tracking view shows table, total due, and never renders phone or notes
    expect(screen.getByText(/Dine-In · T4/i)).toBeInTheDocument();
    expect(screen.getAllByText('₹520').length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/9876543210/)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Staff only allergy note/),
    ).not.toBeInTheDocument();
  });

  it('shows clear not-found state for invalid tracking tokens', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = getRequestUrl(input);
      if (url.includes('/public/settings')) {
        return Promise.resolve(
          new Response(JSON.stringify({ data: PROVISIONAL_PUBLIC_SETTINGS }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.includes('/orders/track/')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: { code: 'NOT_FOUND', message: 'Order not found' },
            }),
            {
              status: 404,
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        );
      }
      return Promise.resolve(new Response('Not Found', { status: 404 }));
    });

    render(
      <MemoryRouter initialEntries={['/orders/track/invalid-token-12345678']}>
        <AppShell />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { level: 2, name: /Order not found/i }),
    ).toBeInTheDocument();
  });
});
