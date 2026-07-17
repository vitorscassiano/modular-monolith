import type { EventBus } from "../../../platform/events";
import { CustomerCreated } from "../../customer";
import { OrderCreated } from "../../order";
import { InvoiceGenerated } from "../../billing";
import type { NotificationService } from "./NotificationService";

/**
 * O módulo Notification é puramente reativo: não tem API pública nem tabelas
 * de outros módulos. Apenas escuta eventos e dispara notificações.
 *
 *   CustomerCreated  -> Email
 *   OrderCreated     -> Push
 *   InvoiceGenerated -> SMS
 */
export function registerNotificationSubscriptions(bus: EventBus, service: NotificationService): void {
  // eventId é a chave de idempotência: mesmo evento entregue duas vezes
  // (at-least-once) cai em has(eventId)=true e vira skip, sem duplicar.
  bus.subscribe<CustomerCreated>(CustomerCreated.EVENT_NAME, async (e) => {
    await service.customerWelcome(e.eventId, e.payload.email, e.payload.name);
  });

  bus.subscribe<OrderCreated>(OrderCreated.EVENT_NAME, async (e) => {
    await service.orderPlaced(e.eventId, e.payload.customerId, e.payload.orderId);
  });

  bus.subscribe<InvoiceGenerated>(InvoiceGenerated.EVENT_NAME, async (e) => {
    await service.invoiceIssued(e.eventId, e.payload.customerId, e.payload.invoiceId, e.payload.amountCents);
  });
}
