import { database, migrate } from "../lib/store.js";
const pool = database();
try {
  await migrate(pool);
  console.log("Database schema ready.");
} finally {
  await pool.end();
}
