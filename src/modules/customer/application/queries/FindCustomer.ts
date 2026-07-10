import type { CustomerDTO } from "../../contracts/dto";
import type { CustomerRepository } from "../../domain/repositories/CustomerRepository";

/** Query FindCustomer — leitura simples, retorna o DTO público. */
export class FindCustomer {
  constructor(private readonly repository: CustomerRepository) {}

  async execute(id: string): Promise<CustomerDTO | null> {
    const customer = await this.repository.findById(id);
    if (!customer) return null;
    return {
      id: customer.id.value,
      name: customer.name,
      email: customer.email.value,
      active: customer.active,
    };
  }
}
