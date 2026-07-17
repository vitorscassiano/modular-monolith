import { eq } from "drizzle-orm";
import type { Database } from "../../../../platform/database";
import { Customer } from "../../domain/entities/Customer";
import type { CustomerRepository } from "../../domain/repositories/CustomerRepository";
import { customers } from "../schema";

/**
 * Adapter de persistência com Drizzle. É o ÚNICO lugar do módulo que conhece
 * o schema `customer` no banco. Faz o mapeamento entidade <-> tabela.
 */
export class DrizzleCustomerRepository implements CustomerRepository {
  constructor(private readonly db: Database) {}

  async save(customer: Customer): Promise<void> {
    await this.db
      .insert(customers)
      .values({
        id: customer.id.value,
        name: customer.name,
        email: customer.email.value,
        active: customer.active,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: customers.id,
        set: { name: customer.name, active: customer.active, updatedAt: new Date() },
      });
  }

  async findById(id: string): Promise<Customer | null> {
    const [row] = await this.db.select().from(customers).where(eq(customers.id, id));
    return row
      ? Customer.rehydrate({ id: row.id, name: row.name, email: row.email, active: row.active })
      : null;
  }

  async findByEmail(email: string): Promise<Customer | null> {
    const [row] = await this.db
      .select()
      .from(customers)
      .where(eq(customers.email, email.trim().toLowerCase()));
    return row
      ? Customer.rehydrate({ id: row.id, name: row.name, email: row.email, active: row.active })
      : null;
  }
}