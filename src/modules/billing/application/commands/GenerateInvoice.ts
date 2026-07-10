import { Either, left, right } from "../../../../shared/kernel";
import type { EventBus } from "../../../../platform/events";
import { Invoice } from "../../domain/entities/Invoice";
import type { InvoiceRepository } from "../../domain/repositories/InvoiceRepository";

export interface GenerateInvoiceInput {
  orderId: string;
  customerId: string;
  amountCents: number;
}

export class InvoiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvoiceError";
  }
}

/**
 * Gera a fatura de um pedido. Disparado por OrderCreated. Idempotente por
 * orderId (não gera fatura duplicada se o evento for reentregue).
 */
export class GenerateInvoice {
  constructor(
    private readonly repository: InvoiceRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(input: GenerateInvoiceInput): Promise<Either<InvoiceError, { id: string }>> {
    const existing = await this.repository.findByOrderId(input.orderId);
    if (existing) return right({ id: existing.id.value });

    const generated = Invoice.generate(input);
    if (generated.isFailure) return left(new InvoiceError(generated.error!));

    const invoice = generated.getValue();
    await this.repository.save(invoice);
    await this.eventBus.publishAll(invoice.pullDomainEvents());
    return right({ id: invoice.id.value });
  }
}
