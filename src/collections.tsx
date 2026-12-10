import { useEffect, useState } from "react";
import { Header } from "./header";
import { EventRecord } from "./shared";
type Collection = { id: string; title: string; description?: string; events: EventRecord[] };
const colors = ["#eeeeeb", "#e9e9e6", "#f0f0ed", "#e5e5e1"];
export function Collections() {
  const [items, setItems] = useState<Collection[]>([]);
  useEffect(() => { fetch("/api/collections").then((response) => response.json()).then(setItems).catch(() => setItems([])); }, []);
  return <><Header /><main className="collections-main"><h1 className="title-page">Подборки</h1><p className="collections-lead">Кураторские подборки мероприятий для вдохновения, развития и новых знакомств.</p>{items.length ? <div className="collections-grid">{items.map((item, index) => <a className="collection-card" style={{ background: colors[index % colors.length] }} href={`/?collection=${encodeURIComponent(item.id)}`} key={item.id}><span className="muted">{item.description || "Подборка мероприятий"}</span><strong className="title-card">{item.title}</strong></a>)}</div> : <p className="notice">Подборки скоро появятся.</p>}</main></>;
}
