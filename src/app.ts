import "reflect-metadata";
import "./shared/utils/controllers";
import { getRouteInfo, InversifyExpressServer } from "inversify-express-utils";
import { logger } from "./config/logger";
import { initDb } from "./config/mongo";
import { expressConfig, errorConfig } from "./config/express";
import express from "express";
import { PORT } from "./config/env";
import { getContainer } from "./config/inversify";
import http from "http";
import { render } from "prettyjson";
import { AddressInfo } from "net";
import { SystemService } from "./system.service";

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

async function serve(): Promise<void> {
  logger.info("app-init");

  await initDb();

  const container = getContainer();

  const server = new InversifyExpressServer(container);

  server.setConfig(expressConfig);

  const app = server.build();

  // Configure error handling after routes
  errorConfig(app);

  logger.info("di-init");

  const httpServer = http.createServer(app);

  logger.info("app-init");

  logger.debug(render(getRouteInfo(container)));

  httpServer.on("error", (error) => {
    logger.error("server-error %o", error);

    throw error;
  });

  httpServer.listen(PORT, async () => {
    logger.info(
      "server-started http://localhost:%o",
      (httpServer.address() as AddressInfo).port
    );

    await container.get(SystemService).init();
  });
}

serve();
