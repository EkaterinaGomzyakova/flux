import { AuthModal } from "./auth-modal";
import { Dropdown } from "./dropdown";
import { Header } from "./header";
import { useEffect, useRef, useState } from "react";

import {
  api,
  dateKey,
  dateText,
  EventRecord,
  priceText,
  organizerHref,
  takesApplications,
  topics,
  types,
} from "./shared";
import { Icon } from "./icons";
import { Footer } from "./footer";
export type View = "list" | "calendar";
type UserPreferences = { city?: string; interests?: string[] };
const names: Record<View, string> = {
  list: "Афиша",
  calendar: "Календарь",
};
export function ViewSwitch({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return <div className="view-switch" role="group" aria-label="Вид мероприятий">
    {(["list", "calendar"] as const).map(mode =>
      <button key={mode} type="button" aria-pressed={mode === view} aria-label={names[mode]}
        title={names[mode]} onClick={() => onChange(mode)}>
        <Icon name={mode === "list" ? "grid" : "calendar"} size={18} />
        <span>{names[mode]}</span>
      </button>
    )}
  </div>;
}

export function inPeriod(event: EventRecord, period: string) {
  const start = dateKey(event.startsAt).slice(0, period.length);
  const end = dateKey(event.endsAt || event.startsAt).slice(0, period.length);
  return start <= period && end >= period;
}

export function EventCalendar({ events, month, date, onMonth, onDate }: {
  events: EventRecord[]; month: string; date: string;
  onMonth: (month: string) => void; onDate: (date: string) => void;
}) {
  const [year, m] = month.split("-").map(Number),
    days = new Date(Date.UTC(year, m, 0)).getUTCDate(),
    offset = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
  function changeMonth(delta: number) {
    onMonth(
      dateKey(new Date(Date.UTC(year, m - 1 + delta, 1, 12))).slice(0, 7),
    );
    onDate("");
  }
  return <>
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
          count = events.filter(event => inPeriod(event, key)).length;
        return (
          <button
            key={key}
            className="calendar-day"
            aria-label={`${key}, мероприятий: ${count}`}
            aria-pressed={date === key}
            onClick={() =>
              onDate(date === key ? "" : key)
            }
          >
            {i + 1}
            {count > 0 && <small>{count}</small>}
          </button>
        );
      })}
    </div>
    </>;
}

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
const deadlineFormat = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Europe/Moscow", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

function Deadline({ event, compact = false }: { event: EventRecord; compact?: boolean }) {
  const deadline = event.registrationDeadline;
  const remaining = deadline ? Date.parse(deadline) - Date.now() : 0;
  const [, refresh] = useState(0);
  useEffect(() => {
    if (remaining <= 0) return;
    // Browser timers use a signed 32-bit delay. Recheck distant deadlines in stages.
    const timer = window.setTimeout(() => refresh(value => value + 1), Math.min(remaining, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [remaining]);
  if (!deadline) return null;
  const closed = remaining <= 0;
  const application = takesApplications(event.type);
  return (
    <p className={closed ? "event-deadline muted" : "event-deadline"}>
      {closed ? (application ? "Приём заявок завершён" : "Регистрация закрыта")
        : (application ? "Заявки до" : "Регистрация до")}
      {(!closed || !compact) && <time dateTime={deadline}>
        {closed ? " · " : " "}{compact ? deadlineFormat.format(new Date(deadline)) : dateText(deadline)}&nbsp;МСК
      </time>}
    </p>
  );
}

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
          {e.type && <>{e.type}<br /></>}
          {e.city}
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
          </div>
        )}
        {e.coverUrl && <h3 className="title-card">{e.title}</h3>}
      </button>
      {e.topics.length > 0 && <div className="event-tags">
        {e.topics.map(topic => <a className="event-tag" key={topic} href={`/events?topic=${encodeURIComponent(topic)}`}>{topic}</a>)}
      </div>}
      <Deadline event={e} compact />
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
  onBookmarkChange,
}: {
  id: string;
  close: () => void;
  bot: string;
  onBookmarkChange?: (event: EventRecord, saved: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [event, setEvent] = useState<EventRecord>(),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [login, setLogin] = useState(false),
    [saveError, setSaveError] = useState(""),
    [bookmarked, setBookmarked] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
    let active = true;
    api<EventRecord & { bookmarked: boolean }>(`/api/events/${encodeURIComponent(id)}`)
      .then((e) => {
        if (active) { setEvent(e); setBookmarked(e.bookmarked); }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id]);
  async function toggleBookmark(afterLogin = false) {
    if (!event || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const result = await api<{ bookmarked: boolean }>(
        `/api/bookmarks/${encodeURIComponent(id)}`, bookmarked ? "DELETE" : "PUT",
      );
      if (afterLogin) {
        location.assign("/profile");
        return;
      }
      setBookmarked(result.bookmarked);
      onBookmarkChange?.(event, result.bookmarked);
    } catch (error) {
      if ((error as { status?: number }).status === 401) setLogin(true);
      else setSaveError((error as Error).message);
    } finally {
      setSaving(false);
    }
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
            {event.type && <span className="event-tag">{event.type}</span>}
            {event.topics.map(topic => <span key={topic} className="event-tag">{topic}</span>)}
          </div>
          <h2 className="title-section">{event.title}</h2>
          <div className="detail-facts">
            <div>
              {dateText(event.startsAt)} МСК
              {event.endsAt && <><br /><span className="muted">До {dateText(event.endsAt)} МСК</span></>}
            </div>
            <div>
              {event.city}
              {event.address && <><br />{event.address}</>}
            </div>
            <div>
              {event.organizer && (
                <a href={organizerHref(event.organizer)}>{event.organizer}</a>
              )}
            </div>
            <div>{priceText(event)}</div>
          </div>
          <Deadline event={event} />
          <p className="detail-copy">{event.description}</p>
          {event.program && (
            <>
              <h3 className="title-subsection">Программа</h3>
              <p className="detail-copy">{event.program}</p>
            </>
          )}
          <div className="actions">
            {event.recordingUrl && (
              <a className="primary" href={event.recordingUrl} target="_blank" rel="noopener noreferrer">
                Смотреть запись <Icon name="arrow-up-right" />
              </a>
            )}
            {event.registrationUrl && event.registrationUrl !== event.recordingUrl && (
              <a
                className={event.recordingUrl ? undefined : "primary"}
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
              disabled={saving}
              onClick={() => void toggleBookmark()}
            >
              <Icon name="bookmark" size={18} />
              {bookmarked ? "В закладках" : "Добавить в закладки"}
            </button>
            {bot && Date.parse(event.startsAt) > Date.now() && (
              <a
                href={`https://t.me/${bot}?start=event_${event.id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Напомнить в Telegram
              </a>
            )}
          </div>
          {saveError && <p role="alert" className="error">{saveError}</p>}
          {login && <AuthModal open onClose={() => setLogin(false)} onSuccess={() => {
            setLogin(false);
            void toggleBookmark(true);
          }} />}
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
  const [filters, setFilters] = useState<Filters>(() => {
    const initial = Object.fromEntries(Object.keys(empty).map(k => [k, params.get(k) || ""])) as Filters;
    if (initial.type === "Встреча") initial.type = "Митап";
    if (initial.city === "Онлайн") initial.format = "Онлайн";
    if (initial.format === "Онлайн") initial.city = "";
    const requested = initial.topic.replace("Брендинг и графика", "Графический дизайн,Брендинг").replace("UX и продукт", "UX/UI и продукт").split(",");
    initial.topic = topics.filter(t => requested.includes(t)).slice(0, 3).join(",");
    return initial;
  });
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
      `/events${query.size ? "?" + query : ""}${location.hash}`,
    );
  }, [filters, view]);
  const update = (key: keyof Filters, value: string) => {
    setFilters(f => {
      const next = { ...f, [key]: value };
      if (key === "format" && value === "Онлайн") next.city = "";
      if (key === "city" && value && next.format === "Онлайн") next.format = "";
      return next;
    });
    if (key === "date" && value) setMonth(value.slice(0, 7));
  };
  const reset = () => setFilters({ ...empty });
  const selectedTopics = filters.topic.split(",");
  const base = events
    .filter(e => !filters.topic || e.topics.some(topic => selectedTopics.includes(topic)))
    .filter((e) =>
      (["city", "type", "format", "cost"] as const).every(
        (k) => !filters[k] || e[k] === filters[k],
      ),
    )
    .filter(
      (e) =>
        !filters.q ||
        [e.title, e.organizer, e.description, ...e.topics, e.city, e.address, e.type]
          .join(" ")
          .toLocaleLowerCase("ru")
          .includes(filters.q.toLocaleLowerCase("ru")),
    );
  const period = filters.date || (view === "calendar" ? month : "");
  let shown = base.filter(event => !period || inPeriod(event, period));
  if (view === "list" && (preferences?.city || preferences?.interests?.length)) {
    const preferredCity = preferences.city?.trim().toLocaleLowerCase("ru");
    const preferredTopics = new Set(
      (preferences.interests || []).map((topic) => topic.toLocaleLowerCase("ru")),
    );
    const score = (event: EventRecord) =>
      (preferredCity && event.city.toLocaleLowerCase("ru") === preferredCity ? 2 : 0) +
      (event.topics.some(topic => preferredTopics.has(topic.toLocaleLowerCase("ru"))) ? 2 : 0);
    shown = shown.slice().sort((a, b) =>
      score(b) - score(a) || a.startsAt.localeCompare(b.startsAt),
    );
  }
  const cities = [
    ...new Set([
      ...events.filter(e => e.format !== "Онлайн").map(e => e.city),
      ...(filters.city ? [filters.city] : []),
    ]),
  ].sort();
  const select = (
    key: keyof Filters,
    label: string,
    values: string[],
    labels?: string[],
  ) => (
    <Dropdown label={label} values={["", ...values]} labels={["Все", ...(labels ?? values)]}
      value={filters[key]} onChange={value => update(key, value)} limit={key === "topic" ? 3 : undefined} />
  );
  return (
    <>
      <a className="skip" href="#content">
        К мероприятиям
      </a>
      <Header />
      <main id="content">
        <section className="hero">
          <h1>
            Афиша
            <br />
            дизайн-мероприятий
          </h1>
        </section>
        <section className="workspace" aria-label={names[view]}>
          <form className="filters" onSubmit={(e) => e.preventDefault()}>
            {filters.q && <button type="button" onClick={() => update("q", "")}>{filters.q} ×</button>}
            <div className="filter-row">
              {select("city", "Город", cities)}
              {select("topic", "Направления", topics)}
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
          <div className="events-toolbar">
            <p role="status" aria-live="polite" className="result-count">
              {loading ? "Загружаем мероприятия…" : error || `Мероприятий: ${shown.length}`}
            </p>
            <ViewSwitch view={view} onChange={setView} />
          </div>
          {view === "calendar" && (
            <EventCalendar events={base} month={month} onMonth={setMonth}
              date={filters.date} onDate={value => update("date", value)} />
          )}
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
      <Footer />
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
