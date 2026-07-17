import { pgSchema, text, integer, timestamp } from "drizzle-orm/pg-core";

/**
 * Schema `order` — o módulo Order é o único dono destas tabelas.
 * A FK order_items -> orders é INTRA-módulo (mesmo schema), permitida.
 */
export const orderSchema = pgSchema("order");

export const orders = orderSchema.table("orders", {
  id: text("id").primaryKey(),
  customerId: text("customerId").notNull(),
  status: text("status").notNull().default("PENDING"),
  totalCents: integer("totalCents").notNull(),
  createdAt: timestamp("createdAt", { precision: 3, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3, mode: "date" }).notNull(),
});

export const orderItems = orderSchema.table("order_items", {
  id: text("id").primaryKey(),
  orderId: text("orderId")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: text("productId").notNull(),
  quantity: integer("quantity").notNull(),
  priceCents: integer("priceCents").notNull(),
});

export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;