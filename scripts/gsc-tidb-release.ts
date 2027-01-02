/**
 * PRODUCTION TIDB: explicit GSC-only migration, never using localhost .env.
 * Invoke through Migrate-Raisul-GSC-TiDB.ps1 with a temporary Vercel production env file.
 * Does not copy local CMS, article content, Google credentials, or OAuth connections.
 */
import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pool,rows} from '../server/db';
import {loadMigrations,migrateDatabase,migrationChecksum} from '../server/migrations';
import {assertGscTidbTarget,assertGscMigrationHistory} from './gsc-tidb-guard.mjs';

const arg=(name:string)=>process.argv.find(x=>x.startsWith(name+'='))?.slice(name.length+1);
const apply=process.argv.includes('--apply');
const check=process.argv.includes('--check');
if(apply===check)throw Error('Use one of --check or --apply.');
if(apply && arg('--confirm')!=='GSC_MIGRATIONS_017_018_ONLY')throw Error('Production upgrade requires --confirm=GSC_MIGRATIONS_017_018_ONLY.');

async function main(){
  const target=assertGscTidbTarget(process.env,{
    host:arg('--expected-host'),database:arg('--expected-db'),origin:arg('--expected-origin'),
  });
  const [identity]=await rows<{db:string}>('SELECT DATABASE() AS db');
  if(identity?.db!==target.database)throw Error('The connected SQL database does not match the approved target.');
  const history=await rows<{version:number;name:string;checksum:string;applied_at:Date|null}>(
    'SELECT version,name,checksum,applied_at FROM schema_migrations ORDER BY version');
  const files=await loadMigrations();
  const pending=assertGscMigrationHistory(history,files.map(m=>({...m,checksum:migrationChecksum(m.sql)})));
  console.log('Production TiDB target (NO CREDENTIALS PRINTED):',target.host+'/'+target.database);
  console.log('Live canonical origin:',target.origin);
  console.log('Next GSC-only migrations:',pending.length?pending.join(', '):'none; 017/018 already applied');
  if(!apply){
    console.log('DRY RUN COMPLETE. No production writes were performed.');
    return;
  }
  if(pending.length){
    const [state]=await rows<{draft:unknown;published:unknown;version:number;published_at:Date|null}>(
      'SELECT draft,published,version,published_at FROM site_state WHERE id=1');
    if(!state)throw Error('Production site_state is missing. Production update refused.');
    const folder=resolve('.raisul-backups','gsc-tidb-production-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(4).toString('hex'));
    await mkdir(folder,{recursive:true,mode:0o700});
    await writeFile(join(folder,'site-and-migrations.json'),JSON.stringify({host:target.host,database:target.database,
      siteOrigin:target.origin,createdAt:new Date().toISOString(),site_state:state,schema_migrations:history},null,2),
      {flag:'wx',mode:0o600});
    console.log('Pre-migration website-content backup:',folder);
    // The complete migrator verifies all checksums and refuses incomplete/unknown history.
    // The guarded history above ensures ONLY migrations 017 and/or 018 may remain pending.
    const completed=await migrateDatabase();
    if(completed.some(v=>v!==17&&v!==18))throw Error('Unexpected migration beyond GSC scope detected.');
    console.log('Applied production migrations:',completed.join(', '));
  }
  const ready=await rows<{name:string}>(`SELECT TABLE_NAME AS name FROM information_schema.tables
    WHERE table_schema=DATABASE() AND TABLE_NAME IN ('gsc_connection','gsc_oauth_state','gsc_report_cache','gsc_settings')`);
  const names=new Set(ready.map(x=>x.name));
  for(const name of ['gsc_connection','gsc_oauth_state','gsc_report_cache','gsc_settings']){
    if(!names.has(name))throw Error('Migration result needs inspection: missing '+name);
  }
  const after=await rows<{version:number;applied_at:Date|null}>(
    'SELECT version,applied_at FROM schema_migrations WHERE version IN (17,18) ORDER BY version');
  if(after.length!==2||after.some(x=>!x.applied_at))throw Error('Production migration records are incomplete.');
  console.log('SUCCESS: TiDB GSC schema 017/018 verified; all existing production site data retained.');
  console.log('NEXT: deploy the SAME tested code to the correct Vercel project, configure its GSC_TOKEN_KEY and connect Google in the live Admin Panel.');
}
main().catch(error=>{console.error('GSC TiDB production migration refused or failed:',(error as Error).message);process.exitCode=1;})
  .finally(()=>pool.end());
