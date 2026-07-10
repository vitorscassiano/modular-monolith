import "reflect-metadata";
import { buildContainer } from "./composition-root";
import { buildServer } from "./server";

/**
 * Ponto de entrada. Sobe a aplicação inteira e cuida do shutdown gracioso.
 */
async function main(): Promise<void> {
  const ctx = buildContainer();
  const { logger, prisma, config } = ctx;

  await prisma.$connect();
  logger.info("database connected");

  const app = buildServer(ctx);
  await app.listen({ port: config.PORT, host: "0.0.0.0" });
  logger.info({ port: config.PORT }, "HTTP server listening");

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "shutting down");
    await app.close();
    await prisma.$disconnect();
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
