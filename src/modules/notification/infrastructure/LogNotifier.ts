import { randomUUID } from "node:crypto";
import type { Database } from "../../../platform/database";
import type { Logger } from "../../../platform/logging";
import type { NotificationMessage, Notifier } from "../application/ports/Notifier";
import { notificationLog } from "./schema";

/**
 * Adapter de notificação da POC: registra a "entrega" de forma estruturada e
 * persiste em notification.notification_log. Trocar por SMTP/FCM/SMS real é
 * apenas substituir este adapter no register — nenhum outro código muda.
 */
export class LogNotifier implements Notifier {
  constructor(
    private readonly db: Database,
    private readonly logger: Logger,
  ) {}

  async send(message: NotificationMessage): Promise<void> {
    this.logger.info(
      { module: "notification", channel: message.channel, target: message.target },
      `notification sent via ${message.channel}: ${message.message}`,
    );
    await this.db.insert(notificationLog).values({
      id: randomUUID(),
      channel: message.channel,
      target: message.target,
      message: message.message,
    });
  }
}