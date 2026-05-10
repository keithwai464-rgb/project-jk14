import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __jk14_pg_pool: Pool | undefined;
}

let prodPool: Pool | undefined;

/**
 * Postgres pool is created on first use — not when this module loads — so
 * `next build` on Render can succeed without DATABASE_URL at build time.
 */
export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is missing. Add it under Render → Environment for this web service."
    );
  }

  if (process.env.NODE_ENV !== "production") {
    if (!global.__jk14_pg_pool) {
      global.__jk14_pg_pool = new Pool({ connectionString, max: 10 });
    }
    return global.__jk14_pg_pool;
  }

  if (!prodPool) {
    prodPool = new Pool({ connectionString, max: 10 });
  }
  return prodPool;
}
