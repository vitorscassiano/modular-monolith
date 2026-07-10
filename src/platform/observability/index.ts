import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { runWithCorrelation } from "../../shared/kernel";

/**
 * Observabilidade de HTTP: toda requisição recebe correlationId e requestId,
 * propagados via AsyncLocalStorage para logs e domain events.
 *
 * O correlationId pode chegar do cliente (header x-correlation-id) para
 * rastrear uma operação que atravessa vários serviços.
 */
export function registerObservability(app: FastifyInstance): void {
  app.addHook("onRequest", (req, reply, done) => {
    const correlationId =
      (req.headers["x-correlation-id"] as string | undefined) ?? randomUUID();
    const requestId = req.id;
    reply.header("x-correlation-id", correlationId);
    runWithCorrelation({ correlationId, requestId }, () => done());
  });
}
