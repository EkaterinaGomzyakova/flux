import { Icon } from "./icons";
import { FluxLogo } from "./flux-logo";
import { useEffect, useRef, useState } from "react";
import { AuthModal } from "./auth-modal";
import { SiteSearch } from "./site-search";
import { api } from "./shared";

type Account = { name: string; email: string; role: "user" | "admin" };
export function Header() {
  const [loginTarget, setLoginTarget] = useState<"/profile" | "/suggest" | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    api<Account | null>("/api/profile")
      .then((profile) => {
        setAccount(profile);
        if (profile) setLoginTarget(null);
      })
      .catch(() => setAccount(null));
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      menuRef.current?.querySelector("a")?.focus();
      setMenuOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);
  const navigation = <>
        <a href="/events" aria-current={location.pathname === "/events" ? "page" : undefined}>Афиша</a>
        <a
          href="/organizers"
          aria-current={
            location.pathname === "/organizers" ? "page" : undefined
          }
        >
          Организаторы
        </a>
        <a href="/collections" aria-current={location.pathname === "/collections" ? "page" : undefined}>Подборки</a>
        <a className="suggest-event-link" href="/suggest" onClick={event => {
          if (account !== null || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          setLoginTarget("/suggest");
        }}>
          Предложить мероприятие
        </a>
  </>;
  return (
    <>
    <header>
      <div className="brand-mark">
        <a className="logo" href="/">
          <FluxLogo />
        </a>
        {account?.role === "admin" && <span className="admin-badge">админ</span>}
      </div>
      <SiteSearch />
      <nav className="desktop-nav" aria-label="Основная навигация">{navigation}</nav>
      <div className="profile-menu-wrap" ref={menuRef}>
        <a
          className="profile-button"
          href="/profile"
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
            <nav className="mobile-nav" aria-label="Разделы сайта" onClick={() => setMenuOpen(false)}>{navigation}</nav>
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
                  setLoginTarget("/profile");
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
    <AuthModal open={!!loginTarget} onSuccess={() => location.assign(loginTarget || "/profile")} onClose={() => setLoginTarget(null)} />
    </>
  );
}
