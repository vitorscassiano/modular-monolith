import type { CustomerFacade } from "../contracts/CustomerFacade";
import type { CustomerDTO } from "../contracts/dto";
import type { FindCustomer } from "../application/queries/FindCustomer";

/**
 * Implementação da API Pública. Encapsula os casos de uso do módulo e é o
 * objeto que os outros módulos recebem (pela interface CustomerFacade).
 */
export class CustomerFacadeImpl implements CustomerFacade {
  constructor(private readonly findCustomer: FindCustomer) {}

  findById(id: string): Promise<CustomerDTO | null> {
    return this.findCustomer.execute(id);
  }

  async exists(id: string): Promise<boolean> {
    return (await this.findCustomer.execute(id)) !== null;
  }
}
