import "reflect-metadata";
import { InversifyExpressServer } from "inversify-express-utils";
import { logger } from "./config/logger";
import { initDb } from "./config/mongo";
import { expressConfig } from "./config/express";
import express from "express";
import { PORT } from "./config/env";

process.on("uncaughtException", (error: Error) => {
  logger.error("uncaughtException %o", error);

  process.exit(1);
});

process.on(
  "unhandledRejection",
  (reason: unknown, promise: Promise<unknown>) => {
    logger.error("unhandledRejection reason: %o", reason);
    logger.error("unhandledRejection promise: %o", promise);

    process.exit(1);
  }
);

const app = express();

async function serve(): Promise<void> {
  logger.info("app-init");
  await initDb();

  expressConfig(app);

  app.listen(PORT, () => {
    logger.info(`app-init http://localhost:${PORT}`);
  });
}

serve();
