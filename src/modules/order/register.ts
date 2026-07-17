import type { DependencyContainer } from "tsyringe";
import { DATABASE, type Database } from "../../platform/database";
import { EVENT_BUS, type EventBus } from "../../platform/events";
import { CUSTOMER_FACADE, type CustomerFacade } from "../customer";
import { CreateOrder } from "./application/commands/CreateOrder";
import { CancelOrder } from "./application/commands/CancelOrder";
import { ORDER_REPOSITORY, type OrderRepository } from "./domain/repositories/OrderRepository";
import { OrderController } from "./api/controller";
import { DrizzleOrderRepository } from "./infrastructure/repositories/DrizzleOrderRepository";
import { CANCEL_ORDER, CREATE_ORDER, ORDER_CONTROLLER } from "./tokens";

export function registerOrder(container: DependencyContainer): void {
  container.register<OrderRepository>(ORDER_REPOSITORY, {
    useFactory: (c) => new DrizzleOrderRepository(c.resolve<Database>(DATABASE)),
  });

  container.register(CREATE_ORDER, {
    useFactory: (c) =>
      new CreateOrder(
        c.resolve<OrderRepository>(ORDER_REPOSITORY),
        c.resolve<EventBus>(EVENT_BUS),
        c.resolve<CustomerFacade>(CUSTOMER_FACADE),
      ),
  });

  container.register(CANCEL_ORDER, {
    useFactory: (c) =>
      new CancelOrder(c.resolve<OrderRepository>(ORDER_REPOSITORY), c.resolve<EventBus>(EVENT_BUS)),
  });

  container.register(ORDER_CONTROLLER, {
    useFactory: (c) =>
      new OrderController(c.resolve<CreateOrder>(CREATE_ORDER), c.resolve<CancelOrder>(CANCEL_ORDER)),
  });
}
