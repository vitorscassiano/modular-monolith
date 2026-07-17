import { pgSchema, text, integer, timestamp, unique } from "drizzle-orm/pg-core";

/**
 * Schema `inventory` — o módulo Inventory é o único dono destas tabelas.
 * `processed_events` vive aqui: seu dado, seu isolamento, sem FK cross-schema.
 */
export const inventorySchema = pgSchema("inventory");

export const products = inventorySchema.table("products", {
  id: text("id").primaryKey(),
  sku: text("sku").notNull(),
  name: text("name").notNull(),
  available: integer("available").notNull().default(0),
  reserved: integer("reserved").notNull().default(0),
}, (t) => [unique("products_sku_key").on(t.sku)]);

export const processedEvents = inventorySchema.table("processed_events", {
  id: text("id").primaryKey(),
  eventId: text("eventId").notNull(),
  eventName: text("eventName").notNull(),
  processedAt: timestamp("processedAt", { precision: 3, mode: "date" }).notNull().defaultNow(),
}, (t) => [unique("processed_events_eventId_key").on(t.eventId)]);

export type ProductRow = typeof products.$inferSelect;
export type ProcessedEventRow = typeof processedEvents.$inferSelect;