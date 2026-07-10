import type { PrismaClient } from "@prisma/client";
import { Invoice, type InvoiceStatus } from "../../domain/entities/Invoice";
import type { InvoiceRepository } from "../../domain/repositories/InvoiceRepository";

export class PrismaInvoiceRepository implements InvoiceRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(invoice: Invoice): Promise<void> {
    await this.prisma.invoice.upsert({
      where: { id: invoice.id.value },
      create: {
        id: invoice.id.value,
        orderId: invoice.orderId,
        customerId: invoice.customerId,
        amountCents: invoice.amountCents,
        status: invoice.status,
      },
      update: { status: invoice.status },
    });
  }

  async findByOrderId(orderId: string): Promise<Invoice | null> {
    const row = await this.prisma.invoice.findFirst({ where: { orderId } });
    if (!row) return null;
    return Invoice.rehydrate({
      id: row.id,
      orderId: row.orderId,
      customerId: row.customerId,
      amountCents: row.amountCents,
      status: row.status as InvoiceStatus,
    });
  }
}
