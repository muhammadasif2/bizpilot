import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

if (!process.env.DATABASE_OWNER_URL) process.loadEnvFile();

const client = new pg.Client({ connectionString: process.env.DATABASE_OWNER_URL });
await client.connect();
await migrate(drizzle(client), { migrationsFolder: "./src/db/migrations" });
await client.end();
console.log("migrations applied");
