import pino, { type Logger } from "pino";
import { getCorrelationContext } from "../../shared/kernel";
import type { AppConfig } from "../config";

export type { Logger };

export const LOGGER = Symbol("Logger");

/**
 * Logger estruturado (Pino). Cada linha inclui automaticamente o
 * correlationId/requestId do contexto corrente, sem que o chamador precise
 * passá-los manualmente.
 */
export function createLogger(config: AppConfig): Logger {
  return pino({
    level: config.LOG_LEVEL,
    base: undefined,
    mixin() {
      const ctx = getCorrelationContext();
      return ctx ? { correlationId: ctx.correlationId, requestId: ctx.requestId } : {};
    },
    transport:
      config.NODE_ENV === "development"
        ? { target: "pino-pretty", options: { colorize: true, translateTime: "SYS:standard" } }
        : undefined,
  });
}
