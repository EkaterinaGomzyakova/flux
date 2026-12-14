import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

const categories = ["Мероприятия", "Организаторы", "Подборки", "Направления"] as const;
type Category = typeof categories[number];
type Result = { group: Category; title: string; href: string; note?: string };

export function SiteSearch() {
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Result[]>([]);
  const [category, setCategory] = useState<Category | "Все">("Все");
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState("");
  const visible = open && !!query.trim();
  const groups = categories.map(name => ({ name, hits: items.filter(item => item.group === name) }));
  const results = groups.flatMap(group => category === "Все" || category === group.name ? group.hits : []);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.code === "KeyK") {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => {
    setItems([]);
    setCategory("Все");
    setActive(-1);
    if (!visible) return;
    setStatus("Ищем…");
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch("/api/search?q=" + encodeURIComponent(query.trim()), { signal: controller.signal });
        if (!response.ok) throw new Error();
        const items: Result[] = await response.json();
        if (controller.signal.aborted) return;
        setItems(items);
        setStatus(items.length ? "" : "Ничего не найдено");
      } catch {
        if (!controller.signal.aborted) setStatus("Поиск временно недоступен");
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, visible]);

  return <div className="site-search" role="search"
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); input.current?.focus(); setOpen(false); } }}>
    <Icon name="search" size={18} />
    <input type="search" ref={input} placeholder="Искать" aria-label="Поиск по сайту" maxLength={120}
      autoComplete="off" value={query} role="combobox" aria-expanded={visible} aria-controls="site-results"
      aria-activedescendant={active >= 0 ? "hit-" + active : undefined}
      onChange={e => { setQuery(e.target.value); setOpen(true); }}
      onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
      onKeyDown={e => {
        if (!results.length) return;
        if (e.key === "Enter") {
          setOpen(false);
          location.assign(results[Math.max(active, 0)].href);
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const next = e.key === "ArrowDown" ? (active + 1) % results.length : active <= 0 ? results.length - 1 : active - 1;
          setActive(next);
          document.getElementById("hit-" + next)?.scrollIntoView({ block: "nearest" });
        }
      }} />
    {visible && <div className="site-results">
      {!!items.length && <div className="search-categories" role="group" aria-label="Категории поиска">
        {[{ name: "Все" as const, hits: items }, ...groups].map(({ name, hits }) => (
          <button key={name} type="button" aria-pressed={category === name} disabled={!hits.length}
            onMouseDown={e => e.preventDefault()}
            onClick={e => {
              e.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest" });
              setCategory(name);
              setActive(-1);
              input.current?.focus({ preventScroll: true });
            }}>
            {name} <span>{hits.length}</span>
          </button>
        ))}
      </div>}
      {status && <p role="status">{status}</p>}
      <div key={category} id="site-results" role="listbox" aria-label="Результаты поиска">
        {results.map(({ group, title, href, note }, index) => <div key={href}>
          {category === "Все" && group !== results[index - 1]?.group && <small>{group}</small>}
          <a href={href} role="option" id={"hit-" + index} aria-selected={index === active}
            onClick={() => setOpen(false)}>{title}{note && <span>{note}</span>}</a>
        </div>)}
      </div>
    </div>}
  </div>;
}
