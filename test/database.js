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
  const textArray = db.public.getType(DataType.text).asArray();
  db.public.registerFunction({
    name: "array_replace", args: [textArray, DataType.text, DataType.text], returns: textArray,
    implementation: (values, from, to) => values.map(v => v === from ? to : v),
  });
  db.public.registerFunction({
    name: "array_remove", args: [textArray, DataType.text], returns: textArray,
    implementation: (values, target) => values.filter(v => v !== target),
  });
  db.public.registerFunction({
    name: "to_jsonb", args: [DataType.text], returns: DataType.jsonb, implementation: value => value,
  });
  db.public.registerFunction({
    name: "jsonb_set", args: [DataType.jsonb, DataType.text, DataType.jsonb], returns: DataType.jsonb,
    implementation: (data, path, value) => ({ ...data, [path.slice(1, -1)]: value }),
  });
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
