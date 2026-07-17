import { container as rootContainer, type DependencyContainer } from "tsyringe";
import { CONFIG, loadConfig, type AppConfig } from "../platform/config";
import { LOGGER, createLogger, type Logger } from "../platform/logging";
import { DATABASE, createDatabase, type Database } from "../platform/database";
import { EVENT_BUS, RabbitMQEventBus, type EventBus } from "../platform/events";
import { registerCustomer } from "../modules/customer/register";
import { registerOrder } from "../modules/order/register";
import { registerInventory } from "../modules/inventory/register";
import { registerBilling } from "../modules/billing/register";
import { registerNotification } from "../modules/notification/register";

export interface AppContext {
  container: DependencyContainer;
  config: AppConfig;
  logger: Logger;
  db: Database;
  eventBus: RabbitMQEventBus;
}

/**
 * Composition Root — ÚNICO lugar onde a aplicação é montada.
 *
 * Ordem: Config -> Logger -> Database -> EventBus(connect) -> Módulos(subscribe) -> ready.
 * Nenhum módulo instancia suas próprias dependências; tudo passa por aqui.
 *
 * O Event Bus hoje é o RabbitMQEventBus. A troca de implementação não afeta
 * módulos — eles dependem apenas da interface `EventBus` e do `eventName`.
 */
export async function buildContainer(env: NodeJS.ProcessEnv = process.env): Promise<AppContext> {
  const container = rootContainer.createChildContainer();

  // 1. Config
  const config = loadConfig(env);
  container.register<AppConfig>(CONFIG, { useValue: config });

  // 2. Logger
  const logger = createLogger(config);
  container.register<Logger>(LOGGER, { useValue: logger });

  // 3. Database (infra compartilhada, ownership por módulo via schema)
  const db = createDatabase(config);
  container.register<Database>(DATABASE, { useValue: db });

  // 4. Event Bus (broker; troca para Kafka/in-memory não afeta módulos).
  //    connect() ANTES dos registerXxx: o canal precisa existir quando os
  //    módulos chamam subscribe(). ready() aguarda os bindings async.
  const eventBus = new RabbitMQEventBus(config.RABBITMQ_URL, logger);
  await eventBus.connect();
  container.register<EventBus>(EVENT_BUS, { useValue: eventBus });

  // 5. Módulos — cada um registra suas dependências e assina seus eventos.
  //    Customer antes de Order (Order consome CustomerFacade).
  //    Cada register<Module> é executado dentro de withConsumerModule para que
  //    RabbitMQEventBus nomeie as filas de forma determinística sobrevivendo a
  //    restarts (modular_monolith.events.<module>.<eventName>). A interface
  //    EventBus permanece inalterada — módulos só conhecem EventBus.subscribe.
  eventBus.withConsumerModule("customer", () => registerCustomer(container));
  eventBus.withConsumerModule("order", () => registerOrder(container));
  eventBus.withConsumerModule("inventory", () => registerInventory(container));
  eventBus.withConsumerModule("billing", () => registerBilling(container));
  eventBus.withConsumerModule("notification", () => registerNotification(container));

  await eventBus.ready();
  logger.info("composition root ready: 5 modules registered");

  return { container, config, logger, db, eventBus };
}
