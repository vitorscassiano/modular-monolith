/**
 * Demo end-to-end contra o servidor HTTP em execução (npm run dev).
 * Cria um cliente, cria um pedido e observa (nos logs do servidor) a cadeia
 * OrderCreated -> StockReserved -> InvoiceGenerated -> notificações.
 *
 * Uso:
 *   1. docker compose up -d
 *   2. npm run prisma:migrate
 *   3. npm run dev            (em outro terminal)
 *   4. npx tsx scripts/seed.ts
 *   5. npm run demo
 */
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PRODUCT_ID = "11111111-1111-1111-1111-111111111111";

interface HttpResult {
  status: number;
  body: any;
}

async function post(path: string, body: unknown): Promise<HttpResult> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-correlation-id": "demo-correlation-1" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

async function get(path: string): Promise<HttpResult> {
  const res = await fetch(`${BASE}${path}`);
  return { status: res.status, body: await res.json().catch(() => null) };
}

async function main() {
  const email = `demo+${Date.now()}@mail.com`;

  console.log("→ POST /customers");
  const customer = await post("/customers", { name: "Cliente Demo", email });
  console.log(customer);
  const customerId = customer.body?.id as string;

  console.log("\n→ POST /orders");
  const order = await post("/orders", {
    customerId,
    items: [{ productId: PRODUCT_ID, quantity: 2, priceCents: 2500 }],
  });
  console.log(order);

  console.log("\n→ GET /customers/:id");
  console.log(await get(`/customers/${customerId}`));

  console.log(
    "\n✔ Veja os logs do servidor: OrderCreated → StockReserved → InvoiceGenerated → notificações,\n" +
      "  todos com o mesmo correlationId 'demo-correlation-1'.",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
