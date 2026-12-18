import {
  PROVISIONAL_MENU_CATALOG,
  PROVISIONAL_PUBLIC_SETTINGS,
  type PublicOrderTrackingDto,
  type TrackedOrderDto,
  type TrackedReservationDto,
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
import { RECENT_BOOKINGS_STORAGE_KEY } from '../../app/track-store';

function getRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
}

describe('Customer Self-Service Track & Cancel, Testimonials, and Visit Campus', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.head.innerHTML = '';
    document.title = '';
  });

  it('persists created order in amour_recent_bookings, renders ActiveBookingBanner, and supports two-step cancellation in TrackOrderDrawer', async () => {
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
            lineId: 'track-test-line-1',
            menuItemId: pourOver.id,
            menuItemSlug: pourOver.slug,
            itemName: pourOver.name,
            unitBasePricePaise: pourOver.basePricePaise,
            selectedOptions: [],
            quantity: 1,
            addedAt: '2026-12-14T10:00:00.000Z',
          },
        ],
      }),
    );

    const createdOrder: PublicOrderTrackingDto = {
      orderNumber: 'ORD-20261217-TRK101',
      trackingToken: 'tok_high_entropy_track_test_000001',
      fulfilmentType: 'PICKUP',
      tableLabel: null,
      customerName: 'Rohan Kulkarni',
      status: 'PENDING',
      paymentMethod: 'PAY_AT_COUNTER',
      paymentStatus: 'UNPAID',
      currency: 'INR',
      subtotalPaise: 24762,
      taxPaise: 1238,
      totalPaise: 26000,
      estimatedReadyAt: '2026-12-17T10:20:00.000Z',
      createdAt: '2026-12-17T10:00:00.000Z',
      updatedAt: '2026-12-17T10:00:00.000Z',
      items: [
        {
          id: 'item-1',
          itemNameSnapshot: pourOver.name,
          unitBasePricePaise: pourOver.basePricePaise,
          selectedOptionsSnapshot: [],
          quantity: 1,
          lineTotalPaise: 26000,
        },
      ],
    };

    const trackedOrderDto: TrackedOrderDto = {
      kind: 'ORDER',
      code: createdOrder.orderNumber,
      ...createdOrder,
      canCancel: true,
      cancellationBlockedReason: null,
    };

    const cancelledOrderDto: TrackedOrderDto = {
      ...trackedOrderDto,
      status: 'CANCELLED',
      canCancel: false,
      cancellationBlockedReason: 'This order has already been cancelled.',
    };

    let currentTrackedOrder = trackedOrderDto;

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
        return Promise.resolve(
          new Response(JSON.stringify({ data: createdOrder }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.includes('/orders/track/tok_high_entropy_track_test_000001')) {
        return Promise.resolve(
          new Response(JSON.stringify({ data: createdOrder }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (
        url.includes('/track/ORD-20261217-TRK101/cancel') &&
        init?.method === 'PATCH'
      ) {
        currentTrackedOrder = cancelledOrderDto;
        return Promise.resolve(
          new Response(JSON.stringify({ data: cancelledOrderDto }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.includes('/track/ORD-20261217-TRK101')) {
        return Promise.resolve(
          new Response(JSON.stringify({ data: currentTrackedOrder }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      return Promise.resolve(new Response('Not Found', { status: 404 }));
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/checkout']}>
        <AppShell />
      </MemoryRouter>,
    );

    fireEvent.change(await screen.findByLabelText(/Full Name/i), {
      target: { value: 'Rohan Kulkarni' },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: '9876543210' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Place Order \(Pay at Counter\)/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: /Order ORD-20261217-TRK101/i,
        }),
      ).toBeInTheDocument();
    });

    const savedRaw = window.localStorage.getItem(RECENT_BOOKINGS_STORAGE_KEY);
    expect(savedRaw).toBeTruthy();
    expect(savedRaw).toContain('ORD-20261217-TRK101');
    unmount();

    // Render Home and verify ActiveBookingBanner appears without exposing raw phone
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppShell />
      </MemoryRouter>,
    );

    const banner = await screen.findByLabelText(/Active order or reservation/i);
    expect(banner).toHaveTextContent('ORD-20261217-TRK101');
    expect(banner).not.toHaveTextContent('9876543210');

    // Open TrackOrderDrawer from banner
    fireEvent.click(
      screen.getByRole('button', { name: /Track \/ Cancel/i }),
    );

    const dialog = await screen.findByRole('dialog', {
      name: /Track & Cancel Booking/i,
    });
    expect(dialog).toBeInTheDocument();

    // Wait for auto-lookup result and perform two-step Oxblood cancellation
    const cancelTrigger = await screen.findByRole('button', {
      name: /^Cancel Order$/i,
    });
    fireEvent.click(cancelTrigger);

    const confirmBtn = await screen.findByRole('button', {
      name: /Confirm Cancellation/i,
    });
    fireEvent.click(confirmBtn);

    expect(
      await screen.findByText(/Order ORD-20261217-TRK101 has been cancelled/i),
    ).toBeInTheDocument();

    // Banner disappears once order is cancelled
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /Track & Cancel Booking/i }),
      ).not.toBeInTheDocument();
    });
    expect(
      screen.queryByLabelText(/Active order or reservation/i),
    ).not.toBeInTheDocument();
  });

  it('supports manual reservation lookup and cancellation on /track page', async () => {
    const trackedRes: TrackedReservationDto = {
      kind: 'RESERVATION',
      code: 'RES-CAMPUS1',
      confirmationCode: 'RES-CAMPUS1',
      trackingToken: 'tok_high_entropy_res_track_00001',
      reservationDate: '2026-12-20',
      slotTime: '18:30',
      durationMinutes: 90,
      partySize: 4,
      customerName: 'Meera & Kabir',
      status: 'CONFIRMED',
      timezone: 'Asia/Kolkata',
      cancellationCutoffMinutes: 120,
      canCancel: true,
      cancellationBlockedReason: null,
      cancelledAt: null,
      createdAt: '2026-12-17T08:00:00.000Z',
      updatedAt: '2026-12-17T08:00:00.000Z',
    };

    const cancelledRes: TrackedReservationDto = {
      ...trackedRes,
      status: 'CANCELLED',
      canCancel: false,
      cancellationBlockedReason: 'This reservation has already been cancelled.',
      cancelledAt: '2026-12-17T09:00:00.000Z',
    };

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
      if (url.includes('/track/RES-CAMPUS1/cancel') && init?.method === 'PATCH') {
        return Promise.resolve(
          new Response(JSON.stringify({ data: cancelledRes }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      if (url.includes('/track/RES-CAMPUS1')) {
        return Promise.resolve(
          new Response(JSON.stringify({ data: trackedRes }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }
      return Promise.resolve(new Response('Not Found', { status: 404 }));
    });

    render(
      <MemoryRouter initialEntries={['/track']}>
        <AppShell />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Track or Cancel a Booking/i,
      }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Booking \/ Order Code/i), {
      target: { value: 'RES-CAMPUS1' },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: '+91 9876501234' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Track Booking/i }));

    expect(
      await screen.findByRole('heading', { level: 4, name: 'RES-CAMPUS1' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Meera & Kabir/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /^Cancel Reservation$/i }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Cancellation/i }),
    );

    expect(
      await screen.findByText(/Reservation RES-CAMPUS1 has been cancelled/i),
    ).toBeInTheDocument();
  });

  it('renders TestimonialsSection and VisitCampusSection on HomePage', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ data: PROVISIONAL_PUBLIC_SETTINGS }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppShell />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(/Voices from Campus & Kota/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Rohan Kulkarni/i)).toBeInTheDocument();
    expect(screen.getByText(/Ananya Sharma/i)).toBeInTheDocument();
    expect(screen.getByText(/Dr. Vikramaditya Rao/i)).toBeInTheDocument();
    expect(screen.getByText(/Meera & Kabir/i)).toBeInTheDocument();

    expect(screen.getByText(/Visit Us · Ranpur, Kota/i)).toBeInTheDocument();
    expect(screen.getByText(/25\.0498° N, 75\.8330° E/i)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Get Directions/i }),
    ).toHaveAttribute('href', PROVISIONAL_PUBLIC_SETTINGS.mapUrl);
  });
});
