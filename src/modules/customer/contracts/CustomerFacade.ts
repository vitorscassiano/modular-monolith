import type { CustomerDTO } from "./dto";

export const CUSTOMER_FACADE = Symbol("CustomerFacade");

/**
 * API Pública do módulo Customer.
 *
 * É a ÚNICA porta pela qual outro módulo (ex.: Order) pode consultar dados
 * de cliente de forma síncrona. Nunca via CustomerRepository/Drizzle/Entity.
 */
export interface CustomerFacade {
  findById(id: string): Promise<CustomerDTO | null>;
  exists(id: string): Promise<boolean>;
}
