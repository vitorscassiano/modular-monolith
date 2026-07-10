import type { DomainEvent } from "../kernel";
import type { EventBus, EventHandler } from "../../platform/events";

/**
 * FakeEventBus para testes unitários: captura eventos publicados e permite
 * assertions, sem infraestrutura. Também executa handlers inscritos, o que
 * possibilita testar cadeias de reação em memória.
 */
export class FakeEventBus implements EventBus {
  readonly published: DomainEvent[] = [];
  private readonly handlers = new Map<string, EventHandler[]>();

  subscribe<T extends DomainEvent>(eventName: string, handler: EventHandler<T>): void {
    const list = this.handlers.get(eventName) ?? [];
    list.push(handler as EventHandler);
    this.handlers.set(eventName, list);
  }

  async publish(event: DomainEvent): Promise<void> {
    this.published.push(event);
    for (const handler of this.handlers.get(event.eventName) ?? []) {
      await handler(event);
    }
  }

  async publishAll(events: DomainEvent[]): Promise<void> {
    for (const event of events) await this.publish(event);
  }

  namesOf(): string[] {
    return this.published.map((e) => e.eventName);
  }
}
