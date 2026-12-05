import { FormEvent, useEffect, useState } from "react";
import { api } from "./shared";
type Account = { name: string; login: string; role: "user" | "admin" };
export function ProfileButton() {
  return (
    <a
      className="profile-button"
      href="/profile"
      aria-label="Профиль"
      title="Профиль"
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
      </svg>
    </a>
  );
}
export function Profile() {
  const [account, setAccount] = useState<Account | null>(null),
    [loading, setLoading] = useState(true),
    [mode, setMode] = useState<"login" | "register" | "admin">("login"),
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
    setBusy(true);
    setMessage("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api(
        mode === "admin" ? "/api/login" : `/api/auth/${mode}`,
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
  return (
    <>
      <header>
        <a className="logo" href="/">
          флюкс.
        </a>
        <nav>
          <a href="/">Афиша</a>
        </nav>
        <ProfileButton />
      </header>
      <main className="admin-main">
        <h1 className="detail-title">Профиль</h1>
        <p role="status" aria-live="polite">
          {message}
        </p>
        {loading ? (
          <p>Загрузка…</p>
        ) : account ? (
          <section className="profile-panel">
            <p className="profile-name">{account.name}</p>
            <p className="muted">
              {account.role === "admin" ? "Администратор" : `@${account.login}`}
            </p>
            {account.role === "user" && (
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
            {account.role === "admin" && (
              <a className="primary" href="/admin">
                Управление событиями
              </a>
            )}
            <button
              className="profile-logout"
              onClick={async () => {
                try {
                  await api("/api/logout", "POST", {});
                  setAccount(null);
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
            <div className="profile-tabs" aria-label="Способ входа">
              {(
                [
                  ["login", "Вход"],
                  ["register", "Регистрация"],
                  ["admin", "Администратор"],
                ] as const
              ).map(([value, title]) => (
                <button
                  key={value}
                  aria-pressed={mode === value}
                  onClick={() => {
                    setMode(value);
                    setMessage("");
                  }}
                >
                  {title}
                </button>
              ))}
            </div>
            <form key={mode} className="form-stack" onSubmit={submit}>
              {mode === "register" && (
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
              {mode !== "admin" && (
                <label>
                  Логин
                  <input
                    name="login"
                    required
                    minLength={3}
                    maxLength={32}
                    pattern="[A-Za-z0-9_]{3,32}"
                    autoComplete="username"
                  />
                  <span className="muted">Латинские буквы, цифры и _</span>
                </label>
              )}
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
              <button className="primary" disabled={busy}>
                {mode === "register" ? "Создать профиль" : "Войти"}
              </button>
            </form>
          </section>
        )}
      </main>
    </>
  );
}
