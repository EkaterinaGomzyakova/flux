import { FormEvent, useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { api } from "./shared";

type Mode = "login" | "register";
const authCovers = [
  "/event-placeholders/motion-gallery.png",
  "/event-placeholders/soft-exhibition.png",
  "/event-placeholders/studio-talk.png",
];

export function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function close() {
    if (!busy) onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api(`/api/auth/${mode}`, "POST", data);
      window.location.href = "/profile";
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="auth-dialog"
      aria-labelledby="auth-title"
      onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <button type="button" className="close" aria-label="Закрыть" onClick={close}>
        <Icon name="x" />
      </button>
      <div className="auth-visual" aria-hidden="true">
        {[0, 1, 2, 1].map((offset, column) => (
          <div className={`auth-strip auth-strip-${column % 2 ? "reverse" : "forward"}`} key={column}>
            {[0, 1, 2, 0].map((step) => (
              <img key={`${column}-${step}`} src={authCovers[(offset + step) % authCovers.length]} alt="" />
            ))}
          </div>
        ))}
        <div className="auth-visual-fade" />
      </div>
      <h2 id="auth-title">{mode === "login" ? "Войти или зарегистрироваться" : "Создать профиль"}</h2>
      <p className="auth-intro">Сохраняйте события и управляйте своими предложениями в одном месте.</p>
      <div className="profile-tabs" aria-label="Способ входа">
        <button type="button" aria-pressed={mode === "login"} onClick={() => { setMode("login"); setMessage(""); }}>Вход</button>
        <button type="button" aria-pressed={mode === "register"} onClick={() => { setMode("register"); setMessage(""); }}>Регистрация</button>
      </div>
      <form className="form-stack" onSubmit={submit}>
        {mode === "register" && (
          <label>Имя<input name="name" required maxLength={80} autoComplete="name" /></label>
        )}
        <label>Почта<input name="email" type="email" required autoComplete="email" autoCapitalize="none" spellCheck={false} /></label>
        <label>Пароль<input name="password" type="password" required minLength={mode === "register" ? 16 : undefined} autoComplete={mode === "register" ? "new-password" : "current-password"} />{mode === "register" && <span className="muted">От 16 символов</span>}</label>
        {message && <p className="auth-message" role="alert">{message}</p>}
        <button className="primary" disabled={busy}>{mode === "login" ? "Войти" : "Создать профиль"}</button>
      </form>
      <p className="auth-local-note">Для локального тестирования письмо не требуется — войдите по почте и паролю.</p>
    </dialog>
  );
}
