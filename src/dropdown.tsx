import { useId, useLayoutEffect, useRef, useState } from "react";

type Props = {
  label: string;
  values: string[];
  labels?: string[];
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  limit?: number;
};

export function Dropdown({ label, values, labels = values, name, value, defaultValue, onChange, limit }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [local, setLocal] = useState(defaultValue ?? values[0]);
  const current = value ?? local;
  const selected = limit && current ? current.split(",") : [current];
  const [active, setActive] = useState(-1);
  const open = active >= 0;
  const summary = selected.length > 1 ? `Выбрано: ${selected.length}` : labels[values.indexOf(current)] ?? current;
  const disabled = (v: string) => Boolean(limit && v && !selected.includes(v) && selected.length >= limit);

  function choose(index: number) {
    const v = values[index];
    if (disabled(v)) return;
    const next = limit && v
      ? values.filter(item => item && (item === v ? !selected.includes(item) : selected.includes(item))).join(",")
      : v;
    setLocal(next);
    onChange?.(next);
    setActive(limit && v ? index : -1);
  }

  useLayoutEffect(() => {
    if (!open) return;
    function position() {
      if (!trigger.current || !list.current) return;
      const rect = trigger.current.getBoundingClientRect();
      const menu = list.current;
      const below = window.innerHeight - rect.bottom;
      const above = below < 270 && rect.top > below;
      menu.style.bottom = above ? "calc(100% + 4px)" : "auto";
      menu.style.top = above ? "auto" : "calc(100% + 4px)";
      menu.style.maxHeight = Math.min(336, (above ? rect.top : below) - 16) + "px";
      menu.style.left = Math.min(0, document.documentElement.clientWidth - rect.left - menu.offsetWidth - 12) + "px";
    }
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [open]);

  useLayoutEffect(() => {
    const menu = list.current;
    const option = menu?.children[active];
    if (!menu || !(option instanceof HTMLElement)) return;
    const bottom = option.offsetTop + option.offsetHeight;
    if (option.offsetTop < menu.scrollTop) menu.scrollTop = option.offsetTop;
    else if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight;
  }, [active]);

  return <div className="dropdown">
    <label htmlFor={id}>{label}</label>
    {name && <input type="hidden" name={name} value={current} />}
    <div className="dropdown-anchor">
      <button id={id} ref={trigger} type="button" role="combobox" aria-expanded={open}
        aria-controls={open ? id + "-list" : undefined}
        aria-activedescendant={open ? id + "-" + active : undefined}
        onBlur={() => setActive(-1)}
        onClick={e => {
          e.currentTarget.focus();
          setActive(open ? -1 : Math.max(0, values.indexOf(selected[0])));
        }}
        onKeyDown={e => {
          if (e.key === "Escape") setActive(-1);
          else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive(open ? (active + step + values.length) % values.length : Math.max(0, values.indexOf(selected[0])));
          } else if (open && ["Enter", " "].includes(e.key)) {
            e.preventDefault();
            choose(active);
          } else if (open && ["Home", "End"].includes(e.key)) {
            e.preventDefault();
            setActive(e.key === "Home" ? 0 : values.length - 1);
          }
        }}>{summary}</button>
      {open && <div className="dropdown-options" ref={list} id={id + "-list"} role="listbox"
        aria-label={label} aria-multiselectable={limit ? true : undefined}
        onMouseDown={e => e.preventDefault()}>
        {values.map((v, index) => <div role="option" key={v} id={id + "-" + index}
          aria-selected={selected.includes(v)} aria-disabled={disabled(v)}
          className={active === index ? "is-active" : ""}
          onClick={() => choose(index)}>{labels[index]}</div>)}
      </div>}
    </div>
  </div>;
}
