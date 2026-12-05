import { FormEvent, useEffect, useState } from "react";
import { api, dateText, EventRecord, topics, types } from "./shared";
import { ProfileButton } from "./profile";
type Draft = Partial<EventRecord>;
const dateInput = (v?: string) =>
  v
    ? new Date(new Date(v).getTime() + 3 * 3600000).toISOString().slice(0, 16)
    : "";
export function Admin() {
  const [signed, setSigned] = useState(false),
    [events, setEvents] = useState<EventRecord[]>([]),
    [message, setMessage] = useState(""),
    [error, setError] = useState(false),
    [editing, setEditing] = useState<Draft | null>(null),
    [busy, setBusy] = useState(false),
    [cover, setCover] = useState("");
  const notify = (text: string, bad = false) => {
    setMessage(text);
    setError(bad);
  };
  async function refresh() {
    try {
      setEvents(await api<EventRecord[]>("/api/admin/events"));
      setSigned(true);
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 401) setSigned(false);
      else notify(err.message, true);
    }
  }
  useEffect(() => {
    void refresh();
    document.title = "Редакция — Флюкс";
  }, []);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      await api("/api/login", "POST", {
        password: new FormData(form).get("password"),
      });
      form.reset();
      await refresh();
      notify("Вы вошли в редакцию.");
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  function edit(event: Draft) {
    setEditing(event);
    setCover(event.coverUrl || "");
    notify("");
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      await api(
        `/api/admin/events${editing?.id ? "/" + editing.id : ""}`,
        editing?.id ? "PUT" : "POST",
        {
          ...data,
          startsAt: data.startsAt + ":00+03:00",
          endsAt: data.endsAt + ":00+03:00",
          coverUrl: cover,
        },
      );
      setEditing(null);
      await refresh();
      notify("Событие сохранено.");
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
      notify("Обложка загружена. Сохраните событие.");
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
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
      <header>
        <a className="logo" href="/">
          флюкс.
        </a>
        <span>Редакция</span>
        <a className="admin-link" href="/">
          Открыть афишу
        </a>
        <ProfileButton />
      </header>
      <main className="admin-main">
        <h1 className="detail-title">События</h1>
        <p role="status" aria-live="polite" className={error ? "error" : ""}>
          {message}
        </p>
        {!signed ? (
          <form className="login form-stack" onSubmit={login}>
            <label>
              Пароль редакции
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button className="primary" disabled={busy}>
              Войти
            </button>
          </form>
        ) : (
          <>
            <div className="admin-tools">
              <button className="primary" onClick={() => edit({})}>
                Добавить событие
              </button>
              <button
                onClick={async () => {
                  try {
                    await api("/api/admin/logout", "POST", {});
                    setSigned(false);
                    setEditing(null);
                  } catch (e) {
                    notify((e as Error).message, true);
                  }
                }}
              >
                Выйти
              </button>
            </div>
            {editing !== null ? (
              <form
                key={editing.id || "new"}
                className="editor"
                onSubmit={save}
              >
                <h2 className="full">
                  {editing.id ? "Редактировать событие" : "Новое событие"}
                </h2>
                {field("title", "Название", true)}
                {field("organizer", "Организатор")}
                <label>
                  Начало (МСК)
                  <input
                    type="datetime-local"
                    name="startsAt"
                    required
                    defaultValue={dateInput(editing.startsAt)}
                  />
                </label>
                <label>
                  Окончание (МСК)
                  <input
                    type="datetime-local"
                    name="endsAt"
                    required
                    defaultValue={dateInput(editing.endsAt)}
                  />
                </label>
                {field("city", "Город / Онлайн", true)}
                {select("format", "Формат", ["Офлайн", "Онлайн"])}
                {select("topic", "Направление", topics)}
                {select("type", "Тип", types)}
                <label className="full">
                  Адрес
                  <input
                    name="address"
                    maxLength={300}
                    defaultValue={editing.address}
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
                <label className="full">
                  Программа
                  <textarea
                    name="program"
                    maxLength={6000}
                    defaultValue={editing.program}
                  />
                </label>
                {select(
                  "cost",
                  "Стоимость",
                  ["unknown", "free", "paid"],
                  ["Уточняется", "Бесплатно", "Платно"],
                )}
                <label>
                  Цена, ₽
                  <input
                    name="price"
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={editing.price || 0}
                  />
                </label>
                <label className="full">
                  Ссылка организатора (https://)
                  <input
                    name="registrationUrl"
                    type="url"
                    maxLength={2000}
                    defaultValue={editing.registrationUrl}
                  />
                </label>
                <label className="full">
                  Обложка — PNG, JPEG или WebP до 5 МБ
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={busy}
                    onChange={(e) => upload(e.target.files?.[0])}
                  />
                </label>
                {cover && (
                  <div className="full">
                    <img
                      className="cover-preview"
                      src={cover}
                      alt="Обложка события"
                    />
                    <button type="button" onClick={() => setCover("")}>
                      Убрать обложку
                    </button>
                  </div>
                )}
                {select(
                  "status",
                  "Статус",
                  ["draft", "published"],
                  ["Черновик", "Опубликовано"],
                )}
                <div className="actions full">
                  <button className="primary" disabled={busy}>
                    Сохранить
                  </button>
                  <button type="button" onClick={() => setEditing(null)}>
                    Отмена
                  </button>
                </div>
              </form>
            ) : events.length ? (
              events
                .slice()
                .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
                .map((e) => (
                  <article className="admin-item" key={e.id}>
                    <div>
                      <h3>{e.title}</h3>
                      <p className="muted">
                        {e.status === "published" ? "Опубликовано" : "Черновик"}{" "}
                        · {e.city} · {dateText(e.startsAt)} МСК
                      </p>
                    </div>
                    <div className="actions">
                      <button onClick={() => edit(e)}>Изменить</button>
                      <button
                        onClick={async () => {
                          if (
                            !confirm(
                              "Удалить событие? Это действие нельзя отменить.",
                            )
                          )
                            return;
                          try {
                            await api(`/api/admin/events/${e.id}`, "DELETE");
                            await refresh();
                            notify("Событие удалено.");
                          } catch (e) {
                            notify((e as Error).message, true);
                          }
                        }}
                      >
                        Удалить
                      </button>
                    </div>
                  </article>
                ))
            ) : (
              <p className="notice">Событий пока нет. Добавьте первый анонс.</p>
            )}
          </>
        )}
      </main>
    </>
  );
}
