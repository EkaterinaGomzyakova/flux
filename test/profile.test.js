import { topics } from "../lib/events.js";
import test from "node:test";
import assert from "node:assert/strict";
import { makePool } from "./database.js";
import { migrate } from "../lib/store.js";
import { createApp } from "../server.js";
import { hashPassword } from "../lib/auth.js";
test("user registration, profile persistence and strict admin role separation", async () => {
  const pool = await makePool();
  await migrate(pool);
  const server = createApp({
    pool,
    passwordHash: await hashPassword("administrator-password-123"),
    production: false,
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = (path, method = "GET", data, cookie) =>
    fetch(base + path, {
      method,
      headers: {
        ...(data ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
  try {
    assert.equal(await (await send("/api/profile")).json(), null);
    for (const email of [undefined, "kate", "kate@@example.com"]) {
      assert.equal(
        (
          await send("/api/auth/register", "POST", {
            email,
            name: "Катя",
            password: "user-password-123456",
          })
        ).status,
        400,
      );
    }
    assert.equal(
      (
        await send("/api/auth/register", "POST", {
          email: " ADMIN@FLUX.LOCAL ",
          name: "Катя",
          password: "user-password-123456",
        })
      ).status,
      409,
    );
    const registered = await send("/api/auth/register", "POST", {
      email: "kate@example.com",
      name: "Катя",
      password: "user-password-123456",
      role: "admin",
    });
    assert.equal(registered.status, 200);
    const created = await registered.json();
    assert.equal(created.role, "user");
    assert.equal(created.email, "kate@example.com");
    const cookie = registered.headers.get("set-cookie").split(";")[0];
    const tags = (await (await send("/api/tags")).json()).map(tag => tag.name);
    assert.deepEqual(tags, topics);
    await send("/api/profile", "PUT", { name: "Катя", interests: tags }, cookie);
    assert.deepEqual((await (await send("/api/profile", "GET", null, cookie)).json()).interests, tags);
    const event = { id: "bookmark-test", status: "published", city: "Москва", startsAt: "2020-03-01T10:00:00Z" };
    await pool.query("INSERT INTO events(id,data) VALUES($1,$2)", [event.id, event]);
    const path = "/api/bookmarks/" + event.id;
    const saved = async session => (await send("/api/bookmarks", "GET", null, session)).json();
    assert.equal((await send(path, "PUT")).status, 401);
    assert.equal((await send(path + "-missing", "PUT", null, cookie)).status, 404);
    for (let i = 0; i < 2; i++) assert.equal((await send(path, "PUT", null, cookie)).status, 200);
    assert.deepEqual((await saved(cookie)).map(item => item.id), [event.id]);
    assert.equal((await (await send("/api/events/" + event.id, "GET", null, cookie)).json()).bookmarked, true);
    const adminLogin = await send("/api/auth/login", "POST", { email: "admin@flux.local", password: "administrator-password-123" });
    const secondCookie = adminLogin.headers.get("set-cookie").split(";")[0];
    assert.deepEqual(await saved(secondCookie), []);
    assert.equal((await send(path, "PUT", null, secondCookie)).status, 200);
    assert.equal((await send(path, "DELETE", null, cookie)).status, 200);
    assert.deepEqual(await saved(cookie), []);
    assert.equal((await saved(secondCookie)).length, 1);
    await pool.query("DELETE FROM events WHERE id=$1", [event.id]);
    assert.deepEqual(await saved(secondCookie), []);
    assert.equal(
      (await send("/api/admin/events", "GET", null, cookie)).status,
      401,
    );
    assert.equal(
      (await send("/api/admin/upload", "POST", {}, cookie)).status,
      401,
    );
    assert.equal(
      (
        await send(
          "/api/profile",
          "PUT",
          { name: "Екатерина", role: "admin" },
          cookie,
        )
      ).status,
      200,
    );
    assert.equal(
      (await (await send("/api/profile", "GET", null, cookie)).json()).name,
      "Екатерина",
    );
    const db = (await pool.query("SELECT password_hash FROM users")).rows[0];
    assert.match(db.password_hash, /^scrypt:/);
    assert.equal(
      (
        await send("/api/auth/register", "POST", {
          email: " KATE@EXAMPLE.COM ",
          name: "Имя",
          password: "user-password-123456",
        })
      ).status,
      409,
    );
    await send("/api/logout", "POST", {}, cookie);
    assert.equal(
      await (await send("/api/profile", "GET", null, cookie)).json(),
      null,
    );
    assert.equal(
      (
        await send("/api/auth/login", "POST", {
          email: "kate@example.com",
          password: "wrong",
        })
      ).status,
      401,
    );
    const login = await send("/api/auth/login", "POST", {
      email: " KATE@EXAMPLE.COM ",
      password: "user-password-123456",
    });
    assert.equal(login.status, 200);
    assert.equal((await login.json()).email, "kate@example.com");
    const userCookie = login.headers.get("set-cookie").split(";")[0];
    const admin = await send(
      "/api/auth/login",
      "POST",
      { email: "admin@flux.local", password: "administrator-password-123" },
      userCookie,
    );
    const adminCookie = admin.headers.get("set-cookie").split(";")[0];
    assert.equal(
      (await (await send("/api/profile", "GET", null, adminCookie)).json())
        .role,
      "admin",
    );
    assert.equal(
      await (await send("/api/profile", "GET", null, userCookie)).json(),
      null,
    );
    assert.equal(
      (await send("/api/admin/events", "GET", null, adminCookie)).status,
      200,
    );
    await send("/api/logout", "POST", {}, adminCookie);
    assert.equal(
      (await send("/api/admin/events", "GET", null, adminCookie)).status,
      401,
    );
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
});
