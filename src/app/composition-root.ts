import { container as rootContainer, type DependencyContainer } from "tsyringe";
import { CONFIG, loadConfig, type AppConfig } from "../platform/config";
import { LOGGER, createLogger, type Logger } from "../platform/logging";
import { PRISMA, createPrismaClient, type PrismaClient } from "../platform/database";
import { EVENT_BUS, InMemoryEventBus, type EventBus } from "../platform/events";
import { registerCustomer } from "../modules/customer/register";
import { registerOrder } from "../modules/order/register";
import { registerInventory } from "../modules/inventory/register";
import { registerBilling } from "../modules/billing/register";
import { registerNotification } from "../modules/notification/register";

export interface AppContext {
  container: DependencyContainer;
  config: AppConfig;
  logger: Logger;
  prisma: PrismaClient;
  eventBus: EventBus;
}

/**
 * Composition Root — ÚNICO lugar onde a aplicação é montada.
 *
 * Ordem: Config -> Logger -> Database -> EventBus -> Módulos.
 * Nenhum módulo instancia suas próprias dependências; tudo passa por aqui.
 */
export function buildContainer(env: NodeJS.ProcessEnv = process.env): AppContext {
  const container = rootContainer.createChildContainer();

  // 1. Config
  const config = loadConfig(env);
  container.register<AppConfig>(CONFIG, { useValue: config });

  // 2. Logger
  const logger = createLogger(config);
  container.register<Logger>(LOGGER, { useValue: logger });

  // 3. Database (infra compartilhada, ownership por módulo via schema)
  const prisma = createPrismaClient(config);
  container.register<PrismaClient>(PRISMA, { useValue: prisma });

  // 4. Event Bus (interno; troca para Kafka não afeta módulos)
  const eventBus = new InMemoryEventBus(logger);
  container.register<EventBus>(EVENT_BUS, { useValue: eventBus });

  // 5. Módulos — cada um registra suas dependências e assina seus eventos.
  //    Customer antes de Order (Order consome CustomerFacade).
  registerCustomer(container);
  registerOrder(container);
  registerInventory(container);
  registerBilling(container);
  registerNotification(container);

  logger.info("composition root ready: 5 modules registered");

  return { container, config, logger, prisma, eventBus };
}
