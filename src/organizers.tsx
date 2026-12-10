import { useEffect, useState } from "react";
import { Header } from "./header";
import { Detail, EventCard, readHash, SearchField } from "./site";
import { api, EventRecord, organizerHref } from "./shared";
import { Icon } from "./icons";
import { FluxLogo } from "./flux-logo";

type Organizer = { name: string; eventCount: number };
type OrganizerPage = { name: string; events: EventRecord[] };
const requested = new URLSearchParams(location.search).get("name") || "";
const eventCount = (count: number) => {
  const last = count % 10,
    hundred = count % 100;
  const word =
    hundred >= 11 && hundred <= 14
      ? "мероприятий"
      : last === 1
        ? "мероприятие"
        : last >= 2 && last <= 4
          ? "мероприятия"
          : "мероприятий";
  return `${count} ${word}`;
};

export function Organizers() {
  const [organizers, setOrganizers] = useState<Organizer[]>([]);
  const [page, setPage] = useState<OrganizerPage>();
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<"upcoming" | "past">("upcoming");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [detail, setDetail] = useState(readHash);
  const [bot, setBot] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const load = requested
      ? api<OrganizerPage>(
          `/api/organizers/events?name=${encodeURIComponent(requested)}`,
        ).then((data) => {
          if (active) setPage(data);
        })
      : api<Organizer[]>("/api/organizers").then((data) => {
          if (active) setOrganizers(data);
        });
    load
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retry]);

  useEffect(() => {
    document.title = `${page?.name || requested || "Организаторы"} — Флюкс`;
  }, [page]);

  useEffect(() => {
    let active = true;
    api<{ botUsername: string }>("/api/config")
      .then((c) => {
        if (active && /^[a-zA-Z0-9_]{5,32}$/.test(c.botUsername))
          setBot(c.botUsername);
      })
      .catch(() => {});
    const listener = () => setDetail(readHash());
    window.addEventListener("hashchange", listener);
    return () => {
      active = false;
      window.removeEventListener("hashchange", listener);
    };
  }, []);

  const now = Date.now();
  const upcoming = (page?.events || []).filter(
    (e) => Date.parse(e.endsAt) >= now,
  );
  const past = (page?.events || [])
    .filter((e) => Date.parse(e.endsAt) < now)
    .reverse();
  const events = period === "upcoming" ? upcoming : past;
  const shown = organizers.filter((o) =>
    o.name
      .toLocaleLowerCase("ru")
      .includes(query.trim().toLocaleLowerCase("ru")),
  );

  return (
    <>
      <Header />
      <main className="organizers-page">
        <section className="hero">
          <h1 className="organizer-title title-display">
            {page?.name || requested || "Организаторы"}
          </h1>
        </section>
        <section
          className="workspace"
          aria-label={
            requested ? "Мероприятия организатора" : "Список организаторов"
          }
        >
          {loading ? (
            <p role="status">Загрузка…</p>
          ) : error ? (
            <>
              <p role="alert">{error}</p>
              <button onClick={() => setRetry((r) => r + 1)}>
                Повторить загрузку
              </button>
            </>
          ) : requested ? (
            <>
              <div className="profile-tabs" aria-label="Период мероприятий">
                <button
                  aria-pressed={period === "upcoming"}
                  onClick={() => setPeriod("upcoming")}
                >
                  Предстоящие · {upcoming.length}
                </button>
                <button
                  aria-pressed={period === "past"}
                  onClick={() => setPeriod("past")}
                >
                  Прошедшие · {past.length}
                </button>
              </div>
              <div className="event-grid">
                {events.length ? (
                  events.map((event) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      open={(id) => {
                        location.hash = `event=${encodeURIComponent(id)}`;
                        setDetail(id);
                      }}
                    />
                  ))
                ) : (
                  <p className="empty" role="status">
                    {period === "upcoming"
                      ? "Предстоящих мероприятий пока нет."
                      : "Прошедших мероприятий пока нет."}
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              <SearchField
                value={query}
                onChange={setQuery}
                onClear={() => setQuery("")}
                label="Поиск организаторов"
                placeholder="Название организатора"
              />
              <ul className="organizer-list">
                {shown.map((organizer) => (
                  <li key={organizer.name}>
                    <a href={organizerHref(organizer.name)}>
                      <h2 className="organizer-name title-list">
                        {organizer.name}
                      </h2>
                      <span className="organizer-count">
                        {eventCount(organizer.eventCount)}
                      </span>
                      <Icon name="arrow-up-right" />
                    </a>
                  </li>
                ))}
              </ul>
              {!shown.length && (
                <p role="status">
                  {organizers.length
                    ? "Организаторы не найдены."
                    : "Организаторов пока нет."}
                </p>
              )}
            </>
          )}
        </section>
      </main>
      <footer>
        <div className="footer-logo-art" aria-hidden="true">
          <FluxLogo />
        </div>
        <nav className="footer-nav" aria-label="Навигация в подвале">
          <a href="/events">Афиша</a>
          <a href="/events?view=calendar">Календарь</a>
          <a href="/organizers">Организаторы</a>
        </nav>
        <a
          className="telegram-link"
          href="https://t.me/flux_meetups"
          aria-label="Флюкс в Telegram"
        >
          <Icon name="telegram" size={22} />
        </a>
      </footer>
      {detail && (
        <Detail
          key={detail}
          id={detail}
          bot={bot}
          close={() => {
            history.replaceState(null, "", location.pathname + location.search);
            setDetail("");
          }}
        />
      )}
    </>
  );
}
