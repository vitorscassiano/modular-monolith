import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { CreateOrder } from "../application/commands/CreateOrder";
import { CustomerNotFoundError } from "../application/commands/CreateOrder";
import type { CancelOrder } from "../application/commands/CancelOrder";
import { OrderNotFoundError } from "../application/commands/CancelOrder";

const createSchema = z.object({
  customerId: z.string().min(1),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive(),
        priceCents: z.number().int().nonnegative(),
      }),
    )
    .min(1),
});

export class OrderController {
  constructor(
    private readonly createOrder: CreateOrder,
    private readonly cancelOrder: CancelOrder,
  ) {}

  create = async (req: FastifyRequest, reply: FastifyReply) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: "ValidationError", details: parsed.error.issues });
    }
    const result = await this.createOrder.execute(parsed.data);
    if (result.isLeft()) {
      const err = result.value;
      const status = err instanceof CustomerNotFoundError ? 404 : 400;
      return reply.status(status).send({ error: err.name, message: err.message });
    }
    return reply.status(201).send(result.value);
  };

  cancel = async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const result = await this.cancelOrder.execute(req.params.id);
    if (result.isLeft()) {
      const err = result.value;
      const status = err instanceof OrderNotFoundError ? 404 : 409;
      return reply.status(status).send({ error: err.name, message: err.message });
    }
    return reply.status(200).send({ status: "CANCELLED" });
  };
}
