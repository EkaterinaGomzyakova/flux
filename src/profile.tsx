import { Header } from "./header";
import { Admin } from "./admin";
import { FormEvent, useEffect, useState } from "react";
import { api, EventRecord, topicIcons, topics } from "./shared";
import { Icon } from "./icons";
type Account = { id?: string; name: string; email: string; role: "user" | "admin"; city?: string; interests?: string[] };
export function Profile() {
  const settings = location.pathname === "/settings";
  const [account, setAccount] = useState<Account | null>(null),
    [loading, setLoading] = useState(true),
    [mode, setMode] = useState<"login" | "register">(
      new URLSearchParams(window.location.search).has("register")
        ? "register"
        : "login",
    ),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [bookmarkedEvents, setBookmarkedEvents] = useState<EventRecord[]>([]);
  useEffect(() => {
    document.title = "Профиль — Флюкс";
    api<Account | null>("/api/profile")
      .then(setAccount)
      .catch((e) => setMessage(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (!account) return;
    let active = true;
    const saved = JSON.parse(localStorage.getItem("flux-bookmarks") || "[]");
    const ids = new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : []);
    api<EventRecord[]>("/api/events")
      .then((events) => {
        if (active) setBookmarkedEvents(events.filter((event) => ids.has(event.id)));
      })
      .catch(() => {
        if (active) setBookmarkedEvents([]);
      });
    return () => { active = false; };
  }, [account]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api(
        location.hostname === "localhost" ? "/api/auth/local" : "/api/auth/" + mode,
        "POST",
        data,
      );
      setAccount(await api<Account>("/api/profile"));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const form = new FormData(e.currentTarget);
      setAccount(
        await api<Account>("/api/profile", "PUT", {
          name: form.get("name"),
          city: settings ? (account?.city || "") : form.get("city"),
          interests: settings ? (account?.interests || []) : form.getAll("interests"),
        }),
      );
      setMessage("Сохранено.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (account?.role === "admin" && location.pathname === "/admin")
    return (
      <Admin authorized />
    );
  return (
    <>
      <Header />
      <main className="admin-main">
        <h1 className="title-page">{account ? (settings ? "Настройки" : "Профиль") : "Вход"}</h1>
        <p role="status" aria-live="polite">
          {message}
        </p>
        {loading ? (
          <p>Загрузка…</p>
        ) : account ? (
          <section className="profile-panel">
            <h2 className="profile-name title-section">{account.name}</h2>
            <p className="muted">{account.email}</p>
            {account.id && (
              <>
              {!settings && !account.city && !account.interests?.length && (
                <p className="notice profile-onboarding">
                  Укажите город и интересы по желанию — так рекомендации будут точнее.
                </p>
              )}
              <form className="form-stack" onSubmit={save}>
                {settings ? <label>
                  Имя
                  <input
                    name="name"
                    defaultValue={account.name}
                    required
                    maxLength={80}
                    autoComplete="name"
                  />
                </label> : <input type="hidden" name="name" value={account.name} />}
                {!settings && <label>
                  Город
                  <input
                    name="city"
                    defaultValue={account.city || ""}
                    maxLength={120}
                    autoComplete="address-level2"
                    placeholder="Например, Москва"
                  />
                </label>}
                {!settings && <fieldset className="profile-interests">
                  <legend>Интересы</legend>
                  <p className="muted">Выберите темы, чтобы рекомендации были точнее.</p>
                  <div className="interest-options">
                    {topics.map((topic, index) => (
                      <label className="interest-chip" key={topic}>
                        <input
                          type="checkbox"
                          name="interests"
                          value={topic}
                          defaultChecked={account.interests?.includes(topic)}
                        />
                        <span className="interest-chip-content">
                          <Icon name={topicIcons[index]} size={16} />
                          {topic}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>}
                <button disabled={busy}>Сохранить</button>
              </form>
              <section className="profile-bookmarks" aria-labelledby="bookmarks-title">
                <h2 id="bookmarks-title" className="title-section">Сохранённые мероприятия</h2>
                {bookmarkedEvents.length ? (
                  <div className="profile-bookmark-list">
                    {bookmarkedEvents.map((event) => (
                      <a className="profile-bookmark" href={`/#event=${encodeURIComponent(event.id)}`} key={event.id}>
                        <strong>{event.title}</strong>
                        <span className="muted">{event.city} · {event.topic}</span>
                      </a>
                    ))}
                  </div>
                ) : <p className="muted">Вы ещё не добавили мероприятия в закладки.</p>}
              </section>
              </>
            )}
            <button
              className="profile-logout"
              onClick={async () => {
                try {
                  await api("/api/logout", "POST", {});
                  window.location.href = "/";
                } catch (e) {
                  setMessage((e as Error).message);
                }
              }}
            >
              Выйти
            </button>
          </section>
        ) : (
          <section className="profile-panel">
            {location.hostname !== "localhost" && <div className="profile-tabs" aria-label="Способ входа">
              {(
                [
                  ["login", "Вход"],
                  ["register", "Регистрация"],
                ] as const
              ).map(([value, title]) => (
                <button
                  key={value}
                  disabled={busy}
                  aria-pressed={mode === value}
                  onClick={() => {
                    setMode(value);
                    setMessage("");
                  }}
                >
                  {title}
                </button>
              ))}
            </div>}
            <form key={mode} className="form-stack" onSubmit={submit}>
              {location.hostname !== "localhost" && mode === "register" && (
                <label>
                  Имя
                  <input
                    name="name"
                    required
                    maxLength={80}
                    autoComplete="name"
                  />
                </label>
              )}
              <label>
                Почта
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  inputMode="email"
                />
              </label>
              {location.hostname !== "localhost" && (
                <label>
                  Пароль
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={mode === "register" ? 16 : undefined}
                    maxLength={128}
                    autoComplete={
                      mode === "register" ? "new-password" : "current-password"
                    }
                  />
                  {mode === "register" && (
                    <span className="muted">От 16 символов</span>
                  )}
                </label>
              )}
              <button className="primary" disabled={busy}>
                Войти
              </button>
            </form>
          </section>
        )}
      </main>
    </>
  );
}
