import { eq } from "drizzle-orm";
import type { Database } from "../../../../platform/database";
import { Product } from "../../domain/entities/Product";
import type { ProductRepository } from "../../domain/repositories/ProductRepository";
import { products } from "../schema";

/**
 * Adapter de persistência com Drizzle. É o ÚNICO lugar do módulo que conhece
 * o schema `inventory` (tabela products) no banco.
 */
export class DrizzleProductRepository implements ProductRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Product | null> {
    const [row] = await this.db.select().from(products).where(eq(products.id, id));
    return row
      ? Product.rehydrate({
          id: row.id,
          sku: row.sku,
          name: row.name,
          available: row.available,
          reserved: row.reserved,
        })
      : null;
  }

  async save(product: Product): Promise<void> {
    await this.db
      .update(products)
      .set({ available: product.available, reserved: product.reserved })
      .where(eq(products.id, product.id.value));
  }
}