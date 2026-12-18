import { describe, expect, it } from 'vitest';
import {
  ACTIVE_RESERVATION_STATUSES,
  canTransitionOrderStatus,
  canTransitionPaymentStatus,
  canTransitionReservationStatus,
  countsTowardSlotCapacity,
  SelectedOptionSnapshotSchema,
} from '../src/index.js';

describe('domain state machines and capacity rules', () => {
  it('enforces valid order status transitions', () => {
    expect(canTransitionOrderStatus('PENDING', 'CONFIRMED')).toBe(true);
    expect(canTransitionOrderStatus('CONFIRMED', 'PREPARING')).toBe(true);
    expect(canTransitionOrderStatus('PREPARING', 'READY')).toBe(true);
    expect(canTransitionOrderStatus('READY', 'COMPLETED')).toBe(true);

    expect(canTransitionOrderStatus('PENDING', 'COMPLETED')).toBe(false);
    expect(canTransitionOrderStatus('COMPLETED', 'CANCELLED')).toBe(false);
    expect(canTransitionOrderStatus('CANCELLED', 'CONFIRMED')).toBe(false);
  });

  it('enforces valid payment status transitions', () => {
    expect(canTransitionPaymentStatus('UNPAID', 'PAID')).toBe(true);
    expect(canTransitionPaymentStatus('UNPAID', 'WAIVED')).toBe(true);
    expect(canTransitionPaymentStatus('PAID', 'REFUNDED')).toBe(true);

    expect(canTransitionPaymentStatus('WAIVED', 'PAID')).toBe(false);
    expect(canTransitionPaymentStatus('REFUNDED', 'PAID')).toBe(false);
  });

  it('enforces valid reservation status transitions and active capacity rules', () => {
    expect(canTransitionReservationStatus('CONFIRMED', 'SEATED')).toBe(true);
    expect(canTransitionReservationStatus('SEATED', 'COMPLETED')).toBe(true);
    expect(canTransitionReservationStatus('CONFIRMED', 'CANCELLED')).toBe(true);
    expect(canTransitionReservationStatus('CANCELLED', 'CONFIRMED')).toBe(false);
    expect(canTransitionReservationStatus('NO_SHOW', 'SEATED')).toBe(false);

    expect(ACTIVE_RESERVATION_STATUSES).toEqual(['CONFIRMED', 'SEATED']);
    expect(countsTowardSlotCapacity('CONFIRMED')).toBe(true);
    expect(countsTowardSlotCapacity('SEATED')).toBe(true);
    expect(countsTowardSlotCapacity('COMPLETED')).toBe(false);
    expect(countsTowardSlotCapacity('CANCELLED')).toBe(false);
    expect(countsTowardSlotCapacity('NO_SHOW')).toBe(false);
  });

  it('validates integer paise option snapshots', () => {
    expect(
      SelectedOptionSnapshotSchema.safeParse({
        groupName: 'Milk',
        optionName: 'Oat Milk',
        priceDeltaPaise: 4000,
      }).success,
    ).toBe(true);

    expect(
      SelectedOptionSnapshotSchema.safeParse({
        groupName: 'Milk',
        optionName: 'Oat Milk',
        priceDeltaPaise: 40.5,
      }).success,
    ).toBe(false);
  });
});
