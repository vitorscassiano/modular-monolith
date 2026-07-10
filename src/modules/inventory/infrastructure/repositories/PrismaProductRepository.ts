import type { PrismaClient } from "@prisma/client";
import { Product } from "../../domain/entities/Product";
import type { ProductRepository } from "../../domain/repositories/ProductRepository";

export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Product | null> {
    const row = await this.prisma.product.findUnique({ where: { id } });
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
    await this.prisma.product.update({
      where: { id: product.id.value },
      data: { available: product.available, reserved: product.reserved },
    });
  }
}
