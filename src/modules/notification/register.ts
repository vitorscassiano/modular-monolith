import type { DependencyContainer } from "tsyringe";
import { DATABASE, type Database } from "../../platform/database";
import { EVENT_BUS, type EventBus } from "../../platform/events";
import { LOGGER, type Logger } from "../../platform/logging";
import { NotificationService } from "./application/NotificationService";
import { registerNotificationSubscriptions } from "./application/subscriptions";
import { NOTIFIER, type Notifier } from "./application/ports/Notifier";
import { LogNotifier } from "./infrastructure/LogNotifier";
import {
  PROCESSED_EVENT_REPOSITORY,
  type ProcessedEventRepository,
} from "./domain/repositories/ProcessedEventRepository";
import { DrizzleProcessedEventRepository } from "./infrastructure/repositories/DrizzleProcessedEventRepository";

const NOTIFICATION_SERVICE = Symbol("NotificationService");

export function registerNotification(container: DependencyContainer): void {
  container.register<Notifier>(NOTIFIER, {
    useFactory: (c) => new LogNotifier(c.resolve<Database>(DATABASE), c.resolve<Logger>(LOGGER)),
  });

  container.register<ProcessedEventRepository>(PROCESSED_EVENT_REPOSITORY, {
    useFactory: (c) => new DrizzleProcessedEventRepository(c.resolve<Database>(DATABASE)),
  });

  container.register(NOTIFICATION_SERVICE, {
    useFactory: (c) =>
      new NotificationService(
        c.resolve<Notifier>(NOTIFIER),
        c.resolve<ProcessedEventRepository>(PROCESSED_EVENT_REPOSITORY),
      ),
  });

  registerNotificationSubscriptions(
    container.resolve<EventBus>(EVENT_BUS),
    container.resolve<NotificationService>(NOTIFICATION_SERVICE),
  );
}