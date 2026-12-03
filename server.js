import http from "node:http";
import { randomBytes } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { database, createStore } from "./lib/store.js";
import { verifyPassword, tokenHash } from "./lib/auth.js";
import { validateEvent, selectEvents, calendarFile } from "./lib/events.js";
const root = fileURLToPath(new URL(".", import.meta.url));
const fail = (status, message) => Object.assign(new Error(message), { status });
export function createApp({
  pool,
  passwordHash = process.env.ADMIN_PASSWORD_HASH,
  production = process.env.NODE_ENV === "production",
  uploads = process.env.UPLOAD_DIR || join(root, "uploads"),
} = {}) {
  if (!/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/.test(passwordHash || ""))
    throw new Error("Set ADMIN_PASSWORD_HASH (npm run password)");
  const store = createStore(pool);
  return http.createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    );
    res.setHeader("Cache-Control", "no-store");
    const json = (status, value) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
      });
      res.end(JSON.stringify(value));
    };
    try {
      const url = new URL(req.url, "http://localhost"),
        path = url.pathname;
      if (!["GET", "HEAD"].includes(req.method)) {
        const origin =
          process.env.PUBLIC_ORIGIN || `http://${req.headers.host}`;
        if (
          (production && !req.headers.origin) ||
          (req.headers.origin && req.headers.origin !== origin)
        )
          throw fail(403, "Запрос с другого сайта запрещён");
      }
      async function raw(limit = 65536) {
        let size = 0,
          chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          if (size > limit) throw fail(413, "Слишком большой файл или запрос");
          chunks.push(chunk);
        }
        return Buffer.concat(chunks);
      }
      async function body() {
        if (!(req.headers["content-type"] || "").startsWith("application/json"))
          throw fail(415, "Ожидается JSON");
        let value;
        try {
          value = JSON.parse((await raw()).toString("utf8"));
        } catch (error) {
          if (error.status) throw error;
          throw fail(400, "Некорректный JSON");
        }
        if (!value || typeof value !== "object" || Array.isArray(value))
          throw fail(400, "Ожидается объект");
        return value;
      }
      if (path === "/api/health" && req.method === "GET") {
        await pool.query("SELECT 1");
        return json(200, { ok: true });
      }
      if (path === "/api/config" && req.method === "GET")
        return json(200, {
          botUsername: process.env.TELEGRAM_BOT_USERNAME || "",
        });
      const token = (req.headers.cookie || "")
        .split(";")
        .map((s) => s.trim())
        .find((s) => s.startsWith("flux_session="))
        ?.slice(13);
      if (path === "/api/login" && req.method === "POST") {
        const ip = req.socket.remoteAddress;
        await pool.query("DELETE FROM login_attempts WHERE expires_at < $1", [
          new Date(),
        ]);
        const attempt = (
          await pool.query("SELECT failures FROM login_attempts WHERE ip=$1", [
            ip,
          ])
        ).rows[0];
        if (attempt?.failures >= 10)
          throw fail(429, "Слишком много попыток. Повторите через 15 минут");
        const counted = await pool.query(
          "INSERT INTO login_attempts(ip,failures,expires_at) VALUES($1,1,$2) ON CONFLICT(ip) DO UPDATE SET failures=login_attempts.failures+1 RETURNING failures",
          [ip, new Date(Date.now() + 900000)],
        );
        if (counted.rows[0].failures > 10)
          throw fail(429, "Слишком много попыток. Повторите через 15 минут");
        const value = await body();
        if (!(await verifyPassword(value.password, passwordHash)))
          throw fail(401, "Неверный пароль");
        await pool.query("DELETE FROM login_attempts WHERE ip=$1", [ip]);
        await pool.query("DELETE FROM admin_sessions WHERE expires_at < $1", [
          new Date(),
        ]);
        const id = randomBytes(32).toString("hex");
        await pool.query(
          "INSERT INTO admin_sessions(token_hash,expires_at) VALUES($1,$2)",
          [tokenHash(id), new Date(Date.now() + 8 * 3600000)],
        );
        res.setHeader(
          "Set-Cookie",
          `flux_session=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${production ? "; Secure" : ""}`,
        );
        return json(200, { ok: true });
      }
      if (path.startsWith("/api/admin")) {
        const session =
          token &&
          (
            await pool.query(
              "SELECT token_hash FROM admin_sessions WHERE token_hash=$1 AND expires_at>$2",
              [tokenHash(token), new Date()],
            )
          ).rows[0];
        if (!session) throw fail(401, "Войдите в админку");
        if (path === "/api/admin/logout" && req.method === "POST") {
          await pool.query("DELETE FROM admin_sessions WHERE token_hash=$1", [
            tokenHash(token),
          ]);
          res.setHeader(
            "Set-Cookie",
            `flux_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${production ? "; Secure" : ""}`,
          );
          return json(200, { ok: true });
        }
        if (path === "/api/admin/upload" && req.method === "POST") {
          const data = await raw(5 * 1024 * 1024);
          const png =
            data.length > 8 &&
            data
              .subarray(0, 8)
              .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
          const jpg =
            data.length > 3 &&
            data[0] === 255 &&
            data[1] === 216 &&
            data[2] === 255;
          const webp =
            data.length > 12 &&
            data.toString("ascii", 0, 4) === "RIFF" &&
            data.toString("ascii", 8, 12) === "WEBP";
          if (!png && !jpg && !webp)
            throw fail(400, "Допустимы PNG, JPEG и WebP до 5 МБ");
          const name = `${randomBytes(16).toString("hex")}.${png ? "png" : jpg ? "jpg" : "webp"}`;
          await mkdir(uploads, { recursive: true });
          await writeFile(join(uploads, name), data, {
            flag: "wx",
            mode: 0o644,
          });
          return json(201, { url: `/uploads/${name}` });
        }
        if (path === "/api/admin/events" && req.method === "GET")
          return json(200, await store.all());
        const match = path.match(/^\/api\/admin\/events\/([a-zA-Z0-9-]+)$/);
        if (
          (path === "/api/admin/events" && req.method === "POST") ||
          (match && req.method === "PUT")
        ) {
          let event;
          const input = await body();
          try {
            event = validateEvent(input, match?.[1]);
          } catch (error) {
            throw fail(400, error.message);
          }
          if (match) {
            if (!(await store.update(event)))
              throw fail(404, "Событие не найдено");
          } else await store.insert(event);
          return json(match ? 200 : 201, event);
        }
        if (match && req.method === "DELETE") {
          if (!(await store.delete(match[1])))
            throw fail(404, "Событие не найдено");
          return json(200, { ok: true });
        }
      }
      if (req.method === "GET" && path === "/api/events")
        return json(
          200,
          selectEvents(await store.all(), Object.fromEntries(url.searchParams)),
        );
      const detail = path.match(/^\/api\/events\/([a-zA-Z0-9-]+)(\.ics)?$/);
      if (req.method === "GET" && detail) {
        const event = await store.get(detail[1]);
        if (!event || event.status !== "published")
          throw fail(404, "Событие не найдено");
        if (detail[2]) {
          res.writeHead(200, {
            "Content-Type": "text/calendar; charset=utf-8",
            "Content-Disposition": 'attachment; filename="flux-event.ics"',
          });
          return res.end(calendarFile(event));
        }
        return json(200, event);
      }
      if (
        req.method === "GET" &&
        /^\/uploads\/[a-f0-9]{32}\.(png|jpg|webp)$/.test(path)
      ) {
        const ext = path.split(".").pop();
        res.setHeader("Content-Type", `image/${ext === "jpg" ? "jpeg" : ext}`);
        return res.end(await readFile(join(uploads, path.split("/").pop())));
      }
      if (
        req.method === "GET" &&
        (path === "/" ||
          path === "/admin" ||
          /^\/assets\/[a-zA-Z0-9_.-]+$/.test(path))
      ) {
        const file = path.startsWith("/assets/") ? path.slice(1) : "index.html";
        res.setHeader(
          "Content-Type",
          file.endsWith(".js")
            ? "text/javascript"
            : file.endsWith(".css")
              ? "text/css"
              : "text/html; charset=utf-8",
        );
        return res.end(await readFile(join(root, "dist", file)));
      }
      throw fail(404, "Страница не найдена");
    } catch (error) {
      if (error.code === "ENOENT")
        return json(404, { error: "Файл не найден" });
      if (!error.status)
        console.error("Request failed:", error.code || error.name);
      json(error.status || 500, {
        error: error.status ? error.message : "Ошибка сервера",
      });
    }
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pool = database(),
    server = createApp({ pool });
  server.listen(
    Number(process.env.PORT) || 3000,
    process.env.HOST || "127.0.0.1",
    () => console.log(`Флюкс: http://localhost:${process.env.PORT || 3000}`),
  );
  for (const signal of ["SIGTERM", "SIGINT"])
    process.on(signal, () =>
      server.close(async () => {
        await pool.end();
        process.exit(0);
      }),
    );
}
