import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
const dataDir=await mkdtemp(path.join(tmpdir(),'truth-academy-test-'));
const base='http://127.0.0.1:3158';
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3158'],{
 env:{...process.env,ACADEMY_MODE:'demo',ACADEMY_DEMO_DATA_DIR:dataDir,VERCEL:'',ACADEMY_AUTH_URL:'',ACADEMY_AUTH_KEY:'',ACADEMY_DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
let logs='';server.stdout.on('data',x=>logs+=x);server.stderr.on('data',x=>logs+=x);
let browser;
let checks=0;
const pass=name=>{checks++;console.log('PASS '+name)};
try {
 for(let i=0;i<100;i++) {if(server.exitCode!==null)throw new Error(logs);try{const r=await fetch(base+'/login');if(r.ok)break}catch{}if(i===99)throw new Error('Local server did not start');await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({headless:true,...(process.env.ACADEMY_BROWSER_CHANNEL?{channel:process.env.ACADEMY_BROWSER_CHANNEL}:{})});
 const page=await browser.newPage();
 // The browser may only talk to the isolated local app during the test.
 await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 async function login(name,password='TruthDemo2026!') {
  await page.goto(base+'/login');await page.waitForLoadState('networkidle');
  await page.getByLabel('Email',{exact:true}).fill(name+'@academy.test');
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Accedi'}).click();
  await page.waitForURL(u=>u.pathname!=='/login'||u.search.length>0);
 }
 async function logout(){await page.getByRole('button',{name:'Esci',exact:true}).click();await page.waitForURL(base+'/login')}
 await page.goto(base+'/progressi');assert.equal(page.url(),base+'/login');pass('anonymous redirect');
 await login('anna','wrong');assert.ok(page.url().includes('credentials'));pass('invalid credentials rejected');
 await login('paolo');assert.ok(page.url().includes('access'));pass('disabled account rejected');
 await login('anna');assert.equal(page.url(),base+'/');pass('demo login');
 const cookie=(await page.context().cookies()).find(c=>c.name==='truth_academy_session');assert.ok(cookie.httpOnly);assert.equal(cookie.sameSite,'Lax');pass('cookie protections');
 await page.goto(base+'/percorsi/basi-vendita');await page.getByRole('button',{name:'Apri lezione'}).first().click();await page.waitForURL(base+'/lezioni/video-00');pass('lesson opening');
 const video=page.locator('video').first();
 await video.evaluate(async v=>{v.muted=true;await v.play()});
 await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0.1);
 await page.waitForFunction(()=>document.querySelector('video')?.ended,{},{timeout:20000});
 assert.equal(await video.evaluate(v=>v.error),null);pass('video playback reaches end');
 await page.locator('input[value="00a1"]').check();await page.locator('input[value="00b2"]').check();await page.getByRole('button',{name:'Invia risposte'}).click();await page.waitForURL(/tentativo=/);
 assert.match(await page.locator('[role=status]').innerText(),/Quiz superato.*100%/);pass('quiz submission 100%');
 await page.goto(base+'/progressi');assert.match(await page.locator('table').innerText(),/1\/4/);pass('personal progress persisted');
 const denied=await page.goto(base+'/monitoraggio');assert.equal(denied.status(),404);pass('seller report access denied');
 await page.goto(base+'/');await logout();pass('logout');
 await login('elena');await page.goto(base+'/monitoraggio');const am=await page.locator('table').innerText();assert.ok(am.includes('Anna Rossi'));assert.ok(!am.includes('Marco Bianchi'));pass('AM scope');
 await logout();await login('luca');await page.goto(base+'/monitoraggio');assert.equal(await page.locator('tbody tr').count(),3);pass('sales manager scope');
 await page.locator('select[name=status]').selectOption('in-corso');await page.getByRole('button',{name:'Filtra',exact:true}).click();await page.waitForURL(/status=in-corso/);assert.equal(await page.locator('tbody tr').count(),1);pass('report filtering');
 console.log(`${checks} browser checks passed`);
} catch(error){console.error(logs);throw error}
finally {
 await browser?.close();
 if(server.exitCode===null){
  const exited=once(server,'exit');
  const timeout=setTimeout(()=>server.kill('SIGKILL'),5000);timeout.unref();
  server.kill('SIGTERM');await exited;clearTimeout(timeout);
 }
 await rm(dataDir,{recursive:true,force:true});
}
