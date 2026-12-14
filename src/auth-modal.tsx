import { FormEvent, useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

const photo = (name: string) => ({ backgroundImage: `url(/event-placeholders/${name}.png)` });
const scene = (column: number, row: number) => ({
  ...photo("design-scenes"),
  backgroundSize: "200% 400%",
  backgroundPosition: `${column * 100}% ${row * 100 / 3}%`,
});
const authCovers = [
  photo("motion-gallery"), scene(0, 0), photo("soft-exhibition"), scene(1, 1),
  photo("studio-talk"), scene(0, 2), scene(1, 0), photo("workshop-overhead"),
  scene(1, 2), photo("talk-side"), scene(0, 3), photo("exhibition-overhead"),
  scene(0, 1), scene(1, 3),
];

export function AuthModal({ open, onClose, onSuccess }: { open: boolean; onClose: () => void; onSuccess: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setMessage("");
      dialog.showModal();
    }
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
    try {
      const data = Object.fromEntries(new FormData(event.currentTarget));
      if (window.location.hostname === "localhost") {
        const response = await fetch("/api/auth/local", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: data.email }),
        });
        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          throw new Error(error.error || "Не удалось войти");
        }
        onSuccess();
        return;
      }
      throw new Error("Вход по ссылке пока недоступен.");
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
      <div className="auth-visual">
        <div className="auth-orbit" aria-hidden="true">
          {authCovers.map((cover, index) => (
            <span
              key={index}
              className="auth-orbit-card"
              style={{ ...cover, transform: `translate(-50%, -50%) rotateY(${index / authCovers.length}turn) translateZ(38cqw) rotateY(90deg)` }}
            />
          ))}
        </div>
      </div>
      <h2 id="auth-title">Войти или зарегистрироваться</h2>
      <form className="form-stack" onSubmit={submit}>
        <label>Почта<input name="email" type="email" required autoComplete="email" autoCapitalize="none" spellCheck={false} /></label>
        {message && <p className="error" role="alert">{message}</p>}
        <button className="primary" disabled={busy}>Продолжить</button>
      </form>
      <p className="auth-policy"><a href="/privacy" target="_blank" rel="noopener noreferrer">Политика в отношении обработки персональных данных</a></p>
    </dialog>
  );
}
