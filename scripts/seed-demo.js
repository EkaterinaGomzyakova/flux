import { createStore, database } from "../lib/store.js";
import { validateEvent } from "../lib/events.js";
const pool = database(),
  client = await pool.connect(),
  store = createStore(client);
try {
  await client.query("BEGIN");
  await client.query("LOCK TABLE events IN EXCLUSIVE MODE");
  const existingIds = new Set((await store.all()).map((event) => event.id));
  const base = {
    status: "published",
    format: "Офлайн",
    city: "Москва",
    cost: "free",
    price: 0,
    program: "",
    address: "",
    coverUrl: "",
  };
  const entries = [
    {
      title: "Найм с другой стороны стола",
      organizer: "DuoSapiens",
      startsAt: "2026-12-03T19:00:00+03:00",
      endsAt: "2026-12-03T21:00:00+03:00",
      city: "Онлайн",
      format: "Онлайн",
      type: "Лекция",
      topic: "Карьера",
      description: "Эфир о найме дизайнеров со стороны нанимающего.",
      program:
        "Ошибки на собеседованиях\nКритерии оценки кандидатов\nПодготовка к whiteboard-сессии",
      registrationUrl: "https://t.me/DuoSapiens_broadcast_bot?start=031226_tg",
    },
    {
      title: "Dprofile Fest & Award 2026",
      organizer: "Dprofile",
      startsAt: "2026-12-05T10:45:00+03:00",
      endsAt: "2026-12-05T20:00:00+03:00",
      type: "Фестиваль",
      topic: "Дизайн-индустрия",
      description: "Дизайн-фестиваль и церемония награждения.",
      address: "Цифровое деловое пространство, Покровка, 47",
      registrationUrl: "https://dprofile.ru/award",
    },
    {
      title: "Дизайн-Квартал — три года вместе",
      organizer: "Дизайн-Квартал",
      startsAt: "2026-12-12T12:30:00+03:00",
      endsAt: "2026-12-12T18:00:00+03:00",
      type: "Митап",
      topic: "Нетворкинг",
      cost: "free",
      description:
        "Встреча дизайн-сообщества: открытый микрофон и совместное творчество.",
      address: "ул. Павла Корчагина, 22",
      registrationUrl: "https://design-kvartal.timepad.ru/event/4303096/",
    },
    {
      title: "13-я лаборатория театрального плаката",
      organizer: "лаба!",
      startsAt: "2027-02-11T19:00:00+03:00",
      endsAt: "2027-02-21T22:00:00+03:00",
      city: "Онлайн",
      format: "Онлайн",
      type: "Интенсив",
      topic: "Графический дизайн",
      cost: "paid",
      price: 19000,
      description:
        "Онлайн-лаборатория театрального плаката. Занятия 11–14 и 18–21 февраля.",
      registrationUrl: "https://labateatr.ru/",
    },
    {
      title: "Золотая пчела 17",
      organizer: "Золотая пчела",
      startsAt: "2026-11-29T13:00:00+03:00",
      endsAt: "2026-11-29T17:00:00+03:00",
      city: "Санкт-Петербург",
      type: "Выставка",
      topic: "Графический дизайн",
      description: "Закрытие петербургской экспозиции международной биеннале.",
      address: "Некрасова, 3–5",
      registrationUrl: "https://2026.goldenbee.org/",
    },
    {
      title: "Школа дизайна: открытый разбор портфолио",
      organizer: "Школа дизайна НИУ ВШЭ",
      startsAt: "2026-12-10T19:00:00+03:00",
      endsAt: "2026-12-10T21:00:00+03:00",
      type: "Лекция",
      topic: "Карьера",
      description:
        "Практический разбор портфолио и разговор о том, как показывать процесс работы.",
      address: "Онлайн",
      registrationUrl: "https://design.hse.ru/",
    },
    {
      title: "Сбер дизайн: вечер коротких историй",
      organizer: "Сбер дизайн",
      startsAt: "2026-12-17T19:30:00+03:00",
      endsAt: "2026-12-17T22:00:00+03:00",
      type: "Митап",
      topic: "Нетворкинг",
      description:
        "Короткие выступления практиков о решениях, которые меняют дизайн-проекты.",
      address: "Москва",
      registrationUrl: "https://t.me/sbor_design",
    },
    {
      title: "Red Collar: дизайн цифровых продуктов",
      organizer: "Red Collar",
      startsAt: "2027-01-14T19:00:00+03:00",
      endsAt: "2027-01-14T21:00:00+03:00",
      city: "Онлайн",
      format: "Онлайн",
      type: "Лекция",
      topic: "Продуктовый дизайн",
      description:
        "Разговор о визуальной системе, исследованиях и командной работе над продуктом.",
      registrationUrl: "https://redcollar.co/",
    },
    {
      title: "Ozon Design: как устроена большая дизайн-система",
      organizer: "Ozon Design",
      startsAt: "2027-01-28T19:00:00+03:00",
      endsAt: "2027-01-28T21:00:00+03:00",
      city: "Онлайн",
      format: "Онлайн",
      type: "Лекция",
      topic: "Продуктовый дизайн",
      description:
        "Публичный разговор о масштабировании компонентов, контента и процессов.",
      registrationUrl: "https://design.ozon.ru/",
    },
  ];
  let added = 0;
  for (const [i, entry] of entries.entries()) {
    const id = `event-${i + 1}`;
    if (existingIds.has(id)) continue;
    await store.insert(validateEvent({ ...base, ...entry }, id));
    added += 1;
  }
  await client.query("COMMIT");
  console.log(`Добавлено ${added} событий.`);
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
