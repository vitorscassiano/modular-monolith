import type { ProcessedEventRepository } from "../domain/repositories/ProcessedEventRepository";
import type { NotificationMessage, Notifier } from "./ports/Notifier";

/** Resultado do dispatch: enviado OU skippado por idempotência. */
export type NotificationOutcome = "SENT" | "ALREADY_PROCESSED";

/**
 * Orquestra o envio de notificações a partir de eventos de negócio.
 *
 * Idempotente por eventId: o módulo Notification é puramente reativo e
 * assina CustomerCreated/OrderCreated/InvoiceGenerated. Com delivery
 * at-least-once (RabbitMQ), uma redelivery reenviaria notificações
 * duplicadas (welcome email, push, SMS). Cada handler faz:
 *
 *   1. Checa `processed_events` por eventId; se existe, retorna
 *      ALREADY_PROCESSED sem enviar (assina handler acka).
 *   2. Envia a notificação via Notifier (que loga + persiste NotificationLog).
 *   3. Persiste eventId em processed_events após sucesso.
 *
 * Nota sobre transação: cada Notifier concreto (LogNotifier) é responsável
 * pela NotificationLog write. A persistência de eventId acontece logo após,
 * isoladas — uma janela estreita permite um envio duplicado se o processo
 * cair entre o send() e o markProcessed(). Aceitável para a POC; prôximo
 * slice pode promover Notifier+eventId a uma Unit-of-Work transacional.
 */
export class NotificationService {
  constructor(
    private readonly notifier: Notifier,
    private readonly processedEvents: ProcessedEventRepository,
  ) {}

  async customerWelcome(eventId: string, email: string, name: string): Promise<NotificationOutcome> {
    return this.dispatchOnce(eventId, "customer.CustomerCreated", {
      channel: "email",
      target: email,
      message: `Bem-vindo(a), ${name}!`,
    });
  }

  async orderPlaced(eventId: string, customerId: string, orderId: string): Promise<NotificationOutcome> {
    return this.dispatchOnce(eventId, "order.OrderCreated", {
      channel: "push",
      target: customerId,
      message: `Seu pedido ${orderId} foi criado.`,
    });
  }

  async invoiceIssued(
    eventId: string,
    customerId: string,
    invoiceId: string,
    amountCents: number,
  ): Promise<NotificationOutcome> {
    return this.dispatchOnce(eventId, "billing.InvoiceGenerated", {
      channel: "sms",
      target: customerId,
      message: `Fatura ${invoiceId} emitida: R$ ${(amountCents / 100).toFixed(2)}.`,
    });
  }

  /**
   * Envio idempotente. Se `eventId` já foi processado, skip sem chamar o
   * Notifier (evita log duplicado e persistência de NotificationLog
   * duplicada). Caso contrário, envia e persiste o eventId como prova de
   * processamento.
   */
  private async dispatchOnce(
    eventId: string,
    eventName: string,
    message: NotificationMessage,
  ): Promise<NotificationOutcome> {
    if (await this.processedEvents.has(eventId)) {
      return "ALREADY_PROCESSED";
    }

    await this.notifier.send(message);
    await this.processedEvents.markProcessed(eventId, eventName);

    return "SENT";
  }
}