import { readFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';

export const demo = process.env.ACADEMY_MODE === 'demo' && !process.env.VERCEL;
const cache = globalThis;

export async function seedDemo(database) {
  for (const file of ['migrations/001_academy.sql', 'content.sql', 'demo.sql']) {
    await database.exec(await readFile(path.join(process.cwd(), 'db', file), 'utf8'));
  }
}

async function demoDatabase() {
  const { PGlite } = await import('@electric-sql/pglite');
  const database = new PGlite(process.env.ACADEMY_DEMO_DATA_DIR || path.join(process.cwd(), '.academy-demo'));
  try {
    const result = await database.query("select to_regclass('academy.people') is not null as ready");
    if (!result.rows[0].ready) await seedDemo(database);
    // Repair the old empty placeholder only in the isolated demo database.
    await database.query("update academy.media set url='/demo-academy.webm' where demo and url='/demo-academy.mp4'");
    return database;
  } catch (error) {
    await database.close();
    throw error;
  }
}

async function useConnection(work) {
  if (demo) {
    cache.academyDemo ??= demoDatabase();
    return (await cache.academyDemo).transaction(work);
  }
  if (!process.env.ACADEMY_DATABASE_URL) throw new Error('Academy database is not configured');
  cache.academyPool ??= new pg.Pool({
    connectionString: process.env.ACADEMY_DATABASE_URL, max: 3, connectionTimeoutMillis: 5000,
  });
  const client = await cache.academyPool.connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

// Each DB transaction receives only identity and scope already verified by the server.
export async function runAs(transaction, identity, work) {
  await transaction.query('set local role academy_app');
  await transaction.query(
    "select set_config('academy.actor', $1, true), set_config('academy.role', $2, true), set_config('academy.scope', $3, true)",
    [identity.id, identity.role, JSON.stringify(identity.scope ?? [])],
  );
  return work(transaction);
}

export function asActor(identity, work) {
  return useConnection(transaction => runAs(transaction, identity, work));
}
