import { randomUUID } from "node:crypto";
import { getCorrelationId } from "./correlation";

/**
 * DomainEvent — contrato base de TODOS os eventos de domínio.
 *
 * Carrega os metadados de observabilidade exigidos pela POC:
 *   eventId, correlationId, timestamp, module, aggregateId.
 *
 * O `correlationId` é capturado automaticamente do contexto da requisição
 * (AsyncLocalStorage), de forma que um evento nascido dentro de um request
 * HTTP herda o mesmo correlation id — inclusive em cadeias de eventos.
 */
export abstract class DomainEvent<TPayload = unknown> {
  readonly eventId: string;
  readonly occurredAt: string;
  readonly correlationId: string;

  abstract readonly eventName: string;
  abstract readonly module: string;
  abstract readonly aggregateId: string;
  abstract readonly payload: TPayload;

  protected constructor() {
    this.eventId = randomUUID();
    this.occurredAt = new Date().toISOString();
    this.correlationId = getCorrelationId();
  }
}
