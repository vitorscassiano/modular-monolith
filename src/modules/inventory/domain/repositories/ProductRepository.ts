import type { Product } from "../entities/Product";

export const PRODUCT_REPOSITORY = Symbol("ProductRepository");

export interface ProductRepository {
  findById(id: string): Promise<Product | null>;
  save(product: Product): Promise<void>;
}
