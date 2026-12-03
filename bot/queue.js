import { personalSelection } from "../lib/telegram.js";
import { dateKey } from "../lib/events.js";
export function dueReminders(events, subscriptions, now = new Date()) {
  const jobs = [];
  for (const subscription of subscriptions) {
    const event = events.find((e) => e.id === subscription.event_id);
    if (
      !event ||
      event.status !== "published" ||
      new Date(event.startsAt) <= now
    )
      continue;
    for (const hours of [24, 1]) {
      const due = new Date(event.startsAt).getTime() - hours * 3600000;
      // Catch up a short outage without sending obsolete reminders hours later.
      if (due <= now.getTime() && due > now.getTime() - 30 * 60000)
        jobs.push({
          key: `${subscription.chat_id}:${event.id}:${event.startsAt}:${hours}`,
          chatId: subscription.chat_id,
          eventId: event.id,
          eventStart: event.startsAt,
          kind: `reminder:${hours}`,
        });
    }
  }
  return jobs;
}
export function weeklyText(events, preferences, origin, now = new Date()) {
  const selected = personalSelection(events, preferences, now).slice(0, 10);
  if (!selected.length) return "";
  return `Твоя неделя с Флюксом\n\n${selected.map((e) => `${e.title}\n${dateKey(e.startsAt)} · ${e.city}\n${origin}/#event=${e.id}`).join("\n\n")}\n\nОтключить подборку: /unsubscribe`.slice(
    0,
    4000,
  );
}
