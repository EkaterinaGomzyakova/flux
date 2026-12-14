import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";
import { migrate } from "../lib/store.js";
import { hashPassword } from "../lib/auth.js";
import { makePool } from "./database.js";
import { types, validateEvent, selectEvents, calendarFile } from "../lib/events.js";
import { personalSelection, reminderJobs } from "../lib/telegram.js";
const input = {
  title: "Тест дизайна",
  description: "Строка, один;\nДва",
  city: "Москва",
  organizer: "Флюкс",
  startsAt: "2030-06-01T19:00:00+03:00",
  endsAt: "2030-06-01T21:00:00+03:00",
  format: "Офлайн",
  type: "Лекция",
  topic: "Карьера",
  cost: "free",
  status: "published",
  registrationUrl: "https://example.com",
};
test("event types are unique, accepted and filterable", () => {
  assert.equal(new Set(types).size, types.length);
  assert.throws(() => validateEvent({ ...input, type: "Встреча" }));
  const events = types.map(type => validateEvent({ ...input, type }));
  for (const type of types) {
    const matches = selectEvents(events, { type }, new Date("2030-05-01"));
    assert.deepEqual(matches.map(event => event.type), [type]);
  }
});
test("up to three topics match independently in filters, search and recommendations", () => {
  const topics = ["ИИ", "Бизнес", "Типографика"];
  const event = validateEvent({ ...input, topics });
  const now = new Date("2030-05-31T12:00:00Z");
  assert.deepEqual(event.topics, topics);
  assert.throws(() => validateEvent({ ...input, topics: [...topics, "Мода"] }));
  assert.throws(() => validateEvent({ ...input, topics: ["ИИ", "ИИ"] }));
  assert.throws(() => validateEvent({ ...input, topics: ["unknown"] }));
  assert.deepEqual(validateEvent({ ...input, topics: [] }).topics, []);
  assert.equal(selectEvents([event], { topic: "Мода,Типографика" }, now).length, 1);
  assert.equal(selectEvents([event], { topic: "Мода" }, now).length, 0);
  assert.equal(selectEvents([event], { q: "бизнес" }, now).length, 1);
  assert.equal(personalSelection([event], { topics: ["Типографика"] }, now).length, 1);
});
test("registration may close before or during the event, but never after it", () => {
  const validate = registrationDeadline => validateEvent({ ...input, registrationDeadline });
  assert.equal(validate("").registrationDeadline, "");
  assert.equal(validate("2030-05-31T23:59+03:00").registrationDeadline, "2030-05-31T20:59:00.000Z");
  assert.equal(validate(input.endsAt).registrationDeadline, validate(input.endsAt).endsAt);
  assert.throws(() => validate("2030-06-01T21:01+03:00"), /Дедлайн/);
  assert.throws(() => validate("2030-05-31"));
  assert.throws(() => validateEvent({ ...input, endsAt: "", registrationDeadline: "2030-06-01T21:00Z" }), /Дедлайн/);
});
test("validation rejects unsafe links, reversed dates and invalid prices", () => {
  for (const change of [
    { registrationUrl: "javascript:alert(1)" },
    { recordingUrl: "http://example.org/video" },
    { recordingUrl: "https://user:pass@example.org/video" },
    { coverUrl: "http://example.com/a.jpg" },
    { endsAt: "2020-01-01T12:00:00Z" },
    { cost: "paid", price: -1 },
    { startsAt: "2030-06-01T19:00" },
    { title: "" },
    { description: {} },
  ])
    assert.throws(() => validateEvent({ ...input, ...change }));
});
test("filters respect publication, Moscow dates, archive and combined preferences", () => {
  const event = validateEvent(input, "one");
  const events = [
    event,
    { ...event, id: "draft", status: "draft" },
    {
      ...event,
      id: "past",
      startsAt: "2020-01-01T00:00:00Z",
      endsAt: "2020-01-01T02:00:00Z",
    },
  ];
  const now = new Date("2030-05-30T00:00:00Z");
  assert.deepEqual(
    selectEvents(
      events,
      { q: "ДИЗАЙНА", city: "Москва", date: "2030-06-01", cost: "free" },
      now,
    ).map((e) => e.id),
    ["one"],
  );
  assert.equal(selectEvents(events, { format: "Онлайн" }, now).length, 0);
  assert.deepEqual(
    selectEvents(events, { archive: "true" }, now).map((e) => e.id),
    ["past"],
  );
  assert.equal(
    selectEvents(
      [
        {
          ...event,
          startsAt: "2030-06-01T22:30:00Z",
          endsAt: "2030-06-01T23:00:00Z",
        },
      ],
      { date: "2030-06-02" },
      now,
    ).length,
    1,
  );
});
test("ICS uses UTC times, escapes content and folds UTF-8 lines", () => {
  const ics = calendarFile(
    validateEvent({ ...input, title: "Дизайн".repeat(25) }, "one"),
  );
  assert.match(ics, /DTSTART:20300601T160000Z/);
  assert.match(ics, /Строка\\, один\\;\\nДва/);
  assert.ok(ics.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
});
test("missing end time stays absent and the event remains current through its Moscow date", () => {
  const event = validateEvent({ ...input, endsAt: "" }, "without-end");
  assert.equal(event.endsAt, "");
  assert.deepEqual(selectEvents([event], {}, new Date("2030-06-01T19:00:00Z")).map((item) => item.id), ["without-end"]);
  assert.deepEqual(selectEvents([event], { archive: "true" }, new Date("2030-06-01T21:00:00Z")).map((item) => item.id), ["without-end"]);
  assert.doesNotMatch(calendarFile(event), /DTEND:/);
});
test("Telegram foundation selects without AI and schedules only future jobs", () => {
  const event = validateEvent(input, "one"),
    now = new Date("2030-05-30T16:00:00Z");
  assert.equal(
    personalSelection(
      [event],
      { city: "Москва", topics: ["Карьера"], freeOnly: true },
      now,
    ).length,
    1,
  );
  assert.equal(
    personalSelection([event], { topics: ["Нетворкинг"] }, now).length,
    0,
  );
  const jobs = reminderJobs(event, 123, now);
  assert.deepEqual(
    jobs.map((j) => j.sendAt),
    ["2030-05-31T16:00:00.000Z", "2030-06-01T15:00:00.000Z"],
  );
  assert.equal(reminderJobs({ ...event, status: "draft" }, 123, now).length, 0);
  assert.equal(reminderJobs(event, 123, new Date("2030-06-02")).length, 0);
});
test("HTTP admin lifecycle, draft isolation, CSRF, durable data and logout", async () => {
  const directory = await mkdtemp(join(tmpdir(), "flux-test-"));
  const pool = await makePool();
  await migrate(pool);
  const passwordHash = await hashPassword("test-password-long-enough");
  let server;
  const start = async () => {
    server = createApp({
      pool,
      passwordHash,
      uploads: directory,
      production: false,
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${server.address().port}`;
  };
  const close = async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  };
  try {
    let url = await start();
    const send = (path, method = "GET", data, cookie) =>
      fetch(url + path, {
        method,
        headers: {
          ...(data ? { "Content-Type": "application/json" } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: data ? JSON.stringify(data) : undefined,
      });
    assert.equal((await send("/api/admin/events")).status, 401);
    assert.equal(
      (
        await send("/api/auth/login", "POST", {
          email: "admin@flux.local",
          password: "bad",
        })
      ).status,
      401,
    );
    const login = await send("/api/auth/login", "POST", {
      email: "admin@flux.local",
      password: "test-password-long-enough",
    });
    const cookie = login.headers.get("set-cookie").split(";")[0];
    assert.match(login.headers.get("set-cookie"), /HttpOnly; SameSite=Strict/);
    const session = (await pool.query("SELECT token_hash FROM admin_sessions"))
      .rows[0];
    assert.notEqual(session.token_hash, cookie.split("=")[1]);
    assert.equal(
      (
        await fetch(url + "/api/admin/upload", {
          method: "POST",
          headers: { Cookie: cookie },
          body: "<svg>bad</svg>",
        })
      ).status,
      400,
    );
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRZkAAAAASUVORK5CYII=",
      "base64",
    );
    assert.equal((await fetch(url + "/api/event-proposals/upload", { method: "POST", body: "<svg>bad</svg>" })).status, 401);
    assert.equal((await send("/api/event-proposals", "POST", input)).status, 401);
    const proposalUpload = await fetch(url + "/api/event-proposals/upload", { method: "POST", headers: { Cookie: cookie }, body: png });
    assert.equal(proposalUpload.status, 201);
    const proposalCover = (await proposalUpload.json()).url;
    const proposal = await send("/api/event-proposals", "POST", { ...input, endsAt: "", registrationDeadline: input.startsAt, contactEmail: "editor@example.com", channelRequested: true, recordingUrl: "https://example.org/video", coverUrl: proposalCover }, cookie);
    assert.equal(proposal.status, 201);
    const proposalData = (await pool.query("SELECT data FROM event_submissions")).rows[0].data;
    assert.equal(proposalData.contactEmail, "admin@flux.local");
    assert.equal(proposalData.channelRequested, false);
    assert.equal(proposalData.recordingUrl, "");
    const [submission] = await (await send("/api/admin/submissions", "GET", null, cookie)).json();
    assert.equal(submission.id, (await proposal.json()).id);
    assert.equal(proposalData.coverUrl, proposalCover);
    assert.equal(proposalData.endsAt, "");
    assert.equal(proposalData.registrationDeadline, new Date(input.startsAt).toISOString());
    const upload = await fetch(url + "/api/admin/upload", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "image/png" },
      body: png,
    });
    assert.equal(upload.status, 201);
    const uploaded = (await upload.json()).url;
    assert.match(uploaded, /^\/uploads\/[a-f0-9]{32}\.png$/);
    assert.equal(
      (await fetch(url + uploaded)).headers.get("content-type"),
      "image/png",
    );
    const csrf = await fetch(url + "/api/admin/events", {
      method: "POST",
      headers: {
        Origin: "https://evil.example",
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    });
    assert.equal(csrf.status, 403);
    const created = await send(
      "/api/admin/events",
      "POST",
      { ...input, status: "draft" },
      cookie,
    );
    assert.equal(created.status, 201);
    const event = await created.json();
    const recordingUrl = "https://example.org/recording";
    const path = "/api/admin/events/" + event.id;
    const upcoming = await send(path, "PUT", { ...input, recordingUrl }, cookie);
    assert.equal((await upcoming.json()).recordingUrl, recordingUrl);
    const readPublic = async () => (await send("/api/events/" + event.id)).json();
    assert.equal((await readPublic()).recordingUrl, undefined);
    const past = { ...input, startsAt: "2020-01-01T11:00:00Z", endsAt: "2020-01-01T12:00:00Z" };
    await send(path, "PUT", { ...past, recordingUrl }, cookie);
    assert.equal((await readPublic()).recordingUrl, recordingUrl);
    await send(path, "PUT", { ...past, recordingUrl: "" }, cookie);
    assert.equal((await readPublic()).recordingUrl, undefined);
    await send(path, "PUT", { ...input, status: "draft" }, cookie);
    const adminProfile = await (await send("/api/profile", "GET", null, cookie)).json();
    assert.equal(event.createdBy, adminProfile.id);
    assert.equal((await send("/api/events/" + event.id)).status, 404);
    assert.equal((await send("/api/events/" + event.id + ".ics")).status, 404);
    assert.equal(
      (await send("/api/admin/events/" + event.id, "PUT", input, cookie))
        .status,
      200,
    );
    assert.equal((await (await send("/api/events")).json()).length, 1);
    assert.equal((await send("/api/events/" + event.id + ".ics")).status, 200);
    await close();
    url = await start();
    assert.equal((await (await send("/api/events")).json()).length, 1);
    assert.equal(
      (await send("/api/admin/events", "GET", null, cookie)).status,
      200,
    );
    const nextLogin = await send("/api/auth/login", "POST", {
      email: "admin@flux.local",
      password: "test-password-long-enough",
    });
    const nextCookie = nextLogin.headers.get("set-cookie").split(";")[0];
    assert.equal(
      (await send("/api/admin/events/" + event.id, "DELETE", null, nextCookie))
        .status,
      200,
    );
    assert.equal((await (await send("/api/events")).json()).length, 0);
    assert.equal(
      (await send("/api/admin/logout", "POST", {}, nextCookie)).status,
      200,
    );
    assert.equal(
      (await send("/api/admin/events", "GET", null, nextCookie)).status,
      401,
    );
    assert.equal((await send("/data/events.json")).status, 404);
  } finally {
    if (server?.listening) await close();
    await pool.end();
    await rm(directory, { recursive: true, force: true });
  }
});
