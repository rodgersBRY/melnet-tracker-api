import {
  json,
  urlencoded,
  Application,
} from "express";
import cors from "cors";

export function expressConfig(app: Application): void {
  app
    .use(
      cors({
        origin: "*",
      })
    )
    .use(urlencoded({ extended: true }))
    .use(json());
}
