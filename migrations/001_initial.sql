BEGIN;
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  login text UNIQUE NOT NULL,
  name text NOT NULL,
  password_hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS user_sessions (
  token_hash text PRIMARY KEY,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS events (id text PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS admin_sessions (token_hash text PRIMARY KEY, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS login_attempts (ip text PRIMARY KEY, failures integer NOT NULL DEFAULT 0, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS subscribers (chat_id bigint PRIMARY KEY, preferences jsonb NOT NULL DEFAULT '{}', weekly boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS subscriptions (
  chat_id bigint REFERENCES subscribers(chat_id) ON DELETE CASCADE,
  event_id text REFERENCES events(id) ON DELETE CASCADE,
  PRIMARY KEY(chat_id,event_id)
);
CREATE TABLE IF NOT EXISTS deliveries (
  key text PRIMARY KEY,
  chat_id bigint NOT NULL REFERENCES subscribers(chat_id) ON DELETE CASCADE,
  event_id text REFERENCES events(id) ON DELETE CASCADE,
  event_start text,
  kind text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  next_attempt timestamptz NOT NULL,
  sent_at timestamptz
);
CREATE INDEX IF NOT EXISTS deliveries_due ON deliveries(status,next_attempt);
COMMIT;
