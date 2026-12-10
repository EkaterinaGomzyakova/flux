BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS interests text[] NOT NULL DEFAULT '{}';
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url text NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS interest_tags (
  slug text PRIMARY KEY,
  name text UNIQUE NOT NULL,
  position integer NOT NULL
);
INSERT INTO interest_tags (slug, name, position) VALUES
  ('ai', 'AI', 1),
  ('ux-product', 'UX и продукт', 2),
  ('branding-graphics', 'Брендинг и графика', 3),
  ('business', 'Бизнес', 4),
  ('education', 'Образование', 5),
  ('art', 'Искусство', 6),
  ('networking', 'Нетворкинг', 7),
  ('career', 'Карьера', 8),
  ('architecture-environment', 'Архитектура и среда', 9),
  ('typography', 'Типографика', 10),
  ('industrial-design', 'Промышленный дизайн', 11),
  ('fashion', 'Мода', 12),
  ('game-design', 'Геймдизайн', 13)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, position = EXCLUDED.position;
DELETE FROM interest_tags WHERE slug IN ('entrepreneurship', 'photography', 'digital-design');
UPDATE users SET interests = array_remove(array_remove(array_replace(interests, 'Предпринимательство', 'Бизнес'), 'Фотография'), 'Цифровой дизайн');
UPDATE events SET data = jsonb_set(data, '{topic}', to_jsonb(
  CASE data->>'topic'
    WHEN 'Графический дизайн' THEN 'Брендинг и графика'
    WHEN 'Продуктовый дизайн' THEN 'UX и продукт'
    WHEN 'Дизайн-индустрия' THEN 'UX и продукт'
    WHEN 'Цифровой дизайн' THEN 'UX и продукт'
    ELSE data->>'topic'
  END
))
WHERE data->>'topic' IN ('Графический дизайн', 'Продуктовый дизайн', 'Дизайн-индустрия', 'Цифровой дизайн');
COMMIT;
