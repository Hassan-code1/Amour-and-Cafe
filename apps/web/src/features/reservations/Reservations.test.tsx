import {
  PROVISIONAL_PUBLIC_SETTINGS,
  type PublicReservationTrackingDto,
  type ReservationAvailabilityDto,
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

function getRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
}

function buildAvailability(
  date: string,
  partySize: number,
  slot1800Remaining: number,
  slot1830Remaining = 12,
): ReservationAvailabilityDto {
  return {
    date,
    partySize,
    timezone: 'Asia/Kolkata',
    slotIntervalMinutes: 30,
    slotDurationMinutes: 90,
    maxCoversPerSlot: 24,
    maxPartySize: 8,
    bookingAdvanceDays: 14,
    minBookingNoticeMinutes: 60,
    cancellationCutoffMinutes: 120,
    isBookableDate: true,
    unavailableReason: null,
    unavailableMessage: null,
    blackoutReason: null,
    businessHours: {
      isOpen: true,
      openTime: '08:00',
      closeTime: '22:00',
    },
    slots: [
      {
        slotTime: '18:00',
        label: '6:00 PM',
        remainingCovers: slot1800Remaining,
        maxCovers: 24,
        available: slot1800Remaining >= partySize,
        unavailableReason:
          slot1800Remaining === 0
            ? 'FULL'
            : slot1800Remaining < partySize
              ? 'INSUFFICIENT_CAPACITY'
              : null,
      },
      {
        slotTime: '18:30',
        label: '6:30 PM',
        remainingCovers: slot1830Remaining,
        maxCovers: 24,
        available: slot1830Remaining >= partySize,
        unavailableReason: null,
      },
    ],
  };
}

describe('Slot-based reservation UI and conflict recovery', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.head.innerHTML = '';
    document.title = '';
  });

  it('books a table, handles 409 slot conflict with refreshed availability, shows confirmation code, and supports cancellation', async () => {
    const confirmedReservation: PublicReservationTrackingDto = {
      confirmationCode: 'RES-K7M4NP',
      trackingToken: 'res_tok_high_entropy_token_000001',
      reservationDate: '2026-12-18',
      slotTime: '18:30',
      durationMinutes: 90,
      partySize: 4,
      customerName: 'Meera Krishnan',
      status: 'CONFIRMED',
      timezone: 'Asia/Kolkata',
      cancellationCutoffMinutes: 120,
      canCancel: true,
      cancellationBlockedReason: null,
      cancelledAt: null,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };

    const cancelledReservation: PublicReservationTrackingDto = {
      ...confirmedReservation,
      status: 'CANCELLED',
      canCancel: false,
      cancellationBlockedReason: 'This reservation has already been cancelled.',
      cancelledAt: '2026-12-14T10:05:00.000Z',
      updatedAt: '2026-12-14T10:05:00.000Z',
    };

    let currentTracked = confirmedReservation;
    let postAttempt = 0;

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

      if (url.includes('/reservations/availability')) {
        const parsedUrl = new URL(url, 'http://localhost');
        const date = parsedUrl.searchParams.get('date') ?? '2026-12-18';
        const partySize = Number(
          parsedUrl.searchParams.get('partySize') ?? '2',
        );
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: buildAvailability(date, partySize, 6, 12),
            }),
            {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        );
      }

      if (url.endsWith('/reservations') && init?.method === 'POST') {
        postAttempt += 1;
        if (postAttempt === 1) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                error: {
                  code: 'CONFLICT',
                  message:
                    'This time slot no longer has enough seats for your party. Please choose another available time.',
                  details: {
                    reason: 'FULL',
                    availability: buildAvailability('2026-12-18', 4, 0, 12),
                  },
                },
              }),
              {
                status: 409,
                headers: { 'Content-Type': 'application/json' },
              },
            ),
          );
        }

        return Promise.resolve(
          new Response(JSON.stringify({ data: confirmedReservation }), {
            status: 201,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }

      if (
        url.includes('/reservations/track/res_tok_high_entropy_token_000001/cancel') &&
        init?.method === 'POST'
      ) {
        currentTracked = cancelledReservation;
        return Promise.resolve(
          new Response(JSON.stringify({ data: cancelledReservation }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }

      if (url.includes('/reservations/track/res_tok_high_entropy_token_000001')) {
        return Promise.resolve(
          new Response(JSON.stringify({ data: currentTracked }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }

      return Promise.resolve(new Response('Not Found', { status: 404 }));
    });

    render(
      <MemoryRouter initialEntries={['/reserve']}>
        <AppShell />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: /Reserve a Table/i }),
    ).toBeInTheDocument();

    // Select party size 4 and date
    fireEvent.change(screen.getByLabelText(/Party Size/i), {
      target: { value: '4' },
    });
    fireEvent.change(screen.getByLabelText(/Reservation Date/i), {
      target: { value: '2026-12-18' },
    });

    // Wait for 6:00 PM slot and select it
    const slot6pm = await screen.findByRole('button', { name: /6:00 PM/i });
    fireEvent.click(slot6pm);

    // Fill guest details
    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: 'Meera Krishnan' },
    });
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: '9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Special Requests/i), {
      target: { value: 'Corner table near window' },
    });

    // First submit triggers 409 conflict with refreshed availability (6:00 PM now Full)
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Reservation/i }),
    );

    expect(
      await screen.findByText(/Slot availability updated/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /6:00 PM/i })).toBeDisabled();

    // Pick refreshed available slot 6:30 PM and resubmit
    fireEvent.click(screen.getByRole('button', { name: /6:30 PM/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Reservation/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: /Table Confirmed · RES-K7M4NP/i,
        }),
      ).toBeInTheDocument();
    });

    expect(screen.getAllByText('RES-K7M4NP').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/9876543210/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Corner table near window/)).not.toBeInTheDocument();

    // Self-cancel reservation
    fireEvent.click(
      screen.getByRole('button', { name: /Cancel Reservation/i }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Cancellation/i }),
    );

    expect(
      await screen.findByText(/Your reservation has been cancelled/i),
    ).toBeInTheDocument();
  });
});
