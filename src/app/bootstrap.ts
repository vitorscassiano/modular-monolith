import "reflect-metadata";
import { buildContainer } from "./composition-root";
import { buildServer } from "./server";

/**
 * Ponto de entrada. Soba a aplicação inteira e cuida do shutdown gracioso.
 * Ordem de subida: composition-root (config, logger, drizzle, rabbitmq, módulos) → HTTP listen.
 * Ordem de descida: HTTP close → drizzle (postgres-js) end → event bus disconnect.
 */
async function main(): Promise<void> {
  const ctx = await buildContainer();
  const { logger, db, config, eventBus } = ctx;

  logger.info("database connected");
  const app = buildServer(ctx);
  await app.listen({ port: config.PORT, host: "0.0.0.0" });
  logger.info({ port: config.PORT }, "HTTP server listening");

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "shutting down");
    await app.close();
    await db.$client.end();
    await eventBus.disconnect();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("fatal on startup:", err);
  process.exit(1);
});
