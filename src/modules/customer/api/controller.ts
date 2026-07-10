import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { CreateCustomer } from "../application/commands/CreateCustomer";
import { CustomerAlreadyExistsError } from "../application/commands/CreateCustomer";
import type { FindCustomer } from "../application/queries/FindCustomer";

const createSchema = z.object({
  name: z.string(),
  email: z.string(),
});

/**
 * Camada API: apenas HTTP + validação + tradução de erros de domínio em
 * status codes. Nenhuma regra de negócio aqui.
 */
export class CustomerController {
  constructor(
    private readonly createCustomer: CreateCustomer,
    private readonly findCustomer: FindCustomer,
  ) {}

  create = async (req: FastifyRequest, reply: FastifyReply) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: "ValidationError", details: parsed.error.issues });
    }

    const result = await this.createCustomer.execute(parsed.data);
    if (result.isLeft()) {
      const err = result.value;
      const status = err instanceof CustomerAlreadyExistsError ? 409 : 400;
      return reply.status(status).send({ error: err.name, message: err.message });
    }
    return reply.status(201).send(result.value);
  };

  find = async (req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const dto = await this.findCustomer.execute(req.params.id);
    if (!dto) return reply.status(404).send({ error: "NotFound" });
    return reply.send(dto);
  };
}
