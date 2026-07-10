import "reflect-metadata";
import { PrismaClient } from "@prisma/client";

/**
 * Semeia dados mínimos para a demo: um produto no Inventory com estoque.
 */
async function main() {
  const prisma = new PrismaClient();
  await prisma.product.upsert({
    where: { id: "11111111-1111-1111-1111-111111111111" },
    create: {
      id: "11111111-1111-1111-1111-111111111111",
      sku: "SKU-1",
      name: "Produto de Demonstração",
      available: 100,
      reserved: 0,
    },
    update: { available: 100, reserved: 0 },
  });
  // eslint-disable-next-line no-console
  console.log("seed ok: product 11111111-1111-1111-1111-111111111111 (SKU-1, available=100)");
  await prisma.$disconnect();
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
