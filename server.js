import http from "node:http";
import { randomBytes } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { database, createStore } from "./lib/store.js";
import { verifyPassword, hashPassword, tokenHash } from "./lib/auth.js";
import { eventActiveUntil, venueAddress, eventTopics, validateEvent, selectEvents, calendarFile } from "./lib/events.js";
import { listOrganizers, organizerEvents } from "./lib/organizers.js";
const root = fileURLToPath(new URL(".", import.meta.url));
const fail = (status, message) => Object.assign(new Error(message), { status });
export function createApp({
  pool,
  passwordHash = process.env.ADMIN_PASSWORD_HASH,
  adminEmail = process.env.ADMIN_EMAIL || "admin@flux.local",
  production = process.env.NODE_ENV === "production",
  uploads = process.env.UPLOAD_DIR || join(root, "uploads"),
} = {}) {
  if (!/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/.test(passwordHash || ""))
    throw new Error("Set ADMIN_PASSWORD_HASH (npm run password)");
  const publicEvent = ({ contactEmail, channelRequested, recordingUrl, ...event }) => ({
    ...event,
    address: venueAddress(event),
    ...(recordingUrl && Date.parse(eventActiveUntil(event)) <= Date.now() ? { recordingUrl } : {}),
  });
  adminEmail = adminEmail.trim().toLowerCase();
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
      async function uploadCover() {
        const data = await raw(5 * 1024 * 1024);
        const png = data.length > 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
        const jpg = data.length > 3 && data[0] === 255 && data[1] === 216 && data[2] === 255;
        const webp = data.length > 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
        if (!png && !jpg && !webp) throw fail(400, "Допустимы PNG, JPEG и WebP до 5 МБ");
        const name = `${randomBytes(16).toString("hex")}.${png ? "png" : jpg ? "jpg" : "webp"}`;
        await mkdir(uploads, { recursive: true });
        await writeFile(join(uploads, name), data, { flag: "wx", mode: 0o644 });
        return json(201, { url: `/uploads/${name}` });
      }
      if (path === "/api/health" && req.method === "GET") {
        await pool.query("SELECT 1");
        return json(200, { ok: true });
      }
      if (path === "/api/config" && req.method === "GET")
        return json(200, {
          botUsername: process.env.TELEGRAM_BOT_USERNAME || "",
        });
      if (path === "/api/collections" && req.method === "GET") {
        const rows = (await pool.query("SELECT id,data FROM admin_collections WHERE data->>'status'='published' ORDER BY created_at DESC")).rows;
        const allEvents = (await store.all()).filter(e => e.status === "published").map(publicEvent);
        return json(200, rows.map((row) => ({ id: row.id, ...row.data, events: (row.data.eventIds || []).map((id) => allEvents.find((event) => event.id === id)).filter(Boolean) })));
      }
      if (path === "/api/search" && req.method === "GET") {
        const normalize = text => text.toLocaleLowerCase("ru").replaceAll("ё", "е");
        const query = normalize(url.searchParams.get("q") || "").trim().slice(0, 120);
        if (!query) return json(200, []);
        const words = query.split(/\s+/);
        const matches = (...fields) => {
          const text = normalize(fields.join(" "));
          return words.every(word => text.includes(word));
        };
        const [events, collections, tags] = await Promise.all([
          store.all(),
          pool.query("SELECT id,data FROM admin_collections WHERE data->>'status'='published'"),
          pool.query("SELECT name FROM interest_tags ORDER BY position"),
        ]);
        const results = [];
        const add = (group, title, href, note) => results.push({ group, title, href, note });
        for (const { name } of listOrganizers(events)) {
          if (matches(name)) add("Организаторы", name, "/organizers?name=" + encodeURIComponent(name));
        }
        for (const { id, data } of collections.rows) {
          if (matches(data.title, data.description)) add("Подборки", data.title, "/collections/" + encodeURIComponent(id));
        }
        for (const { name } of tags.rows) {
          if (matches(name)) add("Направления", name, "/events?topic=" + encodeURIComponent(name));
        }
        const published = events.filter(e => e.status === "published" &&
          matches(e.title, e.organizer, e.city, e.address, e.type, e.format, ...eventTopics(e), e.description, e.program));
        published.sort((a, b) => Number(matches(b.title)) - Number(matches(a.title)) || a.startsAt.localeCompare(b.startsAt));
        for (const e of published) {
          const date = new Date(e.startsAt).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" });
          add("Мероприятия", e.title, "/events#event=" + encodeURIComponent(e.id), date + " · " + e.city);
        }
        return json(200, results);
      }
      if (path === "/api/tags" && req.method === "GET") {
        const tags = (await pool.query("SELECT slug,name FROM interest_tags ORDER BY position")).rows;
        return json(200, tags);
      }
      if (path === "/api/address-search" && req.method === "GET") {
        const query = url.searchParams.get("q")?.trim() || "";
        if (query.length < 2) return json(200, []);
        try {
          const cityOnly = url.searchParams.get("cityOnly") === "1";
          const response = await fetch(
            `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=8&lang=ru`,
            { signal: AbortSignal.timeout(5000) },
          );
          if (!response.ok) return json(200, []);
          const data = await response.json();
          const seen = new Set();
          const suggestions = (data.features || [])
            .map((feature) => {
              const properties = feature.properties || {};
              const parts = cityOnly ? [
                properties.city || properties.town || properties.village,
              ] : [
                properties.name,
                properties.street && properties.housenumber
                  ? `${properties.street}, ${properties.housenumber}`
                  : properties.street,
                properties.city || properties.town || properties.village,
                properties.state,
                properties.country,
              ].filter(Boolean);
              const value = [...new Set(parts)].join(", ");
              return { label: value, value };
            })
            .filter((item) => item.value && !seen.has(item.value) && seen.add(item.value))
            .slice(0, 8);
          return json(200, suggestions);
        } catch {
          return json(200, []);
        }
      }
      const token = (req.headers.cookie || "")
        .split(";")
        .map((s) => s.trim())
        .find((s) => s.startsWith("flux_session="))
        ?.slice(13);
      const adminSession =
        token &&
        (
          await pool.query(
            "SELECT token_hash FROM admin_sessions WHERE token_hash=$1 AND expires_at>$2",
            [tokenHash(token), new Date()],
          )
        ).rows[0];
      const member =
        token &&
        (
          await pool.query(
            "SELECT users.id,users.login,users.name,users.city,users.interests,users.avatar_url FROM user_sessions JOIN users ON users.id=user_sessions.user_id WHERE user_sessions.token_hash=$1 AND user_sessions.expires_at>$2",
            [tokenHash(token), new Date()],
          )
        ).rows[0];
      const localAdmin = !production && member?.login === "mail2kat@yandex.ru";
      const adminMember = adminSession
        ? (await pool.query(
            "SELECT id,login,name,city,interests,avatar_url FROM users WHERE login=$1",
            [adminEmail],
          )).rows[0]
        : null;
      const editableMember = member || adminMember;
      const profile = adminSession
        ? { id: adminMember?.id, role: "admin", name: adminMember?.name || "Администратор", email: adminEmail, city: adminMember?.city || "", interests: adminMember?.interests || [], avatarUrl: adminMember?.avatar_url || "" }
        : localAdmin
          ? { id: member.id, role: "admin", name: member.name, email: member.login, city: member.city, interests: member.interests || [], avatarUrl: member.avatar_url || "" }
        : member
          ? {
              id: member.id,
              name: member.name,
              email: member.login,
              role: "user",
              city: member.city,
              interests: member.interests || [],
              avatarUrl: member.avatar_url || "",
            }
          : null;
      const setCookie = (id) =>
        res.setHeader(
          "Set-Cookie",
          `flux_session=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${production ? "; Secure" : ""}`,
        );
      async function revoke() {
        if (!token) return;
        await pool.query("DELETE FROM user_sessions WHERE token_hash=$1", [
          tokenHash(token),
        ]);
        await pool.query("DELETE FROM admin_sessions WHERE token_hash=$1", [
          tokenHash(token),
        ]);
      }
      const bookmark = path.match(/^\/api\/bookmarks(?:\/([a-zA-Z0-9-]+))?$/);
      if (bookmark) {
        if (!editableMember) throw fail(401, "Войдите, чтобы сохранить мероприятие");
        const userId = editableMember.id;
        const eventId = bookmark[1];
        if (!eventId && req.method === "GET")
          return json(200, (await store.bookmarks(userId)).map(publicEvent));
        if (eventId && req.method === "PUT") {
          const event = await store.get(eventId);
          if (event?.status !== "published") throw fail(404, "Мероприятие недоступно");
          await pool.query("INSERT INTO bookmarks(user_id,event_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [userId, eventId]);
          return json(200, { bookmarked: true });
        }
        if (eventId && req.method === "DELETE") {
          await pool.query("DELETE FROM bookmarks WHERE user_id=$1 AND event_id=$2", [userId, eventId]);
          return json(200, { bookmarked: false });
        }
        throw fail(405, "Метод не поддерживается");
      }
      if (path === "/api/profile" && req.method === "GET")
        return json(200, profile);
      if (path === "/api/logout" && req.method === "POST") {
        await revoke();
        res.setHeader(
          "Set-Cookie",
          `flux_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${production ? "; Secure" : ""}`,
        );
        return json(200, { ok: true });
      }
      if (path === "/api/profile" && req.method === "PUT") {
        if (!editableMember)
          throw fail(403, "Редактирование профиля недоступно");
        const value = await body();
        if (
          typeof value.name !== "string" ||
          !value.name.trim() ||
          value.name.trim().length > 80
        )
          throw fail(400, "Укажите имя до 80 символов");
        const city = typeof value.city === "string" ? value.city.trim() : "";
        if (city.length > 120) throw fail(400, "Укажите город до 120 символов");
        const allowedTags = new Set(
          (await pool.query("SELECT name FROM interest_tags ORDER BY position")).rows.map((row) => row.name),
        );
        const interests = Array.isArray(value.interests)
          ? [...new Set(value.interests.filter((item) => typeof item === "string").map((item) => item.trim()).filter((item) => allowedTags.has(item)))]
          : [];
        const avatarUrl = typeof value.avatarUrl === "string" && /^\/uploads\/[a-f0-9]{32}\.(png|jpg|webp)$/.test(value.avatarUrl) ? value.avatarUrl : (editableMember.avatar_url || "");
        await pool.query("UPDATE users SET name=$2, city=$3, interests=$4, avatar_url=$5 WHERE id=$1", [
          editableMember.id,
          value.name.trim(),
          city,
          interests,
          avatarUrl,
        ]);
        return json(200, { ...profile, name: value.name.trim(), city, interests, avatarUrl });
      }
      if (path === "/api/profile/avatar" && req.method === "POST") {
        if (!editableMember) throw fail(403, "Войдите в профиль");
        const data = await raw(5 * 1024 * 1024);
        const png = data.length > 8 && data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
        const jpg = data.length > 3 && data[0] === 255 && data[1] === 216 && data[2] === 255;
        const webp = data.length > 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP";
        if (!png && !jpg && !webp) throw fail(400, "Допустимы PNG, JPEG и WebP до 5 МБ");
        const name = `${randomBytes(16).toString("hex")}.${png ? "png" : jpg ? "jpg" : "webp"}`;
        await mkdir(uploads, { recursive: true });
        await writeFile(join(uploads, name), data, { flag: "wx", mode: 0o644 });
        const url = `/uploads/${name}`;
        await pool.query("UPDATE users SET avatar_url=$2 WHERE id=$1", [editableMember.id, url]);
        return json(201, { url });
      }
      if (path === "/api/auth/local" && req.method === "POST") {
        if (production) throw fail(404, "Страница не найдена");
        const value = await body();
        const login = typeof value.email === "string" ? value.email.trim().toLowerCase() : "";
        if (login.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login))
          throw fail(400, "Укажите корректную почту");
        const localEmail = "mail2kat@yandex.ru";
        if (login !== localEmail)
          throw fail(403, `Для локального входа используйте ${localEmail}`);
        await revoke();
        await pool.query(
          "INSERT INTO users(id,login,name,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT (login) DO NOTHING",
          [randomBytes(12).toString("hex"), adminEmail, "Администратор", passwordHash],
        );
        const id = randomBytes(32).toString("hex");
        await pool.query("INSERT INTO admin_sessions(token_hash,expires_at) VALUES($1,$2)", [tokenHash(id), new Date(Date.now() + 8 * 3600000)]);
        setCookie(id);
        return json(200, { email: localEmail, name: "Администратор", role: "admin" });
      }
      if (
        ["/api/auth/login", "/api/auth/register"].includes(path) &&
        req.method === "POST"
      ) {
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
        {
          const login =
            typeof value.email === "string"
              ? value.email.trim().toLowerCase()
              : "";
          if (login.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login))
            throw fail(400, "Укажите корректную почту");
          if (login === adminEmail) {
            if (path === "/api/auth/register")
              throw fail(409, "Эта почта уже используется. Войдите в аккаунт.");
            if (!(await verifyPassword(value.password, passwordHash)))
              throw fail(401, "Неверная почта или пароль");
            await revoke();
            await pool.query(
              "INSERT INTO users(id,login,name,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT (login) DO NOTHING",
              [randomBytes(12).toString("hex"), adminEmail, "Администратор", passwordHash],
            );
            await pool.query(
              "DELETE FROM admin_sessions WHERE expires_at < $1",
              [new Date()],
            );
            const id = randomBytes(32).toString("hex");
            await pool.query(
              "INSERT INTO admin_sessions(token_hash,expires_at) VALUES($1,$2)",
              [tokenHash(id), new Date(Date.now() + 8 * 3600000)],
            );
            await pool.query("DELETE FROM login_attempts WHERE ip=$1", [ip]);
            setCookie(id);
            return json(200, {
              role: "admin",
              name: "Администратор",
              email: adminEmail,
            });
          }
          let account;
          if (path === "/api/auth/register") {
            if (
              typeof value.name !== "string" ||
              !value.name.trim() ||
              value.name.trim().length > 80
            )
              throw fail(400, "Укажите имя до 80 символов");
            if (
              typeof value.password !== "string" ||
              value.password.length < 16 ||
              value.password.length > 128
            )
              throw fail(400, "Пароль: от 16 до 128 символов");
            const hash = await hashPassword(value.password);
            try {
              account = (
                await pool.query(
                  "INSERT INTO users(id,login,name,password_hash) VALUES($1,$2,$3,$4) RETURNING id,login,name",
                  [
                    randomBytes(16).toString("hex"),
                    login,
                    value.name.trim(),
                    hash,
                  ],
                )
              ).rows[0];
            } catch (error) {
              if (error.code === "23505")
                throw fail(
                  409,
                  "Эта почта уже используется. Войдите в аккаунт.",
                );
              throw error;
            }
          } else {
            account = (
              await pool.query(
                "SELECT id,login,name,password_hash FROM users WHERE login=$1",
                [login],
              )
            ).rows[0];
            const valid = await verifyPassword(
              value.password,
              account?.password_hash || passwordHash,
            );
            if (!account || !valid)
              throw fail(401, "Неверная почта или пароль");
          }
          await revoke();
          await pool.query("DELETE FROM user_sessions WHERE expires_at<$1", [
            new Date(),
          ]);
          const id = randomBytes(32).toString("hex");
          await pool.query(
            "INSERT INTO user_sessions(token_hash,user_id,expires_at) VALUES($1,$2,$3)",
            [tokenHash(id), account.id, new Date(Date.now() + 8 * 3600000)],
          );
          await pool.query("DELETE FROM login_attempts WHERE ip=$1", [ip]);
          setCookie(id);
          return json(200, {
            id: account.id,
            email: account.login,
            name: account.name,
            role: "user",
          });
        }
      }
      if (["/api/event-proposals", "/api/event-proposals/upload"].includes(path) && !editableMember)
        throw fail(401, "Войдите, чтобы предложить мероприятие");
      if (path === "/api/event-proposals/upload" && req.method === "POST")
        return await uploadCover();
      if (path === "/api/event-proposals" && req.method === "POST") {
        let event;
        const input = await body();
        try {
          event = validateEvent({ ...input, contactEmail: editableMember.login, status: "draft", recordingUrl: "", channelRequested: false });
          event.createdBy = editableMember.id;
        } catch (error) {
          throw fail(400, error.message);
        }
        const id = randomBytes(12).toString("hex");
        await pool.query("INSERT INTO event_submissions(id,data) VALUES($1,$2)", [id, event]);
        return json(201, { ok: true, id });
      }
      if (path.startsWith("/api/admin")) {
        const session =
          token &&
          (
            await pool.query(
              "SELECT token_hash FROM admin_sessions WHERE token_hash=$1 AND expires_at>$2",
              [tokenHash(token), new Date()],
            )
          ).rows[0] || (localAdmin ? { token_hash: tokenHash(token) } : null);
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
          return await uploadCover();
        }
        if (path === "/api/admin/events" && req.method === "GET")
          return json(200, await store.all());
        if (path === "/api/admin/collections" && req.method === "GET") {
          const rows = (await pool.query("SELECT id,data,created_at FROM admin_collections ORDER BY created_at DESC")).rows;
          return json(200, rows.map((row) => ({ id: row.id, ...row.data, createdAt: row.created_at })));
        }
        if (path === "/api/admin/collections" && req.method === "POST") {
          const input = await body();
          if (typeof input.title !== "string" || !input.title.trim()) throw fail(400, "Укажите название подборки");
          const id = randomBytes(12).toString("hex");
          const data = { title: input.title.trim(), description: String(input.description || "").trim(), status: input.status === "published" ? "published" : "draft", eventIds: Array.isArray(input.eventIds) ? input.eventIds.filter((value) => typeof value === "string") : [] };
          await pool.query("INSERT INTO admin_collections(id,data) VALUES($1,$2)", [id, data]);
          return json(201, { id, ...data });
        }
        const collectionMatch = path.match(/^\/api\/admin\/collections\/([a-zA-Z0-9-]+)$/);
        if (collectionMatch && ["PUT", "DELETE"].includes(req.method)) {
          if (req.method === "DELETE") {
            const result = await pool.query("DELETE FROM admin_collections WHERE id=$1", [collectionMatch[1]]);
            if (!result.rowCount) throw fail(404, "Подборка не найдена");
            return json(200, { ok: true });
          }
          const input = await body();
          const data = { title: String(input.title || "").trim(), description: String(input.description || "").trim(), status: input.status === "published" ? "published" : "draft", eventIds: Array.isArray(input.eventIds) ? input.eventIds.filter((value) => typeof value === "string") : [] };
          if (!data.title) throw fail(400, "Укажите название подборки");
          const result = await pool.query("UPDATE admin_collections SET data=$2 WHERE id=$1", [collectionMatch[1], data]);
          if (!result.rowCount) throw fail(404, "Подборка не найдена");
          return json(200, { id: collectionMatch[1], ...data });
        }
        if (path === "/api/admin/submissions" && req.method === "GET") {
          const rows = (await pool.query("SELECT id,data,status,created_at FROM event_submissions ORDER BY created_at DESC")).rows;
          return json(200, rows.map((row) => ({ ...row.data, topics: eventTopics(row.data), id: row.id, status: row.status, createdAt: row.created_at })));
        }
        const submissionMatch = path.match(/^\/api\/admin\/submissions\/([a-zA-Z0-9-]+)$/);
        if (submissionMatch && req.method === "PATCH") {
          const input = await body();
          const status = ["pending", "approved", "rejected"].includes(input.status) ? input.status : null;
          if (!status) throw fail(400, "Недопустимый статус заявки");
          const result = await pool.query("UPDATE event_submissions SET status=$2 WHERE id=$1 RETURNING id,data,status", [submissionMatch[1], status]);
          if (!result.rowCount) throw fail(404, "Заявка не найдена");
          if (status === "approved") {
            const row = result.rows[0];
            const event = { ...row.data, id: randomBytes(12).toString("hex"), status: "published", createdBy: row.data.createdBy };
            await store.insert(event);
          }
          return json(200, { ok: true });
        }
        if (submissionMatch && req.method === "DELETE") {
          const result = await pool.query("DELETE FROM event_submissions WHERE id=$1", [submissionMatch[1]]);
          if (!result.rowCount) throw fail(404, "Заявка не найдена");
          return json(200, { ok: true });
        }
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
            const previous = await store.get(match[1]);
            if (previous?.contactEmail) event.contactEmail = previous.contactEmail;
            if (previous?.createdBy) event.createdBy = previous.createdBy;
            if (!(await store.update(event)))
              throw fail(404, "Мероприятие не найдено");
          } else {
            event.createdBy = editableMember.id;
            await store.insert(event);
          }
          return json(match ? 200 : 201, event);
        }
        if (match && req.method === "DELETE") {
          if (!(await store.delete(match[1])))
            throw fail(404, "Мероприятие не найдено");
          return json(200, { ok: true });
        }
      }
      if (req.method === "GET" && path === "/api/organizers")
        return json(200, listOrganizers(await store.all()));
      if (req.method === "GET" && path === "/api/organizers/events") {
        const events = organizerEvents(
          await store.all(),
          url.searchParams.get("name"),
        );
        if (!events.length) throw fail(404, "Организатор не найден");
        return json(200, {
          name: events[0].organizer.trim().replace(/\s+/g, " "),
          events: events.map(publicEvent),
        });
      }
      if (req.method === "GET" && path === "/api/events")
        return json(
          200,
          selectEvents(await store.all(), Object.fromEntries(url.searchParams)).map(publicEvent),
        );
      const detail = path.match(/^\/api\/events\/([a-zA-Z0-9-]+)(\.ics)?$/);
      if (req.method === "GET" && detail) {
        const event = await store.get(detail[1]);
        if (!event || event.status !== "published")
          throw fail(404, "Мероприятие не найдено");
        if (detail[2]) {
          res.writeHead(200, {
            "Content-Type": "text/calendar; charset=utf-8",
            "Content-Disposition": 'attachment; filename="flux-event.ics"',
          });
          return res.end(calendarFile(event));
        }
        const bookmarked = editableMember && (await pool.query(
          "SELECT 1 FROM bookmarks WHERE user_id=$1 AND event_id=$2", [editableMember.id, event.id],
        )).rows.length > 0;
        return json(200, { ...publicEvent(event), bookmarked: Boolean(bookmarked) });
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
          path === "/events" ||
          path === "/admin" ||
          path === "/profile" ||
          path === "/suggest" ||
          path === "/privacy" ||
          path === "/collections" ||
          /^\/collections\/[a-zA-Z0-9-]+$/.test(path) ||
          path === "/settings" ||
          path === "/organizers" ||
          /^\/assets\/[a-zA-Z0-9_.-]+$/.test(path) ||
          /^\/event-placeholders\/[a-zA-Z0-9_.-]+\.png$/.test(path))
      ) {
        const file = path.startsWith("/assets/") || path.startsWith("/event-placeholders/")
          ? path.slice(1)
          : "index.html";
        res.setHeader(
          "Content-Type",
          file.endsWith(".js")
            ? "text/javascript"
            : file.endsWith(".png")
              ? "image/png"
            : file.endsWith(".woff2")
              ? "font/woff2"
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
