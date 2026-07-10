import type { PrismaClient } from "@prisma/client";
import { Order, type OrderStatus } from "../../domain/entities/Order";
import type { OrderRepository } from "../../domain/repositories/OrderRepository";

export class PrismaOrderRepository implements OrderRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(order: Order): Promise<void> {
    await this.prisma.order.upsert({
      where: { id: order.id.value },
      create: {
        id: order.id.value,
        customerId: order.customerId,
        status: order.status,
        totalCents: order.totalCents,
        items: {
          create: order.items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            priceCents: i.priceCents,
          })),
        },
      },
      update: {
        status: order.status,
      },
    });
  }

  async findById(id: string): Promise<Order | null> {
    const row = await this.prisma.order.findUnique({ where: { id }, include: { items: true } });
    if (!row) return null;
    return Order.rehydrate({
      id: row.id,
      customerId: row.customerId,
      status: row.status as OrderStatus,
      items: row.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        priceCents: i.priceCents,
      })),
    });
  }
}
