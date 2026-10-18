-- A prescription is more than sets and reps: rest, tempo, RIR, band colour.
-- Keep it on the template so planning a session copies it across.
alter table public.template_exercises add column if not exists notes text;
