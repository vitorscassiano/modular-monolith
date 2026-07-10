import { randomUUID } from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";
import { registerObservability } from "../platform/observability";
import { registerCustomerRoutes } from "../modules/customer/api/routes";
import { registerOrderRoutes } from "../modules/order/api/routes";
import type { AppContext } from "./composition-root";

/**
 * Monta o servidor HTTP e conecta as rotas PÚBLICAS de cada módulo.
 * Cada módulo expõe seu próprio `registerXRoutes(app, container)`.
 */
export function buildServer(ctx: AppContext): FastifyInstance {
  const app = Fastify({ logger: false, genReqId: () => randomUUID() });

  registerObservability(app);

  app.get("/health", async () => ({ status: "ok" }));

  registerCustomerRoutes(app, ctx.container);
  registerOrderRoutes(app, ctx.container);

  return app;
}
