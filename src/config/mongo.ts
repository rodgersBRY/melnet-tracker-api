import { Db } from "mongodb";
import mongoose from "mongoose";
import { MONGO_DB_URI } from "./env";
import { logger } from "./logger";

export async function initDb(): Promise<void> {
  try {
    const { connection } = await mongoose.connect(MONGO_DB_URI);
    const { host, port, name } = connection;

    logger.info(`db-init url: mongodb://${host}:${port}/${name}`);
  } catch (err) {
    logger.error("db-init error: %o", err);
    process.exit(1);
  }
}
