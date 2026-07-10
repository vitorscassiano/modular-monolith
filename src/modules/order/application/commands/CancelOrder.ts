import { Either, left, right } from "../../../../shared/kernel";
import type { EventBus } from "../../../../platform/events";
import type { OrderRepository } from "../../domain/repositories/OrderRepository";

export class OrderNotFoundError extends Error {
  constructor(id: string) {
    super(`Order not found: ${id}`);
    this.name = "OrderNotFoundError";
  }
}

export class OrderStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderStateError";
  }
}

export class CancelOrder {
  constructor(
    private readonly repository: OrderRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(orderId: string): Promise<Either<OrderNotFoundError | OrderStateError, void>> {
    const order = await this.repository.findById(orderId);
    if (!order) return left(new OrderNotFoundError(orderId));

    const cancelled = order.cancel();
    if (cancelled.isFailure) return left(new OrderStateError(cancelled.error!));

    await this.repository.save(order);
    await this.eventBus.publishAll(order.pullDomainEvents());
    return right(undefined);
  }
}
