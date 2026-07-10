import type { DependencyContainer } from "tsyringe";
import { PRISMA, type PrismaClient } from "../../platform/database";
import { EVENT_BUS, type EventBus } from "../../platform/events";
import { LOGGER, type Logger } from "../../platform/logging";
import { NotificationService } from "./application/NotificationService";
import { registerNotificationSubscriptions } from "./application/subscriptions";
import { NOTIFIER, type Notifier } from "./application/ports/Notifier";
import { LogNotifier } from "./infrastructure/LogNotifier";

const NOTIFICATION_SERVICE = Symbol("NotificationService");

export function registerNotification(container: DependencyContainer): void {
  container.register<Notifier>(NOTIFIER, {
    useFactory: (c) => new LogNotifier(c.resolve<PrismaClient>(PRISMA), c.resolve<Logger>(LOGGER)),
  });

  container.register(NOTIFICATION_SERVICE, {
    useFactory: (c) => new NotificationService(c.resolve<Notifier>(NOTIFIER)),
  });

  registerNotificationSubscriptions(
    container.resolve<EventBus>(EVENT_BUS),
    container.resolve<NotificationService>(NOTIFICATION_SERVICE),
  );
}
