import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {seedDemo,runAs} from '../lib/db.mjs';
test('Academy learning and authorization', async t => {
const db=new PGlite(); await seedDemo(db);
const id=n=>'10000000-0000-4000-8000-00000000000'+n;
const actor=(n,role,scope=[])=>({id:id(n),role,scope});
const anna=actor(1,'venditore');
const query=(a,sql,args=[])=>db.transaction(tx=>runAs(tx,a,t=>t.query(sql,args)));
t.after(()=>db.close());
const check=(name,fn)=>t.test(name,fn);
await check('migration and seed',async()=>assert.equal((await db.query('select count(*)::int n from academy.lessons')).rows[0].n,4));
await check('seller sees only own profile',async()=>assert.deepEqual((await query(anna,'select id from academy.people')).rows.map(x=>x.id),[id(1)]));
await check('AM sees assigned seller only',async()=>assert.deepEqual((await query(actor(3,'area_manager',[id(1)]),'select person_id from academy.assignments')).rows.map(x=>x.person_id),[id(1)]));
await check('manager sees all 3 assignments',async()=>assert.equal((await query(actor(4,'sales_manager'),'select * from academy.assignments')).rows.length,3));
await check('disabled user denied',async()=>assert.equal((await query(actor(8,'venditore'),'select * from academy.people')).rows.length,0));
await check('role spoofing denied',async()=>assert.equal((await query(actor(1,'supermaster'),'select * from academy.people')).rows.length,0));
await check('answer keys inaccessible',async()=>assert.rejects(query(anna,'select * from academy.correct_options'),e=>e.code==='42501'));
await check('direct progress write denied',async()=>assert.rejects(query(anna,'update academy.progress set completed_at=now()'),e=>e.code==='42501'));
await check('unassigned lesson rejected',async()=>assert.rejects(query(actor(4,'sales_manager'),'select academy.start_lesson($1)',['video-00']),e=>e.code==='42501'));
const submit=(lesson,answers,revision=1,request=randomUUID())=>query(anna,'select * from academy.submit_quiz($1,$2,$3,$4::jsonb)',[lesson,revision,request,JSON.stringify(answers)]);
await check('start lesson',async()=>{await query(anna,'select academy.start_lesson($1)',['video-00']); assert.ok((await query(anna,'select started_at from academy.assignments')).rows[0].started_at)});
await check('invalid revision rejected',async()=>assert.rejects(submit('video-00',{q00a:'00a1',q00b:'00b2'},2),e=>e.code==='22023'));
await check('missing answer rejected',async()=>assert.rejects(submit('video-00',{q00a:'00a1'}),e=>e.code==='22023'));
await check('foreign answer rejected',async()=>assert.rejects(submit('video-00',{q00a:'01a1',q00b:'00b2'}),e=>e.code==='22023'));
await check('failed quiz 50%',async()=>assert.deepEqual((await submit('video-00',{q00a:'00a1',q00b:'00b1'})).rows,[{score:50,passed:false}]));
await check('failed quiz does not complete lesson',async()=>assert.equal((await query(anna,"select completed_at from academy.progress where lesson_id='video-00'")).rows[0].completed_at,null));
const request=randomUUID();
await check('successful quiz and retry idempotency',async()=>{await submit('video-00',{q00a:'00a1',q00b:'00b2'},1,request); await submit('video-00',{q00a:'00a1',q00b:'00b2'},1,request); assert.equal((await query(anna,'select id from academy.attempts')).rows.length,2)});
await check('all lessons complete course',async()=>{for(const [l,a] of [['video-01',{q01a:'01a2',q01b:'01b1'}],['video-02',{q02a:'02a2',q02b:'02b1'}],['video-03',{q03a:'03a2',q03b:'03b1'}]]) await submit(l,a); assert.ok((await query(anna,'select completed_at from academy.assignments')).rows[0].completed_at)});
await check('later failure preserves completion',async()=>{await submit('video-00',{q00a:'00a2',q00b:'00b1'});assert.ok((await query(anna,'select completed_at from academy.assignments')).rows[0].completed_at)});


});
