import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

/**
 * Contexto de correlação por unidade de trabalho (request HTTP, comando de CLI).
 *
 * Vive no kernel porque tanto o domínio (DomainEvent) quanto a plataforma
 * (logger, HTTP) precisam do mesmo correlationId, e o kernel não pode
 * depender da plataforma. Usa apenas node:async_hooks.
 */
export interface CorrelationContext {
  correlationId: string;
  requestId: string;
}

const storage = new AsyncLocalStorage<CorrelationContext>();

export function runWithCorrelation<T>(ctx: CorrelationContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

export function getCorrelationContext(): CorrelationContext | undefined {
  return storage.getStore();
}

export function getCorrelationId(): string {
  return storage.getStore()?.correlationId ?? randomUUID();
}
