const paths = {
  "grid": "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  "shapes": "M3 3h10v10H3zM13 9a6 6 0 1 1-4 4",
  "tag": "M3 3h9l10 10-9 9L3 12z M8 8h.1",
  "type": "M4 7V4h16v3M12 4v16M8 20h8",
  "cube": "M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10",
  "hierarchy": "M9 3h6v5H9zM12 8v4M5 16v-4h14v4M2 16h6v5H2zM16 16h6v5h-6z",
  "book": "M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15",
  "building": "M3 21h18M5 21V4l10-2v19M15 10h4v11M9 8h2M9 12h2M9 16h2",
  "ruler": "M2 16 16 2l6 6L8 22zM6 12l2 2M10 8l2 2M14 4l2 2",
  "gamepad": "M8 6h8q4 0 5 6l1 5q0 5-6-1H8q-6 6-6 1l1-5q1-6 5-6zM6 11h4M8 9v4M15 12h.1M18 10h.1"
} as const;
type IconName =
  | keyof typeof paths
  | "user"
  | "replace"
  | "plus"
  | "log-out"
  | "x"
  | "arrow-up-right"
  | "bookmark"
  | "edit"
  | "trash"
  | "calendar"
  | "telegram"
  | "search"
  | "palette"
  | "layers"
  | "briefcase"
  | "users"
  | "spark";

export function Icon({
  name,
  size = 18,
  strokeWidth = 1.75,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (name in paths) return <svg {...common}><path d={paths[name as keyof typeof paths]} /></svg>;
  if (name === "user")
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
      </svg>
    );
  if (name === "replace")
    return (
      <svg {...common}>
        <path d="m16 3 4 4-4 4M20 7H8a4 4 0 0 0-4 4m4 10-4-4 4-4m-4 4h12a4 4 0 0 0 4-4" />
      </svg>
    );
  if (name === "plus")
    return (
      <svg {...common}>
        <path d="M12 5v14M5 12h14" />
      </svg>
    );
  if (name === "log-out")
    return (
      <svg {...common}>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <path d="m16 17 5-5-5-5M21 12H9" />
      </svg>
    );
  if (name === "x")
    return (
      <svg {...common}>
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    );
  if (name === "bookmark")
    return (
      <svg {...common}>
        <path d="M6 3h12v18l-6-4-6 4V3Z" />
      </svg>
    );
  if (name === "edit")
    return (
      <svg {...common}>
        <path d="m4 16.5-.8 3.3 3.3-.8L18.7 6.8a2.1 2.1 0 0 0-3-3L4 16.5Z" />
        <path d="m14.5 5.5 4 4" />
      </svg>
    );
  if (name === "trash")
    return (
      <svg {...common}>
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3" />
      </svg>
    );
  if (name === "calendar")
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="16" rx="1" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </svg>
    );
  if (name === "telegram")
    return (
      <svg {...common} viewBox="0 0 32 32" stroke="none">
        <path
          d="M19.4807 12.3884C20.2167 11.6524 20.9473 9.93503 17.8807 12.0204C15.0159 13.9919 12.1318 15.9351 9.22867 17.8497C8.78659 18.0496 8.30866 18.1581 7.8236 18.1686C7.33854 18.1792 6.85635 18.0915 6.406 17.911C4.566 17.359 2.418 16.623 2.418 16.623C2.418 16.623 0.951333 15.7017 3.462 14.7204C3.462 14.7204 14.0767 10.3644 17.758 8.8297C19.1687 8.21637 23.954 6.2537 23.954 6.2537C23.954 6.2537 26.1633 5.3937 25.9793 7.48037C25.918 8.33903 25.4273 11.347 24.9367 14.5977C24.1993 19.199 23.402 24.231 23.402 24.231C23.402 24.231 23.2793 25.6417 22.2367 25.887C21.1205 25.8681 20.0421 25.4799 19.17 24.783C18.9247 24.599 14.5687 21.8377 12.9727 20.4884C12.8103 20.3784 12.6784 20.2291 12.5892 20.0545C12.5001 19.8798 12.4565 19.6855 12.4626 19.4895C12.4688 19.2935 12.5244 19.1022 12.6243 18.9335C12.7242 18.7647 12.8651 18.624 13.034 18.5244C15.223 16.5216 17.3723 14.4759 19.4807 12.3884Z"
          fill="currentColor"
        />
      </svg>
    );
  if (name === "search")
    return (
      <svg {...common}>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </svg>
    );
  if (name === "palette")
    return (
      <svg {...common}>
        <path d="M12 3a9 9 0 0 0 0 18h1.5a2 2 0 0 0 0-4H12a2 2 0 0 1 0-4h3a6 6 0 0 0 0-10H12Z" />
        <circle cx="7.5" cy="10" r=".75" fill="currentColor" stroke="none" />
        <circle cx="10" cy="7" r=".75" fill="currentColor" stroke="none" />
        <circle cx="14" cy="7" r=".75" fill="currentColor" stroke="none" />
      </svg>
    );
  if (name === "layers")
    return (
      <svg {...common}>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
      </svg>
    );
  if (name === "briefcase")
    return (
      <svg {...common}>
        <rect x="3" y="7" width="18" height="13" rx="1" />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" />
      </svg>
    );
  if (name === "users")
    return (
      <svg {...common}>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.5a3 3 0 0 1 0 5.8M18 20v-1a5 5 0 0 0-2.5-4.3" />
      </svg>
    );
  if (name === "spark")
    return (
      <svg {...common}>
        <path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3ZM19 16l.6 2.4L22 19l-2.4.6L19 22l-.6-2.4L16 19l2.4-.6L19 16Z" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M7 17 17 7M7 7h10v10" />
    </svg>
  );
}
