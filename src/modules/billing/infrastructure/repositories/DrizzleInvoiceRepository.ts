import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Database } from "../../../../platform/database";
import { Invoice, type InvoiceStatus } from "../../domain/entities/Invoice";
import type { InvoiceRepository } from "../../domain/repositories/InvoiceRepository";
import { invoices } from "../schema";

/**
 * Adapter de persistência com Drizzle. É o ÚNICO lugar do módulo que conhece
 * o schema `billing` no banco.
 */
export class DrizzleInvoiceRepository implements InvoiceRepository {
  constructor(private readonly db: Database) {}

  async save(invoice: Invoice): Promise<void> {
    await this.db
      .insert(invoices)
      .values({
        id: invoice.id.value,
        orderId: invoice.orderId,
        customerId: invoice.customerId,
        amountCents: invoice.amountCents,
        status: invoice.status,
      })
      .onConflictDoUpdate({
        target: invoices.id,
        set: { status: invoice.status },
      });
  }

  async findByOrderId(orderId: string): Promise<Invoice | null> {
    const [row] = await this.db.select().from(invoices).where(eq(invoices.orderId, orderId));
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