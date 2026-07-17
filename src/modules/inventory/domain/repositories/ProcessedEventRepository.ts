/**
 * Porta de idempotência do Inventory: rastreia eventos já processados para
 * evitar efeitos colaterais duplicados em redeliveries (at-least-once).
 *
 * Mantida fina de propósito: apenas a semântica de que o caso de uso precisa
 * ("já vi este eventId?"); o storage (Drizzle, tabela processed_events) é
 * detalhe da infraestrutura. Não vaza para a aplicação.
 */
export const PROCESSED_EVENT_REPOSITORY = Symbol("ProcessedEventRepository");

export interface ProcessedEventRepository {
  has(eventId: string): Promise<boolean>;
  markProcessed(eventId: string, eventName: string): Promise<void>;
}