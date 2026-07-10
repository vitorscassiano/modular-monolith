import type { Invoice } from "../entities/Invoice";

export const INVOICE_REPOSITORY = Symbol("InvoiceRepository");

export interface InvoiceRepository {
  save(invoice: Invoice): Promise<void>;
  findByOrderId(orderId: string): Promise<Invoice | null>;
}
