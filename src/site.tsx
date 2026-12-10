import { Header } from "./header";
import { useEffect, useRef, useState } from "react";

import {
  api,
  dateKey,
  dateText,
  EventRecord,
  priceText,
  organizerHref,
  topics,
  types,
} from "./shared";
import { Icon } from "./icons";
import { FluxLogo } from "./flux-logo";
type View = "list" | "calendar";
type UserPreferences = { city?: string; interests?: string[] };
const names: Record<View, string> = {
  list: "Афиша",
  calendar: "Календарь",
};
type Filters = {
  q: string;
  city: string;
  topic: string;
  type: string;
  format: string;
  cost: string;
  date: string;
};
const empty: Filters = {
  q: "",
  city: "",
  topic: "",
  type: "",
  format: "",
  cost: "",
  date: "",
};
export function SearchField({
  value,
  onChange,
  onClear,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  placeholder: string;
  label: string;
}) {
  return (
    <label className="search-field">
      <span className="sr-only">{label}</span>
      <Icon name="search" size={20} />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
      />
      {value && (
        <button
          type="button"
          className="search-clear"
          onClick={onClear}
          aria-label="Очистить поиск"
          title="Очистить поиск"
        >
          <Icon name="x" size={16} />
        </button>
      )}
    </label>
  );
}
const params = new URLSearchParams(location.search);
const requestedDate = params.get("date");
if (
  requestedDate &&
  (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ||
    !Number.isFinite(Date.parse(requestedDate + "T12:00:00Z")))
)
  params.delete("date");
export const readHash = () => {
  try {
    return location.hash.startsWith("#event=")
      ? decodeURIComponent(location.hash.slice(7))
      : "";
  } catch {
    return "";
  }
};
export function EventCard({
  event: e,
  open,
}: {
  event: EventRecord;
  open: (id: string) => void;
}) {
  const day = dateKey(e.startsAt).slice(8),
    month = new Intl.DateTimeFormat("ru-RU", {
      month: "short",
      timeZone: "Europe/Moscow",
    }).format(new Date(e.startsAt));
  return (
    <article className="event">
      <div className="event-top">
        <time dateTime={e.startsAt}>
          <b>{day}</b>
          <span>{month}</span>
        </time>
        <span className="meta">
          {e.type}
          <br />
          {e.city === "Онлайн" ? e.format : `${e.city} · ${e.format}`}
        </span>
      </div>
      <button className="event-open" onClick={() => open(e.id)}>
        {e.coverUrl ? (
          <div className="poster image">
            <img src={e.coverUrl} alt="" loading="lazy" />
          </div>
        ) : (
          <div className="poster">
            <small>{e.organizer}</small>
            <strong className="title-card">{e.title}</strong>
            <small>{e.topic}</small>
          </div>
        )}
        {e.coverUrl && <h2 className="title-card">{e.title}</h2>}
        <span className="event-card-tag">{e.topic}</span>
      </button>
      <div className="event-bottom">
        <span>{priceText(e)}</span>
        <span>
          {new Intl.DateTimeFormat("ru-RU", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Europe/Moscow",
          }).format(new Date(e.startsAt))}{" "}
          МСК
        </span>
      </div>
    </article>
  );
}
export function Detail({
  id,
  close,
  bot,
}: {
  id: string;
  close: () => void;
  bot: string;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [event, setEvent] = useState<EventRecord>(),
    [error, setError] = useState(""),
    [bookmarked, setBookmarked] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
    let active = true;
    api<EventRecord>(`/api/events/${encodeURIComponent(id)}`)
      .then((e) => {
        if (active) setEvent(e);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id]);
  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem("flux-bookmarks") || "[]");
    setBookmarked(Array.isArray(saved) && saved.includes(id));
  }, [id]);
  function toggleBookmark() {
    const saved = JSON.parse(localStorage.getItem("flux-bookmarks") || "[]");
    const bookmarks = Array.isArray(saved)
      ? saved.filter((value) => typeof value === "string")
      : [];
    const next = bookmarks.includes(id)
      ? bookmarks.filter((value) => value !== id)
      : [...bookmarks, id];
    localStorage.setItem("flux-bookmarks", JSON.stringify(next));
    setBookmarked(next.includes(id));
  }
  return (
    <dialog ref={ref} onClose={close} aria-label="Мероприятие">
      <button
        className="close"
        aria-label="Закрыть"
        title="Закрыть"
        onClick={() => ref.current?.close()}
      >
        <Icon name="x" size={22} />
      </button>
      {error ? (
        <p role="alert">{error}</p>
      ) : !event ? (
        <p>Загрузка…</p>
      ) : (
        <>
          <div className="event-tags" aria-label="Категории мероприятия">
            <span className="event-tag">{event.type}</span>
            <span className="event-tag">{event.topic}</span>
          </div>
          <h2 className="title-page">{event.title}</h2>
          <div className="detail-facts">
            <div>
              {dateText(event.startsAt)} МСК
              <br />
              <span className="muted">До {dateText(event.endsAt)} МСК</span>
            </div>
            <div>
              {event.city} · {event.format}
              <br />
              {event.address}
            </div>
            <div>
              {event.organizer && (
                <a href={organizerHref(event.organizer)}>{event.organizer}</a>
              )}
            </div>
            <div>{priceText(event)}</div>
          </div>
          <p className="detail-copy">{event.description}</p>
          {event.program && (
            <>
              <h3 className="title-subsection">Программа</h3>
              <p className="detail-copy">{event.program}</p>
            </>
          )}
          <div className="actions">
            {event.registrationUrl && (
              <a
                className="primary"
                href={event.registrationUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Сайт организатора
              </a>
            )}
            <button
              className="bookmark-action"
              type="button"
              aria-pressed={bookmarked}
              onClick={toggleBookmark}
            >
              <Icon name="bookmark" size={18} />
              {bookmarked ? "В закладках" : "Добавить в закладки"}
            </button>
            {bot && (
              <a
                href={`https://t.me/${bot}?start=event_${event.id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Напомнить в Telegram
              </a>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
export function Afisha() {
  const [view, setView] = useState<View>(
    Object.hasOwn(names, params.get("view") || "")
      ? (params.get("view") as View)
      : "list",
  );
  const [filters, setFilters] = useState<Filters>(
    () =>
      Object.fromEntries(
        Object.keys(empty).map((k) => [k, params.get(k) || ""]),
      ) as Filters,
  );
  const [events, setEvents] = useState<EventRecord[]>([]),
    [preferences, setPreferences] = useState<UserPreferences | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [retry, setRetry] = useState(0),
    [bot, setBot] = useState("");
  const [detail, setDetail] = useState(readHash),
    [month, setMonth] = useState(() =>
      (params.get("date") || dateKey(new Date())).slice(0, 7),
    );
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api<EventRecord[]>("/api/events")
      .then((data) => {
        if (active) setEvents(data);
      })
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
    api<UserPreferences | null>("/api/profile")
      .then(setPreferences)
      .catch(() => setPreferences(null));
  }, []);
  useEffect(() => {
    api<{ botUsername: string }>("/api/config")
      .then((c) =>
        setBot(/^[a-zA-Z0-9_]{5,32}$/.test(c.botUsername) ? c.botUsername : ""),
      )
      .catch(() => {});
    const listener = () => setDetail(readHash());
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
  }, []);
  useEffect(() => {
    const query = new URLSearchParams();
    if (view !== "list") query.set("view", view);
    for (const [k, v] of Object.entries(filters)) if (v) query.set(k, v);
    history.replaceState(
      null,
      "",
      `/${query.size ? "?" + query : ""}${location.hash}`,
    );
  }, [filters, view]);
  const update = (key: keyof Filters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    if (key === "date" && value) setMonth(value.slice(0, 7));
  };
  const reset = () => setFilters({ ...empty });
  const base = events
    .filter((e) =>
      (["city", "topic", "type", "format", "cost"] as const).every(
        (k) => !filters[k] || e[k] === filters[k],
      ),
    )
    .filter(
      (e) =>
        !filters.q ||
        [e.title, e.organizer, e.description, e.topic, e.city, e.address, e.type]
          .join(" ")
          .toLocaleLowerCase("ru")
          .includes(filters.q.toLocaleLowerCase("ru")),
    );
  let shown = base.filter(
    (e) =>
      !filters.date ||
      (dateKey(e.startsAt) <= filters.date &&
        dateKey(e.endsAt) >= filters.date),
  );
  const [year, m] = month.split("-").map(Number),
    days = new Date(Date.UTC(year, m, 0)).getUTCDate(),
    offset = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
  if (view === "calendar" && !filters.date)
    shown = shown.filter(
      (e) =>
        dateKey(e.startsAt) <= `${month}-${days}` &&
        dateKey(e.endsAt) >= `${month}-01`,
    );
  if (view === "list" && (preferences?.city || preferences?.interests?.length)) {
    const preferredCity = preferences.city?.trim().toLocaleLowerCase("ru");
    const preferredTopics = new Set(
      (preferences.interests || []).map((topic) => topic.toLocaleLowerCase("ru")),
    );
    const score = (event: EventRecord) =>
      (preferredCity && event.city.toLocaleLowerCase("ru") === preferredCity ? 2 : 0) +
      (preferredTopics.has(event.topic.toLocaleLowerCase("ru")) ? 2 : 0);
    shown = shown.slice().sort((a, b) =>
      score(b) - score(a) || a.startsAt.localeCompare(b.startsAt),
    );
  }
  const cities = [
    ...new Set([
      ...events.map((e) => e.city),
      ...(filters.city ? [filters.city] : []),
    ]),
  ].sort();
  const select = (
    key: keyof Filters,
    label: string,
    values: string[],
    labels?: string[],
  ) => (
    <label>
      {label}
      <select
        value={filters[key]}
        onChange={(e) => update(key, e.target.value)}
      >
        <option value="">Все</option>
        {values.map((v, i) => (
          <option key={v} value={v}>
            {labels?.[i] || v}
          </option>
        ))}
      </select>
    </label>
  );
  function changeMonth(delta: number) {
    setMonth(
      dateKey(new Date(Date.UTC(year, m - 1 + delta, 1, 12))).slice(0, 7),
    );
    update("date", "");
  }
  return (
    <>
      <a className="skip" href="#content">
        К мероприятиям
      </a>
      <Header view={view} onNavigate={setView} />
      <main id="content">
        <section className="hero">
          <h1 className="title-display">
            Афиша
            <br />
            дизайн-мероприятий
          </h1>
        </section>
        <section className="workspace" aria-label={names[view]}>
          <form className="filters" onSubmit={(e) => e.preventDefault()}>
            <SearchField
              value={filters.q}
              onChange={(value) => update("q", value)}
              onClear={() => update("q", "")}
              label="Поиск мероприятий"
              placeholder="Название, тема или организатор"
            />
            <div className="filter-row">
              {select("city", "Город", cities)}
              {select("topic", "Направление", topics)}
              {select("type", "Тип", types)}
              {select("format", "Формат", ["Онлайн", "Офлайн"])}
              {select(
                "cost",
                "Стоимость",
                ["free", "paid"],
                ["Бесплатно", "Платно"],
              )}
              <label>
                Дата
                <input
                  type="date"
                  value={filters.date}
                  onChange={(e) => update("date", e.target.value)}
                />
              </label>
              <button type="button" className="plain" onClick={reset}>
                Сбросить
              </button>
            </div>
          </form>
          {view === "calendar" && (
            <>
              <div className="calendar-toolbar">
                <button
                  onClick={() => changeMonth(-1)}
                  aria-label="Предыдущий месяц"
                >
                  Раньше
                </button>
                <h2 className="title-subsection">
                  {new Intl.DateTimeFormat("ru-RU", {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  }).format(new Date(`${month}-01T12:00:00Z`))}
                </h2>
                <button
                  onClick={() => changeMonth(1)}
                  aria-label="Следующий месяц"
                >
                  Позже
                </button>
              </div>
              <div className="calendar-grid">
                {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
                  <div className="weekday" key={d}>
                    {d}
                  </div>
                ))}
                {Array.from({ length: offset }, (_, i) => (
                  <div className="blank" key={`blank${i}`} />
                ))}
                {Array.from({ length: days }, (_, i) => {
                  const key = `${month}-${String(i + 1).padStart(2, "0")}`,
                    count = base.filter(
                      (e) =>
                        dateKey(e.startsAt) <= key && dateKey(e.endsAt) >= key,
                    ).length;
                  return (
                    <button
                      key={key}
                      className="calendar-day"
                      aria-label={`${key}, мероприятий: ${count}`}
                      aria-pressed={filters.date === key}
                      onClick={() =>
                        update("date", filters.date === key ? "" : key)
                      }
                    >
                      {i + 1}
                      {count > 0 && <small>{count} соб.</small>}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <p role="status" aria-live="polite" className="result-count">
            {loading
              ? "Загружаем мероприятия…"
              : error || `Мероприятий: ${shown.length}`}
          </p>
          {error ? (
            <button onClick={() => setRetry((r) => r + 1)}>
              Повторить загрузку
            </button>
          ) : (
            !loading && (
              <div
                className={`event-grid ${view === "list" ? "editorial-grid" : ""}`}
              >
                {shown.length ? (
                  shown.map((e) => (
                    <EventCard
                      key={e.id}
                      event={e}
                      open={(id) => {
                        location.hash = `event=${id}`;
                        setDetail(id);
                      }}
                    />
                  ))
                ) : (
                  <div className="empty">Мероприятия не найдены.</div>
                )}
              </div>
            )
          )}
        </section>
      </main>
      <footer>
        <div className="footer-logo-art" aria-hidden="true">
          <FluxLogo />
        </div>
        <nav className="footer-nav" aria-label="Навигация в подвале">
          <a href="/">Афиша</a>
          <a href="/?view=calendar">Календарь</a>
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
