import {
  normalizeCustomerPhone,
  TRACKING_TOKEN_REGEX,
  type CreateOrderRequestDto,
  type OrderStatus,
  type PublicOrderTrackingDto,
} from '@cafe/shared';
import { HttpError } from '../../lib/http-error.js';
import type { CreateOrderResult, OrderRepository } from './repository.js';

export class OrderService {
  constructor(
    private readonly repository: OrderRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async createOrder(input: CreateOrderRequestDto): Promise<CreateOrderResult> {
    const normalizedPhone = normalizeCustomerPhone(input.customerPhone);
    if (!normalizedPhone) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Please enter a valid mobile number.',
      );
    }

    return this.repository.createOrder({
      input,
      normalizedPhone,
      now: this.now(),
    });
  }

  async trackOrderByToken(rawToken: string): Promise<PublicOrderTrackingDto> {
    const token = rawToken.trim();
    if (!TRACKING_TOKEN_REGEX.test(token)) {
      throw new HttpError(404, 'NOT_FOUND', 'Order not found');
    }

    const order = await this.repository.findPublicOrderByToken(token);
    if (!order) {
      throw new HttpError(404, 'NOT_FOUND', 'Order not found');
    }

    return order;
  }

  async transitionOrderStatus(
    orderId: string,
    nextStatus: OrderStatus,
  ): Promise<PublicOrderTrackingDto> {
    return this.repository.transitionOrderStatus(orderId, nextStatus);
  }
}
