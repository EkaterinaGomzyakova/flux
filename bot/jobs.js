import { Bot } from "grammy";
import { database, createStore } from "../lib/store.js";
import { dueReminders, weeklyText } from "./queue.js";
import { dateKey } from "../lib/events.js";
import { fileURLToPath } from "node:url";
export async function runJobs(
  pool,
  send,
  { weekly = false, now = new Date(), origin = process.env.PUBLIC_ORIGIN } = {},
) {
  const client = await pool.connect();
  let locked = false;
  try {
    locked = (
      await client.query("SELECT pg_try_advisory_lock(761208) AS locked")
    ).rows[0].locked;
    if (!locked) return;
    const store = createStore(client),
      events = await store.all();
    const subscriptions = (
      await client.query("SELECT chat_id,event_id FROM subscriptions")
    ).rows;
    const jobs = dueReminders(events, subscriptions, now);
    if (weekly)
      for (const u of (
        await client.query(
          "SELECT chat_id,preferences FROM subscribers WHERE weekly=true",
        )
      ).rows)
        jobs.push({
          key: `weekly:${dateKey(now)}:${u.chat_id}`,
          chatId: u.chat_id,
          eventId: null,
          eventStart: null,
          kind: "weekly",
        });
    for (const job of jobs)
      await client.query(
        "INSERT INTO deliveries(key,chat_id,event_id,event_start,kind,next_attempt) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(key) DO NOTHING",
        [job.key, job.chatId, job.eventId, job.eventStart, job.kind, now],
      );
    // A crashed worker leaves a lease, which becomes eligible for retry after 5 minutes.
    const pending = (
      await client.query(
        "SELECT * FROM deliveries WHERE status IN ('pending','sending') AND next_attempt<=$1 ORDER BY next_attempt LIMIT 100",
        [now],
      )
    ).rows;
    for (const job of pending) {
      const u = (
        await client.query("SELECT * FROM subscribers WHERE chat_id=$1", [
          job.chat_id,
        ])
      ).rows[0];
      let text = "";
      if (u && job.kind === "weekly" && u.weekly)
        text = weeklyText(await store.all(), u.preferences, origin, now);
      if (u && job.kind.startsWith("reminder:")) {
        const e = await store.get(job.event_id);
        const subscribed =
          (
            await client.query(
              "SELECT event_id FROM subscriptions WHERE chat_id=$1 AND event_id=$2",
              [job.chat_id, job.event_id],
            )
          ).rows.length > 0;
        if (
          subscribed &&
          e &&
          e.status === "published" &&
          e.startsAt === job.event_start &&
          new Date(e.startsAt) > now
        )
          text = `Напоминание от Флюкса\n\n${e.title}\n${new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow", dateStyle: "long", timeStyle: "short" }).format(new Date(e.startsAt))} МСК\n${e.city}\n${origin}/#event=${e.id}\n\nУправление: /reminders`;
      }
      if (!text) {
        await client.query(
          "UPDATE deliveries SET status='cancelled' WHERE key=$1",
          [job.key],
        );
        continue;
      }
      if (job.attempts >= 5) {
        await client.query(
          "UPDATE deliveries SET status='failed' WHERE key=$1",
          [job.key],
        );
        continue;
      }
      await client.query(
        "UPDATE deliveries SET status='sending',attempts=attempts+1,next_attempt=$2 WHERE key=$1",
        [job.key, new Date(now.getTime() + 300000)],
      );
      try {
        await send(job.chat_id, text);
        await client.query(
          "UPDATE deliveries SET status='sent',sent_at=$2 WHERE key=$1",
          [job.key, now],
        );
      } catch (error) {
        if (error.error_code === 403) {
          await client.query("DELETE FROM subscribers WHERE chat_id=$1", [
            job.chat_id,
          ]);
          continue;
        }
        const seconds = Math.max(
          Number(error.parameters?.retry_after) || 0,
          Math.min(1800, 60 * 2 ** job.attempts),
        );
        await client.query(
          "UPDATE deliveries SET status='pending',next_attempt=$2 WHERE key=$1",
          [job.key, new Date(now.getTime() + seconds * 1000)],
        );
        console.error(
          "Delivery postponed:",
          job.key,
          error.error_code || "network",
        );
      }
    }
    await client.query(
      "DELETE FROM deliveries WHERE status IN ('sent','cancelled','failed') AND next_attempt<$1",
      [new Date(now.getTime() - 90 * 86400000)],
    );
  } finally {
    if (locked) await client.query("SELECT pg_advisory_unlock(761208)");
    client.release();
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.TELEGRAM_BOT_TOKEN)
    throw new Error("Set TELEGRAM_BOT_TOKEN");
  const pool = database(),
    bot = new Bot(process.env.TELEGRAM_BOT_TOKEN);
  const now = new Date();
  const scheduled =
    process.argv.includes("--auto-weekly") &&
    now.getUTCDay() === 1 &&
    now.getUTCHours() === 7 &&
    now.getUTCMinutes() < 30;
  try {
    await runJobs(pool, (chat, text) => bot.api.sendMessage(chat, text), {
      now,
      weekly: process.argv.includes("--weekly") || scheduled,
    });
  } finally {
    await pool.end();
  }
}
