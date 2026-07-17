import { describe, expect, it } from "vitest";
import { FakeEventBus } from "../../../../shared/testing/FakeEventBus";
import type { Logger } from "../../../../platform/logging";
import { ReserveStock, StockUnavailableError } from "../../application/commands/ReserveStock";
import type { ProcessedEventRepository } from "../../domain/repositories/ProcessedEventRepository";
import { Product } from "../../domain/entities/Product";
import type { ProductRepository } from "../../domain/repositories/ProductRepository";
import { OrderCreated } from "../../../order/contracts/events";
import { StockReserved } from "../../contracts/events";

const silentLogger = { warn: () => {}, info: () => {}, error: () => {}, debug: () => {} } as unknown as Logger;

class FakeProductRepo implements ProductRepository {
  product: Product;
  saveCalls = 0;
  constructor(available: number, reserved = 0) {
    this.product = Product.rehydrate({
      id: "p1",
      sku: "SKU-1",
      name: "Produto 1",
      available,
      reserved,
    });
  }
  async findById(id: string): Promise<Product | null> {
    return id === "p1" ? this.product : null;
  }
  async save(product: Product): Promise<void> {
    this.product = product;
    this.saveCalls += 1;
  }
}

class FakeProcessedEventRepo implements ProcessedEventRepository {
  readonly processed = new Set<string>();
  hasCalls = 0;
  markCalls = 0;
  async has(eventId: string): Promise<boolean> {
    this.hasCalls += 1;
    return this.processed.has(eventId);
  }
  async markProcessed(eventId: string): Promise<void> {
    this.markCalls += 1;
    this.processed.add(eventId);
  }
}

const items = [{ productId: "p1", quantity: 2, priceCents: 500 }];

function makeOrderCreatedEvent(): OrderCreated {
  return new OrderCreated("order-1", {
    orderId: "order-1",
    customerId: "c1",
    totalCents: 1000,
    items,
  });
}

describe("ReserveStock idempotência por eventId", () => {
  it("reserva estoque na primeira execução e marca eventId como processado", async () => {
    const products = new FakeProductRepo(10);
    const processedEvents = new FakeProcessedEventRepo();
    const bus = new FakeEventBus();
    const useCase = new ReserveStock(products, processedEvents, bus, silentLogger);

    const event = makeOrderCreatedEvent();
    const result = await useCase.execute({
      eventId: event.eventId,
      eventName: event.eventName,
      orderId: event.payload.orderId,
      items: event.payload.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    });

    expect(result.isRight()).toBe(true);
    if (result.isRight()) expect(result.value).toBe("RESERVED");

    expect(products.product.available).toBe(8);
    expect(products.product.reserved).toBe(2);
    expect(processedEvents.processed.has(event.eventId)).toBe(true);
    expect(processedEvents.markCalls).toBe(1);
    expect(bus.namesOf()).toContain(StockReserved.EVENT_NAME);
  });

  it("skip numa redelivery do mesmo eventId: não reserva de novo, não republica", async () => {
    const products = new FakeProductRepo(10);
    const processedEvents = new FakeProcessedEventRepo();
    const bus = new FakeEventBus();
    const useCase = new ReserveStock(products, processedEvents, bus, silentLogger);

    const event = makeOrderCreatedEvent();
    const input = {
      eventId: event.eventId,
      eventName: event.eventName,
      orderId: event.payload.orderId,
      items: event.payload.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    };

    await useCase.execute(input);
    const beforeAvailable = products.product.available;
    const beforeReserved = products.product.reserved;
    const beforeSaves = products.saveCalls;

    // Redelivery: mesmo eventId chegando de novo.
    const second = await useCase.execute(input);

    expect(second.isRight()).toBe(true);
    if (second.isRight()) expect(second.value).toBe("ALREADY_PROCESSED");

    // Estoque permanece como ficou na primeira reserva (sem dobrar).
    expect(products.product.available).toBe(beforeAvailable);
    expect(products.product.reserved).toBe(beforeReserved);
    expect(products.saveCalls).toBe(beforeSaves);
    // Nenhum StockReserved adicional publicado.
    expect(bus.published.filter((e) => e.eventName === StockReserved.EVENT_NAME)).toHaveLength(1);
  });

  it("diferentes eventIds reservam normalmente (sem falso negativo)", async () => {
    const products = new FakeProductRepo(20);
    const processedEvents = new FakeProcessedEventRepo();
    const bus = new FakeEventBus();
    const useCase = new ReserveStock(products, processedEvents, bus, silentLogger);

    const first = makeOrderCreatedEvent();
    await useCase.execute({
      eventId: first.eventId,
      eventName: first.eventName,
      orderId: first.payload.orderId,
      items: first.payload.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    });

    // Segundo pedido = outro eventId distinto.
    const second = new OrderCreated("order-2", {
      orderId: "order-2",
      customerId: "c1",
      totalCents: 1000,
      items,
    });
    const result2 = await useCase.execute({
      eventId: second.eventId,
      eventName: second.eventName,
      orderId: second.payload.orderId,
      items: second.payload.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    });

    expect(result2.isRight()).toBe(true);
    if (result2.isRight()) expect(result2.value).toBe("RESERVED");

    // Ambas reservas aplicadas: 2 + 2 = 4.
    expect(products.product.available).toBe(16);
    expect(products.product.reserved).toBe(4);
    expect(processedEvents.processed.size).toBe(2);
    expect(bus.published.filter((e) => e.eventName === StockReserved.EVENT_NAME)).toHaveLength(2);
  });

  it("em stock insuficiente, NÃO marca eventId (redelivery pode reconsiderar)", async () => {
    const products = new FakeProductRepo(1); // só 1 unidade
    const processedEvents = new FakeProcessedEventRepo();
    const bus = new FakeEventBus();
    const useCase = new ReserveStock(products, processedEvents, bus, silentLogger);

    const event = makeOrderCreatedEvent();
    const result = await useCase.execute({
      eventId: event.eventId,
      eventName: event.eventName,
      orderId: event.payload.orderId,
      items: event.payload.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    });

    expect(result.isLeft()).toBe(true);
    if (result.isLeft()) expect(result.value).toBeInstanceOf(StockUnavailableError);

    // eventId NÃO persistido: uma futura redelivery (após reposição) pode tentar de novo.
    expect(processedEvents.processed.has(event.eventId)).toBe(false);
    expect(processedEvents.markCalls).toBe(0);
    // Nada publicado.
    expect(bus.published).toHaveLength(0);
  });
});