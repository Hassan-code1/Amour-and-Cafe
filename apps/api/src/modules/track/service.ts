import {
  getOrderCancellationEligibility,
  normalizeCustomerPhone,
  normalizeTrackCode,
  TRACK_CODE_REGEX,
  type PublicOrderTrackingDto,
  type PublicReservationTrackingDto,
  type TrackedBookingDto,
  type TrackedOrderDto,
  type TrackedReservationDto,
} from '@cafe/shared';
import { HttpError } from '../../lib/http-error.js';
import type { OrderRepository } from '../orders/repository.js';
import type { ReservationRepository } from '../reservations/repository.js';

function mapOrderToTrackedBooking(order: PublicOrderTrackingDto): TrackedOrderDto {
  const eligibility = getOrderCancellationEligibility(order.status);
  return {
    kind: 'ORDER',
    code: order.orderNumber,
    orderNumber: order.orderNumber,
    trackingToken: order.trackingToken,
    fulfilmentType: order.fulfilmentType,
    tableLabel: order.tableLabel,
    customerName: order.customerName,
    status: order.status,
    canCancel: eligibility.canCancel,
    cancellationBlockedReason: eligibility.cancellationBlockedReason,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    currency: order.currency,
    subtotalPaise: order.subtotalPaise,
    taxPaise: order.taxPaise,
    totalPaise: order.totalPaise,
    estimatedReadyAt: order.estimatedReadyAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    items: order.items,
  };
}

function mapReservationToTrackedBooking(
  reservation: PublicReservationTrackingDto,
): TrackedReservationDto {
  return {
    kind: 'RESERVATION',
    code: reservation.confirmationCode,
    confirmationCode: reservation.confirmationCode,
    trackingToken: reservation.trackingToken,
    reservationDate: reservation.reservationDate,
    slotTime: reservation.slotTime,
    durationMinutes: reservation.durationMinutes,
    partySize: reservation.partySize,
    customerName: reservation.customerName,
    status: reservation.status,
    timezone: reservation.timezone,
    cancellationCutoffMinutes: reservation.cancellationCutoffMinutes,
    canCancel: reservation.canCancel,
    cancellationBlockedReason: reservation.cancellationBlockedReason,
    cancelledAt: reservation.cancelledAt,
    createdAt: reservation.createdAt,
    updatedAt: reservation.updatedAt,
  };
}

export class TrackService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly reservationRepository: ReservationRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private normalizeCodeAndPhone(
    rawCode: string,
    rawPhone: string,
  ): { code: string; normalizedPhone: string } {
    const normalizedPhone = normalizeCustomerPhone(rawPhone);
    if (!normalizedPhone) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Please enter a valid mobile number.',
      );
    }

    const code = normalizeTrackCode(rawCode);
    if (!TRACK_CODE_REGEX.test(code)) {
      throw new HttpError(
        404,
        'NOT_FOUND',
        'We could not find an order or reservation matching that code and mobile number.',
      );
    }

    return { code, normalizedPhone };
  }

  async lookupBooking(
    rawCode: string,
    rawPhone: string,
  ): Promise<TrackedBookingDto> {
    const { code, normalizedPhone } = this.normalizeCodeAndPhone(
      rawCode,
      rawPhone,
    );
    const now = this.now();

    if (code.startsWith('RES-') || code.startsWith('TBL-')) {
      const reservation =
        await this.reservationRepository.findReservationByCodeAndPhone(
          code,
          normalizedPhone,
          now,
        );
      if (reservation) {
        return mapReservationToTrackedBooking(reservation);
      }
      throw new HttpError(
        404,
        'NOT_FOUND',
        'We could not find a reservation matching that code and mobile number.',
      );
    }

    if (code.startsWith('ORD-') || code.startsWith('AMR-')) {
      const order = await this.orderRepository.findOrderByCodeAndPhone(
        code,
        normalizedPhone,
      );
      if (order) {
        return mapOrderToTrackedBooking(order);
      }
      throw new HttpError(
        404,
        'NOT_FOUND',
        'We could not find an order matching that code and mobile number.',
      );
    }

    const [order, reservation] = await Promise.all([
      this.orderRepository.findOrderByCodeAndPhone(code, normalizedPhone),
      this.reservationRepository.findReservationByCodeAndPhone(
        code,
        normalizedPhone,
        now,
      ),
    ]);

    if (order) {
      return mapOrderToTrackedBooking(order);
    }
    if (reservation) {
      return mapReservationToTrackedBooking(reservation);
    }

    throw new HttpError(
      404,
      'NOT_FOUND',
      'We could not find an order or reservation matching that code and mobile number.',
    );
  }

  async cancelBooking(
    rawCode: string,
    rawPhone: string,
  ): Promise<TrackedBookingDto> {
    const { code, normalizedPhone } = this.normalizeCodeAndPhone(
      rawCode,
      rawPhone,
    );
    const now = this.now();

    if (code.startsWith('RES-') || code.startsWith('TBL-')) {
      const cancelledReservation =
        await this.reservationRepository.cancelReservationByCodeAndPhone(
          code,
          normalizedPhone,
          now,
        );
      return mapReservationToTrackedBooking(cancelledReservation);
    }

    if (code.startsWith('ORD-') || code.startsWith('AMR-')) {
      const cancelledOrder =
        await this.orderRepository.cancelOrderByCodeAndPhone(
          code,
          normalizedPhone,
          now,
        );
      return mapOrderToTrackedBooking(cancelledOrder);
    }

    const existingOrder = await this.orderRepository.findOrderByCodeAndPhone(
      code,
      normalizedPhone,
    );
    if (existingOrder) {
      const cancelledOrder =
        await this.orderRepository.cancelOrderByCodeAndPhone(
          code,
          normalizedPhone,
          now,
        );
      return mapOrderToTrackedBooking(cancelledOrder);
    }

    const existingReservation =
      await this.reservationRepository.findReservationByCodeAndPhone(
        code,
        normalizedPhone,
        now,
      );
    if (existingReservation) {
      const cancelledReservation =
        await this.reservationRepository.cancelReservationByCodeAndPhone(
          code,
          normalizedPhone,
          now,
        );
      return mapReservationToTrackedBooking(cancelledReservation);
    }

    throw new HttpError(
      404,
      'NOT_FOUND',
      'We could not find an order or reservation matching that code and mobile number.',
    );
  }
}
