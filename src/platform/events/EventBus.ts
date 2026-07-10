import type { DomainEvent } from "../../shared/kernel";

export const EVENT_BUS = Symbol("EventBus");

export type EventHandler<T extends DomainEvent = DomainEvent> = (
  event: T,
) => Promise<void> | void;

/**
 * Contrato do Event Bus interno.
 *
 * A troca de implementação (InMemory -> Kafka) NÃO deve exigir alteração em
 * nenhum módulo: eles dependem apenas desta interface e do nome do evento.
 */
export interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  publishAll(events: DomainEvent[]): Promise<void>;
  subscribe<T extends DomainEvent>(eventName: string, handler: EventHandler<T>): void;
}
