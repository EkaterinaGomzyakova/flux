import pg from "pg";
import { readFile } from "node:fs/promises";
export function database() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL");
  return new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
}
export async function migrate(pool) {
  await pool.query(
    await readFile(
      new URL("../migrations/001_initial.sql", import.meta.url),
      "utf8",
    ),
  );
  const rows = (await pool.query("SELECT id,data FROM events")).rows;
  for (const row of rows) {
    if (row.data?.cost === "free" || row.data?.cost === "paid") continue;
    await pool.query("UPDATE events SET data=$2 WHERE id=$1", [
      row.id,
      { ...row.data, cost: "free" },
    ]);
  }
}
export function createStore(pool) {
  return {
    all: async () =>
      (await pool.query("SELECT data FROM events ORDER BY id")).rows.map(
        (r) => r.data,
      ),
    get: async (id) =>
      (await pool.query("SELECT data FROM events WHERE id=$1", [id])).rows[0]
        ?.data,
    insert: async (event) => {
      await pool.query("INSERT INTO events(id,data) VALUES($1,$2)", [
        event.id,
        event,
      ]);
      return event;
    },
    update: async (event) =>
      (
        await pool.query("UPDATE events SET data=$2 WHERE id=$1 RETURNING id", [
          event.id,
          event,
        ])
      ).rowCount > 0,
    delete: async (id) =>
      (await pool.query("DELETE FROM events WHERE id=$1 RETURNING id", [id]))
        .rowCount > 0,
  };
}
