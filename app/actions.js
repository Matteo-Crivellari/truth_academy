'use server';

import { redirect, notFound } from 'next/navigation';
import { currentActor, signIn, signOut } from '../lib/auth.mjs';
import { asActor } from '../lib/db.mjs';

function slug(form, key) {
  const value = form.get(key);
  if (typeof value !== 'string' || !/^[a-z0-9-]{1,80}$/.test(value)) notFound();
  return value;
}

export async function login(form) {
  const email = form.get('email');
  const password = form.get('password');
  if (typeof email !== 'string' || !email.trim() || email.length > 254 ||
      typeof password !== 'string' || !password || password.length > 1000) {
    redirect('/login?errore=credentials');
  }
  let error;
  try {
    error = await signIn(email.trim().toLowerCase(), password);
  } catch {
    error = 'service';
  }
  redirect(error ? '/login?errore=' + error : '/');
}

export async function logout() {
  await signOut();
  redirect('/login');
}

async function user() {
  const actor = await currentActor();
  if (!actor) redirect('/login');
  return actor;
}

export async function beginLesson(form) {
  const id = slug(form, 'lesson');
  const actor = await user();
  try {
    await asActor(actor, tx => tx.query('select academy.start_lesson($1)', [id]));
  } catch (error) {
    if (error.code === '42501') notFound();
    throw error;
  }
  redirect('/lezioni/' + id);
}

export async function submit(form) {
  const id = slug(form, 'lesson');
  const revision = Number(form.get('revision'));
  const requestId = form.get('request');
  const route = '/lezioni/' + id;
  if (!Number.isInteger(revision) || revision < 1 || revision > 2147483647 ||
      typeof requestId !== 'string' || !/^[a-f0-9-]{36}$/.test(requestId)) redirect(route + '?errore=quiz');
  const responses = Object.create(null);
  for (const [key, value] of form) {
    if (!key.startsWith('answer.')) continue;
    if (typeof value !== 'string' || Object.hasOwn(responses, key.slice(7))) redirect(route + '?errore=quiz');
    responses[key.slice(7)] = value;
  }
  const actor = await user();
  try {
    await asActor(actor, tx => tx.query('select * from academy.submit_quiz($1,$2,$3,$4::jsonb)',
      [id, revision, requestId, JSON.stringify(responses)]));
  } catch (error) {
    if (error.code === '42501') notFound();
    if (['22023', '22P02', '23505'].includes(error.code)) redirect(route + '?errore=quiz');
    throw error;
  }
  redirect(route + '?tentativo=' + requestId + '#quiz');
}
