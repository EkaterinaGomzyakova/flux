import types from "./event-types.json" with { type: "json" };
import { randomUUID } from "node:crypto";

import catalog from "./topics.json" with { type: "json" };
export const topics = Object.values(catalog);
export { types };
export const dateKey = (value) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(
    new Date(value),
  );
export const eventTopics = event => event.topics ?? (event.topic ? [event.topic] : []);
export function venueAddress(event) {
  if (event.format === "Онлайн") return "";
  const city = (event.city || "").trim().toLowerCase();
  return (event.address || "").split(",").map(part => part.trim())
    .filter(part => part && part.toLowerCase().replace(/^г\.?\s+/, "") !== city).join(", ");
}
export function validateEvent(input, id = randomUUID()) {
  const event = { id };
  for (const [key, max] of Object.entries({
    title: 160,
    organizer: 160,
    contactEmail: 254,
    city: 100,
    address: 300,
    description: 12000,
    program: 6000,
    registrationUrl: 2000,
    recordingUrl: 2000,
    coverUrl: 2000,
  })) {
    if (input[key] != null && typeof input[key] !== "string")
      throw new Error(`Поле ${key} должно быть текстом`);
    event[key] = (input[key] || "").trim();
    if (event[key].length > max)
      throw new Error(`Слишком длинное поле: ${key}`);
  }
  if (event.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(event.contactEmail))
    throw new Error("Укажите корректную почту для ответа");
  if (input.format === "Онлайн") {
    event.city = "Онлайн";
    event.address = "";
  }
  if (!event.title || !event.city || !event.description)
    throw new Error("Заполните название, город и описание");
  for (const key of ["startsAt", "endsAt", "registrationDeadline"]) {
    if (key !== "startsAt" && (input[key] == null || input[key] === "")) {
      event[key] = "";
      continue;
    }
    if (
      typeof input[key] !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{3})?)?(Z|[+-]\d{2}:\d{2})$/.test(
        input[key],
      ) ||
      !Number.isFinite(Date.parse(input[key]))
    )
      throw new Error("Укажите корректные дату и время с часовым поясом");
    event[key] = new Date(input[key]).toISOString();
  }
  if (event.endsAt && event.endsAt <= event.startsAt)
    throw new Error("Окончание должно быть позже начала");
  if (event.registrationDeadline && Date.parse(event.registrationDeadline) > Date.parse(eventActiveUntil(event)))
    throw new Error("Дедлайн не может быть позже окончания мероприятия");
  const selected = eventTopics(input);
  if (!Array.isArray(selected) || selected.length > 3 || new Set(selected).size !== selected.length ||
      selected.some(topic => !topics.includes(topic)))
    throw new Error("Выберите до трёх разных направлений");
  if (
    (input.type != null && input.type !== "" && !types.includes(input.type)) ||
    !["Онлайн", "Офлайн"].includes(input.format) ||
    !["draft", "published"].includes(input.status)
  )
    throw new Error("Некорректная категория, формат или статус");
  Object.assign(event, {
    topics: selected,
    type: input.type ?? "",
    channelRequested: input.channelRequested === true,
    format: input.format,
    status: input.status,
  });
  if (!["free", "paid"].includes(input.cost))
    throw new Error("Укажите стоимость");
  event.cost = input.cost;
  event.price = input.cost === "free" ? 0 : null;
  if (input.cost === "paid" && input.price != null && input.price !== "") {
    event.price = Number(input.price);
    if (!Number.isSafeInteger(event.price) || event.price <= 0)
      throw new Error("Укажите цену больше нуля");
  }
  if (
    event.coverUrl &&
    !/^\/uploads\/[a-f0-9]{32}\.(png|jpg|webp)$/.test(event.coverUrl)
  )
    throw new Error("Загрузите обложку через форму");
  for (const key of ["registrationUrl", "recordingUrl"]) {
    if (event[key]) {
      let url;
      try {
        url = new URL(event[key]);
      } catch {
        throw new Error("Некорректная ссылка");
      }
      if (url.protocol !== "https:" || url.username || url.password)
        throw new Error("Используйте ссылку https:// без логина и пароля");
    }
  }
  return event;
}

export const eventActiveUntil = (event) =>
  event.endsAt || `${dateKey(event.startsAt)}T20:59:59.999Z`;

export function selectEvents(events, filters = {}, now = new Date()) {
  const selected = filters.topic ? filters.topic.split(",") : [];
  const query = String(filters.q || "").toLocaleLowerCase("ru");
  return events
    .filter((e) => e.status === "published")
    .filter((e) =>
      filters.archive === "true"
        ? new Date(eventActiveUntil(e)) < now
        : new Date(eventActiveUntil(e)) >= now,
    )
    .filter(e => !selected.length || eventTopics(e).some(topic => selected.includes(topic)))
    .filter((e) =>
      ["city", "type", "format", "cost"].every(
        (key) => !filters[key] || e[key] === filters[key],
      ),
    )
    .filter(
      (e) =>
        !query ||
        [e.title, e.organizer, e.description, e.type, ...eventTopics(e)]
          .join(" ")
          .toLocaleLowerCase("ru")
          .includes(query),
    )
    .filter(
      (e) =>
        !filters.date ||
        (dateKey(e.startsAt) <= filters.date &&
          dateKey(e.endsAt || e.startsAt) >= filters.date),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function calendarFile(e) {
  const escape = (value) =>
    value
      .replace(/\\/g, "\\\\")
      .replace(/\r?\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  const stamp = (value) =>
    new Date(value)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Flux//Events//RU",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${e.id}@flux`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(e.startsAt)}`,
    ...(e.endsAt ? [`DTEND:${stamp(e.endsAt)}`] : []),
    `SUMMARY:${escape(e.title)}`,
    `DESCRIPTION:${escape(e.description)}`,
    `LOCATION:${escape([e.city, venueAddress(e)].filter(Boolean).join(", "))}`,
    ...(e.registrationUrl ? [`URL:${e.registrationUrl}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return (
    lines
      .map((line) => {
        let result = "",
          bytes = 0;
        for (const char of line) {
          const size = Buffer.byteLength(char);
          if (bytes + size > 74) {
            result += "\r\n ";
            bytes = 1;
          }
          result += char;
          bytes += size;
        }
        return result;
      })
      .join("\r\n") + "\r\n"
  );
}
