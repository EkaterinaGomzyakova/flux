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
  "AI",
  "Предпринимательство",
  "Архитектура и среда",
  "Брендинг и графика",
  "Типографика",
  "Фотография",
  "Мода",
  "Образование",
  "Искусство",
  "Геймдизайн",
  "Промышленный дизайн",
  "Цифровой дизайн",
  "UX и продукт",
  "Нетворкинг",
  "Карьера",
];
export const types = ["Лекция", "Фестиваль", "Митап", "Интенсив", "Выставка"];
export const dateKey = (value: string | Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(
    new Date(value),
  );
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
  const value = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(value.error || "Ошибка запроса"), {
      status: response.status,
    });
  return value;
}
