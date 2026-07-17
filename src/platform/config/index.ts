import { z } from "zod";

/**
 * Config tipada e validada na inicialização. Falha rápido (fail-fast) se o
 * ambiente estiver mal configurado.
 */
const schema = z.object({
  DATABASE_URL: z.string().url(),
  // Opcional: o Event Bus hoje é in-memory. Quando houver um RabbitMQEventBus,
  // ele consome este URL; tests continuam funcionando sem o broker.
  RABBITMQ_URL: z
    .string()
    .url()
    .default("amqp://app:app@localhost:5672/modular_monolith"),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type AppConfig = z.infer<typeof schema>;

export const CONFIG = Symbol("AppConfig");

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    throw new Error(
      `Invalid configuration:\n${parsed.error.issues
        .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
        .join("\n")}`,
    );
  }
  return parsed.data;
}
