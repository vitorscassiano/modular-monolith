import { describe, expect, it } from "vitest";
import { FakeEventBus } from "../../../../shared/testing/FakeEventBus";
import { CreateCustomer, CustomerAlreadyExistsError, ValidationError } from "../../application/commands/CreateCustomer";
import type { Customer } from "../../domain/entities/Customer";
import type { CustomerRepository } from "../../domain/repositories/CustomerRepository";
import { CustomerCreated } from "../../contracts/events";

class FakeCustomerRepository implements CustomerRepository {
  private readonly byId = new Map<string, Customer>();
  private readonly byEmail = new Map<string, Customer>();

  async save(customer: Customer): Promise<void> {
    this.byId.set(customer.id.value, customer);
    this.byEmail.set(customer.email.value, customer);
  }
  async findById(id: string): Promise<Customer | null> {
    return this.byId.get(id) ?? null;
  }
  async findByEmail(email: string): Promise<Customer | null> {
    return this.byEmail.get(email.trim().toLowerCase()) ?? null;
  }
}

describe("CreateCustomer", () => {
  const setup = () => {
    const repo = new FakeCustomerRepository();
    const bus = new FakeEventBus();
    return { repo, bus, useCase: new CreateCustomer(repo, bus) };
  };

  it("cria cliente e publica CustomerCreated", async () => {
    const { bus, useCase } = setup();

    const result = await useCase.execute({ name: "Ana Souza", email: "ana@mail.com" });

    expect(result.isRight()).toBe(true);
    expect(bus.namesOf()).toEqual([CustomerCreated.EVENT_NAME]);
    const event = bus.published[0] as CustomerCreated;
    expect(event.payload.email).toBe("ana@mail.com");
    expect(event.correlationId).toBeDefined();
  });

  it("rejeita email inválido (ValidationError)", async () => {
    const { useCase, bus } = setup();

    const result = await useCase.execute({ name: "Ana", email: "not-an-email" });

    expect(result.isLeft()).toBe(true);
    if (result.isLeft()) expect(result.value).toBeInstanceOf(ValidationError);
    expect(bus.published).toHaveLength(0);
  });

  it("rejeita email duplicado (CustomerAlreadyExistsError)", async () => {
    const { useCase } = setup();
    await useCase.execute({ name: "Ana Souza", email: "ana@mail.com" });

    const result = await useCase.execute({ name: "Outra Ana", email: "ana@mail.com" });

    expect(result.isLeft()).toBe(true);
    if (result.isLeft()) expect(result.value).toBeInstanceOf(CustomerAlreadyExistsError);
  });
});
