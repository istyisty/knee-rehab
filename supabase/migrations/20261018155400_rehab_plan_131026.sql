-- Physio plan dated 13 Oct 2026 (29.6 weeks post-op, 7 weeks to testing).
-- Strength splits into a gym day and a home day; the jumps move into their
-- own session; the warm up changes; every exercise carries its prescription.

-- 1. New exercises this plan introduces.
insert into public.exercises
  (name, block, unit, unilateral, loadable, muscle_group, equipment, is_custom, default_sets, default_reps, cue)
values
  ('Banded Straight Leg Raise', 'warmup', 'reps', true,  false, 'quads',      'band',       false, 3, 15, 'Leg locked straight, 3 second hold at the top'),
  ('Leg Extension - Single Leg','main',   'reps', true,  true,  'quads',      'machine',    false, 4, 8,  'One leg at a time, pause at full extension'),
  ('Hamstring Curl - Single Leg','main',  'reps', true,  true,  'hamstrings', 'machine',    false, 4, 8,  'One leg at a time, control the return'),
  ('B Stance RDL',              'main',   'reps', true,  true,  'hamstrings', 'dumbbell',   false, 4, 8,  'Kickstand: back toe down for balance, weight through the front leg'),
  ('Drop Jump - Single Leg',    'plyo',   'reps', true,  false, 'quads',      'bodyweight', false, 2, 5,  'Drop off the step and rebound straight back up on the same leg'),
  ('Single Leg Jump',           'plyo',   'reps', true,  false, 'quads',      'bodyweight', false, 2, 3,  'Jump for distance off one leg, land and stick it')
on conflict (name) do nothing;

-- The iso hold is now prescribed as 4 rounds of 20s on / 20s off, which the
-- app counts as reps rather than a single timed set.
update public.exercises
   set unit = 'reps', default_sets = 3, default_reps = 4,
       cue = 'Hold the bottom of a split squat: 20 seconds on, 20 seconds off'
 where name = 'Split Squat Iso';

-- 2. Rename the templates in place so the program's weekly schedule, which
--    points at template ids, keeps working.
update public.workout_templates t
   set name = 'Warm Up',
       description = 'Done before every session'
 where t.program_id = (select id from public.programs where name = 'Knee Rehab')
   and t.kind = 'warmup';

update public.workout_templates t
   set name = 'Strength A - Gym',
       description = 'Machines: leg press, extension, curl, calf'
 where t.program_id = (select id from public.programs where name = 'Knee Rehab')
   and t.name = 'Strength A';

update public.workout_templates t
   set name = 'Strength B - Home',
       description = 'Dumbbells at home: RDL, split squat, hip thrust, step up'
 where t.program_id = (select id from public.programs where name = 'Knee Rehab')
   and t.name = 'Strength B';

-- 3. The jumps become a session you can pick on their own, twice a week.
insert into public.workout_templates (program_id, name, kind, description, include_warmup, archived, sort_order)
select p.id, 'Plyos', 'strength', 'Jumps, twice a week', true, false, 3
  from public.programs p
 where p.name = 'Knee Rehab'
   and not exists (
     select 1 from public.workout_templates t
      where t.program_id = p.id and t.name = 'Plyos');

-- 4. Rebuild the prescriptions.
delete from public.template_exercises
 where template_id in (
   select t.id from public.workout_templates t
     join public.programs p on p.id = t.program_id
    where p.name = 'Knee Rehab');

insert into public.template_exercises
  (template_id, exercise_id, target_sets, target_reps, target_reps_max, sort_order, notes)
select t.id, e.id, v.sets, v.reps, null, v.ord, v.note
  from (values
    ('Warm Up',           'Inner Range Quads',           3, 12, 0, '90s rest · heavy green band'),
    ('Warm Up',           'Banded Straight Leg Raise',   3, 15, 1, '90s rest · 3s hold at the top'),
    ('Warm Up',           'Split Squat Iso',             3,  4, 2, '90s rest · bodyweight · 20s on, 20s off'),
    ('Warm Up',           'Crab Walk',                   3, 12, 3, '90s rest · band'),
    ('Strength A - Gym',  'Leg Press',                   4,  8, 0, '2 RIR · 90s rest'),
    ('Strength A - Gym',  'Leg Extension - Single Leg',  4,  8, 1, '2 RIR · 90s rest'),
    ('Strength A - Gym',  'Hamstring Curl - Single Leg', 4,  8, 2, '2 RIR · 90s rest'),
    ('Strength A - Gym',  'Calf Raise',                  4,  8, 3, '2 RIR · 90s rest'),
    ('Strength B - Home', 'B Stance RDL',                4,  8, 0, '2 RIR · 90s rest'),
    ('Strength B - Home', 'Bulgarian Split Squat',       4,  8, 1, '2 RIR · 90s rest'),
    ('Strength B - Home', 'Hip Thrust',                  4,  8, 2, '2 RIR · 90s rest'),
    ('Strength B - Home', 'Step Up',                     4,  8, 3, '2 RIR · 90s rest'),
    ('Plyos',             'Pogos',                       2, 20, 0, 'Twice a week'),
    ('Plyos',             'SL Pogos',                    2, 10, 1, 'Twice a week'),
    ('Plyos',             'Drop Jump - Single Leg',      2,  5, 2, 'Twice a week'),
    ('Plyos',             'Single Leg Jump',             2,  3, 3, 'Twice a week')
  ) as v(tpl, ex, sets, reps, ord, note)
  join public.workout_templates t
    on t.name = v.tpl
   and t.program_id = (select id from public.programs where name = 'Knee Rehab')
  join public.exercises e on e.name = v.ex;

-- 5. Drop planned-but-not-started sessions so they are rebuilt from the new
--    prescriptions. Anything already started or finished is left untouched.
delete from public.session_sets
 where session_exercise_id in (
   select se.id from public.session_exercises se
     join public.workout_sessions s on s.id = se.session_id
    where s.status = 'planned' and s.scheduled_date >= current_date
      and s.program_id = (select id from public.programs where name = 'Knee Rehab'));

delete from public.session_exercises
 where session_id in (
   select s.id from public.workout_sessions s
    where s.status = 'planned' and s.scheduled_date >= current_date
      and s.program_id = (select id from public.programs where name = 'Knee Rehab'));

delete from public.workout_sessions s
 where s.status = 'planned' and s.scheduled_date >= current_date
   and s.program_id = (select id from public.programs where name = 'Knee Rehab');
