import { Pool, type QueryResultRow } from "pg";

declare global {
  var __nirmaanPgPool: Pool | undefined;
}

const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://nirmaan:nirmaan_dev_password@localhost:5439/nirmaan_csr";

export const pool =
  global.__nirmaanPgPool ||
  new Pool({
    connectionString,
    max: 15,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

if (process.env.NODE_ENV !== "production") {
  global.__nirmaanPgPool = pool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
) {
  return pool.query<T>(text, params);
}
