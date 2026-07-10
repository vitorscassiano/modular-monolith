import type { Notifier } from "./ports/Notifier";

/** Orquestra o envio de notificações a partir de eventos de negócio. */
export class NotificationService {
  constructor(private readonly notifier: Notifier) {}

  customerWelcome(email: string, name: string): Promise<void> {
    return this.notifier.send({
      channel: "email",
      target: email,
      message: `Bem-vindo(a), ${name}!`,
    });
  }

  orderPlaced(customerId: string, orderId: string): Promise<void> {
    return this.notifier.send({
      channel: "push",
      target: customerId,
      message: `Seu pedido ${orderId} foi criado.`,
    });
  }

  invoiceIssued(customerId: string, invoiceId: string, amountCents: number): Promise<void> {
    return this.notifier.send({
      channel: "sms",
      target: customerId,
      message: `Fatura ${invoiceId} emitida: R$ ${(amountCents / 100).toFixed(2)}.`,
    });
  }
}
