import type { EventBus } from "../../../platform/events";
import { OrderCreated } from "../../order";
import type { GenerateInvoice } from "./commands/GenerateInvoice";

/**
 * Reações do Billing. OrderCreated -> gera a fatura do pedido.
 * Billing e Inventory reagem ao MESMO evento de forma independente (fan-out).
 */
export function registerBillingSubscriptions(bus: EventBus, generateInvoice: GenerateInvoice): void {
  bus.subscribe<OrderCreated>(OrderCreated.EVENT_NAME, async (event) => {
    await generateInvoice.execute({
      orderId: event.payload.orderId,
      customerId: event.payload.customerId,
      amountCents: event.payload.totalCents,
    });
  });
}
