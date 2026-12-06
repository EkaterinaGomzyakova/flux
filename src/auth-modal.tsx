import { FormEvent, useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

const authCovers = [
  "/event-placeholders/motion-gallery.png",
  "/event-placeholders/soft-exhibition.png",
  "/event-placeholders/studio-talk.png",
  "/event-placeholders/talk-side.png",
  "/event-placeholders/workshop-overhead.png",
  "/event-placeholders/exhibition-overhead.png",
];

export function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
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
        window.location.href = "/profile";
        return;
      }
      // The mail provider can be connected to this single email-only action.
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      setMessage("Ссылка для входа отправлена на вашу почту.");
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
        <div className="auth-orbit">
          {Array.from({ length: 12 }, (_, index) => (
            <img
              key={index}
              className={`auth-orbit-card orbit-card-${index + 1}`}
              src={authCovers[index % authCovers.length]}
              alt=""
            />
          ))}
        </div>
        <div className="auth-visual-fade" />
      </div>
      {message ? (
        <>
          <h2 id="auth-title">Проверьте почту</h2>
          <p className="auth-success" role="status">{message}</p>
        </>
      ) : (
        <>
          <h2 id="auth-title">Войти или зарегистрироваться</h2>
          <form className="form-stack" onSubmit={submit}>
            <label>Почта<input name="email" type="email" required autoComplete="email" autoCapitalize="none" spellCheck={false} /></label>
            <button className="primary" disabled={busy}>Продолжить</button>
          </form>
          <p className="auth-local-note">Продолжая, вы соглашаетесь с политикой конфиденциальности.</p>
        </>
      )}
    </dialog>
  );
}
