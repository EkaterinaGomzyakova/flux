import { createStore, database } from "../lib/store.js";
import { validateEvent } from "../lib/events.js";
const pool = database(),
  client = await pool.connect(),
  store = createStore(client);
try {
  await client.query("BEGIN");
  await client.query("LOCK TABLE events IN EXCLUSIVE MODE");
  const existingEvents = new Map(
    (await store.all()).map((event) => [event.id, event]),
  );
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
      description:
        "Разговор о найме дизайнеров со стороны нанимающего: как устроен отбор, какие сигналы видит команда и почему портфолио не заканчивается красивыми картинками. Практический эфир для тех, кто ищет работу или собирает дизайн-команду.",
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
      description:
        "Большой день о российском дизайне: выставочная программа, профессиональные встречи и церемония награждения. Фестиваль собирает авторов, студии и команды, чтобы обсудить заметные проекты года.",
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
        "Встреча дизайн-сообщества с открытым микрофоном, короткими историями и совместным творчеством. Участники расскажут о рабочих находках, неудачных гипотезах и решениях, которые меняют дизайн-проекты.",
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
        "Онлайн-лаборатория театрального плаката для дизайнеров, художников и авторов визуальных историй. За два учебных блока участники исследуют сценический образ, работают с типографикой и собирают собственную серию плакатов.",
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
      description:
        "Закрытие петербургской экспозиции международной биеннале графического дизайна. В программе — разговор о плакате, визуальной культуре и новых способах работать с общественными темами.",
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
        "Практический разбор портфолио с преподавателями и арт-директорами. Поговорим о структуре кейса, подаче процесса и том, как показать ход мысли дизайнера, а не только финальный экран.",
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
        "Вечер коротких выступлений практиков о решениях, которые меняют дизайн-проекты. Несколько честных историй о командах, исследованиях и компромиссах — без длинных презентаций и лишней теории.",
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
        "Разговор о визуальной системе, исследованиях и командной работе над цифровым продуктом. Команда Red Collar покажет, как дизайн поддерживает сценарии пользователей и помогает принимать решения в большой продуктовой среде.",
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
        "Публичный разговор о масштабировании компонентов, контента и процессов в большой дизайн-системе. Обсудим границы универсальности, связь библиотеки с продуктом и то, как поддерживать качество при росте команды.",
      registrationUrl: "https://design.ozon.ru/",
    },
  ];
  let added = 0;
  for (const [i, entry] of entries.entries()) {
    const id = `event-${i + 1}`;
    const event = validateEvent({ ...base, ...entry }, id);
    if (existingEvents.has(id)) {
      await store.update(event);
      added += 1;
      continue;
    }
    await store.insert(event);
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
