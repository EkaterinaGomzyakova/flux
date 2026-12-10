BEGIN;
UPDATE interest_tags SET name = 'ИИ' WHERE slug = 'ai';
UPDATE users SET interests = array_replace(interests, 'AI', 'ИИ') WHERE 'AI' = ANY(interests);
UPDATE events SET data = jsonb_set(data, '{topic}', '"ИИ"'::jsonb) WHERE data->>'topic' = 'AI';
UPDATE events SET data = jsonb_set(data, '{type}', '"Встреча"'::jsonb) WHERE data->>'type' = 'Митап';
UPDATE event_submissions SET data = jsonb_set(data, '{topic}', '"ИИ"'::jsonb) WHERE data->>'topic' = 'AI';
UPDATE event_submissions SET data = jsonb_set(data, '{type}', '"Встреча"'::jsonb) WHERE data->>'type' = 'Митап';
COMMIT;
