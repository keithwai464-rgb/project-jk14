import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __jk14_pg_pool: Pool | undefined;
}

let prodPool: Pool | undefined;

/**
 * Managed Postgres (e.g. Render) requires TLS. The pool uses `ssl: true` by default.
 * For local Postgres without TLS (Docker Compose), set DATABASE_SSL=false.
 */
function poolConfig(connectionString: string) {
  const disableSsl =
    process.env.DATABASE_SSL === "false" || process.env.DATABASE_SSL === "0";
  return {
    connectionString,
    max: 10,
    ...(!disableSsl ? { ssl: true as const } : {})
  };
}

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

  const config = poolConfig(connectionString);

  if (process.env.NODE_ENV !== "production") {
    if (!global.__jk14_pg_pool) {
      global.__jk14_pg_pool = new Pool(config);
    }
    return global.__jk14_pg_pool;
  }

  if (!prodPool) {
    prodPool = new Pool(config);
  }
  return prodPool;
}
