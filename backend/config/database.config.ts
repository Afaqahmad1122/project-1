import { readFileSync } from "node:fs";
import type { PoolOptions } from "mysql2/promise";

export function databaseConfig(): PoolOptions {
  const password = process.env.DB_PASSWORD;
  if (!password) {
    throw new Error("Set DB_PASSWORD in backend/.env or in the environment.");
  }
  const caPath = process.env.DB_SSL_CA;

  return {
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    database: process.env.DB_NAME ?? "project1",
    user: process.env.DB_USER ?? "project1_app",
    password,
    ssl: caPath ? { ca: readFileSync(caPath), rejectUnauthorized: true } : undefined,
    timezone: "Z",
    connectTimeout: 5000,
    connectionLimit: 5,
  };
}
