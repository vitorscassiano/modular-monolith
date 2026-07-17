import type { Customer } from "../entities/Customer";

export const CUSTOMER_REPOSITORY = Symbol("CustomerRepository");

/**
 * Port de persistência (definido pelo domínio, implementado pela infra).
 * O domínio depende desta abstração — nunca do Drizzle.
 */
export interface CustomerRepository {
  save(customer: Customer): Promise<void>;
  findById(id: string): Promise<Customer | null>;
  findByEmail(email: string): Promise<Customer | null>;
}
