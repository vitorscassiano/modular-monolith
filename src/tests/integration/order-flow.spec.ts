import { describe, expect, it } from "vitest";
import { runWithCorrelation } from "../../shared/kernel";
import type { Logger } from "../../platform/logging";
import { FakeEventBus } from "../../shared/testing/FakeEventBus";

import type { CustomerFacade } from "../../modules/customer";
import { CreateOrder } from "../../modules/order/application/commands/CreateOrder";
import type { Order } from "../../modules/order/domain/entities/Order";
import type { OrderRepository } from "../../modules/order/domain/repositories/OrderRepository";
import { OrderCreated } from "../../modules/order/contracts/events";

import { ReserveStock } from "../../modules/inventory/application/commands/ReserveStock";
import type { ProcessedEventRepository } from "../../modules/inventory/domain/repositories/ProcessedEventRepository";
import { registerInventorySubscriptions } from "../../modules/inventory/application/subscriptions";
import { Product } from "../../modules/inventory/domain/entities/Product";
import type { ProductRepository } from "../../modules/inventory/domain/repositories/ProductRepository";
import { StockReserved } from "../../modules/inventory/contracts/events";

import { GenerateInvoice } from "../../modules/billing/application/commands/GenerateInvoice";
import { registerBillingSubscriptions } from "../../modules/billing/application/subscriptions";
import type { Invoice } from "../../modules/billing/domain/entities/Invoice";
import type { InvoiceRepository } from "../../modules/billing/domain/repositories/InvoiceRepository";
import { InvoiceGenerated } from "../../modules/billing/contracts/events";

import { NotificationService } from "../../modules/notification/application/NotificationService";
import type { ProcessedEventRepository as NotificationProcessedEventRepository } from "../../modules/notification/domain/repositories/ProcessedEventRepository";
import { registerNotificationSubscriptions } from "../../modules/notification/application/subscriptions";
import type { NotificationMessage, Notifier } from "../../modules/notification/application/ports/Notifier";

/**
 * Prova de fogo da arquitetura: um único CreateOrder dispara, via Event Bus,
 * a reação de Inventory, Billing e Notification — sem que Order conheça
 * qualquer um deles. Demonstra o desacoplamento e a cadeia de eventos.
 */

const silentLogger = { warn: () => {}, info: () => {}, error: () => {}, debug: () => {} } as unknown as Logger;

class FakeOrderRepo implements OrderRepository {
  async save(_: Order): Promise<void> {}
  async findById(): Promise<Order | null> {
    return null;
  }
}

class FakeProductRepo implements ProductRepository {
  private product = Product.rehydrate({
    id: "p1",
    sku: "SKU-1",
    name: "Produto 1",
    available: 10,
    reserved: 0,
  });
  async findById(id: string): Promise<Product | null> {
    return id === "p1" ? this.product : null;
  }
  async save(product: Product): Promise<void> {
    this.product = product;
  }
}

class FakeProcessedEventRepo implements ProcessedEventRepository {
  private readonly seen = new Set<string>();
  async has(eventId: string): Promise<boolean> {
    return this.seen.has(eventId);
  }
  async markProcessed(eventId: string): Promise<void> {
    this.seen.add(eventId);
  }
}

class FakeInvoiceRepo implements InvoiceRepository {
  readonly saved: Invoice[] = [];
  async save(invoice: Invoice): Promise<void> {
    this.saved.push(invoice);
  }
  async findByOrderId(): Promise<Invoice | null> {
    return null;
  }
}

class CapturingNotifier implements Notifier {
  readonly sent: NotificationMessage[] = [];
  async send(message: NotificationMessage): Promise<void> {
    this.sent.push(message);
  }
}

class FakeNotificationProcessedEventRepo implements NotificationProcessedEventRepository {
  private readonly seen = new Set<string>();
  async has(eventId: string): Promise<boolean> {
    return this.seen.has(eventId);
  }
  async markProcessed(eventId: string): Promise<void> {
    this.seen.add(eventId);
  }
}

const facade: CustomerFacade = { findById: async () => null, exists: async () => true };

describe("Fluxo Criar Pedido (event-driven, in-memory)", () => {
  it("OrderCreated encadeia StockReserved, InvoiceGenerated e notificações", async () => {
    const bus = new FakeEventBus();

    // Módulos assinam seus eventos, exatamente como no composition root.
    registerInventorySubscriptions(
      bus,
      new ReserveStock(new FakeProductRepo(), new FakeProcessedEventRepo(), bus, silentLogger),
    );
    registerBillingSubscriptions(bus, new GenerateInvoice(new FakeInvoiceRepo(), bus));
    const notifier = new CapturingNotifier();
    registerNotificationSubscriptions(
      bus,
      new NotificationService(notifier, new FakeNotificationProcessedEventRepo()),
    );

    const createOrder = new CreateOrder(new FakeOrderRepo(), bus, facade);
    const result = await runWithCorrelation(
      { correlationId: "corr-test-1", requestId: "req-test-1" },
      () =>
        createOrder.execute({
          customerId: "c1",
          items: [{ productId: "p1", quantity: 2, priceCents: 500 }],
        }),
    );

    expect(result.isRight()).toBe(true);

    const names = bus.namesOf();
    expect(names).toContain(OrderCreated.EVENT_NAME);
    expect(names).toContain(StockReserved.EVENT_NAME);
    expect(names).toContain(InvoiceGenerated.EVENT_NAME);

    // Notification reagiu a OrderCreated (push) e InvoiceGenerated (sms).
    const channels = notifier.sent.map((m) => m.channel).sort();
    expect(channels).toEqual(["push", "sms"]);

    // Todos os eventos compartilham o mesmo correlationId da operação.
    const correlationIds = new Set(bus.published.map((e) => e.correlationId));
    expect(correlationIds.size).toBe(1);
  });
});
