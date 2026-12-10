import { Header } from "./header";
import { Admin } from "./admin";
import { FormEvent, useEffect, useState } from "react";
import { api, EventRecord, topicIcons, topics } from "./shared";
import { Icon } from "./icons";
type Account = { id?: string; name: string; email: string; role: "user" | "admin"; city?: string; interests?: string[]; avatarUrl?: string };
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
    [bookmarkedEvents, setBookmarkedEvents] = useState<EventRecord[]>([]),
    [createdEvents, setCreatedEvents] = useState<EventRecord[]>([]),
    [collection, setCollection] = useState<"saved" | "created">("saved"),
    [cityOpen, setCityOpen] = useState(() => new URLSearchParams(location.search).get("edit") === "city"),
    [interestsOpen, setInterestsOpen] = useState(() => new URLSearchParams(location.search).get("edit") === "interests");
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
        if (active) {
          setBookmarkedEvents(events.filter((event) => ids.has(event.id)));
          setCreatedEvents(events.filter((event) => (event as EventRecord & { createdBy?: string }).createdBy === account.id || event.organizer === account.name));
        }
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
  async function uploadAvatar(file: File) {
    if (!file || busy) return;
    setBusy(true);
    try {
      const result = await fetch("/api/profile/avatar", { method: "POST", body: file });
      const value = await result.json();
      if (!result.ok) throw new Error(value.error || "Не удалось загрузить фото");
      setAccount((current) => current ? { ...current, avatarUrl: value.url } : current);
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
            <div className="profile-hero">
              <label className="profile-avatar" title="Добавить фото">
                {account.avatarUrl ? <img src={account.avatarUrl} alt="" /> : <Icon name="user" size={34} />}
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => event.target.files?.[0] && uploadAvatar(event.target.files[0])} />
              </label>
              <div><h2 className="profile-name title-section">{account.name}</h2><p className="muted">{account.email}</p></div>
            </div>
            {account.id && (
              <>
              {!settings && !account.city && !account.interests?.length && (
                <p className="notice profile-onboarding">
                  Укажите город и интересы по желанию — так рекомендации будут точнее.
                </p>
              )}
              {settings ? <form className="form-stack" onSubmit={save}>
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
              </form> : <>
              <div className="profile-preference-actions">
                <button type="button" className="profile-preference" onClick={() => setCityOpen(true)}>
                  <span>Город</span><strong>{account.city || "Указать город"}</strong>
                </button>
                <button type="button" className="profile-preference" onClick={() => setInterestsOpen(true)}>
                  <span>Интересы</span><strong>{account.interests?.length ? `${account.interests.length} выбрано` : "Выбрать интересы"}</strong>
                </button>
              </div>
              </>}
              {!settings && <section className="profile-bookmarks" aria-labelledby="bookmarks-title">
                <div className="profile-collection-tabs" role="tablist">
                  <button type="button" role="tab" aria-selected={collection === "saved"} onClick={() => setCollection("saved")}>Сохранённые</button>
                  <button type="button" role="tab" aria-selected={collection === "created"} onClick={() => setCollection("created")}>Созданные</button>
                </div>
                {collection === "saved" && bookmarkedEvents.length ? (
                  <div className="profile-bookmark-list">
                    {bookmarkedEvents.map((event) => (
                      <a className="profile-bookmark" href={`/#event=${encodeURIComponent(event.id)}`} key={event.id}>
                        <strong>{event.title}</strong>
                        <span className="muted">{event.city} · {event.topic}</span>
                      </a>
                    ))}
                  </div>
                ) : collection === "created" && createdEvents.length ? (
                  <div className="profile-bookmark-list">{createdEvents.map((event) => <a className="profile-bookmark" href={`/#event=${encodeURIComponent(event.id)}`} key={event.id}><strong>{event.title}</strong><span className="muted">{event.city} · {event.topic}</span></a>)}</div>
                ) : <p className="profile-empty">{collection === "saved" ? <>Сохраняйте понравившиеся мероприятия, чтобы быстро вернуться к ним.<br /><a href="/">Перейти к мероприятиям →</a></> : <>Создайте своё мероприятие — оно появится здесь.<br /><a href="/suggest">Предложить мероприятие →</a></>}</p>}
              </section>
              }
              {cityOpen && <dialog open className="profile-dialog"><button type="button" className="close" onClick={() => setCityOpen(false)}><Icon name="x" size={20} /></button><h2 className="title-section">Ваш город</h2><form className="form-stack" onSubmit={async (event) => { await save(event); setCityOpen(false); }}><input type="hidden" name="name" value={account.name} /><input name="city" defaultValue={account.city || ""} placeholder="Например, Москва" autoFocus />{(account.interests || []).map((interest) => <input type="hidden" name="interests" value={interest} key={interest} />)}<button disabled={busy}>Сохранить</button></form></dialog>}
              {interestsOpen && <dialog open className="profile-dialog"><button type="button" className="close" onClick={() => setInterestsOpen(false)}><Icon name="x" size={20} /></button><h2 className="title-section">Ваши интересы</h2><form className="form-stack" onSubmit={async (event) => { await save(event); setInterestsOpen(false); }}><input type="hidden" name="name" value={account.name} /><input type="hidden" name="city" value={account.city || ""} /><div className="interest-options">{topics.map((topic, index) => <label className="interest-chip" key={topic}><input type="checkbox" name="interests" value={topic} defaultChecked={account.interests?.includes(topic)} /><span className="interest-chip-content"><Icon name={topicIcons[index]} size={16} />{topic}</span></label>)}</div><button disabled={busy}>Сохранить</button></form></dialog>}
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
