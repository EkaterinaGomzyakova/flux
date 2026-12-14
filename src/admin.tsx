import { Dropdown } from "./dropdown";
import { TopicChips } from "./topic-chips";
import { AuthModal } from "./auth-modal";
import { Header } from "./header";
import { FormEvent, useEffect, useRef, useState } from "react";
import { api, dateText, eventActiveUntil, EventRecord, takesApplications, types } from "./shared";
import { Icon } from "./icons";

type Draft = Partial<EventRecord>;
type OrganizerSummary = { name: string; eventCount: number };
type AdminCollection = { id: string; title: string; description?: string; status: string; eventIds?: string[] };
type Submission = Omit<EventRecord, "status"> & { id: string; status: "pending" | "approved" | "rejected"; createdAt?: string };
type AddressSuggestion = { label: string; value: string };
type ConfirmAction = { event: EventRecord };

export function AddressAutocomplete({ value = "", name = "address", cityOnly = false, required = false }: { value?: string; name?: string; cityOnly?: boolean; required?: boolean }) {
  const [query, setQuery] = useState(value);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => setQuery(value), [value]);
  useEffect(() => {
    const text = query.trim();
    if (!open || text.length < 2) {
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
  }, [query, open, cityOnly]);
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
        required={required}
        maxLength={cityOnly ? 100 : 300}
        role="combobox"
        autoComplete="off"
        placeholder={cityOnly ? "Начните вводить город" : "Улица, дом или название площадки"}
        aria-autocomplete="list"
        aria-expanded={open && suggestions.length > 0}
        aria-controls={name + "-suggestions"}
        onChange={(e) => {
          setQuery(e.target.value);
          setSuggestions([]);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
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
        <ul id={name + "-suggestions"} className="address-suggestions" role="listbox">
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
  const [loginRequired, setLoginRequired] = useState(false);
  const [signed, setSigned] = useState(authorized),
    [events, setEvents] = useState<EventRecord[]>([]),
    [organizers, setOrganizers] = useState<OrganizerSummary[]>([]),
    [collections, setCollections] = useState<AdminCollection[]>([]),
    [submissions, setSubmissions] = useState<Submission[]>([]),
    [section, setSection] = useState<"events" | "drafts" | "collections" | "organizers" | "submissions">("events"),
    [collectionForm, setCollectionForm] = useState<AdminCollection | null>(null),
    [message, setMessage] = useState(""),
    [error, setError] = useState(false),
    [editing, setEditing] = useState<Draft | null>(null),
    [busy, setBusy] = useState(false),
    [online, setOnline] = useState(false),
    [directions, setDirections] = useState<string[]>([]),
    [coverError, setCoverError] = useState(""),
    [uploading, setUploading] = useState(false),
    [cover, setCover] = useState(""),
    [cost, setCost] = useState<"free" | "paid">("free"),
    [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const confirmRef = useRef<HTMLDialogElement>(null);
  const draftCount = events.filter((item) => item.status === "draft").length;
  const pendingCount = submissions.filter((item) => item.status === "pending").length;
  const listedEvents = events
    .filter((item) => item.status === (section === "drafts" ? "draft" : "published"))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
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
      let active = true;
      api("/api/profile").then(account => {
        if (!active) return;
        if (!account) setLoginRequired(true);
        else {
          setSigned(true);
          setEditing({});
        }
      }).catch(() => {
        if (active) notify("Не удалось проверить вход. Обновите страницу.", true);
      });
      document.title = "Предложить мероприятие — Флюкс";
      return () => { active = false; };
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
    setOnline(event.format === "Онлайн");
    setCoverError("");
    setDirections(event.topics || []);
    setCover(event.coverUrl || "");
    setCost(event.cost || "free");
    notify("");
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    if (busy || uploading) return;
    if (online) {
      data.city = "Онлайн";
      data.address = "";
    }
    if (data.endsAt && data.endsAt <= data.startsAt) {
      notify("Окончание должно быть позже начала.", true);
      e.currentTarget.querySelector<HTMLInputElement>('[name="endsAt"]')?.focus();
      return;
    }
    if (!data.startsAt) {
      notify("Выберите дату и время начала мероприятия.", true);
      return;
    }
    if (data.registrationDeadline && data.registrationDeadline > (data.endsAt || String(data.startsAt).slice(0, 10) + "T23:59")) {
      notify(data.endsAt ? "Дедлайн не может быть позже окончания мероприятия." : "Для дедлайна после дня начала укажите окончание мероприятия.", true);
      e.currentTarget.querySelector<HTMLInputElement>('[name="registrationDeadline"]')?.focus();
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
          endsAt: data.endsAt ? data.endsAt + ":00+03:00" : "",
          registrationDeadline: data.registrationDeadline ? data.registrationDeadline + ":00+03:00" : "",
          coverUrl: cover,
          topics: directions,
          ...(!proposal && { channelRequested: data.channelRequested === "on" }),
          program: editing?.program,
          ...(proposal ? { status: "draft" } : {}),
        },
      );
      setEditing(null);
      if (!proposal) {
        await refresh();
        setSection(data.status === "draft" ? "drafts" : "events");
      }
      notify(
        proposal
          ? "Мероприятие отправлено на модерацию. Мы рассмотрим его в течение 3 дней."
          : "Мероприятие сохранено.",
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      if (proposal && (e as {status?: number}).status === 401) setLoginRequired(true);
      else notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setCoverError("Максимальный размер — 5 МБ");
      return;
    }
    setCoverError("");
    setUploading(true);
    try {
      const response = await fetch(proposal ? "/api/event-proposals/upload" : "/api/admin/upload", {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (proposal && response.status === 401) {
        setLoginRequired(true);
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setCover(result.url);
    } catch (e) {
      setCoverError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  async function confirmActionRequest() {
    if (!confirmAction) return;
    const { event } = confirmAction;
    setConfirmAction(null);
    try {
      await api(`/api/admin/events/${event.id}`, "DELETE");
      await refresh();
      notify("Мероприятие удалено.");
    } catch (e) {
      notify((e as Error).message, true);
    }
  }
  const applications = takesApplications(editing?.type);
  const select = (
    key: keyof EventRecord,
    label: string,
    values: string[],
    labels?: string[],
  ) => (
    <Dropdown name={key} label={label} values={values} labels={labels} defaultValue={String(editing?.[key] || values[0])}
      onChange={value => setEditing(current => current && { ...current, [key]: value })} />
  );
  return (
    <>
      <Header />
      {loginRequired && <AuthModal open onClose={() => {
        if (!signed) location.replace("/events");
        else setLoginRequired(false);
      }} onSuccess={() => {
        if (!signed) location.reload();
        else {
          setLoginRequired(false);
          notify("Вход выполнен. Повторите последнее действие.");
        }
      }} />}
      <main className="admin-main">
        <div className="admin-heading">
          <h1>
            {proposal ? "Предложить мероприятие" : editing ? (editing.id ? "Редактировать мероприятие" : "Новое мероприятие") : "Админка"}
          </h1>
        </div>
        {!editing && message && <p role="status" className={error ? "error" : ""}>{message}</p>}
        {proposal && !signed ? null : !signed ? (
          <a className="primary" href="/profile">
            Войти
          </a>
        ) : (
          <>
            {!proposal && editing === null && (
              <div className="profile-tabs admin-section-tabs" role="tablist" aria-label="Разделы админки">
                {([["events", "Мероприятия"], ["drafts", "Черновики"], ["collections", "Подборки"], ["organizers", "Организаторы"], ["submissions", "Заявки"]] as const).map(([key, label]) => (
                  <button key={key} role="tab" aria-selected={section === key} className={section === key ? "is-active" : ""} onClick={() => setSection(key)}>{label}{key === "drafts" && draftCount ? ` · ${draftCount}` : key === "submissions" && pendingCount ? ` · ${pendingCount}` : ""}</button>
                ))}
              </div>
            )}
            {!proposal && editing === null && section === "events" && (
              <section className="admin-dashboard" aria-label="Обзор мероприятий">
                <div className="admin-stats">
                  <div><strong>{events.filter((event) => event.status === "published" && new Date(eventActiveUntil(event)) >= new Date()).length}</strong><span>Предстоящие</span></div>
                  <div><strong>{events.filter((event) => event.status === "published" && new Date(eventActiveUntil(event)) < new Date()).length}</strong><span>В архиве</span></div>
                  <div><strong>{pendingCount}</strong><span>На модерации</span></div>
                </div>
                <div className="admin-subheading"><h2 className="title-section">Мероприятия</h2><button className="primary" onClick={() => edit({})}><Icon name="plus" /> Добавить мероприятие</button></div>
              </section>
            )}
            {!proposal && editing === null && section === "drafts" && (
              <div className="admin-subheading"><h2 className="title-section">Черновики</h2><button className="primary" onClick={() => edit({})}><Icon name="plus" /> Добавить мероприятие</button></div>
            )}
            {editing !== null ? (
              <form
                key={editing.id || "new"}
                className="editor"
                onSubmit={save}
              >
                <div className="full cover-field" aria-busy={uploading}>
                  <div className={cover ? "cover-picker has-cover" : "cover-picker"}>
                    {cover && <img className="cover-preview" src={cover} alt="Обложка мероприятия" />}
                    <label className="cover-select">
                      <span className="cover-prompt" role="status">
                        <Icon name={cover ? "replace" : "plus"} />
                        {uploading ? "Загружаем…" : cover ? "Заменить" : "Добавить обложку"}
                      </span>
                      {!cover && <small>Необязательно · PNG, JPEG или WebP до 5 МБ</small>}
                      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy || uploading}
                        aria-label={cover ? "Заменить обложку" : "Добавить обложку"}
                        onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
                    </label>
                    {cover && <button className="cover-remove" type="button" aria-label="Убрать обложку" disabled={busy || uploading}
                      onClick={() => { setCover(""); setCoverError(""); }}>
                      <Icon name="x" size={18} />
                    </button>}
                  </div>
                  {coverError && <p role="alert" className="error">{coverError}</p>}
                </div>
                <label className="full">Название мероприятия
                  <input name="title" required maxLength={160} defaultValue={editing.title} placeholder="Например, Открытый разбор портфолио" />
                </label>
                <datalist id="organizer-names">
                  {[...new Set(events.map((e) => e.organizer).filter(Boolean))]
                    .sort((a, b) => a.localeCompare(b, "ru"))
                    .map((name) => (
                      <option key={name} value={name} />
                    ))}
                </datalist>
                <label>Начало · МСК
                  <input type="datetime-local" required name="startsAt" defaultValue={dateInput(editing.startsAt)} />
                </label>
                <label>Окончание · МСК (необязательно)
                  <input type="datetime-local" name="endsAt" defaultValue={dateInput(editing.endsAt)} />
                </label>
                <Dropdown name="format" label="Формат" values={["Офлайн", "Онлайн"]}
                  value={online ? "Онлайн" : "Офлайн"} onChange={value => setOnline(value === "Онлайн")} />
                {select("type", "Тип мероприятия (необязательно)", ["", ...types], ["Не указан", ...types])}
                <fieldset className="topic-chips-field full">
                  <legend>Направления (необязательно) · {directions.length} из 3</legend>
                  <TopicChips selected={directions} onChange={setDirections} />
                </fieldset>
                <label className="full">Организатор (необязательно)
                  <input name="organizer" list="organizer-names" maxLength={160} defaultValue={editing.organizer} placeholder="Имя или название организации" />
                </label>
                <fieldset className="full venue" hidden={online} disabled={online}>
                  <label>Город<AddressAutocomplete name="city" cityOnly required value={editing.format === "Онлайн" ? "" : editing.city} /></label>
                  <label>Адрес (необязательно)<AddressAutocomplete value={editing.address} /></label>
                </fieldset>
                <label className="full">
                  Описание
                  <textarea
                    name="description"
                    placeholder="О чём мероприятие и кому оно подойдёт"
                    required
                    maxLength={12000}
                    defaultValue={editing.description}
                  />
                </label>
                <Dropdown name="cost" label="Стоимость" values={["free", "paid"]} labels={["Бесплатно", "Платно"]}
                  value={cost} onChange={value => setCost(value === "paid" ? "paid" : "free")} />
                <label hidden={cost !== "paid"}>
                    Цена, ₽ (необязательно)
                    <input
                      name="price"
                      disabled={cost !== "paid"}
                      placeholder="1 500"
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      defaultValue={editing.price || ""}
                    />
                  </label>
                <label className="full">
                  {applications ? "Дедлайн подачи заявки" : "Дедлайн регистрации"} · МСК (необязательно)
                  <input type="datetime-local" name="registrationDeadline" defaultValue={dateInput(editing.registrationDeadline)} />
                </label>
                {(["registrationUrl", "recordingUrl"] as const).map(key =>
                  proposal && key === "recordingUrl" ? null : (
                    <label className="full" key={key}>
                      {key === "recordingUrl" ? "Ссылка на запись" : applications ? "Ссылка на подачу заявки" : "Ссылка на регистрацию"} (необязательно)
                      <input name={key} type="url" placeholder="https://" pattern="https://.+"
                        title="Укажите ссылку, которая начинается с https://"
                        maxLength={2000} defaultValue={editing[key]} />
                    </label>
                  )
                )}
                {!proposal && select(
                  "status",
                  "Статус",
                  ["draft", "published"],
                  ["Черновик", "Опубликовано"],
                )}
                {!proposal && <label className="full channel-option">
                  <input type="checkbox" name="channelRequested" defaultChecked={editing.channelRequested} />
                  Добавить в план публикаций Telegram-канала
                </label>}
                {proposal && <a className="full policy-link" href="/privacy" target="_blank" rel="noopener noreferrer">Политика в отношении обработки персональных данных</a>}
                {message && <p className="full error" role="alert">{message}</p>}
                <div className="actions full">
                  <button className="primary" disabled={busy || uploading}>
                    {busy ? "Сохраняем…" : proposal ? "Отправить на модерацию" : "Сохранить"}
                  </button>
                  <button type="button" disabled={busy || uploading} onClick={() => proposal ? location.assign("/events") : setEditing(null)}>
                    Отмена
                  </button>
                </div>
              </form>
            ) : proposal ? <a href="/events">К афише →</a> : section === "organizers" ? (
              <section className="admin-content-list" aria-label="Организаторы">
                <div className="admin-subheading"><h2 className="title-section">Организаторы</h2><a href="/organizers">Открыть раздел ↗</a></div>
                {organizers.length ? <div className="organizer-admin-table">{organizers.slice().sort((a, b) => b.eventCount - a.eventCount).map((organizer) => <a className="organizer-admin-row" key={organizer.name} href={`/organizers?name=${encodeURIComponent(organizer.name)}`}><span>{organizer.name}</span><span>{organizer.eventCount} мероприятий</span></a>)}</div> : <p className="notice">Организаторов пока нет.</p>}
              </section>
            ) : section === "collections" ? (
              <section className="admin-content-list" aria-label="Подборки">
                <div className="admin-subheading"><h2 className="title-section">Подборки</h2><button className="primary" onClick={() => setCollectionForm({ id: "", title: "", description: "", status: "draft", eventIds: [] })}><Icon name="plus" /> Добавить подборку</button></div>
                {collectionForm && <form className="admin-inline-form" onSubmit={async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); try { await api(collectionForm.id ? `/api/admin/collections/${collectionForm.id}` : "/api/admin/collections", collectionForm.id ? "PUT" : "POST", { title: form.get("title"), description: form.get("description"), status: form.get("status"), eventIds: form.getAll("eventIds") }); setCollectionForm(null); await refresh(); notify("Подборка сохранена."); } catch (error) { notify((error as Error).message, true); } }}><label>Название<input name="title" required defaultValue={collectionForm.title} /></label><label>Описание<textarea name="description" defaultValue={collectionForm.description} /></label><Dropdown key={collectionForm.id} label="Статус" name="status" defaultValue={collectionForm.status} values={["draft","published"]} labels={["Черновик","Опубликовано"]} /><fieldset className="full"><legend>Мероприятия в подборке</legend><div className="collection-event-picker">{events.map((item) => <label key={item.id}><input type="checkbox" name="eventIds" value={item.id} defaultChecked={collectionForm.eventIds?.includes(item.id)} /> {item.title}</label>)}</div></fieldset><div className="actions"><button className="primary">Сохранить</button><button type="button" onClick={() => setCollectionForm(null)}>Отмена</button></div></form>}
                {collections.length ? collections.map((item) => <article className="admin-item" key={item.id}><div><h2 className="title-card">{item.title}</h2><p className="muted">{item.status === "published" ? "Опубликовано" : "Черновик"} · {item.eventIds?.length || 0} мероприятий</p>{item.description && <p>{item.description}</p>}</div><div className="actions"><button type="button" className="icon-button" onClick={() => setCollectionForm(item)} aria-label={`Изменить: ${item.title}`} title="Изменить подборку"><Icon name="edit" size={18} /></button><button type="button" className="icon-button danger-button" onClick={async () => { await api(`/api/admin/collections/${item.id}`, "DELETE"); await refresh(); }} aria-label={`Удалить: ${item.title}`} title="Удалить подборку"><Icon name="trash" size={18} /></button></div></article>) : <p className="notice">Подборок пока нет. Создайте первую подборку.</p>}
              </section>
            ) : section === "submissions" ? (
              <section className="admin-content-list" aria-label="Заявки">
                <h2 className="title-section">Заявки на публикацию</h2>
                {submissions.length ? submissions.map((item) => <article className="admin-item" key={item.id}><div><h2 className="title-card">{item.title}</h2><p className="muted">{item.organizer || "Без организатора"} · {item.city || "Онлайн"} · {item.status === "pending" ? "На проверке" : item.status === "approved" ? "Одобрено" : "Отклонено"}</p><p>{item.description}</p><p className="muted">{item.topics.join(" · ")}</p>{item.contactEmail && <p className="muted">{item.contactEmail}</p>}</div><div className="actions">{item.status === "pending" && <><button className="primary" onClick={async () => { await api(`/api/admin/submissions/${item.id}`, "PATCH", { status: "approved" }); await refresh(); notify("Заявка одобрена, мероприятие опубликовано."); }}>Опубликовать</button><button onClick={async () => { await api(`/api/admin/submissions/${item.id}`, "PATCH", { status: "rejected" }); await refresh(); }}>Отклонить</button></>}<button className="danger-action" onClick={async () => { await api(`/api/admin/submissions/${item.id}`, "DELETE"); await refresh(); }}>Удалить</button></div></article>) : <p className="notice">Новых заявок пока нет.</p>}
              </section>
            ) : listedEvents.length ? (
              listedEvents.map((e) => (
                  <article className="admin-item admin-event-row" key={e.id}>
                    <span className="admin-event-mark" aria-hidden="true">{e.coverUrl ? <img src={e.coverUrl} alt="" /> : e.organizer.slice(0, 1)}</span>
                    <div>
                      <h2 className="title-card">{e.title}</h2>
                      <p className="muted">
                        {e.status === "published" ? "Опубликовано" : "Черновик"}{" "}
                        · {e.city} · {dateText(e.startsAt)} МСК
                      </p>
                      {e.channelRequested && <p>Анонс в Telegram</p>}
                      {e.contactEmail && (
                        <p className="muted">Почта для ответа: {e.contactEmail}</p>
                      )}
                    </div>
                    <div className="actions">
                      {e.status !== "published" && (
                          <button
                            onClick={async () => {
                              try {
                                await api(`/api/admin/events/${e.id}`, "PUT", {
                                  ...e,
                                  status: "published",
                                });
                                await refresh();
                                setSection("events");
                                notify("Мероприятие опубликовано.");
                              } catch (err) {
                                notify((err as Error).message, true);
                              }
                            }}
                          >
                            Опубликовать
                          </button>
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
                        onClick={() => setConfirmAction({ event: e })}
                        aria-label={`Удалить: ${e.title}`}
                        title="Удалить мероприятие"
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    </div>
                  </article>
                ))
            ) : (
                      <p className="notice">{section === "drafts" ? "Черновиков пока нет." : "Мероприятий пока нет. Добавьте первый анонс."}</p>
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
            Удалить мероприятие?
          </h2>
          <p>
            Мероприятие будет удалено без возможности восстановления.
          </p>
          <div className="actions confirm-actions">
            <button
              type="button"
              className="danger-action"
              onClick={() => void confirmActionRequest()}
            >
              Удалить
            </button>
            <button type="button" onClick={() => setConfirmAction(null)}>Отмена</button>
          </div>
        </dialog>
      )}
    </>
  );
}
