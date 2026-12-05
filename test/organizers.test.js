import test from "node:test";
import assert from "node:assert/strict";
import { listOrganizers, organizerEvents } from "../lib/organizers.js";
import { createApp } from "../server.js";
import { createStore, migrate } from "../lib/store.js";
import { hashPassword } from "../lib/auth.js";
import { makePool } from "./database.js";

const events = [
  {
    id: "future",
    organizer: "Студия А",
    status: "published",
    startsAt: "2030-01-01T10:00:00Z",
    endsAt: "2030-01-01T12:00:00Z",
  },
  {
    id: "past",
    organizer: " студия   А ",
    status: "published",
    startsAt: "2020-01-01T10:00:00Z",
    endsAt: "2020-01-01T12:00:00Z",
  },
  {
    id: "other",
    organizer: "Студия АБ",
    status: "published",
    startsAt: "2030-02-01T10:00:00Z",
    endsAt: "2030-02-01T12:00:00Z",
  },
  { id: "draft", organizer: "Скрытый организатор", status: "draft" },
  { id: "blank", organizer: " ", status: "published" },
];

test("organizers group exact normalized names, include past events and exclude drafts", () => {
  assert.deepEqual(listOrganizers(events), [
    { name: "Студия А", eventCount: 2 },
    { name: "Студия АБ", eventCount: 1 },
  ]);
  assert.deepEqual(
    organizerEvents(events, "СТУДИЯ А").map((e) => e.id),
    ["past", "future"],
  );
  assert.deepEqual(organizerEvents(events, "Скрытый организатор"), []);
  assert.deepEqual(organizerEvents(events, ""), []);
});

test("public organizer endpoints expose only published events with exact organizer matching", async () => {
  const pool = await makePool();
  await migrate(pool);
  const store = createStore(pool);
  for (const event of events) await store.insert(event);
  const server = createApp({
    pool,
    production: false,
    passwordHash: await hashPassword("organizer-test-password"),
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal(
      (await (await fetch(base + "/api/organizers")).json()).length,
      2,
    );
    const result = await fetch(
      base + "/api/organizers/events?name=" + encodeURIComponent("СТУДИЯ А"),
    );
    assert.equal(result.status, 200);
    assert.deepEqual(
      (await result.json()).events.map((e) => e.id),
      ["past", "future"],
    );
    for (const name of ["Скрытый организатор", "Не существует", ""]) {
      assert.equal(
        (
          await fetch(
            base + "/api/organizers/events?name=" + encodeURIComponent(name),
          )
        ).status,
        404,
      );
    }
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
});
