import { Either, left, right } from "../../../../shared/kernel";
import type { EventBus } from "../../../../platform/events";
import type { Logger } from "../../../../platform/logging";
import { StockReserved } from "../../contracts/events";
import type { ProductRepository } from "../../domain/repositories/ProductRepository";

export interface ReserveStockInput {
  orderId: string;
  items: { productId: string; quantity: number }[];
}

export class StockUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StockUnavailableError";
  }
}

/**
 * Reserva estoque para os itens de um pedido. Disparado (indiretamente, via
 * event handler) quando OrderCreated é publicado. Ao concluir, emite
 * StockReserved — que por sua vez alimenta Billing/Notification.
 */
export class ReserveStock {
  constructor(
    private readonly repository: ProductRepository,
    private readonly eventBus: EventBus,
    private readonly logger: Logger,
  ) {}

  async execute(input: ReserveStockInput): Promise<Either<StockUnavailableError, void>> {
    const reservations: { productId: string; quantity: number }[] = [];

    for (const item of input.items) {
      const product = await this.repository.findById(item.productId);
      if (!product) {
        this.logger.warn(
          { productId: item.productId, orderId: input.orderId },
          "product not found, skipping reservation",
        );
        continue;
      }
      const reserved = product.reserve(item.quantity);
      if (reserved.isFailure) return left(new StockUnavailableError(reserved.error!));

      await this.repository.save(product);
      reservations.push({ productId: item.productId, quantity: item.quantity });
    }

    await this.eventBus.publish(new StockReserved(input.orderId, { orderId: input.orderId, reservations }));
    return right(undefined);
  }
}
