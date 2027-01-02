/** Restore ONLY after authenticated decryption + human acknowledgement.
 * Prefer restoring into a disposable staging schema first. */
import {spawn} from 'node:child_process';
import {createDecipheriv} from 'node:crypto';
import {createGunzip} from 'node:zlib';
import {open,mkdtemp,rm} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pipeline} from 'node:stream/promises';
import {magic,backupKey,databaseName,mysqlClientCredentials} from './blog-backup.mjs';

async function restore(){
  if(process.env.RESTORE_CONFIRM!=='YES_REPLACE_DATABASE'||process.env.NODE_ENV==='production'||process.env.VERCEL==='1')
    throw new Error('Refusing restore: use a staging database and set RESTORE_CONFIRM=YES_REPLACE_DATABASE (never in production).');
  const filename=process.argv[2];if(!filename||!filename.endsWith('.rmlbak'))throw new Error('Usage: npm run db:restore -- /absolute/path/to/backup.rmlbak');
  const key=backupKey();const db=databaseName();const file=resolve(filename);
  const handle=await open(file,'r');let size;
  try{
    size=(await handle.stat()).size;
    if(size<magic.length+12+16)throw new Error('Truncated encrypted backup.');
    const header=Buffer.alloc(magic.length+12),tag=Buffer.alloc(16);
    await handle.read(header,0,header.length,0);await handle.read(tag,0,16,size-16);
    if(!header.subarray(0,magic.length).equals(magic))throw new Error('Invalid backup format.');
    const decipher=createDecipheriv('aes-256-gcm',key,header.subarray(magic.length));
    decipher.setAAD(magic);decipher.setAuthTag(tag);
    const dir=await mkdtemp(join(tmpdir(),'rml-verified-restore-'));
    const decrypted=join(dir,'import.sql');
    try{
      // Verify ALL encrypted bytes and the GCM tag before executing a single SQL statement.
      await pipeline(createReadStream(file,{start:header.length,end:size-17}),decipher,createGunzip(),createWriteStream(decrypted,{mode:0o600}));
      const credentials=await mysqlClientCredentials();
      try{
        const child=spawn('mysql',['--defaults-extra-file='+credentials.file,'--database='+db],{stdio:['pipe','inherit','pipe']});
        let error='';child.stderr.on('data',chunk=>{error=(error+String(chunk)).slice(-1000);});
        const finished=new Promise((yes,no)=>{child.once('error',no);child.once('close',code=>code===0?yes():no(new Error('mysql restore failed: '+error)));});
        await pipeline(createReadStream(decrypted),child.stdin);
        await finished;
        console.log('Verified backup imported to staging database:',db);
      }finally{await credentials.cleanup();}
    }finally{await rm(dir,{recursive:true,force:true});}
  }finally{await handle.close();}
}
restore().catch(error=>{console.error(error.message);process.exitCode=1;});
