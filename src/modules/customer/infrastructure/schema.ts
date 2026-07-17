import { pgSchema, text, boolean, timestamp, unique } from "drizzle-orm/pg-core";

/**
 * Schema `customer` — o módulo Customer é o único dono destas tabelas.
 * Nenhuma outra camada conhece este schema; o acoplamento entre módulos se dá
 * por eventos/facade, nunca por join entre domínios.
 */
export const customerSchema = pgSchema("customer");

export const customers = customerSchema.table("customers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("createdAt", { precision: 3, mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { precision: 3, mode: "date" }).notNull(),
}, (t) => [unique("customers_email_key").on(t.email)]);

export type CustomerRow = typeof customers.$inferSelect;