import { Bot, InlineKeyboard } from "grammy";
import { database, createStore } from "../lib/store.js";
import { personalSelection, telegramText } from "../lib/telegram.js";
import catalog from "../lib/topics.json" with { type: "json" };
if (!process.env.TELEGRAM_BOT_TOKEN) throw new Error("Set TELEGRAM_BOT_TOKEN");
const pool = database(),
  store = createStore(pool),
  bot = new Bot(process.env.TELEGRAM_BOT_TOKEN);
bot.use(async (ctx, next) => {
  if (ctx.chat?.type !== "private") return;
  await next();
});
const user = async (ctx) =>
  (
    await pool.query("SELECT * FROM subscribers WHERE chat_id=$1", [
      ctx.chat.id,
    ])
  ).rows[0];
async function ensure(ctx) {
  await pool.query(
    "INSERT INTO subscribers(chat_id) VALUES($1) ON CONFLICT(chat_id) DO NOTHING",
    [ctx.chat.id],
  );
}
async function preferences(ctx, change) {
  await ensure(ctx);
  const current = await user(ctx);
  await pool.query("UPDATE subscribers SET preferences=$2 WHERE chat_id=$1", [
    ctx.chat.id,
    { ...current.preferences, ...change },
  ]);
}
async function remind(ctx, id) {
  const e = await store.get(id);
  if (!e || e.status !== "published" || new Date(e.startsAt) <= new Date())
    return ctx.reply("Событие недоступно или уже началось.");
  await ensure(ctx);
  await pool.query(
    "INSERT INTO subscriptions(chat_id,event_id) VALUES($1,$2) ON CONFLICT(chat_id,event_id) DO NOTHING",
    [ctx.chat.id, id],
  );
  await ctx.reply(
    `Напомним о «${e.title}» за 24 часа и за час, если это время ещё не прошло. Отключение: /reminders.`,
    {
      reply_markup: new InlineKeyboard().url(
        "Открыть событие",
        `${process.env.PUBLIC_ORIGIN}/#event=${id}`,
      ),
    },
  );
}
bot.command("start", async (ctx) => {
  await ensure(ctx);
  if (ctx.match?.startsWith("event_")) return remind(ctx, ctx.match.slice(6));
  await ctx.reply(
    "Дизайн происходит.\n\n/events — события по интересам\n/settings — настроить афишу\n/subscribe — включить еженедельную подборку\n/unsubscribe — отключить подборку\n/reminders — мои напоминания\n/stop — удалить настройки и все подписки\n\nХраним только ID чата, выбранные интересы и подписки. Рассылку включаем только по команде /subscribe.",
  );
});
bot.command("settings", async (ctx) => {
  await ensure(ctx);
  const u = await user(ctx);
  const keyboard = new InlineKeyboard();
  Object.entries(catalog).forEach(([slug, topic]) =>
    keyboard
      .text(
        `${u.preferences.topics?.includes(topic) ? "✓ " : ""}${topic}`,
        `topic:${slug}`,
      )
      .row(),
  );
  keyboard
    .text("Онлайн", "format:online")
    .text("Офлайн", "format:offline")
    .text("Любой", "format:any")
    .row()
    .text(
      u.preferences.freeOnly ? "Все цены" : "Только бесплатно",
      "free:toggle",
    );
  await ctx.reply(
    `Город: ${u.preferences.city || "любой"}\nФормат: ${u.preferences.format || "любой"}\nТемы: ${u.preferences.topics?.join(", ") || "все"}\nБесплатные: ${u.preferences.freeOnly ? "да" : "нет"}\nПодборка: ${u.weekly ? "включена" : "выключена"}\n\nГород: /city Москва (или /city Все). Темы переключаются кнопками.`,
    { reply_markup: keyboard },
  );
});
bot.command("city", async (ctx) => {
  const city = ctx.match.trim();
  if (!city || city.length > 100)
    return ctx.reply("Напишите /city Москва или /city Все");
  await preferences(ctx, { city: city.toLowerCase() === "все" ? "" : city });
  await ctx.reply("Город сохранён. /settings");
});
bot.callbackQuery(/^topic:([a-z0-9-]+)$/, async (ctx) => {
  const topic = catalog[ctx.match[1]];
  if (typeof topic !== "string") return ctx.answerCallbackQuery("Откройте настройки заново");
  await ensure(ctx);
  const u = await user(ctx),
    selected = u.preferences.topics || [];
  await preferences(ctx, {
    topics: selected.includes(topic)
      ? selected.filter((t) => t !== topic)
      : [...selected, topic],
  });
  await ctx.answerCallbackQuery({ text: "Сохранено" });
  await ctx.reply("Темы обновлены. /settings");
});
bot.callbackQuery(/^format:(online|offline|any)$/, async (ctx) => {
  await preferences(ctx, {
    format: { online: "Онлайн", offline: "Офлайн", any: "" }[ctx.match[1]],
  });
  await ctx.answerCallbackQuery({ text: "Формат сохранён" });
});
bot.callbackQuery("free:toggle", async (ctx) => {
  await ensure(ctx);
  const u = await user(ctx);
  await preferences(ctx, { freeOnly: !u.preferences.freeOnly });
  await ctx.answerCallbackQuery({ text: "Настройка стоимости обновлена" });
});
bot.command("subscribe", async (ctx) => {
  await ensure(ctx);
  await pool.query("UPDATE subscribers SET weekly=true WHERE chat_id=$1", [
    ctx.chat.id,
  ]);
  await ctx.reply(
    "Еженедельная подборка включена: понедельник, 10:00 МСК. Отключить: /unsubscribe.",
  );
});
bot.command("unsubscribe", async (ctx) => {
  await pool.query("UPDATE subscribers SET weekly=false WHERE chat_id=$1", [
    ctx.chat.id,
  ]);
  await pool.query(
    "DELETE FROM deliveries WHERE chat_id=$1 AND kind='weekly' AND status='pending'",
    [ctx.chat.id],
  );
  await ctx.reply(
    "Еженедельная подборка отключена. Напоминания можно убрать в /reminders.",
  );
});
bot.command("events", async (ctx) => {
  await ensure(ctx);
  const u = await user(ctx),
    events = personalSelection(await store.all(), u.preferences).slice(0, 10);
  if (!events.length)
    return ctx.reply(
      "На ближайшие 7 дней пока ничего нет. Измените /settings или загляните позже.",
    );
  for (const e of events)
    await ctx.reply(telegramText(e).slice(0, 3500), {
      reply_markup: new InlineKeyboard()
        .text("Напомнить", `remind:${e.id}`)
        .url("Подробнее", `${process.env.PUBLIC_ORIGIN}/#event=${e.id}`),
    });
});
bot.callbackQuery(/^remind:([a-zA-Z0-9-]+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  await remind(ctx, ctx.match[1]);
});
bot.command("reminders", async (ctx) => {
  const rows = (
    await pool.query("SELECT event_id FROM subscriptions WHERE chat_id=$1", [
      ctx.chat.id,
    ])
  ).rows;
  if (!rows.length) return ctx.reply("Напоминаний нет. /events");
  for (const row of rows) {
    const e = await store.get(row.event_id);
    await ctx.reply(e?.title || "Событие недоступно", {
      reply_markup: new InlineKeyboard().text(
        "Убрать напоминание",
        `remove:${row.event_id}`,
      ),
    });
  }
});
bot.callbackQuery(/^remove:([a-zA-Z0-9-]+)$/, async (ctx) => {
  await pool.query(
    "DELETE FROM subscriptions WHERE chat_id=$1 AND event_id=$2",
    [ctx.chat.id, ctx.match[1]],
  );
  await pool.query(
    "DELETE FROM deliveries WHERE chat_id=$1 AND event_id=$2 AND status='pending'",
    [ctx.chat.id, ctx.match[1]],
  );
  await ctx.answerCallbackQuery({ text: "Напоминание удалено" });
});
bot.command("stop", async (ctx) => {
  await pool.query("DELETE FROM subscribers WHERE chat_id=$1", [ctx.chat.id]);
  await ctx.reply(
    "Настройки и подписки удалены. Рассылок больше не будет. Чтобы вернуться: /start",
  );
});
bot.catch((error) =>
  console.error("Bot handler failed:", error.error?.name || "Error"),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => bot.stop());
try {
  await bot.start({ onStart: () => console.log("Flux bot started") });
} finally {
  await pool.end();
}
