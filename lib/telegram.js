import { venueAddress, eventTopics, selectEvents } from "./events.js";

// Pure integration contract: no network calls, tokens, AI or implicit subscriptions.
export function personalSelection(events, preferences, now = new Date()) {
  const until = new Date(now.getTime() + 7 * 86400000);
  return selectEvents(events, {}, now)
    .filter((e) => new Date(e.startsAt) >= now && new Date(e.startsAt) <= until)
    .filter(
      (e) =>
        !preferences.city ||
        e.city.toLocaleLowerCase("ru") ===
          preferences.city.toLocaleLowerCase("ru") ||
        e.format === "Онлайн",
    )
    .filter(
      (e) =>
        !preferences.topics?.length || eventTopics(e).some(topic => preferences.topics.includes(topic)),
    )
    .filter((e) => !preferences.format || e.format === preferences.format)
    .filter((e) => !preferences.freeOnly || e.cost === "free");
}
export function reminderJobs(event, chatId, now = new Date()) {
  if (event.status !== "published") return [];
  return [24, 1]
    .map((hours) => ({
      key: `${chatId}:${event.id}:${event.startsAt}:${hours}`,
      chatId,
      eventId: event.id,
      hours,
      sendAt: new Date(
        new Date(event.startsAt).getTime() - hours * 3600000,
      ).toISOString(),
    }))
    .filter((job) => new Date(job.sendAt) > now);
}
export function telegramText(event) {
  const date = new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(event.startsAt));
  return `${event.title}\n\n${date} МСК\n${[event.city, venueAddress(event)].filter(Boolean).join(", ")}\n\n${event.description}\n\n${event.registrationUrl}`.trim();
}
