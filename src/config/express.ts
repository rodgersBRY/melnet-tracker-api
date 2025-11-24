import { json, urlencoded, Application } from "express";
import cors from "cors";
import morganBody from "morgan-body";
import {
  errorHandler,
  notFoundHandler,
} from "../shared/middleware/errorHandler";
import { logger } from "./logger";
import { NODE_ENV, MORGAN_BODY_MAX_BODY_LENGTH } from "./env";

export function expressConfig(app: Application): void {
  // CORS and parsing middleware
  app
    .use(
      cors({
        origin: "*",
      })
    )
    .use(urlencoded({ extended: true }))
    .use(json());

  // Request/Response body logging
  morganBody(app, {
    noColors: NODE_ENV !== "development",
    maxBodyLength: parseInt(MORGAN_BODY_MAX_BODY_LENGTH) || 1000,
    prettify: NODE_ENV === "development",
    includeNewLine: false,
    skip: (req, res) => {
      // Skip logging for health checks or specific routes
      return req.url === "/health" || req.url === "/favicon.ico";
    },
    stream: {
      write: (message: string) => {
        logger.debug(message.trim());
        return true;
      },
    },
  });
}

export function errorConfig(app: Application): void {
  // Handle 404 errors
  app.use(notFoundHandler);

  // Global error handler
  app.use(errorHandler);
}
