import test from "node:test";
import assert from "node:assert/strict";
import { makePool } from "./database.js";
import { migrate, createStore } from "../lib/store.js";
import { validateEvent } from "../lib/events.js";
import { dueReminders } from "../bot/queue.js";
import { runJobs } from "../bot/jobs.js";
const event = validateEvent(
  {
    title: "Лекция",
    description: "Описание",
    city: "Москва",
    startsAt: "2030-06-01T16:00:00Z",
    endsAt: "2030-06-01T18:00:00Z",
    format: "Офлайн",
    type: "Лекция",
    topic: "Карьера",
    cost: "free",
    status: "published",
  },
  "event-test",
);
test("reminders have a bounded catch-up window and ignore drafts", () => {
  const subscriptions = [{ chat_id: 123, event_id: event.id }];
  assert.equal(
    dueReminders([event], subscriptions, new Date("2030-05-31T16:00:30Z"))
      .length,
    1,
  );
  assert.equal(
    dueReminders([event], subscriptions, new Date("2030-05-31T17:00:00Z"))
      .length,
    0,
  );
  assert.equal(
    dueReminders(
      [{ ...event, status: "draft" }],
      subscriptions,
      new Date("2030-05-31T16:00:30Z"),
    ).length,
    0,
  );
});
test("queue sends once, retries failures and cancels changed or unsubscribed events", async () => {
  const pool = await makePool();
  await migrate(pool);
  const store = createStore(pool),
    now = new Date("2030-05-31T16:00:30Z");
  try {
    await store.insert(event);
    await pool.query(
      "INSERT INTO subscribers(chat_id,preferences,weekly) VALUES($1,$2,true)",
      [123, {}],
    );
    await pool.query(
      "INSERT INTO subscriptions(chat_id,event_id) VALUES($1,$2)",
      [123, event.id],
    );
    const messages = [];
    const send = async (chat, text) => messages.push({ chat, text });
    await runJobs(pool, send, { now, origin: "https://flux.example.org" });
    await runJobs(pool, send, { now, origin: "https://flux.example.org" });
    assert.equal(messages.length, 1);
    await runJobs(
      pool,
      async () => {
        throw { error_code: 429, parameters: { retry_after: 120 } };
      },
      { now, weekly: true, origin: "https://flux.example.org" },
    );
    assert.equal(
      (await pool.query("SELECT status FROM deliveries WHERE kind='weekly'"))
        .rows[0].status,
      "pending",
    );
    await runJobs(pool, send, {
      now: new Date(now.getTime() + 121000),
      origin: "https://flux.example.org",
    });
    assert.equal(messages.length, 2);
    await pool.query("INSERT INTO subscribers(chat_id) VALUES($1)", [456]);
    await pool.query(
      "INSERT INTO subscriptions(chat_id,event_id) VALUES($1,$2)",
      [456, event.id],
    );
    await runJobs(
      pool,
      async () => {
        throw new Error("network");
      },
      { now, origin: "https://flux.example.org" },
    );
    await store.update({ ...event, status: "draft" });
    await runJobs(pool, send, {
      now: new Date(now.getTime() + 121000),
      origin: "https://flux.example.org",
    });
    assert.equal(messages.length, 2);
    assert.equal(
      (await pool.query("SELECT status FROM deliveries WHERE chat_id=456"))
        .rows[0].status,
      "cancelled",
    );
    await pool.query("DELETE FROM subscribers WHERE chat_id=123");
    assert.equal(
      (await pool.query("SELECT * FROM subscriptions WHERE chat_id=123")).rows
        .length,
      0,
    );
  } finally {
    await pool.end();
  }
});
