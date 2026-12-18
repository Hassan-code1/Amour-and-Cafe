import {
  normalizeCustomerPhone,
  TRACKING_TOKEN_REGEX,
  type CreateReservationRequestDto,
  type PublicReservationTrackingDto,
  type ReservationAvailabilityDto,
} from '@cafe/shared';
import { HttpError } from '../../lib/http-error.js';
import type {
  CreateReservationResult,
  GetAvailabilityQuery,
  ReservationRepository,
} from './repository.js';

export class ReservationService {
  constructor(
    private readonly repository: ReservationRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getAvailability(
    query: GetAvailabilityQuery,
  ): Promise<ReservationAvailabilityDto> {
    return this.repository.getAvailability(query, this.now());
  }

  async createReservation(
    input: CreateReservationRequestDto,
  ): Promise<CreateReservationResult> {
    const normalizedPhone = normalizeCustomerPhone(input.customerPhone);
    if (!normalizedPhone) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Please enter a valid mobile number.',
      );
    }

    return this.repository.createReservation({
      input,
      normalizedPhone,
      now: this.now(),
    });
  }

  async trackReservationByToken(
    rawToken: string,
  ): Promise<PublicReservationTrackingDto> {
    const token = rawToken.trim();
    if (!TRACKING_TOKEN_REGEX.test(token)) {
      throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
    }

    const reservation = await this.repository.findPublicReservationByToken(
      token,
      this.now(),
    );
    if (!reservation) {
      throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
    }

    return reservation;
  }

  async cancelReservationByToken(
    rawToken: string,
  ): Promise<PublicReservationTrackingDto> {
    const token = rawToken.trim();
    if (!TRACKING_TOKEN_REGEX.test(token)) {
      throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
    }

    return this.repository.cancelReservationByToken(token, this.now());
  }
}
