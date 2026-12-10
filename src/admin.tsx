import { Header } from "./header";
import { FormEvent, useEffect, useRef, useState } from "react";
import { api, dateText, EventRecord, topicIcons, topics, types } from "./shared";
import { Icon } from "./icons";

type Draft = Partial<EventRecord>;
type OrganizerSummary = { name: string; eventCount: number };
type AdminCollection = { id: string; title: string; description?: string; status: string; eventIds?: string[] };
type Submission = Omit<EventRecord, "status"> & { id: string; status: "pending" | "approved" | "rejected"; createdAt?: string };
type AddressSuggestion = { label: string; value: string };
function TopicChips({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <fieldset className="topic-chips-field full">
      <legend>Направление</legend>
      <div className="topic-chips">
        {topics.map((topic, index) => (
          <label className="interest-chip" key={topic}>
            <input type="radio" name="topic" value={topic} defaultChecked={defaultValue === topic || (!defaultValue && index === 0)} required />
            <span className="interest-chip-content"><Icon name={topicIcons[index]} size={16} />{topic}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
type ConfirmAction = { kind: "delete" | "reject"; event: EventRecord };

const pad = (value: number) => String(value).padStart(2, "0");
const parseLocalDate = (value: string) => {
  const [date, time = "00:00"] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return year && month && day
    ? new Date(year, month - 1, day, hours || 0, minutes || 0)
    : null;
};
const localDateValue = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
const displayDate = (date: Date) =>
  `${new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
const parseDisplayDate = (text: string) => {
  const match = text.trim().match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})\s*,?\s*(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), Number(match[4]), Number(match[5]));
  return date.getFullYear() === Number(match[3]) &&
    date.getMonth() === Number(match[2]) - 1 &&
    date.getDate() === Number(match[1]) &&
    date.getHours() === Number(match[4]) &&
    date.getMinutes() === Number(match[5])
    ? date
    : null;
};

function DateTimePicker({
  name,
  defaultValue = "",
}: {
  name: string;
  defaultValue?: string;
}) {
  const selected = parseLocalDate(defaultValue);
  const [value, setValue] = useState(defaultValue);
  const [draft, setDraft] = useState(selected ? displayDate(selected) : "");
  const [timeDraft, setTimeDraft] = useState(selected ? `${pad(selected.getHours())}:${pad(selected.getMinutes())}` : "");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(
    selected || new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const current = parseLocalDate(value);
  const monthStart = new Date(view.getFullYear(), view.getMonth(), 1);
  const firstDay = (monthStart.getDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, index) =>
    new Date(view.getFullYear(), view.getMonth(), index - firstDay + 1),
  );
  const monthLabel = new Intl.DateTimeFormat("ru-RU", {
    month: "long",
    year: "numeric",
  }).format(view);
  useEffect(() => {
    setDraft(current ? displayDate(current) : "");
    setTimeDraft(current ? `${pad(current.getHours())}:${pad(current.getMinutes())}` : "");
  }, [value]);
  const commitDraft = (text: string) => {
    const parsed = parseDisplayDate(text);
    if (parsed) {
      setValue(localDateValue(parsed));
      setDraft(displayDate(parsed));
    } else if (!text.trim()) {
      setValue("");
      setDraft("");
    } else {
      setDraft(current ? displayDate(current) : "");
    }
  };
  const chooseDay = (day: Date) => {
    const next = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      current?.getHours() || 0,
      current?.getMinutes() || 0,
    );
    setValue(localDateValue(next));
    setDraft(displayDate(next));
    setTimeDraft(`${pad(next.getHours())}:${pad(next.getMinutes())}`);
  };
  return (
    <div className="date-picker">
      <input
        className="date-picker-input"
        value={draft}
        placeholder="ДД.ММ.ГГГГ, ЧЧ:ММ"
        inputMode="numeric"
        aria-label="Дата и время"
        aria-required="true"
        aria-expanded={open}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={(event) => commitDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commitDraft(event.currentTarget.value);
            setOpen(true);
          }
          if (event.key === "Escape") setOpen(false);
        }}
        onClick={() => setOpen(true)}
      />
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        className="date-picker-toggle"
        aria-label="Открыть календарь"
        onClick={() => setOpen((state) => !state)}
      >
        <Icon name="calendar" size={18} />
      </button>
      {open && (
        <div className="date-picker-popover" role="dialog" aria-label="Выбор даты и времени">
          <div className="date-picker-head">
            <button type="button" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))} aria-label="Предыдущий месяц">‹</button>
            <strong>{monthLabel}</strong>
            <button type="button" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))} aria-label="Следующий месяц">›</button>
          </div>
          <div className="date-picker-weekdays">
            {["пн", "вт", "ср", "чт", "пт", "сб", "вс"].map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="date-picker-days">
            {days.map((day) => {
              const isCurrentMonth = day.getMonth() === view.getMonth();
              const isSelected = current && localDateValue(day).slice(0, 10) === localDateValue(current).slice(0, 10);
              const now = new Date();
              const isToday = localDateValue(day).slice(0, 10) === localDateValue(now).slice(0, 10);
              return (
                <button
                  type="button"
                  key={day.toISOString()}
                  className={`${isCurrentMonth ? "" : "is-muted"} ${isSelected ? "is-selected" : ""} ${isToday ? "is-today" : ""}`}
                  onClick={() => chooseDay(day)}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>
          <label className="date-picker-time">
            Время
            <input
              className="date-picker-time-input"
              inputMode="numeric"
              placeholder="ЧЧ:ММ"
              maxLength={5}
              value={timeDraft}
              disabled={!current}
              aria-label="Время"
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
                setTimeDraft(digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits);
              }}
              onBlur={() => {
                if (!current) return;
                const match = timeDraft.match(/^(\d{1,2}):(\d{2})$/);
                if (!match) {
                  setTimeDraft(`${pad(current.getHours())}:${pad(current.getMinutes())}`);
                  return;
                }
                const hours = Number(match[1]);
                const minutes = Number(match[2]);
                if (hours > 23 || minutes > 59) {
                  setTimeDraft(`${pad(current.getHours())}:${pad(current.getMinutes())}`);
                  return;
                }
                const next = new Date(current);
                next.setHours(hours, minutes, 0, 0);
                setValue(localDateValue(next));
              }}
            />
          </label>
          <button type="button" className="date-picker-done" onClick={() => setOpen(false)}>Готово</button>
        </div>
      )}
    </div>
  );
}

export function AddressAutocomplete({ value = "", name = "address", cityOnly = false }: { value?: string; name?: string; cityOnly?: boolean }) {
  const [query, setQuery] = useState(value);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => setQuery(value), [value]);
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setSuggestions([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/address-search?q=${encodeURIComponent(text)}${cityOnly ? "&cityOnly=1" : ""}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Не удалось загрузить подсказки");
        setSuggestions(await response.json());
        setActive(-1);
        setOpen(true);
      } catch (error) {
        if ((error as Error).name !== "AbortError") setSuggestions([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  function choose(item: AddressSuggestion) {
    setQuery(item.value);
    setOpen(false);
    setActive(-1);
  }
  return (
    <div className="address-autocomplete">
      <input
        name={name}
        value={query}
        maxLength={300}
        autoComplete="off"
        placeholder="Начните вводить улицу, дом или место"
        aria-autocomplete="list"
        aria-expanded={open && suggestions.length > 0}
        aria-controls="address-suggestions"
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => suggestions.length && setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!open || !suggestions.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => (i + 1) % suggestions.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            choose(suggestions[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {loading && <span className="address-autocomplete-status">Ищем…</span>}
      {open && suggestions.length > 0 && (
        <ul id="address-suggestions" className="address-suggestions" role="listbox">
          {suggestions.map((item, index) => (
            <li
              key={`${item.value}-${index}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? "is-active" : undefined}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(item)}
            >
              {item.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const dateInput = (v?: string) =>
  v
    ? new Date(new Date(v).getTime() + 3 * 3600000).toISOString().slice(0, 16)
    : "";
export function Admin({
  authorized = false,
  proposal = false,
}: { authorized?: boolean; proposal?: boolean } = {}) {
  const [signed, setSigned] = useState(authorized),
    [events, setEvents] = useState<EventRecord[]>([]),
    [organizers, setOrganizers] = useState<OrganizerSummary[]>([]),
    [collections, setCollections] = useState<AdminCollection[]>([]),
    [submissions, setSubmissions] = useState<Submission[]>([]),
    [section, setSection] = useState<"events" | "collections" | "submissions">("events"),
    [collectionForm, setCollectionForm] = useState<AdminCollection | null>(null),
    [message, setMessage] = useState(""),
    [error, setError] = useState(false),
    [editing, setEditing] = useState<Draft | null>(null),
    [busy, setBusy] = useState(false),
    [cover, setCover] = useState(""),
    [cost, setCost] = useState<"free" | "paid">("free"),
    [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const confirmRef = useRef<HTMLDialogElement>(null);
  const notify = (text: string, bad = false) => {
    setMessage(text);
    setError(bad);
  };
  async function refresh() {
    try {
      const [nextEvents, nextOrganizers, nextCollections, nextSubmissions] = await Promise.all([
        api<EventRecord[]>("/api/admin/events"),
        api<OrganizerSummary[]>("/api/organizers"),
        api<AdminCollection[]>("/api/admin/collections"),
        api<Submission[]>("/api/admin/submissions"),
      ]);
      setEvents(nextEvents);
      setOrganizers(nextOrganizers);
      setCollections(nextCollections);
      setSubmissions(nextSubmissions);
      setSigned(true);
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 401) setSigned(false);
      else notify(err.message, true);
    }
  }
  useEffect(() => {
    if (proposal) {
      setSigned(true);
      setEditing({});
      document.title = "Предложить мероприятие — Флюкс";
    } else {
      void refresh();
      document.title = "Редакция — Флюкс";
    }
  }, [proposal]);
  useEffect(() => {
    const dialog = confirmRef.current;
    if (!dialog) return;
    if (confirmAction && !dialog.open) dialog.showModal();
    if (!confirmAction && dialog.open) dialog.close();
  }, [confirmAction]);
  function edit(event: Draft) {
    setEditing(event);
    setCover(event.coverUrl || "");
    setCost(event.cost || "free");
    notify("");
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (!data.startsAt || !data.endsAt) {
      notify("Выберите дату и время начала и окончания мероприятия.", true);
      return;
    }
    setBusy(true);
    try {
      await api(
        proposal
          ? "/api/event-proposals"
          : `/api/admin/events${editing?.id ? "/" + editing.id : ""}`,
        editing?.id ? "PUT" : "POST",
        {
          ...data,
          startsAt: data.startsAt + ":00+03:00",
          endsAt: data.endsAt + ":00+03:00",
          coverUrl: cover,
          ...(proposal ? { status: "draft" } : {}),
        },
      );
      setEditing(null);
      if (!proposal) await refresh();
      notify(
        proposal
          ? "Мероприятие отправлено на модерацию. Мы рассмотрим его в течение 3 дней."
          : "Мероприятие сохранено.",
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      notify("Максимальный размер — 5 МБ", true);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setCover(result.url);
      notify("Обложка загружена. Сохраните мероприятие.");
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  async function confirmActionRequest() {
    if (!confirmAction) return;
    const { kind, event } = confirmAction;
    setConfirmAction(null);
    try {
      await api(
        `/api/admin/events/${event.id}`,
        kind === "delete" ? "DELETE" : "PUT",
        kind === "reject" ? { ...event, status: "draft" } : undefined,
      );
      await refresh();
      notify(kind === "delete" ? "Мероприятие удалено." : "Заявка отклонена.");
    } catch (e) {
      notify((e as Error).message, true);
    }
  }
  const field = (
    key: keyof EventRecord,
    label: string,
    required = false,
    type = "text",
  ) => (
    <label>
      {label}
      <input
        name={key}
        type={type}
        list={key === "organizer" ? "organizer-names" : undefined}
        required={required}
        defaultValue={String(editing?.[key] || "")}
        maxLength={key === "title" ? 160 : 300}
      />
    </label>
  );
  const select = (
    key: keyof EventRecord,
    label: string,
    values: string[],
    labels?: string[],
  ) => (
    <label>
      {label}
      <select name={key} defaultValue={String(editing?.[key] || values[0])}>
        {values.map((v, i) => (
          <option key={v} value={v}>
            {labels?.[i] || v}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <Header />
      <main className="admin-main">
        <div className="admin-heading">
          <h1 className="title-page">
            {proposal ? "Предложить мероприятие" : "Мероприятия"}
          </h1>
        </div>
        {proposal && (
          <p className="notice proposal-notice">
            Расскажите о мероприятии — мы проверим его и ответим на указанную почту
            в течение 3 дней. Хотите следить за своими предложениями?{" "}
            <a href="/profile?register=1">Зарегистрируйтесь</a> — так будет удобнее.
          </p>
        )}
        <p role="status" aria-live="polite" className={error ? "error" : ""}>
          {message}
        </p>
        {!signed ? (
          <a className="primary" href="/profile">
            Войти
          </a>
        ) : (
          <>
            {!proposal && <div className="admin-tools">
              <button className="primary" onClick={() => edit({})}>
                <Icon name="plus" />
                Добавить мероприятие
              </button>
            </div>}
            {!proposal && editing === null && (
              <div className="profile-tabs admin-section-tabs" role="tablist" aria-label="Разделы админки">
                {([["events", "Мероприятия"], ["collections", "Подборки"], ["submissions", "Заявки"]] as const).map(([key, label]) => (
                  <button key={key} role="tab" aria-selected={section === key} className={section === key ? "is-active" : ""} onClick={() => setSection(key)}>{label}{key === "submissions" && submissions.filter((item) => item.status === "pending").length ? ` · ${submissions.filter((item) => item.status === "pending").length}` : ""}</button>
                ))}
              </div>
            )}
            {!proposal && editing === null && section === "events" && (
              <section className="admin-dashboard" aria-label="Обзор админки">
                <div className="admin-stats">
                  <div><strong>{events.length}</strong><span>Мероприятий</span></div>
                  <div><strong>{events.filter((event) => event.status === "published").length}</strong><span>Опубликовано</span></div>
                  <div><strong>{organizers.length}</strong><span>Организаторов</span></div>
                </div>
                <div className="admin-subheading">
                  <h2 className="title-section">Организаторы</h2>
                  <a href="/organizers">Открыть раздел</a>
                </div>
                {organizers.length ? (
                  <div className="organizer-admin-table" role="table">
                    {organizers.slice().sort((a, b) => b.eventCount - a.eventCount).map((organizer) => (
                      <a className="organizer-admin-row" role="row" key={organizer.name} href={`/organizers?name=${encodeURIComponent(organizer.name)}`}>
                        <span>{organizer.name}</span><span>{organizer.eventCount} {organizer.eventCount === 1 ? "мероприятие" : "мероприятий"}</span>
                      </a>
                    ))}
                  </div>
                ) : <p className="muted">Организаторов пока нет.</p>}
              </section>
            )}
            {editing !== null ? (
              <form
                key={editing.id || "new"}
                className="editor"
                onSubmit={save}
              >
                <h2 className="full title-section">
                  {editing.id ? "Редактировать мероприятие" : "Новое мероприятие"}
                </h2>
                {field("title", "Название", true)}
                {field("organizer", "Организатор")}
                {proposal && (
                  <label>
                    Почта для ответа
                    <input
                      name="contactEmail"
                      type="email"
                      required
                      maxLength={254}
                      autoComplete="email"
                      defaultValue={editing.contactEmail || ""}
                    />
                  </label>
                )}
                <datalist id="organizer-names">
                  {[...new Set(events.map((e) => e.organizer).filter(Boolean))]
                    .sort((a, b) => a.localeCompare(b, "ru"))
                    .map((name) => (
                      <option key={name} value={name} />
                    ))}
                </datalist>
                <label>
                  Начало (МСК)
                  <DateTimePicker name="startsAt" defaultValue={dateInput(editing.startsAt)} />
                </label>
                <label>
                  Окончание (МСК)
                  <DateTimePicker name="endsAt" defaultValue={dateInput(editing.endsAt)} />
                </label>
                {field("city", "Город / Онлайн", true)}
                {select("format", "Формат", ["Офлайн", "Онлайн"])}
                <TopicChips defaultValue={editing.topic} />
                {select("type", "Тип", types)}
                <label className="full">
                  Адрес
                  <AddressAutocomplete
                    value={editing.address || ""}
                  />
                </label>
                <label className="full">
                  Описание
                  <textarea
                    name="description"
                    required
                    maxLength={12000}
                    defaultValue={editing.description}
                  />
                </label>
                <label>
                  Стоимость
                  <select
                    name="cost"
                    value={cost}
                    onChange={(e) => setCost(e.target.value as "free" | "paid")}
                  >
                    <option value="free">Бесплатно</option>
                    <option value="paid">Платно</option>
                  </select>
                </label>
                {cost === "paid" && (
                  <label>
                    Цена, ₽
                    <input
                      name="price"
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      required
                      defaultValue={editing.price || ""}
                    />
                  </label>
                )}
                <label className="full">
                  Ссылка организатора (https://)
                  <input
                    name="registrationUrl"
                    type="url"
                    maxLength={2000}
                    defaultValue={editing.registrationUrl}
                  />
                </label>
                {!proposal && (
                  <label className="full">
                    Обложка — PNG, JPEG или WebP до 5 МБ
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={busy}
                      onChange={(e) => upload(e.target.files?.[0])}
                    />
                  </label>
                )}
                {cover && (
                  <div className="full">
                    <img
                      className="cover-preview"
                      src={cover}
                      alt="Обложка мероприятия"
                    />
                    <button type="button" onClick={() => setCover("")}>
                      Убрать обложку
                    </button>
                  </div>
                )}
                {!proposal && select(
                  "status",
                  "Статус",
                  ["draft", "published"],
                  ["Черновик", "Опубликовано"],
                )}
                <div className="actions full">
                  <button className="primary" disabled={busy}>
                    {proposal ? "Отправить на модерацию" : "Сохранить"}
                  </button>
                  <button type="button" onClick={() => setEditing(null)}>
                    Отмена
                  </button>
                </div>
              </form>
            ) : section === "collections" ? (
              <section className="admin-content-list" aria-label="Подборки">
                <div className="admin-subheading"><h2 className="title-section">Подборки</h2><button className="primary" onClick={() => setCollectionForm({ id: "", title: "", description: "", status: "draft", eventIds: [] })}><Icon name="plus" /> Добавить подборку</button></div>
                {collectionForm && <form className="admin-inline-form" onSubmit={async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); try { await api(collectionForm.id ? `/api/admin/collections/${collectionForm.id}` : "/api/admin/collections", collectionForm.id ? "PUT" : "POST", { title: form.get("title"), description: form.get("description"), status: form.get("status"), eventIds: form.getAll("eventIds") }); setCollectionForm(null); await refresh(); notify("Подборка сохранена."); } catch (error) { notify((error as Error).message, true); } }}><label>Название<input name="title" required defaultValue={collectionForm.title} /></label><label>Описание<textarea name="description" defaultValue={collectionForm.description} /></label><label>Статус<select name="status" defaultValue={collectionForm.status}><option value="draft">Черновик</option><option value="published">Опубликовано</option></select></label><fieldset className="full"><legend>Мероприятия в подборке</legend><div className="collection-event-picker">{events.map((item) => <label key={item.id}><input type="checkbox" name="eventIds" value={item.id} defaultChecked={collectionForm.eventIds?.includes(item.id)} /> {item.title}</label>)}</div></fieldset><div className="actions"><button className="primary">Сохранить</button><button type="button" onClick={() => setCollectionForm(null)}>Отмена</button></div></form>}
                {collections.length ? collections.map((item) => <article className="admin-item" key={item.id}><div><h2 className="title-card">{item.title}</h2><p className="muted">{item.status === "published" ? "Опубликовано" : "Черновик"} · {item.eventIds?.length || 0} мероприятий</p>{item.description && <p>{item.description}</p>}</div><div className="actions"><button type="button" className="icon-button" onClick={() => setCollectionForm(item)} aria-label={`Изменить: ${item.title}`} title="Изменить подборку"><Icon name="edit" size={18} /></button><button type="button" className="icon-button danger-button" onClick={async () => { await api(`/api/admin/collections/${item.id}`, "DELETE"); await refresh(); }} aria-label={`Удалить: ${item.title}`} title="Удалить подборку"><Icon name="trash" size={18} /></button></div></article>) : <p className="notice">Подборок пока нет. Создайте первую подборку.</p>}
              </section>
            ) : section === "submissions" ? (
              <section className="admin-content-list" aria-label="Заявки">
                <h2 className="title-section">Заявки на публикацию</h2>
                {submissions.length ? submissions.map((item) => <article className="admin-item" key={item.id}><div><h2 className="title-card">{item.title}</h2><p className="muted">{item.organizer || "Без организатора"} · {item.city || "Онлайн"} · {item.status === "pending" ? "На проверке" : item.status === "approved" ? "Одобрено" : "Отклонено"}</p><p>{item.description}</p></div><div className="actions">{item.status === "pending" && <><button className="primary" onClick={async () => { await api(`/api/admin/submissions/${item.id}`, "PATCH", { status: "approved" }); await refresh(); notify("Заявка одобрена, мероприятие опубликовано."); }}>Опубликовать</button><button onClick={async () => { await api(`/api/admin/submissions/${item.id}`, "PATCH", { status: "rejected" }); await refresh(); }}>Отклонить</button></>}<button className="danger-action" onClick={async () => { await api(`/api/admin/submissions/${item.id}`, "DELETE"); await refresh(); }}>Удалить</button></div></article>) : <p className="notice">Новых заявок пока нет.</p>}
              </section>
            ) : events.length ? (
              events
                .slice()
                .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
                .map((e) => (
                  <article className="admin-item" key={e.id}>
                    <div>
                      <h2 className="title-card">{e.title}</h2>
                      <p className="muted">
                        {e.status === "published" ? "Опубликовано" : "Черновик"}{" "}
                        · {e.city} · {dateText(e.startsAt)} МСК
                      </p>
                      {e.contactEmail && (
                        <p className="muted">Почта для ответа: {e.contactEmail}</p>
                      )}
                    </div>
                    <div className="actions">
                      {e.status !== "published" && (
                        <>
                          <button
                            onClick={async () => {
                              try {
                                await api(`/api/admin/events/${e.id}`, "PUT", {
                                  ...e,
                                  status: "published",
                                });
                                await refresh();
                                notify("Мероприятие опубликовано.");
                              } catch (err) {
                                notify((err as Error).message, true);
                              }
                            }}
                          >
                            Опубликовать
                          </button>
                          <button
                            onClick={() => setConfirmAction({ kind: "reject", event: e })}
                          >
                            Отклонить
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => edit(e)}
                        aria-label={`Изменить: ${e.title}`}
                        title="Изменить мероприятие"
                      >
                        <Icon name="edit" size={18} />
                      </button>
                      <button
                        type="button"
                        className="icon-button danger-button"
                        onClick={() => setConfirmAction({ kind: "delete", event: e })}
                        aria-label={`Удалить: ${e.title}`}
                        title="Удалить мероприятие"
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    </div>
                  </article>
                ))
            ) : (
                      <p className="notice">Мероприятий пока нет. Добавьте первый анонс.</p>
            )}
          </>
        )}
      </main>
      {confirmAction && (
        <dialog
          ref={confirmRef}
          className="confirm-dialog"
          aria-labelledby="confirm-title"
          onCancel={() => setConfirmAction(null)}
        >
          <button
            type="button"
            className="close"
            aria-label="Закрыть"
            onClick={() => setConfirmAction(null)}
          >
            <Icon name="x" />
          </button>
          <h2 id="confirm-title" className="title-section">
            {confirmAction.kind === "delete" ? "Удалить мероприятие?" : "Отклонить заявку?"}
          </h2>
          <p>
            {confirmAction.kind === "delete"
              ? "Мероприятие будет удалено без возможности восстановления."
              : "Заявка останется в черновиках и не будет опубликована."}
          </p>
          <div className="actions confirm-actions">
            <button
              type="button"
              className={confirmAction.kind === "delete" ? "danger-action" : "primary"}
              onClick={() => void confirmActionRequest()}
            >
              {confirmAction.kind === "delete" ? "Удалить" : "Отклонить"}
            </button>
            <button type="button" onClick={() => setConfirmAction(null)}>Отмена</button>
          </div>
        </dialog>
      )}
    </>
  );
}
