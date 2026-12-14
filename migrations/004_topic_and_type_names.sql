BEGIN;
UPDATE events SET data = jsonb_set(data, '{type}', '"Митап"'::jsonb) WHERE data->>'type' = 'Встреча';
UPDATE event_submissions SET data = jsonb_set(data, '{type}', '"Митап"'::jsonb) WHERE data->>'type' = 'Встреча';
COMMIT;
