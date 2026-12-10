BEGIN;
UPDATE admin_collections
SET data = jsonb_set(data, '{title}', '"Конкурсы и опен-коллы"'::jsonb)
WHERE id = 'collection-open-calls'
  AND data->>'title' = 'Конкурсы и возможности';
COMMIT;
