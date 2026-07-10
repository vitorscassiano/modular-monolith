import type { DomainEvent } from "../../shared/kernel";
import type { Logger } from "../logging";
import type { EventBus, EventHandler } from "./EventBus";

/**
 * Implementação inicial in-process do Event Bus.
 *
 * Cada evento publicado é logado de forma estruturada com todos os metadados
 * de observabilidade. Um handler que falha NÃO impede os demais (isolamento),
 * apenas registra o erro — semântica análoga à de um broker "at-least-once"
 * por subscriber, facilitando a futura troca por Kafka.
 */
export class InMemoryEventBus implements EventBus {
  private readonly handlers = new Map<string, EventHandler[]>();

  constructor(private readonly logger: Logger) {}

  subscribe<T extends DomainEvent>(eventName: string, handler: EventHandler<T>): void {
    const list = this.handlers.get(eventName) ?? [];
    list.push(handler as EventHandler);
    this.handlers.set(eventName, list);
    this.logger.debug({ event: eventName }, "event handler subscribed");
  }

  async publish(event: DomainEvent): Promise<void> {
    this.logger.info(
      {
        eventId: event.eventId,
        event: event.eventName,
        module: event.module,
        aggregateId: event.aggregateId,
        correlationId: event.correlationId,
        timestamp: event.occurredAt,
      },
      "domain event published",
    );

    const handlers = this.handlers.get(event.eventName) ?? [];
    await Promise.all(
      handlers.map(async (handler) => {
        try {
          await handler(event);
        } catch (err) {
          this.logger.error(
            { event: event.eventName, eventId: event.eventId, err },
            "event handler failed",
          );
        }
      }),
    );
  }

  async publishAll(events: DomainEvent[]): Promise<void> {
    for (const event of events) {
      await this.publish(event);
    }
  }
}
