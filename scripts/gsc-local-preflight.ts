/** LOCAL-ONLY safety gate and a read-only site-state backup before migration 017. */
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pool,rows} from '../server/db';

async function main(){
  const host=(process.env.DB_HOST||'127.0.0.1').trim().toLowerCase();
  const origin=process.env.SITE_ORIGIN||'http://localhost:3000';
  const allowed=['127.0.0.1','localhost','::1'];
  const url=new URL(origin);
  if(!allowed.includes(host)||process.env.DB_DIALECT?.toLowerCase()==='tidb'||process.env.DB_SSL==='true'
    ||process.env.VERCEL==='1'||process.env.RML_RUNTIME==='serverless'
    ||url.protocol!=='http:'||!allowed.includes(url.hostname)||url.pathname!=='/'||url.search||url.hash){
    throw new Error('REFUSED: this upgrade can migrate an independent LOCAL MySQL database only. Check DB_HOST, DB_DIALECT, DB_SSL, SITE_ORIGIN, and VERCEL/RML_RUNTIME.');
  }
  const [identity]=await rows<{name:string}>('SELECT DATABASE() AS name');
  if(!identity?.name)throw new Error('No local MySQL database is selected.');
  const [state]=await rows<{draft:unknown;published:unknown;version:number;published_at:Date|null}>(
    'SELECT draft,published,version,published_at FROM site_state WHERE id=1');
  if(!state)throw new Error('Local site_state is missing. Migrate your existing website before adding Search Console.');
  const backup=resolve('.raisul-backups','gsc-before-migration-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(4).toString('hex'));
  await mkdir(backup,{recursive:true});
  await writeFile(join(backup,'site-state.json'),JSON.stringify({database:identity.name,siteOrigin:origin,
    savedAt:new Date().toISOString(),siteState:state},null,2),{encoding:'utf8',flag:'wx',mode:0o600});
  console.log('LOCAL database verified:',identity.name);
  console.log('Read-only CMS backup written:',backup);
}
main().catch(error=>{console.error((error as Error).message);process.exitCode=1;}).finally(()=>pool.end());
