import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Database } from "../../../../platform/database";
import { Order, type OrderStatus } from "../../domain/entities/Order";
import type { OrderRepository } from "../../domain/repositories/OrderRepository";
import { orders, orderItems } from "../schema";

/**
 * Adapter de persistência com Drizzle. É o ÚNICO lugar do módulo que conhece
 * o schema `order` no banco. Faz o mapeamento entidade <-> tabela.
 */
export class DrizzleOrderRepository implements OrderRepository {
  constructor(private readonly db: Database) {}

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.id, order.id.value));

      if (existing) {
        await tx
          .update(orders)
          .set({ status: order.status, updatedAt: new Date() })
          .where(eq(orders.id, order.id.value));
        return;
      }

      await tx.insert(orders).values({
        id: order.id.value,
        customerId: order.customerId,
        status: order.status,
        totalCents: order.totalCents,
        updatedAt: new Date(),
      });
      await tx.insert(orderItems).values(
        order.items.map((i) => ({
          id: randomUUID(),
          orderId: order.id.value,
          productId: i.productId,
          quantity: i.quantity,
          priceCents: i.priceCents,
        })),
      );
    });
  }

  async findById(id: string): Promise<Order | null> {
    const [row] = await this.db.select().from(orders).where(eq(orders.id, id));
    if (!row) return null;
    const items = await this.db.select().from(orderItems).where(eq(orderItems.orderId, id));
    return Order.rehydrate({
      id: row.id,
      customerId: row.customerId,
      status: row.status as OrderStatus,
      items: items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        priceCents: i.priceCents,
      })),
    });
  }
}