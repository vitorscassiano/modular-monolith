import { DomainEvent } from "../../../shared/kernel";

/**
 * Eventos PÚBLICOS do módulo Customer. Fazem parte do contrato: outros
 * módulos podem se inscrever neles, portanto seu formato é estável.
 */
export interface CustomerCreatedPayload {
  customerId: string;
  name: string;
  email: string;
}

export class CustomerCreated extends DomainEvent<CustomerCreatedPayload> {
  static readonly EVENT_NAME = "customer.CustomerCreated";
  readonly eventName = CustomerCreated.EVENT_NAME;
  readonly module = "customer";

  constructor(
    readonly aggregateId: string,
    readonly payload: CustomerCreatedPayload,
  ) {
    super();
  }
}

export interface CustomerUpdatedPayload {
  customerId: string;
}

export class CustomerUpdated extends DomainEvent<CustomerUpdatedPayload> {
  static readonly EVENT_NAME = "customer.CustomerUpdated";
  readonly eventName = CustomerUpdated.EVENT_NAME;
  readonly module = "customer";

  constructor(
    readonly aggregateId: string,
    readonly payload: CustomerUpdatedPayload,
  ) {
    super();
  }
}
