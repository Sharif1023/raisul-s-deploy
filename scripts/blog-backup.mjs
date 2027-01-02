/** Encrypted full database + DB-hosted media snapshot. External scheduler required.
 * Needs MySQL 8 client tools in PATH. Never writes an unencrypted backup file. */
import {spawn} from 'node:child_process';
import {randomBytes,createCipheriv} from 'node:crypto';
import {createGzip} from 'node:zlib';
import {mkdtemp,mkdir,writeFile,appendFile,rename,readdir,stat,unlink,rm} from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {pipeline} from 'node:stream/promises';

export const magic=Buffer.from('RML-BACKUP-v1\n');
const required=(name)=>{const value=process.env[name];if(!value?.trim())throw new Error(name+' must be configured.');return value.trim();};
export function backupKey(){const key=required('BACKUP_ENCRYPTION_KEY');if(!/^[a-f0-9]{64}$/i.test(key))throw new Error('BACKUP_ENCRYPTION_KEY must be a private 32-byte / 64-character hex value.');return Buffer.from(key,'hex');}
export function databaseName(){const name=process.env.DB_NAME||'raisul';if(!/^[a-zA-Z0-9_-]{1,64}$/.test(name))throw new Error('Unsafe DB_NAME.');return name;}
export async function mysqlClientCredentials(){
  const dir=await mkdtemp(join(tmpdir(),'rml-mysql-'));
  const value=(source)=>'"'+String(source||'').replace(/[\\"]/g,'\\$&').replace(/[\r\n]/g,'')+'"';
  const ini=['[client]','host='+value(process.env.DB_HOST||'127.0.0.1'),'port='+Number(process.env.DB_PORT||3306),
    'user='+value(process.env.DB_USER||'raisul'),'password='+value(process.env.DB_PASSWORD||''),'default-character-set=utf8mb4'];
  if(process.env.DB_DIALECT==='tidb'||process.env.DB_SSL==='true')ini.push('ssl-mode=VERIFY_IDENTITY');
  if(process.env.DB_SSL_CA){
    const ca=process.env.DB_SSL_CA.replaceAll('\\n','\n').trim();
    if(!ca.startsWith('-----BEGIN CERTIFICATE-----'))throw new Error('DB_SSL_CA must contain the PEM certificate content.');
    const caFile=join(dir,'ca.pem');await writeFile(caFile,ca+'\n',{mode:0o600});
    ini.push('ssl-ca='+value(caFile));
  }
  const file=join(dir,'options.cnf');await writeFile(file,ini.join('\n')+'\n',{mode:0o600});
  return {file,cleanup:()=>rm(dir,{recursive:true,force:true})};
}
function processFinished(child){
  let message='';child.stderr.on('data',chunk=>{message=(message+String(chunk)).slice(-1200);});
  return new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',code=>code===0?resolve():reject(new Error('MySQL client exited with '+code+': '+message.replace(/password\S*/ig,'[credentials redacted]'))));});
}
export async function backup(){
  const key=backupKey();const db=databaseName();
  const directory=resolve(required('SECURITY_BACKUP_DIR'));
  await mkdir(directory,{recursive:true,mode:0o700});
  const basename='raisul-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(4).toString('hex')+'.rmlbak';
  const output=join(directory,basename),temporary=output+'.partial';
  const credentials=await mysqlClientCredentials();
  const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(magic);
  let dump;
  try{
    await writeFile(temporary,Buffer.concat([magic,iv]),{mode:0o600,flag:'wx'});
    dump=spawn('mysqldump',['--defaults-extra-file='+credentials.file,'--single-transaction','--quick','--skip-lock-tables',
      '--routines','--triggers','--add-drop-table',db],{stdio:['ignore','pipe','pipe']});
    const done=processFinished(dump);
    try{await pipeline(dump.stdout,createGzip({level:6}),cipher,createWriteStream(temporary,{flags:'a',mode:0o600}));await done;}
    catch(error){dump.kill();await done.catch(()=>{});throw error;}
    await appendFile(temporary,cipher.getAuthTag());
    await rename(temporary,output);
    console.log('Encrypted backup completed:',output,'(includes site_state, revisions and DB-hosted media).');
    const keep=Math.max(1,Math.min(90,Number(process.env.BACKUP_RETENTION_DAYS||14)||14));
    // BACKUP_RETENTION_DAYS is an age threshold, not a maximum file count.
    const cutoff=Date.now()-keep*24*60*60*1000;
    const filenames=(await readdir(directory)).filter(name=>/^raisul-.*\.rmlbak$/.test(name));
    for(const stale of filenames){
      const info=await stat(join(directory,stale)).catch(()=>null);
      if(info?.isFile()&&info.mtimeMs<cutoff)await unlink(join(directory,stale));
    }
    return output;
  }finally{await credentials.cleanup();await unlink(temporary).catch(()=>{});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)backup().catch(error=>{console.error('Backup failed:',error.message);process.exitCode=1;});
