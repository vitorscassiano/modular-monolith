import { DomainEvent } from "../../../shared/kernel";

export interface OrderItemPayload {
  productId: string;
  quantity: number;
  priceCents: number;
}

export interface OrderCreatedPayload {
  orderId: string;
  customerId: string;
  totalCents: number;
  items: OrderItemPayload[];
}

export class OrderCreated extends DomainEvent<OrderCreatedPayload> {
  static readonly EVENT_NAME = "order.OrderCreated";
  readonly eventName = OrderCreated.EVENT_NAME;
  readonly module = "order";

  constructor(
    readonly aggregateId: string,
    readonly payload: OrderCreatedPayload,
  ) {
    super();
  }
}

export interface OrderCancelledPayload {
  orderId: string;
  customerId: string;
}

export class OrderCancelled extends DomainEvent<OrderCancelledPayload> {
  static readonly EVENT_NAME = "order.OrderCancelled";
  readonly eventName = OrderCancelled.EVENT_NAME;
  readonly module = "order";

  constructor(
    readonly aggregateId: string,
    readonly payload: OrderCancelledPayload,
  ) {
    super();
  }
}
