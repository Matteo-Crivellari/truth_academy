import {spawn} from 'node:child_process';
const mode=process.argv[2]??'dev';
if (!['dev','start'].includes(mode)) throw new Error('Use dev or start');
// This entry point always uses fake identities and the local embedded database.
const child=spawn(process.execPath,['node_modules/next/dist/bin/next',mode,'--hostname','127.0.0.1','--port','3147'],{
 stdio:'inherit',env:{...process.env,ACADEMY_MODE:'demo',VERCEL:'',ACADEMY_AUTH_URL:'',ACADEMY_AUTH_KEY:'',ACADEMY_DATABASE_URL:''},
});
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>child.kill(signal));
child.on('exit',code=>process.exit(code??0));
