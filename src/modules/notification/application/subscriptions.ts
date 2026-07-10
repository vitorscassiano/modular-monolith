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
  bus.subscribe<CustomerCreated>(CustomerCreated.EVENT_NAME, (e) =>
    service.customerWelcome(e.payload.email, e.payload.name),
  );

  bus.subscribe<OrderCreated>(OrderCreated.EVENT_NAME, (e) =>
    service.orderPlaced(e.payload.customerId, e.payload.orderId),
  );

  bus.subscribe<InvoiceGenerated>(InvoiceGenerated.EVENT_NAME, (e) =>
    service.invoiceIssued(e.payload.customerId, e.payload.invoiceId, e.payload.amountCents),
  );
}
