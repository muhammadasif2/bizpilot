import { existsSync } from "node:fs";

// Points both connections at the _test database. Never runs against dev data.
export function pointAtTestDatabase() {
  if (existsSync(".env")) process.loadEnvFile(); // does not override variables already set
  for (const key of ["DATABASE_URL", "DATABASE_OWNER_URL"]) {
    const url = new URL(process.env[key]!);
    if (!url.pathname.endsWith("_test")) url.pathname += "_test";
    process.env[key] = url.toString();
  }
}
