import type { DependencyContainer } from "tsyringe";
import { PRISMA, type PrismaClient } from "../../platform/database";
import { EVENT_BUS, type EventBus } from "../../platform/events";
import { LOGGER, type Logger } from "../../platform/logging";
import { ReserveStock } from "./application/commands/ReserveStock";
import { registerInventorySubscriptions } from "./application/subscriptions";
import { PRODUCT_REPOSITORY, type ProductRepository } from "./domain/repositories/ProductRepository";
import { PrismaProductRepository } from "./infrastructure/repositories/PrismaProductRepository";
import { RESERVE_STOCK } from "./tokens";

export function registerInventory(container: DependencyContainer): void {
  container.register<ProductRepository>(PRODUCT_REPOSITORY, {
    useFactory: (c) => new PrismaProductRepository(c.resolve<PrismaClient>(PRISMA)),
  });

  container.register(RESERVE_STOCK, {
    useFactory: (c) =>
      new ReserveStock(
        c.resolve<ProductRepository>(PRODUCT_REPOSITORY),
        c.resolve<EventBus>(EVENT_BUS),
        c.resolve<Logger>(LOGGER),
      ),
  });

  // Wiring de eventos: Inventory reage a OrderCreated.
  registerInventorySubscriptions(
    container.resolve<EventBus>(EVENT_BUS),
    container.resolve<ReserveStock>(RESERVE_STOCK),
  );
}
