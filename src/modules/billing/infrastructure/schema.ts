import { pgSchema, text, integer, timestamp } from "drizzle-orm/pg-core";

/**
 * Schema `billing` — o módulo Billing é o único dono destas tabelas.
 */
export const billingSchema = pgSchema("billing");

export const invoices = billingSchema.table("invoices", {
  id: text("id").primaryKey(),
  orderId: text("orderId").notNull(),
  customerId: text("customerId").notNull(),
  amountCents: integer("amountCents").notNull(),
  status: text("status").notNull().default("OPEN"),
  createdAt: timestamp("createdAt", { precision: 3, mode: "date" }).notNull().defaultNow(),
});

export type InvoiceRow = typeof invoices.$inferSelect;