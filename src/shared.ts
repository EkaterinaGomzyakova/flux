export interface EventRecord {
  id: string;
  title: string;
  organizer: string;
  contactEmail?: string;
  city: string;
  address: string;
  description: string;
  program: string;
  registrationUrl: string;
  coverUrl: string;
  startsAt: string;
  endsAt: string;
  topic: string;
  type: string;
  format: string;
  status: "draft" | "published";
  cost: "free" | "paid";
  price: number;
}
export const organizerHref = (name: string) =>
  `/organizers?name=${encodeURIComponent(name)}`;
export const topics = [
  "ИИ",
  "UX и продукт",
  "Брендинг и графика",
  "Бизнес",
  "Образование",
  "Искусство",
  "Нетворкинг",
  "Карьера",
  "Архитектура и среда",
  "Типографика",
  "Промышленный дизайн",
  "Мода",
  "Геймдизайн",
];
export const topicIcons = [
  "spark", "layers", "palette", "briefcase", "bookmark", "edit", "users",
  "arrow-up-right", "calendar", "search", "plus", "user", "telegram",
] as const;
export const types = [
  "Лекция",
  "Воркшоп",
  "Встреча",
  "Конференция",
  "Выставка",
  "День открытых дверей",
  "Фестиваль",
  "Интенсив",
];
export const dateKey = (value: string | Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(
    new Date(value),
  );
export const eventActiveUntil = (event: Pick<EventRecord, "startsAt" | "endsAt">) =>
  event.endsAt || `${dateKey(event.startsAt)}T20:59:59.999Z`;
export const dateText = (value: string) =>
  new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
export const priceText = (e: EventRecord) =>
  e.cost === "free"
    ? "Бесплатно"
    : `${Number(e.price).toLocaleString("ru-RU", {
        maximumFractionDigits: 0,
      })} ₽`;
export async function api<T>(
  path: string,
  method = "GET",
  data?: object,
): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const contentType = response.headers.get("content-type") || "";
  const value = contentType.includes("application/json")
    ? await response.json()
    : { error: (await response.text()).trim() || "Ошибка сервера" };
  if (!response.ok)
    throw Object.assign(new Error(value.error || "Ошибка запроса"), {
      status: response.status,
    });
  return value;
}
