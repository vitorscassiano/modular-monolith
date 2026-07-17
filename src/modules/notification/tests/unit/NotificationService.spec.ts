import { describe, expect, it } from "vitest";
import { FakeEventBus } from "../../../../shared/testing/FakeEventBus";
import { CustomerCreated } from "../../../customer";
import { OrderCreated } from "../../../order";
import { InvoiceGenerated } from "../../../billing";
import { NotificationService } from "../../application/NotificationService";
import type { NotificationMessage, Notifier } from "../../application/ports/Notifier";
import type { ProcessedEventRepository } from "../../domain/repositories/ProcessedEventRepository";
import { registerNotificationSubscriptions } from "../../application/subscriptions";

class CapturingNotifier implements Notifier {
  readonly sent: NotificationMessage[] = [];
  async send(message: NotificationMessage): Promise<void> {
    this.sent.push(message);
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

const sentChannel = (notifier: CapturingNotifier, channel: string) =>
  notifier.sent.filter((m) => m.channel === channel);

describe("NotificationService idempotência por eventId", () => {
  it("CustomerCreated redelivered envia welcome email exatamente uma vez", async () => {
    const notifier = new CapturingNotifier();
    const processedEvents = new FakeProcessedEventRepo();
    const bus = new FakeEventBus();
    registerNotificationSubscriptions(bus, new NotificationService(notifier, processedEvents));

    const event = new CustomerCreated("c1", { customerId: "c1", name: "Ada", email: "ada@x.io" });

    await bus.publish(event);
    await bus.publish(event); // redelivery: mesmo eventId

    expect(sentChannel(notifier, "email")).toHaveLength(1);
    expect(processedEvents.processed.has(event.eventId)).toBe(true);
    expect(processedEvents.markCalls).toBe(1);
  });

  it("OrderCreated redelivered envia push exatamente uma vez", async () => {
    const notifier = new CapturingNotifier();
    const processedEvents = new FakeProcessedEventRepo();
    const bus = new FakeEventBus();
    registerNotificationSubscriptions(bus, new NotificationService(notifier, processedEvents));

    const event = new OrderCreated("order-1", {
      orderId: "order-1",
      customerId: "c1",
      totalCents: 1000,
      items: [{ productId: "p1", quantity: 2, priceCents: 500 }],
    });

    await bus.publish(event);
    await bus.publish(event); // redelivery

    expect(sentChannel(notifier, "push")).toHaveLength(1);
    expect(processedEvents.processed.has(event.eventId)).toBe(true);
  });

  it("InvoiceGenerated redelivered envia SMS exatamente uma vez", async () => {
    const notifier = new CapturingNotifier();
    const processedEvents = new FakeProcessedEventRepo();
    const bus = new FakeEventBus();
    registerNotificationSubscriptions(bus, new NotificationService(notifier, processedEvents));

    const event = new InvoiceGenerated("inv-1", {
      invoiceId: "inv-1",
      orderId: "order-1",
      customerId: "c1",
      amountCents: 1000,
    });

    await bus.publish(event);
    await bus.publish(event); // redelivery

    expect(sentChannel(notifier, "sms")).toHaveLength(1);
    expect(processedEvents.processed.has(event.eventId)).toBe(true);
  });

  it("eventIds distintos dispatch normalmente (sem falso negativo)", async () => {
    const notifier = new CapturingNotifier();
    const processedEvents = new FakeProcessedEventRepo();
    const bus = new FakeEventBus();
    registerNotificationSubscriptions(bus, new NotificationService(notifier, processedEvents));

    const a = new CustomerCreated("c1", { customerId: "c1", name: "Ada", email: "ada@x.io" });
    const b = new CustomerCreated("c2", { customerId: "c2", name: "Bob", email: "bob@x.io" });

    await bus.publish(a);
    await bus.publish(b);

    expect(sentChannel(notifier, "email")).toHaveLength(2);
    expect(processedEvents.processed.size).toBe(2);
  });

  it("primeira execução retorna SENT; redelivery retorna ALREADY_PROCESSED", async () => {
    const notifier = new CapturingNotifier();
    const processedEvents = new FakeProcessedEventRepo();
    const service = new NotificationService(notifier, processedEvents);

    const id = "evt-1";
    const first = await service.customerWelcome(id, "ada@x.io", "Ada");
    const second = await service.customerWelcome(id, "ada@x.io", "Ada");

    expect(first).toBe("SENT");
    expect(second).toBe("ALREADY_PROCESSED");
    expect(sentChannel(notifier, "email")).toHaveLength(1);
  });
});