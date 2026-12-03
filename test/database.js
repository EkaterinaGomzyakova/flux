import pg from "pg";
import { newDb, DataType } from "pg-mem";
// CI sets TEST_DATABASE_URL to real PostgreSQL. Local fallback tests SQL contracts.
export async function makePool() {
  if (process.env.TEST_DATABASE_URL) {
    const pool = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
    return pool;
  }
  const db = newDb();
  db.public.registerFunction({
    name: "pg_try_advisory_lock",
    args: [DataType.integer],
    returns: DataType.bool,
    implementation: () => true,
  });
  db.public.registerFunction({
    name: "pg_advisory_unlock",
    args: [DataType.integer],
    returns: DataType.bool,
    implementation: () => true,
  });
  const { Pool } = db.adapters.createPg();
  return new Pool();
}
