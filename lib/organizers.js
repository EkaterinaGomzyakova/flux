export const organizerKey = (name) =>
  String(name || "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("ru");

export function listOrganizers(events) {
  const groups = new Map();
  for (const event of events) {
    if (event.status !== "published" || !organizerKey(event.organizer))
      continue;
    const key = organizerKey(event.organizer);
    const group = groups.get(key) || {
      name: event.organizer.trim().replace(/\s+/g, " "),
      eventCount: 0,
    };
    group.eventCount++;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "ru"),
  );
}

export function organizerEvents(events, name) {
  const key = organizerKey(name);
  if (!key) return [];
  return events
    .filter(
      (e) => e.status === "published" && organizerKey(e.organizer) === key,
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
