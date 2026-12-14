import catalog from "../lib/topics.json";
export interface EventRecord {
  id: string;
  createdBy?: string;
  title: string;
  organizer: string;
  contactEmail?: string;
  channelRequested?: boolean;
  city: string;
  address: string;
  description: string;
  program: string;
  registrationUrl: string;
  registrationDeadline?: string;
  recordingUrl?: string;
  coverUrl: string;
  startsAt: string;
  endsAt: string;
  topics: string[];
  type: string;
  format: string;
  status: "draft" | "published";
  cost: "free" | "paid";
  price: number | null;
}
export const organizerHref = (name: string) =>
  `/organizers?name=${encodeURIComponent(name)}`;
export const topics = Object.values(catalog);
const icons = {
  "graphic-design": "shapes", "ux-product": "layers", branding: "tag", typography: "type",
  art: "palette", career: "arrow-up-right", networking: "users", ai: "spark",
  illustration: "edit", "motion-3d": "cube", "design-management": "hierarchy",
  education: "book", "architecture-environment": "building", "industrial-design": "ruler",
  "game-design": "gamepad", business: "briefcase",
} as const;
export const topicIcons = (Object.keys(catalog) as (keyof typeof catalog)[]).map(slug => icons[slug]);
export { default as types } from "../lib/event-types.json";
export const takesApplications = (type?: string) => type === "Конкурс" || type === "Опен-колл";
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
    : e.price == null ? "Платно" : `${Number(e.price).toLocaleString("ru-RU", {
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
