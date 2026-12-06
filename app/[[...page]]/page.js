import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { beginLesson, login, logout, submit } from '../actions';
import { currentActor, canMonitor, roleLabels } from '../../lib/auth.mjs';
import { demo } from '../../lib/db.mjs';
import { catalog, courseDetail, lessonDetail, report } from '../../lib/learning.mjs';

export const dynamic = 'force-dynamic';

const statusLabels = { 'da-iniziare': 'Da iniziare', 'in-corso': 'In corso', completato: 'Completato' };
const outcomeLabels = { superato: 'Superato', 'non-superato': 'Non superato', 'nessun-tentativo': 'Nessun tentativo' };
const loginErrors = {
  credentials: 'Controlla l’indirizzo email e la password.',
  access: 'Il tuo account non è abilitato a Truth Academy.',
  service: 'Accesso temporaneamente indisponibile. Riprova tra poco.',
};
const date = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeZone: 'Europe/Rome' });
const formatDate = value => value ? date.format(new Date(value)) : '—';

function Brand() {
  return <Link className="brand" href="/"><span className="mark" aria-hidden="true">T</span><span>Truth <b>Academy</b></span></Link>;
}

function Login({ error }) {
  return <main className="login">
    <div className="login-form">
      <Brand />
      <div className="login-body">
        <h1>Accedi a<br />Truth Academy</h1>
        <p>{demo ? 'Usa un account fittizio per provare il percorso.' : 'Usa le stesse credenziali aziendali con cui accedi a VERUM.'}</p>
        {loginErrors[error] && <p role="alert" className="notice error">{loginErrors[error]}</p>}
        <form action={login}>
          <label>Email <input autoComplete="username" name="email" type="email" required maxLength={254} placeholder={demo ? 'anna@academy.test' : undefined} /></label>
          <label>Password <input autoComplete="current-password" name="password" type="password" required maxLength={1000} /></label>
          <button className="button primary">Accedi <span aria-hidden="true">→</span></button>
        </form>
        {demo && <details className="demo-help"><summary>Account di collaudo</summary>
          <p>Venditore: <code>anna@academy.test</code><br />Area Manager: <code>elena@academy.test</code><br />Sales Manager: <code>luca@academy.test</code><br />Password comune: <code>TruthDemo2026!</code></p></details>}
      </div>
      <small>Truth S.r.l.</small>
    </div>
    <div className="login-art"><div><span>FORMAZIONE TRUTH</span><p>Le basi<br />della vendita.</p></div></div>
  </main>;
}

function Frame({ actor, section, children }) {
  const links = [['/', 'Home'], ['/catalogo', 'Catalogo'], ['/progressi', 'I miei progressi']];
  if (canMonitor(actor.role)) links.push(['/monitoraggio', 'Monitoraggio']);
  return <>
    <header className="top"><div className="nav">
      <Brand />
      <nav aria-label="Navigazione principale">
        {links.map(([href, title]) => <Link key={href} aria-current={href === section ? 'page' : undefined} href={href}>{title}</Link>)}
      </nav>
      <div className="identity"><div><b>{actor.name}</b><span>{roleLabels[actor.role]}</span></div>
        <form action={logout}><button className="exit" aria-label="Esci" title="Esci">Esci</button></form>
      </div>
    </div></header>
    <main className="wrap">{demo && <p className="demo-flag">Ambiente di collaudo · Dati fittizi</p>}{children}</main>
    <footer className="footer"><span>Truth Academy</span><span>Truth S.r.l.</span></footer>
  </>;
}

function Status({ value }) {
  return <span className={'badge ' + value}>{statusLabels[value]}</span>;
}

function CourseCard({ course }) {
  return <article className="course-card">
    <p className="card-label">{course.published ? 'Percorso formativo' : 'In preparazione'}</p>
    <h2>{course.title}</h2>
    <p>{course.description}</p>
    {course.assigned ? <Link className="text-link" href={'/percorsi/' + course.id}>Apri percorso <span aria-hidden="true">→</span></Link> :
      course.published && <span className="card-label">Da assegnare</span>}
  </article>;
}

function Home({ actor, courses }) {
  const assigned = courses.filter(course => course.assigned);
  const lead = assigned.find(course => !course.completed_at) ?? assigned[0];
  const manager = canMonitor(actor.role);
  return <>
    <section className="hero">
      <div className="hero-copy">
        <p className="eyebrow">TRUTH ACADEMY</p>
        <h1>Ciao, {actor.name.split(' ')[0]}.</h1>
        <p>{manager ? 'Segui lo stato della formazione e gli esiti dei quiz del tuo perimetro.' : 'Accedi ai tuoi percorsi e metti in pratica quello che impari in negozio.'}</p>
        <Link className="button primary" href={manager ? '/monitoraggio' : lead ? '/percorsi/' + lead.id : '/catalogo'}>
          {manager ? 'Apri monitoraggio' : lead?.started_at && !lead.completed_at ? 'Continua il percorso' : lead ? 'Apri il percorso' : 'Apri il catalogo'} <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="hero-art" aria-hidden="true"><div /><div /><div /></div>
    </section>
    <section className="block">
      <div className="section-head"><h2>I tuoi percorsi</h2><Link className="text-link" href="/catalogo">Vai al catalogo <span aria-hidden="true">→</span></Link></div>
      {assigned.length ? <div className="grid">{assigned.map(course => <CourseCard key={course.id} course={course} />)}</div> :
        <p className="empty">Al momento non hai percorsi assegnati.</p>}
    </section>
  </>;
}

function Catalog({ courses }) {
  return <>
    <div className="page-heading"><h1>Catalogo</h1><p>Scegli un percorso tra quelli assegnati.</p></div>
    <div className="grid">{courses.map(course => <CourseCard key={course.id} course={course} />)}</div>
  </>;
}

function Course({ course }) {
  const completed = course.lessons.filter(lesson => lesson.completed_at).length;
  return <>
    <Link className="text-link back" href="/catalogo">← Catalogo</Link>
    <div className="page-heading"><h1>{course.title}</h1><p>{course.description}</p></div>
    <div className="progress-banner"><strong>{completed} di {course.lessons.length} lezioni completate</strong>
      <progress aria-label="Lezioni completate" max={course.lessons.length || 1} value={completed} />
      <Status value={course.completed_at ? 'completato' : course.started_at ? 'in-corso' : 'da-iniziare'} />
    </div>
    <div className="lesson-list">
      {course.lessons.map(lesson => <article className="lesson-row" key={lesson.id}>
        <span className="lesson-number">{String(lesson.position).padStart(2, '0')}</span>
        <div><h2>{lesson.title}</h2><p>{lesson.summary} · {lesson.minutes} min</p></div>
        <form action={beginLesson}><input type="hidden" name="lesson" value={lesson.id} />
          <button className="button secondary">{lesson.completed_at ? 'Rivedi' : 'Apri lezione'} <span aria-hidden="true">→</span></button></form>
      </article>)}
    </div>
  </>;
}

function Lesson({ lesson, query }) {
  const videos = lesson.media.filter(item => item.kind === 'video');
  const materials = lesson.media.filter(item => item.kind === 'materiale');
  const attempt = lesson.attempts.find(item => item.id === query.tentativo);
  return <>
    <Link className="text-link back" href={'/percorsi/' + lesson.course_id}>← {lesson.course_title}</Link>
    <div className="page-heading"><p className="eyebrow">VIDEO {String(lesson.position).padStart(2, '0')} · {lesson.minutes} MIN</p>
      <h1>{lesson.title}</h1><p>{lesson.summary}</p></div>
    <div className="lesson-layout">
      <section aria-label="Video e materiali">
        {videos.length ? videos.map(video => <figure className="player" key={video.id}>
          <video controls playsInline preload="metadata" aria-label={video.label} src={video.url}>
            Il tuo browser non supporta questo player.
          </video><figcaption>{video.demo ? 'Video segnaposto · Il filmato definitivo sarà caricato successivamente.' : video.label}</figcaption>
        </figure>) : <p className="empty">Video in preparazione.</p>}
        <article className="paper"><h2>Materiale della lezione</h2><p>{lesson.body}</p>
          {materials.length > 0 && <ul>{materials.map(item => <li key={item.id}><a href={item.url}>{item.label}</a></li>)}</ul>}</article>
      </section>
      <section id="quiz" className="paper quiz"><h2>Quiz di verifica</h2><p>Soglia di superamento {lesson.pass_percent}%.</p>
        {query.errore && <p role="alert" className="notice error">Il quiz è cambiato o alcune risposte non sono valide. Compilalo nuovamente.</p>}
        {attempt && <p role="status" className={'notice ' + (attempt.passed ? 'success' : 'error')}>
          {attempt.passed ? 'Quiz superato' : 'Quiz non superato'} · {attempt.score}%
        </p>}
        {lesson.questions.length > 0 ? <form action={submit}>
          <input type="hidden" name="lesson" value={lesson.id} />
          <input type="hidden" name="revision" value={lesson.revision} />
          <input type="hidden" name="request" value={randomUUID()} />
          {lesson.questions.map(question => <fieldset key={question.id}><legend>{question.prompt}</legend>
            {question.options.map(option => <label className="option" key={option.id}>
              <input type="radio" name={'answer.' + question.id} value={option.id} required /> {option.label}
            </label>)}
          </fieldset>)}
          <button className="button primary">{attempt ? 'Invia nuovo tentativo' : 'Invia risposte'}</button>
        </form> : <p>Quiz in preparazione.</p>}
        {lesson.attempts.length > 0 && <details className="attempts"><summary>Ultimi tentativi</summary>
          <ul>{lesson.attempts.map(item => <li key={item.id}>{formatDate(item.submitted_at)} · {item.score}% · {item.passed ? 'Superato' : 'Non superato'}</li>)}</ul></details>}
      </section>
    </div>
  </>;
}

function Filter({ title, name, value, choices }) {
  return <label>{title}<select name={name} defaultValue={value ?? ''}><option value="">Tutti</option>
    {choices.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>;
}

function Reports({ data, filters, manager }) {
  const people = [...new Map(data.options.map(row => [row.person_id, row.name]))];
  const courses = [...new Map(data.options.map(row => [row.course_id, row.title]))];
  return <>
    <div className="page-heading"><h1>{manager ? 'Monitoraggio' : 'I miei progressi'}</h1>
      <p>{manager ? 'Avanzamento dei percorsi e risultato dell’ultimo quiz per ogni persona del tuo perimetro.' : 'Controlla le lezioni completate e i risultati dei tuoi percorsi.'}</p>
    </div>
    {manager && <form className="filters" action="/monitoraggio">
      <Filter title="Venditore" name="person" value={filters.person} choices={people} />
      <Filter title="Corso" name="course" value={filters.course} choices={courses} />
      <Filter title="Stato" name="status" value={filters.status} choices={Object.entries(statusLabels)} />
      <Filter title="Esito ultimo quiz" name="outcome" value={filters.outcome} choices={Object.entries(outcomeLabels)} />
      <button className="button primary">Filtra</button><Link className="text-link" href="/monitoraggio">Azzera</Link>
    </form>}
    {data.results.length ? <div className="report-scroll"><table>
      <thead><tr>{manager && <th scope="col">Venditore</th>}<th scope="col">Corso</th><th scope="col">Stato</th><th scope="col">Lezioni</th>
        <th scope="col">Ultimo quiz</th><th scope="col">Inizio</th><th scope="col">Completamento</th></tr></thead>
      <tbody>{data.results.map(row => <tr key={row.person_id + ':' + row.course_id}>
        {manager && <th scope="row">{row.name}</th>}
        <td>{manager ? row.title : <Link className="text-link" href={'/percorsi/' + row.course_id}>{row.title}</Link>}</td>
        <td><Status value={row.status} /></td><td>{String(row.lessons_completed)}/{String(row.lesson_count)}</td>
        <td>{row.passed === null ? '—' : <>{row.score}% · {row.passed ? 'Superato' : 'Non superato'}<small>{String(row.total_attempts)} tentativi</small></>}</td>
        <td>{formatDate(row.started_at)}</td><td>{formatDate(row.completed_at)}</td>
      </tr>)}</tbody>
    </table></div> : <p className="empty">{manager ? 'Nessun risultato per i filtri selezionati.' : 'Non hai ancora percorsi assegnati.'}</p>}
  </>;
}

export default async function Page({ params, searchParams }) {
  const { page = [] } = await params;
  const raw = await searchParams;
  const query = Object.fromEntries(Object.entries(raw).filter(([, value]) => typeof value === 'string'));
  const [route, id] = page;
  const actor = await currentActor();
  if (route === 'login' && page.length === 1) {
    if (actor) redirect('/');
    return <Login error={query.errore} />;
  }
  if (!actor) redirect('/login');
  let content;
  let section = '/' + (route ?? '');
  if (page.length === 0) content = <Home actor={actor} courses={await catalog(actor)} />;
  else if (route === 'catalogo' && page.length === 1) content = <Catalog courses={await catalog(actor)} />;
  else if (route === 'percorsi' && page.length === 2) {
    const course = await courseDetail(actor, id);
    if (!course) notFound();
    content = <Course course={course} />;
    section = '/catalogo';
  } else if (route === 'lezioni' && page.length === 2) {
    const lesson = await lessonDetail(actor, id);
    if (!lesson) notFound();
    content = <Lesson lesson={lesson} query={query} />;
    section = '/catalogo';
  } else if (route === 'progressi' && page.length === 1) content = <Reports data={await report(actor, {}, true)} />;
  else if (route === 'monitoraggio' && page.length === 1 && canMonitor(actor.role)) {
    const filters = Object.fromEntries(['person','course','status','outcome'].filter(key => query[key]).map(key => [key, query[key]]));
    content = <Reports data={await report(actor, filters)} filters={filters} manager />;
  } else notFound();
  return <Frame actor={actor} section={section}>{content}</Frame>;
}
