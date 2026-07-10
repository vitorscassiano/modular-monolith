import { DomainEvent } from "../../../shared/kernel";

export interface StockReservedPayload {
  orderId: string;
  reservations: { productId: string; quantity: number }[];
}

export class StockReserved extends DomainEvent<StockReservedPayload> {
  static readonly EVENT_NAME = "inventory.StockReserved";
  readonly eventName = StockReserved.EVENT_NAME;
  readonly module = "inventory";

  constructor(
    readonly aggregateId: string,
    readonly payload: StockReservedPayload,
  ) {
    super();
  }
}

export interface StockReleasedPayload {
  orderId: string;
}

export class StockReleased extends DomainEvent<StockReleasedPayload> {
  static readonly EVENT_NAME = "inventory.StockReleased";
  readonly eventName = StockReleased.EVENT_NAME;
  readonly module = "inventory";

  constructor(
    readonly aggregateId: string,
    readonly payload: StockReleasedPayload,
  ) {
    super();
  }
}
