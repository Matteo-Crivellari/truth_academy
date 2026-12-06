import { asActor } from './db.mjs';

export function catalog(actor) {
  return asActor(actor, async tx => (await tx.query(
    'select c.*, (a.person_id is not null and c.published) as assigned, a.started_at, a.completed_at ' +
    'from academy.courses c left join academy.assignments a on a.course_id = c.id and a.person_id = $1 order by c.position',
    [actor.id],
  )).rows);
}

export function courseDetail(actor, id) {
  return asActor(actor, async tx => {
    const course = (await tx.query(
      'select c.*, a.started_at, a.completed_at from academy.courses c join academy.assignments a on a.course_id=c.id ' +
      'where a.person_id=$1 and c.id=$2 and c.published', [actor.id, id],
    )).rows[0];
    if (!course) return null;
    const lessons = (await tx.query(
      'select l.*, p.completed_at from academy.lessons l left join academy.progress p on p.lesson_id=l.id and p.person_id=$1 ' +
      'where l.course_id=$2 order by l.position', [actor.id, id],
    )).rows;
    return { ...course, lessons };
  });
}

export function lessonDetail(actor, id) {
  return asActor(actor, async tx => {
    const lesson = (await tx.query(
      'select l.*, c.title as course_title, q.pass_percent, q.revision from academy.lessons l ' +
      'join academy.courses c on c.id=l.course_id join academy.quizzes q on q.lesson_id=l.id where l.id=$1', [id],
    )).rows[0];
    if (!lesson) return null;
    const media = (await tx.query('select * from academy.media where lesson_id=$1 order by demo, id', [id])).rows;
    const questions = (await tx.query(
      "select q.id,q.prompt,jsonb_agg(jsonb_build_object('id',o.id,'label',o.label) order by o.position) as options " +
      'from academy.questions q join academy.options o on o.question_id=q.id where q.lesson_id=$1 group by q.id order by q.position', [id],
    )).rows;
    const attempts = (await tx.query(
      'select id,score,passed,submitted_at from academy.attempts ' +
      'where person_id=$1 and lesson_id=$2 order by submitted_at desc,id desc limit 10', [actor.id, id],
    )).rows;
    return { ...lesson, questions, media, attempts };
  });
}

export function report(actor, filters = {}, personal = false) {
  return asActor(actor, async tx => {
    const base = 'with summary as (select p.id as person_id, p.name, c.id as course_id, c.title, ' +
      "case when a.completed_at is not null then 'completato' when a.started_at is not null then 'in-corso' else 'da-iniziare' end as status, " +
      'a.started_at, a.completed_at, t.score, t.passed, t.submitted_at, t.total_attempts, ' +
      '(select count(*) from academy.course_lesson_index where course_id=c.id) as lesson_count, ' +
      '(select count(*) from academy.course_lesson_index ix join academy.progress g on g.lesson_id=ix.id ' +
      'where ix.course_id=c.id and g.person_id=a.person_id and g.completed_at is not null) as lessons_completed ' +
      'from academy.assignments a join academy.people p on p.id=a.person_id join academy.courses c on c.id=a.course_id ' +
      'left join lateral (select x.score, x.passed, x.submitted_at, count(*) over() as total_attempts from academy.attempts x ' +
      'where x.person_id=a.person_id and exists (select 1 from academy.course_lesson_index lx where lx.id=x.lesson_id and lx.course_id=c.id) ' +
      'order by x.submitted_at desc, x.id desc limit 1) t on true where (not $1::boolean or p.id=$2)) ';
    const args = [personal, actor.id];
    const options = (await tx.query(base + 'select distinct person_id,name,course_id,title from summary order by name,title', args)).rows;
    const results = (await tx.query(base +
      'select * from summary where ($3::text is null or person_id::text=$3) and ($4::text is null or course_id=$4) ' +
      'and ($5::text is null or status=$5) and ($6::text is null or case $6 when \'superato\' then passed is true ' +
      'when \'non-superato\' then passed is false when \'nessun-tentativo\' then passed is null else false end) order by name,title',
    [...args, filters.person ?? null, filters.course ?? null, filters.status ?? null, filters.outcome ?? null])).rows;
    return { results, options };
  });
}
