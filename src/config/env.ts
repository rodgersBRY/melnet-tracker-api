import dotenv from "dotenv";

dotenv.config();

export const MONGO_DB_URI = process.env["MONGO_DB_URI"] as string;

export const PORT = process.env["PORT"] as string;

export const NODE_ENV = process.env["NODE_ENV"] as string;

export const LOG_LEVEL = process.env["LOG_LEVEL"] as string;

export const FILE_PATH = process.env["FILE_PATH"] as string;

export const MORGAN_BODY_MAX_BODY_LENGTH = process.env[
  "MORGAN_BODY_MAX_BODY_LENGTH"
] as string;

export const EXPRESS_BODY_LIMIT = process.env["EXPRESS_BODY_LIMIT"] as string;

export const JWT_SECRET = process.env["JWT_SECRET"] as string;

export const CREATE_ADMIN = process.env["CREATE_ADMIN"] as string;
export const ADMIN_NAME = process.env["ADMIN_NAME"] as string;
export const ADMIN_EMAIL = process.env["ADMIN_EMAIL"] as string;
export const ADMIN_PASSWORD = process.env["ADMIN_PASSWORD"] as string;
