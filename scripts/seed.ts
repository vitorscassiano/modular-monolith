import "reflect-metadata";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { products } from "../src/modules/inventory/infrastructure/schema";

/**
 * Semeia dados mínimos para a demo: um produto no Inventory com estoque.
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const client = postgres(url);
  const db = drizzle(client);

  await db
    .insert(products)
    .values({
      id: "11111111-1111-1111-1111-111111111111",
      sku: "SKU-1",
      name: "Produto de Demonstração",
      available: 100,
      reserved: 0,
    })
    .onConflictDoUpdate({
      target: products.id,
      set: { available: 100, reserved: 0 },
    });
  // eslint-disable-next-line no-console
  console.log("seed ok: product 11111111-1111-1111-1111-111111111111 (SKU-1, available=100)");
  await client.end();
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});