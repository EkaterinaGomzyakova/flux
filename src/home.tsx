import { useEffect, useState } from "react";
import { Header } from "./header";
import { api, EventRecord, topics } from "./shared";
import { Detail, EventCard } from "./site";
import { Footer } from "./footer";

type Collection = { id: string; title: string; description?: string; events: EventRecord[] };
export function Home() {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [detail, setDetail] = useState("");
  useEffect(() => {
    void api<EventRecord[]>("/api/events").then(setEvents).catch(() => {});
    void api<Collection[]>("/api/collections").then(setCollections).catch(() => {});
  }, []);
  return <><Header /><main className="home-main">
    <section className="home-intro"><h1>Дизайн-мероприятия</h1></section>
    <section className="home-section"><div className="section-heading"><h2 className="title-section">Ближайшие мероприятия</h2></div>{events.length ? <div className="event-grid editorial-grid">{events.slice(0, 4).map((event) => <EventCard key={event.id} event={event} open={setDetail} />)}</div> : <p className="muted">Новые мероприятия скоро появятся.</p>}<a className="home-all-link" href="/events">Все мероприятия <span aria-hidden="true">→</span></a></section>
    <section className="home-section"><h2 className="title-section">Направления</h2><div className="home-topics">{topics.map((topic) => <a className="event-tag" href={`/events?topic=${encodeURIComponent(topic)}`} key={topic}>{topic}</a>)}</div></section>
    <section className="home-section"><div className="section-heading"><h2 className="title-section">Подборки Флюкса</h2><a href="/collections">Все подборки ↗</a></div>{collections.length ? <div className="collections-grid">{collections.slice(0, 4).map((item) => <a className="collection-card" href={`/collections/${encodeURIComponent(item.id)}`} key={item.id}><strong className="title-card">{item.title}</strong><span className="muted">{item.events.length} мероприятий</span></a>)}</div> : <p className="muted">Подборки скоро появятся.</p>}</section>
    <section className="home-telegram"><h2 className="title-section">Не пропускайте дизайн.</h2><a href="https://t.me/flux_meetups">Подписаться на Флюкс ↗</a></section>
  </main><Footer />{detail && <Detail id={detail} bot="" close={() => setDetail("")} />}</>;
}
