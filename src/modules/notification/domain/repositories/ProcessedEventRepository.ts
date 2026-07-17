/**
 * Porta de idempotência do Notification: rastreia eventos já processados
 * para não reenviar email/push/SMS em redeliveries (at-least-once).
 *
 * Espelha o tracer-bullet de Inventory (idempotent ReserveStock): cada
 * módulo é dono do seu próprio `processed_events` — nenhum compartilhamento
 * cross-schema/ cross-módulo, preservando o isolamento do bounded context.
 */
export const PROCESSED_EVENT_REPOSITORY = Symbol("ProcessedEventRepository");

export interface ProcessedEventRepository {
  has(eventId: string): Promise<boolean>;
  markProcessed(eventId: string, eventName: string): Promise<void>;
}