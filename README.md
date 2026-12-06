# Truth Academy

Piattaforma formativa recuperata dal lavoro locale del 21 novembre 2026. La cronologia conserva la copia originale prima degli aggiornamenti.

## Collaudo locale

Richiede Node.js 22 o successivo e npm.

```sh
npm ci
npm run demo
```

Aprire http://127.0.0.1:3147. L'avvio `demo` forza account fittizi e database PGlite locale, azzerando i collegamenti ai servizi aziendali. Non modifica VERUM. I dati persistono nella cartella esclusa da Git `.academy-demo`.

Account demo: `anna@academy.test` (venditore), `elena@academy.test` (Area Manager), `luca@academy.test` (Sales Manager). Password comune esclusivamente dimostrativa: `TruthDemo2026!`.

Il breve filmato incluso è un segnaposto di collaudo, non un contenuto formativo approvato. Le quattro lezioni e i quiz sono contenuti iniziali da validare.

## Verifiche

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm audit
```

Il test browser avvia autonomamente il server compilato su 127.0.0.1:3158, usa un database temporaneo nuovo e lo rimuove al termine. Può usare Chrome installato con `ACADEMY_BROWSER_CHANNEL=chrome npm run test:browser`. Verifica anche che il video venga effettivamente riprodotto fino alla fine.

Per provare manualmente la build: `npm run demo:start` dopo `npm run build`.

## Servizi reali: non configurati

Il percorso live richiede `ACADEMY_AUTH_URL`, `ACADEMY_AUTH_KEY` e `ACADEMY_DATABASE_URL`, oltre a profili e assegnazioni Academy coerenti con le identità aziendali. L'ambiente reale non è stato collaudato. Non riutilizzare il database VERUM per le tabelle Academy.

`db/migrations/001_academy.sql` crea ruolo e schema; non è uno script idempotente. `db/content.sql` carica i contenuti iniziali. `db/demo.sql` serve esclusivamente per utenti fittizi locali. Nessuno script applica automaticamente migrazioni a un database remoto.

Per decisione dell'utente, il collaudo resta locale. Nessun deploy o nuovo progetto cloud è previsto da questa configurazione.
