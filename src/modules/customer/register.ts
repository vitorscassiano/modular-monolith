import type { DependencyContainer } from "tsyringe";
import { DATABASE, type Database } from "../../platform/database";
import { EVENT_BUS, type EventBus } from "../../platform/events";
import { CreateCustomer } from "./application/commands/CreateCustomer";
import { FindCustomer } from "./application/queries/FindCustomer";
import { CUSTOMER_REPOSITORY, type CustomerRepository } from "./domain/repositories/CustomerRepository";
import { CustomerController } from "./api/controller";
import { CUSTOMER_FACADE } from "./contracts/CustomerFacade";
import { CustomerFacadeImpl } from "./infrastructure/CustomerFacadeImpl";
import { DrizzleCustomerRepository } from "./infrastructure/repositories/DrizzleCustomerRepository";
import { CREATE_CUSTOMER, CUSTOMER_CONTROLLER, FIND_CUSTOMER } from "./tokens";

/**
 * Composição do módulo Customer. Registra suas dependências no container.
 * O módulo só CONSOME abstrações da plataforma (DATABASE, EVENT_BUS).
 */
export function registerCustomer(container: DependencyContainer): void {
  container.register<CustomerRepository>(CUSTOMER_REPOSITORY, {
    useFactory: (c) => new DrizzleCustomerRepository(c.resolve<Database>(DATABASE)),
  });

  container.register(CREATE_CUSTOMER, {
    useFactory: (c) =>
      new CreateCustomer(
        c.resolve<CustomerRepository>(CUSTOMER_REPOSITORY),
        c.resolve<EventBus>(EVENT_BUS),
      ),
  });

  container.register(FIND_CUSTOMER, {
    useFactory: (c) => new FindCustomer(c.resolve<CustomerRepository>(CUSTOMER_REPOSITORY)),
  });

  // API Pública — outros módulos resolvem por CUSTOMER_FACADE.
  container.register(CUSTOMER_FACADE, {
    useFactory: (c) => new CustomerFacadeImpl(c.resolve<FindCustomer>(FIND_CUSTOMER)),
  });

  container.register(CUSTOMER_CONTROLLER, {
    useFactory: (c) =>
      new CustomerController(
        c.resolve<CreateCustomer>(CREATE_CUSTOMER),
        c.resolve<FindCustomer>(FIND_CUSTOMER),
      ),
  });
}
