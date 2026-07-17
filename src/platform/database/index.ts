import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { AppConfig } from "../config";

/** Type do cliente Drizzle injetado nos repositórios. */
export type Database = ReturnType<typeof createDatabase>;

export const DATABASE = Symbol("Database");

/**
 * Cliente Drizzle compartilhado (driver postgres-js). É a ÚNICA infraestrutura
 * de banco compartilhada — o schema (ownership) permanece separado por módulo
 * (um `pgSchema` por módulo, definido em cada `infrastructure/schema.ts`).
 */
export function createDatabase(config: AppConfig) {
  const client = postgres(config.DATABASE_URL, { max: 10 });
  return drizzle(client);
}