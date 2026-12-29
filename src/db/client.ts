import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: pg.Pool };
const pool = (globalForDb.pool ??= new pg.Pool({ connectionString: env().DATABASE_URL, max: 10 }));

export const db = drizzle(pool, { schema });
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

type Scope = { organizationId?: string; userId?: string };

/**
 * The only way to touch tenant tables. Sets the row-level security variables for
 * one transaction; without them the policies return no rows.
 */
export function withTenant<T>(scope: Scope, run: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${scope.organizationId ?? ""}, true),
                 set_config('app.user_id', ${scope.userId ?? ""}, true)`,
    );
    return run(tx);
  });
}
