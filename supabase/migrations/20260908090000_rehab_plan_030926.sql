-- Physio update, 3 Sept 2026. The plyometrics move out of the strength days
-- and into the shared block, which is now done three times a week: before both
-- strength sessions and before the run.

insert into public.exercises (name, block, unit, unilateral, loadable, cue, muscle_group, equipment, default_sets, default_reps)
values
  ('Split Squat Iso','warmup','seconds',true,false,'Hold the bottom of a split squat, front shin vertical','quads','bodyweight',4,30),
  ('SL Pogos','plyo','reps',true,false,'One leg, stiff ankle, quick quiet contacts','calves','bodyweight',2,20),
  ('SL Drop from Step','plyo','reps',true,false,'Step off on one leg, absorb softly and hold the landing','quads','bodyweight',2,5),
  ('Drop Jumps','plyo','reps',false,false,'Drop from the step, then jump straight back up on contact','quads','bodyweight',2,5)
on conflict (name) do nothing;

update public.workout_templates
set name = 'Warm Up and Jumps',
    description = 'Done three times a week: before each strength session and before the run'
where kind = 'warmup'
  and program_id = (select id from public.programs where name = 'Knee Rehab');

delete from public.template_exercises
where template_id in (
  select t.id from public.workout_templates t
  join public.programs p on p.id = t.program_id and p.name = 'Knee Rehab'
);

insert into public.template_exercises (template_id, exercise_id, target_sets, target_reps, target_reps_max, sort_order)
select t.id, e.id, v.sets, v.reps, null, v.ord
from (values
  ('Warm Up and Jumps', 'Crab Walk',         2, 15, 0),
  ('Warm Up and Jumps', 'Split Squat Iso',   4, 30, 1),
  ('Warm Up and Jumps', 'Inner Range Quads', 2, 12, 2),
  ('Warm Up and Jumps', 'SL Pogos',          2, 20, 3),
  ('Warm Up and Jumps', 'SL Drop from Step', 2,  5, 4),
  ('Warm Up and Jumps', 'Drop Jumps',        2,  5, 5),
  ('Strength A', 'Bulgarian Split Squat', 4,  8, 0),
  ('Strength A', 'SL RDL',                3,  8, 1),
  ('Strength A', 'Step Up',               3,  8, 2),
  ('Strength A', 'Calf Raise',            3, 20, 3),
  ('Strength B', 'Hip Thrust',            3,  8, 0),
  ('Strength B', 'Pistol Squat',          4,  8, 1),
  ('Strength B', 'Hamstring Bridge',      3,  8, 2)
) as v(tpl, ex, sets, reps, ord)
join public.workout_templates t
  on t.name = v.tpl
 and t.program_id = (select id from public.programs where name = 'Knee Rehab')
join public.exercises e on e.name = v.ex;

-- Future sessions were built from the old prescription. Clear the untouched
-- ones so the app rebuilds them; completed and skipped sessions are history.
delete from public.workout_sessions
where program_id = (select id from public.programs where name = 'Knee Rehab')
  and status = 'planned'
  and scheduled_date >= current_date;
