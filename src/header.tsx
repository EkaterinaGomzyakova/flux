type View = "list" | "calendar";
import { Icon } from "./icons";
import { FluxLogo } from "./flux-logo";
import { useState } from "react";
import { AuthModal } from "./auth-modal";
export function Header({
  view,
  onNavigate,
}: {
  view?: View;
  onNavigate?: (view: View) => void;
}) {
  const [authOpen, setAuthOpen] = useState(false);
  return (
    <>
    <header>
      <a className="logo" href="/">
        <FluxLogo />
      </a>
      <nav aria-label="Основная навигация">
        {(
          [
            ["list", "Афиша", "/"],
            ["calendar", "Календарь", "/?view=calendar"],
          ] as const
        ).map(([value, label, href]) => (
          <a
            key={value}
            href={href}
            aria-current={view === value ? "page" : undefined}
            onClick={
              onNavigate
                ? (e) => {
                    if (
                      e.button === 0 &&
                      !e.metaKey &&
                      !e.ctrlKey &&
                      !e.shiftKey &&
                      !e.altKey
                    ) {
                      e.preventDefault();
                      onNavigate(value);
                    }
                  }
                : undefined
            }
          >
            {label}
          </a>
        ))}
        <a
          href="/organizers"
          aria-current={
            location.pathname === "/organizers" ? "page" : undefined
          }
        >
          Организаторы
        </a>
        <a className="suggest-event-link" href="/suggest">
          Предложить мероприятие
        </a>
      </nav>
      <a
        className="profile-button"
        href="/profile"
        aria-label="Профиль"
        title="Профиль"
        aria-current={location.pathname === "/profile" ? "page" : undefined}
        onClick={(event) => {
          if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
            event.preventDefault();
            setAuthOpen(true);
          }
        }}
      >
        <Icon name="user" size={22} />
      </a>
    </header>
    <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  );
}
