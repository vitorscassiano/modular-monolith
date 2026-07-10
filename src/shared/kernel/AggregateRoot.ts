import { DomainEvent } from "./DomainEvent";
import { Entity } from "./Entity";
import { UUID } from "./UUID";

/**
 * AggregateRoot — raiz de consistência. Acumula domain events que devem ser
 * publicados APÓS a persistência bem-sucedida do agregado (dispatch feito
 * pela camada de aplicação/repositório, nunca pelo domínio).
 */
export abstract class AggregateRoot extends Entity {
  private _domainEvents: DomainEvent[] = [];

  protected constructor(id?: UUID) {
    super(id);
  }

  get domainEvents(): ReadonlyArray<DomainEvent> {
    return this._domainEvents;
  }

  protected addDomainEvent(event: DomainEvent): void {
    this._domainEvents.push(event);
  }

  pullDomainEvents(): DomainEvent[] {
    const events = this._domainEvents;
    this._domainEvents = [];
    return events;
  }
}
