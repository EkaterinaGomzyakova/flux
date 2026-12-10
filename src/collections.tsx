import { useEffect, useState } from "react";
import { Header } from "./header";
import { EventRecord } from "./shared";
import { Detail, EventCard } from "./site";

type Collection = { id: string; title: string; description?: string; events: EventRecord[] };
export function Collections() {
  const [items, setItems] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState("");
  const selectedId = location.pathname.split("/")[2];
  useEffect(() => {
    fetch("/api/collections").then((response) => {
      if (!response.ok) throw new Error("Не удалось загрузить подборки");
      return response.json();
    }).then(setItems).catch(() => setItems([])).finally(() => setLoading(false));
  }, []);
  const selected = items.find((item) => item.id === selectedId);
  return <><Header /><main className="collections-main">
    {selectedId ? <>
      <a className="collection-back" href="/collections">← Все подборки</a>
      {selected ? <>
        <p className="muted">{selected.description}</p>
        <h1 className="title-page">{selected.title}</h1>
        <p className="muted">{selected.events.length} мероприятий</p>
        {selected.events.length ? <div className="event-grid editorial-grid collection-events">{selected.events.map((event) => <EventCard key={event.id} event={event} open={setDetail} />)}</div> : <p className="notice">В этой подборке пока нет мероприятий.</p>}
      </> : !loading && <p className="notice">Подборка не найдена.</p>}
    </> : <>
      <h1 className="title-page">Подборки</h1>
      <p className="collections-lead">Кураторские подборки мероприятий для вдохновения, развития и новых знакомств.</p>
      {items.length ? <div className="collections-grid">{items.map((item) => <a className="collection-card" href={`/collections/${encodeURIComponent(item.id)}`} key={item.id}><span className="muted">{item.description || "Подборка мероприятий"}</span><strong className="title-card">{item.title}</strong><span className="muted">{item.events.length} мероприятий</span></a>)}</div> : !loading && <p className="notice">Подборки скоро появятся.</p>}
    </>}
  </main>{detail && <Detail id={detail} bot="" close={() => setDetail("")} />}</>;
}
