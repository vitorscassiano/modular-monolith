import { AggregateRoot, Result, UUID } from "../../../../shared/kernel";
import { CustomerCreated, CustomerUpdated } from "../../contracts/events";
import { Email } from "../value-objects/Email";

interface CustomerProps {
  name: string;
  email: Email;
  active: boolean;
}

/**
 * Customer — Aggregate Root. Concentra as invariantes do cliente e emite
 * domain events. Não conhece banco, HTTP nem Drizzle.
 */
export class Customer extends AggregateRoot {
  private props: CustomerProps;

  private constructor(props: CustomerProps, id?: UUID) {
    super(id);
    this.props = props;
  }

  get name(): string {
    return this.props.name;
  }
  get email(): Email {
    return this.props.email;
  }
  get active(): boolean {
    return this.props.active;
  }

  /** Cria um novo cliente e registra o evento CustomerCreated. */
  static create(input: { name: string; email: string }): Result<Customer> {
    if (!input.name || input.name.trim().length < 2) {
      return Result.fail("Customer name must have at least 2 characters");
    }
    const email = Email.create(input.email);
    if (email.isFailure) return Result.fail(email.error!);

    const customer = new Customer({
      name: input.name.trim(),
      email: email.getValue(),
      active: true,
    });
    customer.addDomainEvent(
      new CustomerCreated(customer.id.value, {
        customerId: customer.id.value,
        name: customer.name,
        email: customer.email.value,
      }),
    );
    return Result.ok(customer);
  }

  /** Reidrata a partir da persistência (sem emitir eventos). */
  static rehydrate(props: { id: string; name: string; email: string; active: boolean }): Customer {
    return new Customer(
      { name: props.name, email: Email.create(props.email).getValue(), active: props.active },
      UUID.from(props.id),
    );
  }

  rename(name: string): Result<void> {
    if (!name || name.trim().length < 2) {
      return Result.fail("Customer name must have at least 2 characters");
    }
    this.props.name = name.trim();
    this.addDomainEvent(new CustomerUpdated(this.id.value, { customerId: this.id.value }));
    return Result.ok();
  }

  deactivate(): void {
    this.props.active = false;
    this.addDomainEvent(new CustomerUpdated(this.id.value, { customerId: this.id.value }));
  }
}
