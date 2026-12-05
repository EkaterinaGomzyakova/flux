type View = "list" | "calendar";
export function Header({
  view,
  onNavigate,
}: {
  view?: View;
  onNavigate?: (view: View) => void;
}) {
  return (
    <header>
      <a className="logo" href="/">
        флюкс<span>.</span>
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
      </nav>
      <a
        className="profile-button"
        href="/profile"
        aria-label="Профиль"
        title="Профиль"
        aria-current={location.pathname === "/profile" ? "page" : undefined}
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
    </header>
  );
}
