import Link from 'next/link';

export default function NotFound() {
  return <main className="wrap"><div className="page-heading">
    <h1>Pagina non disponibile</h1><p>Controlla l’indirizzo o torna alla Home.</p>
    <Link href="/" className="button primary">Vai alla Home</Link>
  </div></main>;
}
