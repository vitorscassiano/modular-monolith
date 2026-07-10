import { AggregateRoot, Result, UUID } from "../../../../shared/kernel";
import { InvoiceGenerated, InvoicePaid } from "../../contracts/events";

export type InvoiceStatus = "OPEN" | "PAID" | "REFUNDED";

interface InvoiceProps {
  orderId: string;
  customerId: string;
  amountCents: number;
  status: InvoiceStatus;
}

export class Invoice extends AggregateRoot {
  private props: InvoiceProps;

  private constructor(props: InvoiceProps, id?: UUID) {
    super(id);
    this.props = props;
  }

  get orderId(): string {
    return this.props.orderId;
  }
  get customerId(): string {
    return this.props.customerId;
  }
  get amountCents(): number {
    return this.props.amountCents;
  }
  get status(): InvoiceStatus {
    return this.props.status;
  }

  static rehydrate(props: {
    id: string;
    orderId: string;
    customerId: string;
    amountCents: number;
    status: InvoiceStatus;
  }): Invoice {
    return new Invoice(
      {
        orderId: props.orderId,
        customerId: props.customerId,
        amountCents: props.amountCents,
        status: props.status,
      },
      UUID.from(props.id),
    );
  }

  static generate(input: { orderId: string; customerId: string; amountCents: number }): Result<Invoice> {
    if (input.amountCents < 0) return Result.fail("Invoice amount must not be negative");

    const invoice = new Invoice({
      orderId: input.orderId,
      customerId: input.customerId,
      amountCents: input.amountCents,
      status: "OPEN",
    });
    invoice.addDomainEvent(
      new InvoiceGenerated(invoice.id.value, {
        invoiceId: invoice.id.value,
        orderId: invoice.orderId,
        customerId: invoice.customerId,
        amountCents: invoice.amountCents,
      }),
    );
    return Result.ok(invoice);
  }

  pay(): Result<void> {
    if (this.props.status !== "OPEN") return Result.fail("Only OPEN invoices can be paid");
    this.props.status = "PAID";
    this.addDomainEvent(
      new InvoicePaid(this.id.value, { invoiceId: this.id.value, customerId: this.customerId }),
    );
    return Result.ok();
  }
}
