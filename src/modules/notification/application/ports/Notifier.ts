export const NOTIFIER = Symbol("Notifier");

export type Channel = "email" | "push" | "sms";

export interface NotificationMessage {
  channel: Channel;
  target: string;
  message: string;
}

/**
 * Port de saída para envio de notificações. A infraestrutura decide o
 * transporte real (SMTP, FCM, provedor de SMS). Na POC usamos um adapter
 * que apenas loga e persiste o envio.
 */
export interface Notifier {
  send(message: NotificationMessage): Promise<void>;
}
