import catalog from "./topics.json" with { type: "json" };
import { eventTopics, topics } from "./events.js";
import pg from "pg";
import { readFile } from "node:fs/promises";
export function database() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL");
  return new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
}

const renamed = new Map([
  ["AI", "ИИ"], ["Предпринимательство", "Бизнес"], ["Продуктовый дизайн", "UX/UI и продукт"],
  ["UX и продукт", "UX/UI и продукт"], ["Дизайн-индустрия", "UX/UI и продукт"],
  ["Цифровой дизайн", "UX/UI и продукт"],
]);
function updateTopics(values, interests = false) {
  const names = values.flatMap(value => {
    if (value === "Брендинг и графика")
      return interests ? ["Графический дизайн", "Брендинг"] : ["Графический дизайн"];
    return [renamed.get(value) ?? value];
  });
  return [...new Set(names.filter(name => topics.includes(name)))];
}

async function syncTopics(pool) {
  const entries = Object.entries(catalog);
  for (const [i, [slug, name]] of entries.entries()) {
    await pool.query(
      "INSERT INTO interest_tags (slug,name,position) VALUES ($1,$2,$3) ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, position=EXCLUDED.position",
      [slug, name, i + 1],
    );
  }
  for (const { slug } of (await pool.query("SELECT slug FROM interest_tags")).rows) {
    if (!Object.hasOwn(catalog, slug)) await pool.query("DELETE FROM interest_tags WHERE slug=$1", [slug]);
  }
  for (const { id, interests } of (await pool.query("SELECT id,interests FROM users")).rows) {
    const next = updateTopics(interests, true);
    if (JSON.stringify(next) !== JSON.stringify(interests))
      await pool.query("UPDATE users SET interests=$2 WHERE id=$1", [id, next]);
  }
  for (const { chat_id, preferences } of (await pool.query("SELECT chat_id,preferences FROM subscribers")).rows) {
    if (!preferences.topics) continue;
    const next = updateTopics(preferences.topics, true);
    if (JSON.stringify(next) !== JSON.stringify(preferences.topics))
      await pool.query("UPDATE subscribers SET preferences=$2 WHERE chat_id=$1", [chat_id, { ...preferences, topics: next }]);
  }
}

export async function migrate(pool) {
  for (const file of ["001_initial.sql", "002_profile_preferences.sql", "003_admin_content.sql", "004_topic_and_type_names.sql", "005_collection_title.sql", "006_bookmarks.sql"]) {
    await pool.query(
      await readFile(new URL(`../migrations/${file}`, import.meta.url), "utf8"),
    );
  }
  await syncTopics(pool);
  for (const table of ["events", "event_submissions"]) {
    const rows = (await pool.query(`SELECT id,data FROM ${table}`)).rows;
    for (const row of rows) {
      const { topic, ...data } = row.data;
      data.topics = updateTopics(eventTopics(row.data));
      if (topic === "Брендинг и графика" || row.data.topics?.includes("Брендинг и графика")) {
        if (/брендинг|айдентик/i.test(data.title)) data.topics = ["Брендинг", ...data.topics].slice(0, 3);
      }
      if (data.cost !== "free" && data.cost !== "paid") data.cost = "free";
      if (data.organizer === "Сбор дизайн") {
        data.organizer = "Сбер дизайн";
        data.title = data.title?.replace(/^Сбор дизайн/, "Сбер дизайн");
      }
      if (JSON.stringify(data) !== JSON.stringify(row.data))
        await pool.query(`UPDATE ${table} SET data=$2 WHERE id=$1`, [row.id, data]);
    }
  }
}
function readEvent(row) {
  if (!row) return;
  const { topic, ...event } = row.data;
  return { ...event, topics: eventTopics(row.data) };
}
export function createStore(pool) {
  return {
    all: async () =>
      (await pool.query("SELECT data FROM events ORDER BY id")).rows.map(
        readEvent,
      ),
    bookmarks: async (userId) => {
      const { rows } = await pool.query(
        "SELECT e.data FROM events e JOIN bookmarks b ON b.event_id=e.id WHERE b.user_id=$1 AND e.data->>'status'='published'",
        [userId],
      );
      return rows.map(readEvent).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    },
    get: async (id) =>
      readEvent((await pool.query("SELECT data FROM events WHERE id=$1", [id])).rows[0]),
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
