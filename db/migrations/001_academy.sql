begin;
create role academy_app nologin noinherit;
create schema academy;
revoke all on schema academy from public;
alter default privileges in schema academy revoke execute on functions from public;
grant usage on schema academy to academy_app;

create table academy.people (
  id uuid primary key,
  name text not null,
  role text not null check (role in ('venditore','store_manager','area_manager','sales_manager','master','supermaster')),
  enabled boolean not null default true
);
create table academy.courses (
  id text primary key,
  title text not null,
  description text not null,
  position integer not null unique,
  published boolean not null default false
);
create table academy.lessons (
  id text primary key,
  course_id text not null references academy.courses,
  position integer not null,
  title text not null,
  summary text not null,
  body text not null,
  minutes integer not null check (minutes > 0),
  unique (course_id, position)
);
create table academy.media (
  id bigint generated always as identity primary key,
  lesson_id text not null references academy.lessons,
  kind text not null check (kind in ('video','materiale')),
  label text not null,
  url text not null check (url ~ '^/[^/\\]' or url ~ '^https://[^/]+'),
  demo boolean not null default false
);
create table academy.quizzes (
  lesson_id text primary key references academy.lessons,
  pass_percent integer not null check (pass_percent between 1 and 100),
  revision integer not null default 1 check (revision > 0)
);
create table academy.questions (
  id text primary key,
  lesson_id text not null references academy.quizzes,
  position integer not null,
  prompt text not null,
  unique (lesson_id, position)
);
create table academy.options (
  id text primary key,
  question_id text not null references academy.questions,
  position integer not null,
  label text not null,
  unique (question_id, position),
  unique (question_id, id)
);
create table academy.correct_options (
  question_id text primary key,
  option_id text not null,
  foreign key (question_id, option_id) references academy.options (question_id, id)
);
create table academy.assignments (
  person_id uuid not null references academy.people,
  course_id text not null references academy.courses,
  assigned_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  primary key (person_id, course_id)
);
create table academy.progress (
  person_id uuid not null references academy.people,
  lesson_id text not null references academy.lessons,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (person_id, lesson_id)
);
create table academy.attempts (
  id uuid primary key,
  person_id uuid not null references academy.people,
  lesson_id text not null references academy.quizzes,
  revision integer not null,
  submitted_at timestamptz not null default clock_timestamp(),
  score integer not null check (score between 0 and 100),
  passed boolean not null,
  answers jsonb not null
);
create index attempts_history on academy.attempts (person_id, lesson_id, submitted_at desc);
create index assignments_by_course on academy.assignments (course_id);

create function academy.actor() returns uuid language sql stable set search_path = pg_catalog as $$
  select nullif(current_setting('academy.actor', true),'')::uuid
$$;
create function academy.actor_role() returns text language sql stable security definer set search_path = pg_catalog as $$
  select role from academy.people where id = academy.actor() and enabled
    and role = current_setting('academy.role', true)
$$;
create function academy.can_view(target uuid) returns boolean language sql stable security definer set search_path = pg_catalog as $$
  select coalesce(case
    when academy.actor_role() is null then false
    when target = academy.actor() then true
    when academy.actor_role() in ('sales_manager','master','supermaster') then true
    when academy.actor_role() = 'area_manager' then exists (
      select 1 from academy.people p where p.id = target and p.role in ('venditore','store_manager')
      and coalesce(nullif(current_setting('academy.scope', true),''),'[]')::jsonb ? p.id::text
    )
    else false end, false)
$$;
create function academy.can_learn(course text) returns boolean language sql stable security definer set search_path = pg_catalog as $$
  select academy.actor_role() is not null and exists (
    select 1 from academy.assignments a join academy.courses c on c.id = a.course_id
    where a.person_id = academy.actor() and a.course_id = course and c.published
  )
$$;
create function academy.can_open(lesson text) returns boolean language sql stable security definer set search_path = pg_catalog as $$
  select coalesce((select academy.can_learn(course_id) from academy.lessons where id = lesson), false)
$$;

alter table academy.people enable row level security;
alter table academy.courses enable row level security;
alter table academy.lessons enable row level security;
alter table academy.media enable row level security;
alter table academy.quizzes enable row level security;
alter table academy.questions enable row level security;
alter table academy.options enable row level security;
alter table academy.correct_options enable row level security;
alter table academy.assignments enable row level security;
alter table academy.progress enable row level security;
alter table academy.attempts enable row level security;

-- This view exposes only identifiers required to group attempts in reports.
create view academy.course_lesson_index with (security_barrier = true) as
  select id, course_id from academy.lessons where academy.actor_role() is not null;
grant select on academy.course_lesson_index to academy_app;

create policy person_read on academy.people for select to academy_app using (academy.can_view(id));
create policy course_read on academy.courses for select to academy_app using (academy.actor_role() is not null);
create policy lesson_read on academy.lessons for select to academy_app using (academy.can_learn(course_id));
create policy media_read on academy.media for select to academy_app using (academy.can_open(lesson_id));
create policy quiz_read on academy.quizzes for select to academy_app using (academy.can_open(lesson_id));
create policy question_read on academy.questions for select to academy_app using (academy.can_open(lesson_id));
create policy option_read on academy.options for select to academy_app using (
  exists (select 1 from academy.questions q where q.id = question_id)
);
create policy assignment_read on academy.assignments for select to academy_app using (academy.can_view(person_id));
create policy progress_read on academy.progress for select to academy_app using (academy.can_view(person_id));
create policy attempt_read on academy.attempts for select to academy_app using (academy.can_view(person_id));

grant select on academy.people, academy.courses, academy.lessons, academy.media,
  academy.quizzes, academy.questions, academy.options, academy.assignments, academy.progress to academy_app;
grant select (id, person_id, lesson_id, revision, submitted_at, score, passed) on academy.attempts to academy_app;
grant execute on function academy.actor(), academy.actor_role(), academy.can_view(uuid),
  academy.can_learn(text), academy.can_open(text) to academy_app;

create function academy.start_course(course text) returns void language plpgsql security definer set search_path = pg_catalog as $$
begin
  if not academy.can_learn(course) then raise exception 'Course unavailable' using errcode = '42501'; end if;
  update academy.assignments set started_at = now()
    where person_id = academy.actor() and course_id = course and started_at is null;
end
$$;

create function academy.start_lesson(lesson text) returns void language plpgsql security definer set search_path = pg_catalog as $$
declare course text;
begin
  if not academy.can_open(lesson) then raise exception 'Lesson unavailable' using errcode = '42501'; end if;
  select course_id into course from academy.lessons where id = lesson;
  perform academy.start_course(course);
  insert into academy.progress (person_id, lesson_id) values (academy.actor(), lesson)
    on conflict (person_id, lesson_id) do nothing;
end
$$;
grant execute on function academy.start_lesson(text) to academy_app;

create function academy.submit_quiz(lesson text, version integer, request_id uuid, responses jsonb)
returns table (score integer, passed boolean) language plpgsql security definer set search_path = pg_catalog as $$
declare
  course text;
  learner uuid := academy.actor();
  quiz academy.quizzes%rowtype;
  total integer;
  valid integer;
  correct integer;
  result_score integer;
  result_passed boolean;
  answer_snapshot jsonb;
begin
  if not academy.can_open(lesson) then raise exception 'Lesson unavailable' using errcode = '42501'; end if;
  select course_id into course from academy.lessons where id = lesson;
  perform 1 from academy.assignments where person_id = learner and course_id = course for update;
  if not found then raise exception 'Course unavailable' using errcode = '42501'; end if;
  return query select a.score, a.passed from academy.attempts a
    where a.id = request_id and a.person_id = learner and a.lesson_id = lesson;
  if found then return; end if;

  select * into quiz from academy.quizzes where lesson_id = lesson for share;
  if not found or quiz.revision is distinct from version or jsonb_typeof(responses) is distinct from 'object' then
    raise exception 'Invalid quiz or revision' using errcode = '22023';
  end if;
  select count(*), count(o.id), count(k.option_id) filter (where k.option_id = o.id),
      jsonb_object_agg(q.id, jsonb_build_object('question', q.prompt, 'choice', o.label, 'correct', k.option_id = o.id))
    into total, valid, correct, answer_snapshot
    from academy.questions q
    left join academy.correct_options k on k.question_id = q.id
    left join academy.options o on o.question_id = q.id and o.id = responses->>q.id
    where q.lesson_id = lesson;
  if total = 0 or valid <> total or (select count(*) from jsonb_object_keys(responses)) <> total
    or exists (select 1 from academy.questions q left join academy.correct_options k on k.question_id = q.id
               where q.lesson_id = lesson and k.question_id is null) then
    raise exception 'Invalid answers' using errcode = '22023';
  end if;
  result_score := round(100.0 * correct / total);
  result_passed := result_score >= quiz.pass_percent;

  insert into academy.attempts values (request_id, learner, lesson, version, clock_timestamp(),
    result_score, result_passed, answer_snapshot);
  insert into academy.progress (person_id, lesson_id, completed_at)
    values (learner, lesson, case when result_passed then now() end)
    on conflict (person_id, lesson_id) do update
      set completed_at = coalesce(academy.progress.completed_at, excluded.completed_at);
  perform academy.start_course(course);

  if result_passed and not exists (
    select 1 from academy.lessons l where l.course_id = course
    and not exists (select 1 from academy.progress p where p.person_id = learner
      and p.lesson_id = l.id and p.completed_at is not null)
  ) then
    update academy.assignments set completed_at = now()
      where person_id = learner and course_id = course and completed_at is null;
  end if;

  return query select result_score, result_passed;
end
$$;
grant execute on function academy.start_course(text), academy.submit_quiz(text, integer, uuid, jsonb) to academy_app;
commit;
