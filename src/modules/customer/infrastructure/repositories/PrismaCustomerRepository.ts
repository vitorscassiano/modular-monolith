import type { PrismaClient } from "@prisma/client";
import { Customer } from "../../domain/entities/Customer";
import type { CustomerRepository } from "../../domain/repositories/CustomerRepository";

/**
 * Adapter de persistência com Prisma. É o ÚNICO lugar do módulo que conhece
 * o schema `customer` no banco. Faz o mapeamento entidade <-> tabela.
 */
export class PrismaCustomerRepository implements CustomerRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(customer: Customer): Promise<void> {
    await this.prisma.customer.upsert({
      where: { id: customer.id.value },
      create: {
        id: customer.id.value,
        name: customer.name,
        email: customer.email.value,
        active: customer.active,
      },
      update: {
        name: customer.name,
        active: customer.active,
      },
    });
  }

  async findById(id: string): Promise<Customer | null> {
    const row = await this.prisma.customer.findUnique({ where: { id } });
    return row
      ? Customer.rehydrate({ id: row.id, name: row.name, email: row.email, active: row.active })
      : null;
  }

  async findByEmail(email: string): Promise<Customer | null> {
    const row = await this.prisma.customer.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    return row
      ? Customer.rehydrate({ id: row.id, name: row.name, email: row.email, active: row.active })
      : null;
  }
}
