import { DomainEvent } from "../../../shared/kernel";

export interface InvoiceGeneratedPayload {
  invoiceId: string;
  orderId: string;
  customerId: string;
  amountCents: number;
}

export class InvoiceGenerated extends DomainEvent<InvoiceGeneratedPayload> {
  static readonly EVENT_NAME = "billing.InvoiceGenerated";
  readonly eventName = InvoiceGenerated.EVENT_NAME;
  readonly module = "billing";

  constructor(
    readonly aggregateId: string,
    readonly payload: InvoiceGeneratedPayload,
  ) {
    super();
  }
}

export interface InvoicePaidPayload {
  invoiceId: string;
  customerId: string;
}

export class InvoicePaid extends DomainEvent<InvoicePaidPayload> {
  static readonly EVENT_NAME = "billing.InvoicePaid";
  readonly eventName = InvoicePaid.EVENT_NAME;
  readonly module = "billing";

  constructor(
    readonly aggregateId: string,
    readonly payload: InvoicePaidPayload,
  ) {
    super();
  }
}
