import { defineConfig } from "drizzle-kit";

/**
 * Config do Drizzle Kit. O schema é descrito em cada módulo via `pgSchema`
 * (um schema Postgres por módulo — customer, order, inventory, billing,
 * notification). Agregar todos os schemas aqui deixa o `db:generate/migrate`
 * enxergar as tabelas de todos os módulos sem acoplar os módulos entre si.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/modules/*/infrastructure/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgresql://app:app@localhost:5433/modular_monolith",
  },
});