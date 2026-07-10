import { Either, left, right } from "../../../../shared/kernel";
import type { EventBus } from "../../../../platform/events";
import { Customer } from "../../domain/entities/Customer";
import type { CustomerRepository } from "../../domain/repositories/CustomerRepository";
import type { CreateCustomerInput, CreateCustomerOutput } from "../dto";

export class CustomerAlreadyExistsError extends Error {
  constructor(email: string) {
    super(`Customer already exists for email: ${email}`);
    this.name = "CustomerAlreadyExistsError";
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

type Failure = ValidationError | CustomerAlreadyExistsError;

/**
 * Caso de uso CreateCustomer. Orquestra: valida invariantes (via domínio),
 * garante unicidade, persiste e publica os domain events resultantes.
 */
export class CreateCustomer {
  constructor(
    private readonly repository: CustomerRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(
    input: CreateCustomerInput,
  ): Promise<Either<Failure, CreateCustomerOutput>> {
    const existing = await this.repository.findByEmail(input.email);
    if (existing) return left(new CustomerAlreadyExistsError(input.email));

    const created = Customer.create(input);
    if (created.isFailure) return left(new ValidationError(created.error!));

    const customer = created.getValue();
    await this.repository.save(customer);
    await this.eventBus.publishAll(customer.pullDomainEvents());

    return right({ id: customer.id.value });
  }
}
