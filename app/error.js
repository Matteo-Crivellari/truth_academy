'use client';

export default function ErrorPage({ reset }) {
  return <main className="wrap"><div className="page-heading">
    <h1>Truth Academy è temporaneamente indisponibile</h1><p>Riprova tra poco.</p>
    <button className="button primary" onClick={reset}>Riprova</button>
  </div></main>;
}
