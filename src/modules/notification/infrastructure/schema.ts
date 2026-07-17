import { pgSchema, text, timestamp, unique } from "drizzle-orm/pg-core";

/**
 * Schema `notification` — o módulo Notification é o único dono destas tabelas.
 * `processed_events` vive aqui (independente do do Inventory): seu dado, seu
 * isolamento, sem FK cross-schema.
 */
export const notificationSchema = pgSchema("notification");

export const notificationLog = notificationSchema.table("notification_log", {
  id: text("id").primaryKey(),
  channel: text("channel").notNull(),
  target: text("target").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("createdAt", { precision: 3, mode: "date" }).notNull().defaultNow(),
});

export const processedEvents = notificationSchema.table(
  "processed_events",
  {
    id: text("id").primaryKey(),
    eventId: text("eventId").notNull(),
    eventName: text("eventName").notNull(),
    processedAt: timestamp("processedAt", { precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [unique("notification_processed_events_eventId_key").on(t.eventId)],
);

export type NotificationLogRow = typeof notificationLog.$inferSelect;
export type NotificationProcessedEventRow = typeof processedEvents.$inferSelect;