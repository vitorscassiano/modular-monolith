import type { FastifyInstance } from "fastify";
import type { DependencyContainer } from "tsyringe";
import { ORDER_CONTROLLER } from "../tokens";
import type { OrderController } from "./controller";

export function registerOrderRoutes(app: FastifyInstance, container: DependencyContainer): void {
  const controller = container.resolve<OrderController>(ORDER_CONTROLLER);

  app.post("/orders", controller.create);
  app.post("/orders/:id/cancel", controller.cancel);
}
