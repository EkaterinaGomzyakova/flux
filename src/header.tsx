type View = "list" | "calendar";
import { Icon } from "./icons";
import { FluxLogo } from "./flux-logo";
import { useEffect, useRef, useState } from "react";
import { AuthModal } from "./auth-modal";
import { api } from "./shared";

type Account = { name: string; email: string; role: "user" | "admin" };
export function Header({
  view,
  onNavigate,
}: {
  view?: View;
  onNavigate?: (view: View) => void;
}) {
  const [authOpen, setAuthOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    api<Account | null>("/api/profile")
      .then((profile) => {
        setAccount(profile);
        if (profile) setAuthOpen(false);
      })
      .catch(() => setAccount(null));
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => event.key === "Escape" && setMenuOpen(false);
    document.addEventListener("click", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);
  return (
    <>
    <header>
      <div className="brand-mark">
        <a className="logo" href="/">
          <FluxLogo />
        </a>
        {account?.role === "admin" && <span className="admin-badge">админ</span>}
      </div>
      <nav aria-label="Основная навигация">
        {(
          [
            ["list", "Афиша", "/events"],
            ["calendar", "Календарь", "/events?view=calendar"],
          ] as const
        ).map(([value, label, href]) => (
          <a
            key={value}
            href={href}
            aria-current={location.pathname === "/events" && view === value ? "page" : undefined}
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
        <a href="/collections" aria-current={location.pathname === "/collections" ? "page" : undefined}>Подборки</a>
        <a className="suggest-event-link" href="/suggest">
          Предложить мероприятие
        </a>
      </nav>
      <div className="profile-menu-wrap" ref={menuRef}>
        <a
          className="profile-button"
          href={account ? "/profile" : "/profile"}
          aria-label={account ? "Меню профиля" : "Войти"}
          title={account ? "Меню профиля" : "Войти"}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-current={location.pathname === "/profile" ? "page" : undefined}
          onClick={(event) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            setMenuOpen((open) => !open);
          }}
        >
          <Icon name="user" size={22} />
        </a>
        {menuOpen && (
          <div className="profile-menu" role="menu">
            {account && <div className="profile-menu-user">
              <strong>{account.name}</strong>
              <span>{account.email}</span>
            </div>}
            <a
              href="/profile"
              role="menuitem"
              onClick={(event) => {
                if (!account) {
                  event.preventDefault();
                  setMenuOpen(false);
                  setAuthOpen(true);
                } else {
                  setMenuOpen(false);
                }
              }}
            >Профиль</a>
            {account && <a href="/settings" role="menuitem" onClick={() => setMenuOpen(false)}>Настройки</a>}
            {account?.role === "admin" && (
              <a href="/admin" role="menuitem" onClick={() => setMenuOpen(false)}>Админка</a>
            )}
            {account && (
              <button
                type="button"
                className="profile-menu-logout"
                role="menuitem"
                onClick={async () => {
                  await api("/api/logout", "POST", {});
                  window.location.href = "/";
                }}
              >
                <Icon name="log-out" size={18} />
                Выйти
              </button>
            )}
          </div>
        )}
      </div>
    </header>
    <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  );
}
