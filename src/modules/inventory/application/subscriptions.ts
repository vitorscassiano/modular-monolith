import type { EventBus } from "../../../platform/events";
// Cross-module: assina o evento PÚBLICO do módulo Order.
import { OrderCreated } from "../../order";
import type { ReserveStock } from "./commands/ReserveStock";

/**
 * Reações do Inventory a eventos de outros módulos.
 * OrderCreated -> reserva estoque dos itens do pedido.
 */
export function registerInventorySubscriptions(bus: EventBus, reserveStock: ReserveStock): void {
  bus.subscribe<OrderCreated>(OrderCreated.EVENT_NAME, async (event) => {
    await reserveStock.execute({
      // eventId é a chave de idempotência: o mesmo OrderCreated entregue
      // duas vezes (at-least-once) cai no has(eventId) e vira no-op.
      eventId: event.eventId,
      eventName: event.eventName,
      orderId: event.payload.orderId,
      items: event.payload.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    });
  });
}
