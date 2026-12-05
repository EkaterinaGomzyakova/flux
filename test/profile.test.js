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
    const registered = await send("/api/auth/register", "POST", {
      login: "kate_test",
      name: "Катя",
      password: "user-password-123456",
      role: "admin",
    });
    assert.equal(registered.status, 200);
    assert.equal((await registered.json()).role, "user");
    const cookie = registered.headers.get("set-cookie").split(";")[0];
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
          login: "KATE_TEST",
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
          login: "kate_test",
          password: "wrong",
        })
      ).status,
      401,
    );
    const login = await send("/api/auth/login", "POST", {
      login: "KATE_TEST",
      password: "user-password-123456",
    });
    assert.equal(login.status, 200);
    const userCookie = login.headers.get("set-cookie").split(";")[0];
    const admin = await send(
      "/api/login",
      "POST",
      { password: "administrator-password-123" },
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
