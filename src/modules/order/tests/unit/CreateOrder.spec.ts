import { describe, expect, it } from "vitest";
import { FakeEventBus } from "../../../../shared/testing/FakeEventBus";
import type { CustomerFacade } from "../../../customer";
import { CreateOrder, CustomerNotFoundError } from "../../application/commands/CreateOrder";
import type { Order } from "../../domain/entities/Order";
import type { OrderRepository } from "../../domain/repositories/OrderRepository";
import { OrderCreated } from "../../contracts/events";

class FakeOrderRepository implements OrderRepository {
  readonly saved: Order[] = [];
  async save(order: Order): Promise<void> {
    this.saved.push(order);
  }
  async findById(): Promise<Order | null> {
    return null;
  }
}

const facadeWith = (existing: boolean): CustomerFacade => ({
  findById: async () => null,
  exists: async () => existing,
});

describe("CreateOrder", () => {
  const items = [{ productId: "p1", quantity: 2, priceCents: 500 }];

  it("cria pedido válido e publica OrderCreated com total calculado", async () => {
    const repo = new FakeOrderRepository();
    const bus = new FakeEventBus();
    const useCase = new CreateOrder(repo, bus, facadeWith(true));

    const result = await useCase.execute({ customerId: "c1", items });

    expect(result.isRight()).toBe(true);
    expect(repo.saved).toHaveLength(1);
    const event = bus.published[0] as OrderCreated;
    expect(event.eventName).toBe(OrderCreated.EVENT_NAME);
    expect(event.payload.totalCents).toBe(1000);
  });

  it("recusa pedido quando cliente não existe (via Facade)", async () => {
    const repo = new FakeOrderRepository();
    const bus = new FakeEventBus();
    const useCase = new CreateOrder(repo, bus, facadeWith(false));

    const result = await useCase.execute({ customerId: "ghost", items });

    expect(result.isLeft()).toBe(true);
    if (result.isLeft()) expect(result.value).toBeInstanceOf(CustomerNotFoundError);
    expect(bus.published).toHaveLength(0);
  });
});
