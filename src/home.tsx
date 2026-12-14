import { useEffect, useState } from "react";
import { Header } from "./header";
import { api, dateKey, EventRecord, topics } from "./shared";
import { Detail, EventCard, EventCalendar, inPeriod, ViewSwitch, type View } from "./site";
import { Footer } from "./footer";
import { Icon } from "./icons";

type Collection = { id: string; title: string; events: EventRecord[] };

export function Home() {
  const [view, setView] = useState<View>("list");
  const [month, setMonth] = useState(() => dateKey(new Date()).slice(0, 7));
  const [date, setDate] = useState("");
  const [events, setEvents] = useState<EventRecord[]>();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [detail, setDetail] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    api<EventRecord[]>("/api/events").then(setEvents).catch(() => setError(true));
    api<Collection[]>("/api/collections").then(setCollections).catch(() => setCollections([]));
  }, []);
  const calendar = view === "calendar";
  const visible = calendar ? events?.filter(event => inPeriod(event, date || month)) : events;
  return <><Header /><main className="home-main">
    <div className="home-intro">
      <img src="/event-placeholders/motion-gallery.png" alt="" fetchPriority="high" />
      <h1>Дизайн-<wbr/>мероприятия</h1>
    </div>
    <section className="home-section">
      <div className="home-heading">
        <h2>Ближайшие</h2>
        <ViewSwitch view={view} onChange={setView} />
      </div>
      {calendar && <EventCalendar events={events ?? []} month={month} date={date} onMonth={setMonth} onDate={setDate} />}
      {error && <p role="alert">Не удалось загрузить мероприятия. <a href="/">Повторить</a></p>}
      {visible?.length === 0 && <p>{calendar ? "На эти даты мероприятий нет." : "Новые мероприятия скоро появятся."}</p>}
      <div className="event-grid editorial-grid" aria-busy={!events && !error}>
        {visible?.slice(0, 4).map(event => (
          <EventCard key={event.id} event={event} open={setDetail} />
        ))}
      </div>
      <a className="all-events" href="/events">Все мероприятия <Icon name="arrow-up-right" /></a>
    </section>
    <section className="home-section">
      <h2>Направления</h2>
      <div className="home-topics">
        {topics.map(topic => <a href={`/events?topic=${encodeURIComponent(topic)}`} key={topic}>{topic}</a>)}
      </div>
    </section>
    {collections.length > 0 && <section className="home-section">
      <div className="home-heading">
        <h2>Подборки Флюкса</h2>
        <a href="/collections">Все подборки <Icon name="arrow-up-right" /></a>
      </div>
      <div className="collections-grid">
        {collections.slice(0, 4).map(item => (
          <a className="collection-card" href={`/collections/${encodeURIComponent(item.id)}`} key={item.id}>
            <strong className="title-card">{item.title}</strong>
            <span className="muted">Мероприятий · {item.events.length}</span>
          </a>
        ))}
      </div>
    </section>}
    <section className="home-telegram">
      <div>
        <h2>Флюкс в Telegram</h2>
        <p>В канале — анонсы дизайн-мероприятий. Скоро в боте — персональные подборки и напоминания.</p>
      </div>
      <a href="https://t.me/flux_meetups"><Icon name="telegram" />Подписаться на канал</a>
    </section>
  </main><Footer />{detail && <Detail id={detail} bot="" close={() => setDetail("")} />}</>;
}
