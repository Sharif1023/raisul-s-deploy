/** Secure, server-only OAuth settings for the local Search Console admin page.
 * Production serverless deployments must supply a persistent host-managed GSC_TOKEN_KEY.
 */
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {closeSync,existsSync,mkdirSync,openSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {siteOrigin,functionRuntime} from '../lib/deployment';
import {audit,execute,rows,transaction} from './db';
import {HttpError} from './http-error';

const privateDir=()=>join(process.cwd(),'.raisul-private');
const privatePath=()=>join(privateDir(),'gsc-token.key');

function decodeKey(raw:string){
  const trimmed=raw.trim();
  const key=Buffer.from(trimmed,'base64');
  if(key.length!==32||key.toString('base64')!==trimmed)
    throw new HttpError(503,'The server GSC_TOKEN_KEY must be exactly 32 random bytes encoded as base64.');
  return key;
}
function createPrivateLocalKey(key:Buffer){
  mkdirSync(privateDir(),{recursive:true,mode:0o700});
  try{
    const fd=openSync(privatePath(),'wx',0o600);
    try{writeFileSync(fd,key.toString('base64')+'\n',{encoding:'utf8'});}
    finally{closeSync(fd);}
  }catch(e){
    if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;
  }
}
export function gscEncryptionKey(){
  const env=(process.env.GSC_TOKEN_KEY||'').trim();
  if(env){
    const key=decodeKey(env);
    // Smooth migration from an existing local .env configuration: retain its key
    // in the private, gitignored file so the .env entry can later be removed.
    if(!functionRuntime&&!existsSync(privatePath()))createPrivateLocalKey(key);
    return key;
  }
  if(functionRuntime)throw new HttpError(503,
    'Production/serverless requires one persistent GSC_TOKEN_KEY in a secure hosting secret. Configure the other three values in Admin.');
  if(!existsSync(privatePath()))createPrivateLocalKey(randomBytes(32));
  return decodeKey(readFileSync(privatePath(),'utf8'));
}
export function sealGscSecret(plain:string,key:Buffer){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
  const ciphertext=Buffer.concat([cipher.update(plain,'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),ciphertext]);
}
export function openGscSecret(encrypted:Buffer,key:Buffer){
  if(!Buffer.isBuffer(encrypted)||encrypted.length<29)
    throw new HttpError(503,'The stored Search Console credential is invalid. Reconnect the account.');
  try{
    const decipher=createDecipheriv('aes-256-gcm',key,encrypted.subarray(0,12));
    decipher.setAuthTag(encrypted.subarray(12,28));
    return Buffer.concat([decipher.update(encrypted.subarray(28)),decipher.final()]).toString('utf8');
  }catch{throw new HttpError(503,'The Search Console settings cannot be decrypted. Restore the original local private key or server GSC_TOKEN_KEY.');}
}

export function validatedGscOrigin(input:string){
  let url:URL;
  try{url=new URL(input.trim());}catch{throw new HttpError(400,'Enter the complete live HTTPS website origin, such as https://example.com.');}
  if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash||
    !url.hostname.includes('.')||url.hostname==='localhost')
    throw new HttpError(400,'Live website URL must be a public HTTPS origin without path, credentials, query or fragment.');
  return url.origin;
}
type Row={oauth_client_id:string;encrypted_client_secret:Buffer;public_origin:string};
const storedSettings=async()=>{
  const [settings]=await rows<Row>('SELECT oauth_client_id,encrypted_client_secret,public_origin FROM gsc_settings WHERE id=1');
  return settings;
};
export async function gscAdminSettings(){
  const item=await storedSettings();
  return {
    clientId:item?.oauth_client_id??(process.env.GSC_CLIENT_ID||''),
    publicOrigin:item?.public_origin??(process.env.GSC_PUBLIC_ORIGIN||''),
    hasSecret:Boolean(item?.encrypted_client_secret?.length||(process.env.GSC_CLIENT_SECRET||'').trim()),
    savedInDashboard:Boolean(item),
    redirectUri:siteOrigin()+'/api/admin/gsc/callback',
    encryptionMode:functionRuntime?'host-secret':'automatic-local-private-file',
  };
}
export async function getGscConfig(){
  const entry=await storedSettings();
  const clientId=(entry?.oauth_client_id??process.env.GSC_CLIENT_ID??'').trim();
  const publicOriginText=(entry?.public_origin??process.env.GSC_PUBLIC_ORIGIN??'').trim();
  if(!clientId||!publicOriginText||!(entry?.encrypted_client_secret?.length||(process.env.GSC_CLIENT_SECRET||'').trim()))
    throw new HttpError(503,'Save the Google Client ID, Client Secret and live website URL under Admin > Blog Search Console.');
  const key=gscEncryptionKey();
  const clientSecret=entry?.encrypted_client_secret?.length?
    openGscSecret(entry.encrypted_client_secret,key):(process.env.GSC_CLIENT_SECRET||'').trim();
  return {clientId,clientSecret,key,publicOrigin:validatedGscOrigin(publicOriginText),
    redirectUri:siteOrigin()+'/api/admin/gsc/callback'};
}
export async function gscConfiguration(){
  const admin=await gscAdminSettings();
  try{
    const c=await getGscConfig();
    return {ready:true,publicOrigin:c.publicOrigin,redirectUri:c.redirectUri};
  }catch(e){return {ready:false,publicOrigin:admin.publicOrigin,redirectUri:admin.redirectUri,setupError:(e as Error).message};}
}
export async function saveGscAdminSettings(values:{clientId:string;clientSecret?:string;publicOrigin:string},adminId:number){
  const clientId=values.clientId.trim();
  if(!/^\d{8,30}-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId))
    throw new HttpError(400,'Enter a valid Google OAuth Web application Client ID ending in .apps.googleusercontent.com.');
  const publicOrigin=validatedGscOrigin(values.publicOrigin);
  const stored=await storedSettings();
  const key=gscEncryptionKey();
  const oldClientId=(stored?.oauth_client_id??process.env.GSC_CLIENT_ID??'').trim();
  const oldOrigin=(stored?.public_origin??process.env.GSC_PUBLIC_ORIGIN??'').trim();
  const oldSecret=stored?.encrypted_client_secret?.length?
    openGscSecret(stored.encrypted_client_secret,key):(process.env.GSC_CLIENT_SECRET||'').trim();
  const newSecret=values.clientSecret?.trim()||oldSecret;
  if(!newSecret||newSecret.length>1800)throw new HttpError(400,'Enter a valid Google OAuth Client Secret.');
  const changed=clientId!==oldClientId||publicOrigin!==oldOrigin||newSecret!==oldSecret;
  const encrypted=sealGscSecret(newSecret,key);
  await transaction(async db=>{
    await execute(`INSERT INTO gsc_settings (id,oauth_client_id,encrypted_client_secret,public_origin,updated_at)
      VALUES (1,?,?,?,UTC_TIMESTAMP())
      ON DUPLICATE KEY UPDATE oauth_client_id=VALUES(oauth_client_id),
      encrypted_client_secret=VALUES(encrypted_client_secret),public_origin=VALUES(public_origin),updated_at=UTC_TIMESTAMP()`,
      [clientId,encrypted,publicOrigin],db);
    if(changed){
      await execute('DELETE FROM gsc_connection WHERE id=1',[],db);
      await execute('DELETE FROM gsc_oauth_state',[],db);
      await execute('DELETE FROM gsc_report_cache',[],db);
    }
    await audit(adminId,'gsc_settings_update',changed?'OAuth configuration changed; Google reconnection required':'OAuth configuration saved without changes',db);
  });
  return {...await gscAdminSettings(),requiresReconnect:changed};
}
