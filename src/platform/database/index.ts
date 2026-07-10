import { PrismaClient } from "@prisma/client";
import type { AppConfig } from "../config";

export { PrismaClient };

export const PRISMA = Symbol("PrismaClient");

/**
 * Cliente Prisma compartilhado. É a ÚNICA infraestrutura de banco
 * compartilhada — o schema (ownership) permanece separado por módulo.
 */
export function createPrismaClient(config: AppConfig): PrismaClient {
  return new PrismaClient({
    datasources: { db: { url: config.DATABASE_URL } },
  });
}
