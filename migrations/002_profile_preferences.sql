BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS interests text[] NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS interest_tags (
  slug text PRIMARY KEY,
  name text UNIQUE NOT NULL,
  position integer NOT NULL
);
INSERT INTO interest_tags (slug, name, position) VALUES
  ('ai', 'AI', 1),
  ('entrepreneurship', 'Предпринимательство', 2),
  ('architecture-environment', 'Архитектура и среда', 3),
  ('branding-graphics', 'Брендинг и графика', 4),
  ('typography', 'Типографика', 5),
  ('photography', 'Фотография', 6),
  ('fashion', 'Мода', 7),
  ('education', 'Образование', 8),
  ('art', 'Искусство', 9),
  ('game-design', 'Геймдизайн', 10),
  ('industrial-design', 'Промышленный дизайн', 11),
  ('digital-design', 'Цифровой дизайн', 12),
  ('ux-product', 'UX и продукт', 13),
  ('networking', 'Нетворкинг', 14),
  ('career', 'Карьера', 15)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, position = EXCLUDED.position;
UPDATE events SET data = jsonb_set(data, '{topic}', to_jsonb(
  CASE data->>'topic'
    WHEN 'Графический дизайн' THEN 'Брендинг и графика'
    WHEN 'Продуктовый дизайн' THEN 'UX и продукт'
    WHEN 'Дизайн-индустрия' THEN 'Цифровой дизайн'
    ELSE data->>'topic'
  END
))
WHERE data->>'topic' IN ('Графический дизайн', 'Продуктовый дизайн', 'Дизайн-индустрия');
COMMIT;
