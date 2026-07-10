import { AggregateRoot, Result, UUID } from "../../../../shared/kernel";
import { OrderCancelled, OrderCreated } from "../../contracts/events";

export type OrderStatus = "PENDING" | "CANCELLED" | "FINISHED";

export interface OrderItem {
  productId: string;
  quantity: number;
  priceCents: number;
}

interface OrderProps {
  customerId: string;
  items: OrderItem[];
  status: OrderStatus;
}

/**
 * Order — Aggregate Root. Dono de suas invariantes (itens, total, transições
 * de status) e dos eventos que emite.
 */
export class Order extends AggregateRoot {
  private props: OrderProps;

  private constructor(props: OrderProps, id?: UUID) {
    super(id);
    this.props = props;
  }

  get customerId(): string {
    return this.props.customerId;
  }
  get items(): ReadonlyArray<OrderItem> {
    return this.props.items;
  }
  get status(): OrderStatus {
    return this.props.status;
  }
  get totalCents(): number {
    return this.props.items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0);
  }

  static create(input: { customerId: string; items: OrderItem[] }): Result<Order> {
    if (!input.customerId) return Result.fail("customerId is required");
    if (!input.items || input.items.length === 0) {
      return Result.fail("Order must have at least one item");
    }
    for (const item of input.items) {
      if (item.quantity <= 0) return Result.fail("Item quantity must be positive");
      if (item.priceCents < 0) return Result.fail("Item price must not be negative");
    }

    const order = new Order({
      customerId: input.customerId,
      items: input.items,
      status: "PENDING",
    });
    order.addDomainEvent(
      new OrderCreated(order.id.value, {
        orderId: order.id.value,
        customerId: order.customerId,
        totalCents: order.totalCents,
        items: order.items.map((i) => ({ ...i })),
      }),
    );
    return Result.ok(order);
  }

  static rehydrate(props: {
    id: string;
    customerId: string;
    status: OrderStatus;
    items: OrderItem[];
  }): Order {
    return new Order(
      { customerId: props.customerId, items: props.items, status: props.status },
      UUID.from(props.id),
    );
  }

  cancel(): Result<void> {
    if (this.props.status !== "PENDING") {
      return Result.fail(`Cannot cancel an order with status ${this.props.status}`);
    }
    this.props.status = "CANCELLED";
    this.addDomainEvent(
      new OrderCancelled(this.id.value, { orderId: this.id.value, customerId: this.customerId }),
    );
    return Result.ok();
  }

  finish(): Result<void> {
    if (this.props.status !== "PENDING") {
      return Result.fail(`Cannot finish an order with status ${this.props.status}`);
    }
    this.props.status = "FINISHED";
    return Result.ok();
  }
}
