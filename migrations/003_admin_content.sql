BEGIN;
CREATE TABLE IF NOT EXISTS admin_collections (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS event_submissions (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO admin_collections (id, data) VALUES
  ('collection-weekend-design', '{"title":"Дизайн на выходных","description":"Еженедельная подборка","status":"published","eventIds":[]}'::jsonb),
  ('collection-learn-free', '{"title":"Учиться бесплатно","description":"Образование","status":"published","eventIds":[]}'::jsonb),
  ('collection-design-offscreen', '{"title":"Дизайн вне экрана","description":"Выставки","status":"published","eventIds":[]}'::jsonb),
  ('collection-open-calls', '{"title":"Конкурсы и возможности","description":"Open calls","status":"published","eventIds":[]}'::jsonb)
ON CONFLICT (id) DO NOTHING;
COMMIT;
