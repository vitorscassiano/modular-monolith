import { Either, left, right } from "../../../../shared/kernel";
import type { EventBus } from "../../../../platform/events";
// Cross-module: SOMENTE o contrato público do Customer (facade), nunca o repo.
import type { CustomerFacade } from "../../../customer";
import { Order, type OrderItem } from "../../domain/entities/Order";
import type { OrderRepository } from "../../domain/repositories/OrderRepository";

export class CustomerNotFoundError extends Error {
  constructor(customerId: string) {
    super(`Customer not found: ${customerId}`);
    this.name = "CustomerNotFoundError";
  }
}

export class InvalidOrderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidOrderError";
  }
}

export interface CreateOrderInput {
  customerId: string;
  items: OrderItem[];
}

type Failure = CustomerNotFoundError | InvalidOrderError;

/**
 * Caso de uso CreateOrder.
 *
 * Demonstra as 2 formas síncrona/assíncrona de comunicação entre módulos:
 *   - Facade (síncrona): valida o cliente via CustomerFacade.
 *   - Domain Event (assíncrona): publica OrderCreated, que dispara
 *     Inventory -> Billing -> Notification, sem conhecê-los.
 */
export class CreateOrder {
  constructor(
    private readonly repository: OrderRepository,
    private readonly eventBus: EventBus,
    private readonly customers: CustomerFacade,
  ) {}

  async execute(input: CreateOrderInput): Promise<Either<Failure, { id: string }>> {
    const exists = await this.customers.exists(input.customerId);
    if (!exists) return left(new CustomerNotFoundError(input.customerId));

    const created = Order.create(input);
    if (created.isFailure) return left(new InvalidOrderError(created.error!));

    const order = created.getValue();
    await this.repository.save(order);
    await this.eventBus.publishAll(order.pullDomainEvents());

    return right({ id: order.id.value });
  }
}
