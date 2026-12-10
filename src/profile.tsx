import { Header } from "./header";
import { Admin } from "./admin";
import { FormEvent, useEffect, useState } from "react";
import { api } from "./shared";
type Account = { name: string; email: string; role: "user" | "admin" };
export function Profile() {
  const [account, setAccount] = useState<Account | null>(null),
    [loading, setLoading] = useState(true),
    [mode, setMode] = useState<"login" | "register">(
      new URLSearchParams(window.location.search).has("register")
        ? "register"
        : "login",
    ),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    document.title = "Профиль — Флюкс";
    api<Account | null>("/api/profile")
      .then(setAccount)
      .catch((e) => setMessage(e.message))
      .finally(() => setLoading(false));
  }, []);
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
      setAccount(
        await api<Account>("/api/profile", "PUT", {
          name: new FormData(e.currentTarget).get("name"),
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
      <Admin
        authorized
        onLogout={() => {
          setAccount(null);
          setMode("login");
          setMessage("");
        }}
      />
    );
  return (
    <>
      <Header />
      <main className="admin-main">
        <h1 className="title-page">{account ? "Профиль" : "Вход"}</h1>
        <p role="status" aria-live="polite">
          {message}
        </p>
        {loading ? (
          <p>Загрузка…</p>
        ) : account ? (
          <section className="profile-panel">
            <h2 className="profile-name title-section">{account.name}</h2>
            <p className="muted">{account.email}</p>
            {account.role === "admin" ? (
              <p className="notice">
                У вас есть доступ к админке.{" "}
                <a href="/admin">Перейти к мероприятиям и организаторам</a>
              </p>
            ) : (
              <form className="form-stack" onSubmit={save}>
                <label>
                  Имя
                  <input
                    name="name"
                    defaultValue={account.name}
                    required
                    maxLength={80}
                    autoComplete="name"
                  />
                </label>
                <button disabled={busy}>Сохранить</button>
              </form>
            )}
            <button
              className="profile-logout"
              onClick={async () => {
                try {
                  await api("/api/logout", "POST", {});
                  setAccount(null);
                  setMode("login");
                  setMessage("");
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
              {location.hostname === "localhost" && (
                <p className="muted">Для локального входа используйте mail2kat@yandex.ru.</p>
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
