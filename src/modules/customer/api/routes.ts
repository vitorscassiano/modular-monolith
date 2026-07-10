import type { FastifyInstance } from "fastify";
import type { DependencyContainer } from "tsyringe";
import { CUSTOMER_CONTROLLER } from "../tokens";
import type { CustomerController } from "./controller";

export function registerCustomerRoutes(app: FastifyInstance, container: DependencyContainer): void {
  const controller = container.resolve<CustomerController>(CUSTOMER_CONTROLLER);

  app.post("/customers", controller.create);
  app.get("/customers/:id", controller.find);
}
