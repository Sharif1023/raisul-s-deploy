import {createHash,randomBytes} from 'node:crypto';
import {assembleGscReport,blogUrl,propertyMatchesOrigin,reportDates,summarizeGscDimension,type GscApiRow} from '../lib/gsc-metrics';
import {blogPostLive} from '../lib/blog';
import {audit,execute,jsonFromDb,rows,transaction} from './db';
import {HttpError} from './http-error';
import {published} from './site-state';
import {getGscConfig,gscConfiguration,sealGscSecret,openGscSecret} from './gsc-admin-config';

const readonlyScope='https://www.googleapis.com/auth/webmasters.readonly';
const config=getGscConfig;
const stateHash=(token:string)=>createHash('sha256').update(token).digest();
const urlHash=(value:string)=>createHash('sha256').update(value).digest('hex').slice(0,50);
const googleBody=async<T>(response:Response):Promise<T>=>{
  const value=await response.json().catch(()=>null);
  if(!response.ok){
    const status=response.status;
    if(status===401||status===403)throw new HttpError(503,'Google denied this Search Console request. Check the connected account, property access, and API permissions.');
    if(status===429)throw new HttpError(503,'Google Search Console API quota reached. Try again after the quota resets.');
    if(status===400)throw new HttpError(400,'Google rejected the Search Console request. Check the selected property and configuration.');
    throw new HttpError(503,'Google Search Console is temporarily unavailable ('+status+').');
  }
  return value as T;
};
const credentials=async(params:URLSearchParams)=>{
  const response=await fetch('https://oauth2.googleapis.com/token',{
    method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:params.toString(),
    signal:AbortSignal.timeout(12000),cache:'no-store',
  });
  if(!response.ok)throw new HttpError(503,'Google OAuth authorization failed. Try reconnecting with consent.');
  return await googleBody<{access_token:string;refresh_token?:string;expires_in:number}>(response);
};
type GscConnection={encrypted_refresh_token:Buffer;selected_property:string;connected_at:Date;last_error:string};
const connection=async()=>{
  const [value]=await rows<GscConnection>('SELECT encrypted_refresh_token,selected_property,connected_at,last_error FROM gsc_connection WHERE id=1');
  return value;
};
let accessCache:{refreshHash:string;accessToken:string;expiresAt:number}|undefined;
async function accessToken(){
  const current=await connection();
  if(!current)throw new HttpError(409,'Connect a Google Account before accessing Search Console.');
  const c=await config(),refresh=openGscSecret(current.encrypted_refresh_token,c.key);
  const hash=urlHash(refresh);
  if(accessCache?.refreshHash===hash&&accessCache.expiresAt>Date.now()+60_000)return accessCache.accessToken;
  const params=new URLSearchParams({client_id:c.clientId,client_secret:c.clientSecret,refresh_token:refresh,grant_type:'refresh_token'});
  const token=await credentials(params);
  if(!token.access_token)throw new HttpError(503,'Google did not return an access token. Reconnect Search Console.');
  accessCache={refreshHash:hash,accessToken:token.access_token,expiresAt:Date.now()+Math.max(60,token.expires_in||3600)*1000};
  return token.access_token;
}
async function googleJson<T>(url:string,body?:unknown){
  const token=await accessToken();
  const response=await fetch(url,{method:body===undefined?'GET':'POST',
    headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',signal:AbortSignal.timeout(17000),
  });
  return googleBody<T>(response);
}
export async function startGscOAuth(adminUserId:number){
  const c=await config();
  const state=randomBytes(32).toString('base64url');
  const verifier=randomBytes(48).toString('base64url');
  const challenge=createHash('sha256').update(verifier).digest('base64url');
  await execute('DELETE FROM gsc_oauth_state WHERE expires_at < UTC_TIMESTAMP()');
  await execute(`INSERT INTO gsc_oauth_state (state_hash,encrypted_verifier,admin_user_id,expires_at)
     VALUES (?,?,?,TIMESTAMPADD(MINUTE,10,UTC_TIMESTAMP()))`,[stateHash(state),sealGscSecret(verifier,c.key),adminUserId]);
  const authorization=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  for(const [name,value] of Object.entries({client_id:c.clientId,redirect_uri:c.redirectUri,response_type:'code',
    scope:readonlyScope,access_type:'offline',prompt:'consent',include_granted_scopes:'true',state,
    code_challenge:challenge,code_challenge_method:'S256'}))authorization.searchParams.set(name,value);
  return authorization.href;
}
export async function finishGscOAuth(state:string,code:string){
  if(state.length<30||state.length>256||code.length<4||code.length>3000)throw new HttpError(400,'Invalid Google authorization response.');
  const c=await config();
  const [request]=await rows<{encrypted_verifier:Buffer;admin_user_id:number}>(`SELECT encrypted_verifier,admin_user_id FROM gsc_oauth_state
    WHERE state_hash=? AND expires_at>UTC_TIMESTAMP()`,[stateHash(state)]);
  if(!request)throw new HttpError(400,'Google connection expired or was already used. Start again from Admin.');
  const deleted=await execute('DELETE FROM gsc_oauth_state WHERE state_hash=?',[stateHash(state)]);
  if(deleted.affectedRows!==1)throw new HttpError(400,'This Google connection request was already used.');
  const [user]=await rows<{id:number}>('SELECT id FROM team_users WHERE id=? AND role=? AND active=TRUE',[request.admin_user_id,'admin']);
  if(!user)throw new HttpError(403,'The administrator who started this connection no longer has access.');
  const verifier=openGscSecret(request.encrypted_verifier,c.key);
  const token=await credentials(new URLSearchParams({code,client_id:c.clientId,client_secret:c.clientSecret,
    redirect_uri:c.redirectUri,code_verifier:verifier,grant_type:'authorization_code'}));
  if(!token.refresh_token)throw new HttpError(503,'Google did not provide a refresh token. Remove the prior grant, then reconnect with consent.');
  await transaction(async(db)=>{
    await execute(`INSERT INTO gsc_connection (id,encrypted_refresh_token,selected_property,connected_at,updated_at,last_error)
      VALUES (1,?,'',UTC_TIMESTAMP(),UTC_TIMESTAMP(),'')
      ON DUPLICATE KEY UPDATE encrypted_refresh_token=VALUES(encrypted_refresh_token),
      selected_property='',connected_at=UTC_TIMESTAMP(),updated_at=UTC_TIMESTAMP(),last_error=''`,[sealGscSecret(token.refresh_token!,c.key)],db);
    await execute('DELETE FROM gsc_report_cache',[],db);
    await audit(request.admin_user_id,'gsc_connect','read-only OAuth linked; property selection pending',db);
  });
  accessCache=undefined;
}
export async function gscStatus(){
  const setup=await gscConfiguration();
  if(!setup.ready)return {...setup,connected:false,property:'',connectedAt:null};
  const current=await connection();
  return {...setup,connected:Boolean(current),property:current?.selected_property??'',connectedAt:current?.connected_at??null};
}
export async function gscProperties(){
  const c=await config();
  const data=await googleJson<{siteEntry?:{siteUrl:string;permissionLevel:string}[]}>('https://www.googleapis.com/webmasters/v3/sites');
  return (data.siteEntry??[]).filter(item=>['siteOwner','siteFullUser','siteRestrictedUser'].includes(item.permissionLevel)
    &&propertyMatchesOrigin(item.siteUrl,c.publicOrigin))
    .map(({siteUrl,permissionLevel})=>({siteUrl,permissionLevel}));
}
export async function selectGscProperty(property:string,adminUserId:number){
  const allowed=await gscProperties();
  if(!allowed.some(item=>item.siteUrl===property))throw new HttpError(400,'This verified Search Console property does not match the configured live website URL or is not accessible.');
  await transaction(async db=>{
    await execute('UPDATE gsc_connection SET selected_property=?,updated_at=UTC_TIMESTAMP(),last_error=? WHERE id=1',[property,''],db);
    await execute('DELETE FROM gsc_report_cache',[],db);
    await audit(adminUserId,'gsc_select_property',property,db);
  });
}
export async function disconnectGsc(adminUserId:number){
  await transaction(async db=>{
    await execute('DELETE FROM gsc_report_cache',[],db);
    await execute('DELETE FROM gsc_connection WHERE id=1',[],db);
    await execute('DELETE FROM gsc_oauth_state',[],db);
    await audit(adminUserId,'gsc_disconnect','read-only OAuth removed',db);
  });
  accessCache=undefined;
}
type CacheRow={payload:unknown|string;fetched_at:Date};
async function cacheGet<T>(key:string,maxAgeMs:number):Promise<{data:T;fetchedAt:string}|null>{
  const [stored]=await rows<CacheRow>('SELECT payload,fetched_at FROM gsc_report_cache WHERE cache_key=?',[key]);
  if(!stored)return null;
  const fetched=new Date(stored.fetched_at).getTime();
  if(!Number.isFinite(fetched)||Date.now()-fetched>maxAgeMs)return null;
  return {data:jsonFromDb<T>(stored.payload as T|string),fetchedAt:new Date(stored.fetched_at).toISOString()};
}
async function cacheSave(key:string,payload:unknown){
  await execute(`INSERT INTO gsc_report_cache (cache_key,payload,fetched_at) VALUES (?,?,UTC_TIMESTAMP())
    ON DUPLICATE KEY UPDATE payload=VALUES(payload),fetched_at=UTC_TIMESTAMP()`,[key,JSON.stringify(payload)]);
}
async function currentProperty(){
  const conn=await connection();
  if(!conn?.selected_property)throw new HttpError(409,'Connect Google and select your verified Search Console property first.');
  const c=await config();
  if(!propertyMatchesOrigin(conn.selected_property,c.publicOrigin))throw new HttpError(409,'The selected property no longer matches the configured live website URL. Select the correct property.');
  return conn.selected_property;
}
const searchAnalytics=(property:string,input:unknown)=>googleJson<{rows?:GscApiRow[]}>(
  'https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(property)+'/searchAnalytics/query',input);
let overviewPending:Promise<{rows:GscApiRow[];fetchedAt:string}>|undefined;
async function overviewRows(property:string,force:boolean){
  const dates=reportDates();
  const key='overview:'+urlHash(property)+':'+dates.end;
  const cached=!force?await cacheGet<{rows:GscApiRow[]}>(key,12*60*60*1000):null;
  if(cached)return {rows:cached.data.rows,fetchedAt:cached.fetchedAt};
  if(overviewPending)return overviewPending;
  const pending=(async()=>{
    const data=await searchAnalytics(property,{
      startDate:dates.previousStart,endDate:dates.end,dimensions:['page','date'],type:'web',dataState:'final',
      dimensionFilterGroups:[{filters:[{dimension:'page',operator:'contains',expression:'/blog/'}]}],rowLimit:25000,
    });
    const fetchedAt=new Date().toISOString();
    await cacheSave(key,{rows:data.rows??[]});
    return {rows:data.rows??[],fetchedAt};
  })();
  overviewPending=pending;
  try{return await pending;}finally{if(overviewPending===pending)overviewPending=undefined;}
}
export async function gscOverview(force=false){
  const [property,site,c]=await Promise.all([currentProperty(),published(),config()]);
  const dates=reportDates();
  const blogs=site.blog.posts.filter(blogPostLive).map(post=>({slug:post.slug,title:post.title,url:blogUrl(c.publicOrigin,post.slug)}));
  const {rows:reportRows,fetchedAt}=await overviewRows(property,force);
  return {...assembleGscReport(blogs,reportRows,dates),property,publicOrigin:c.publicOrigin,fetchedAt,
    caveat:'Google Search Console reports finalized search data, which may arrive with a delay. No data does not imply a URL is not indexed.'};
}
export async function gscDimensions(force=false){
  const [property,site,c]=await Promise.all([currentProperty(),published(),config()]);
  const dates=reportDates();
  const urls=site.blog.posts.filter(blogPostLive).filter(post=>!post.sample).map(post=>blogUrl(c.publicOrigin,post.slug));
  const result:Record<'country'|'device',{name:string;clicks:number;impressions:number;ctr:number;position:number}[]>={country:[],device:[]};
  let rowLimitReached=false;
  for(const dimension of ['country','device'] as const){
    const key='dimension:'+dimension+':'+urlHash(property)+':'+dates.end;
    const cached=!force?await cacheGet<{rows:GscApiRow[]}>(key,12*60*60*1000):null;
    const rows=cached?.data.rows??(await searchAnalytics(property,{
      startDate:dates.start,endDate:dates.end,dimensions:['page',dimension],type:'web',dataState:'final',rowLimit:25000,
      dimensionFilterGroups:[{filters:[{dimension:'page',operator:'contains',expression:'/blog/'}]}],
    })).rows??[];
    if(!cached)await cacheSave(key,{rows});
    if(rows.length>=25000)rowLimitReached=true;
    result[dimension]=summarizeGscDimension(rows,urls);
  }
  return {property,dates,rows:result,rowLimitReached,fetchedAt:new Date().toISOString(),
    caveat:'Search Console may omit anonymized or low-volume search data. Only current published blogs are included.'};
}
export async function gscSitemaps(force=false){
  const property=await currentProperty();
  const key='sitemaps:'+urlHash(property);
  const cached=!force?await cacheGet<{sitemaps:unknown[]}>(key,6*60*60*1000):null;
  if(cached)return {property,...cached.data,fetchedAt:cached.fetchedAt};
  type Sitemap={path:string;lastSubmitted?:string;lastDownloaded?:string;isPending?:boolean;errors?:string|number;warnings?:string|number;isSitemapsIndex?:boolean};
  const data=await googleJson<{sitemap?:Sitemap[]}>(
    'https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(property)+'/sitemaps');
  const sitemaps=(data.sitemap??[]).slice(0,100).map(({path,lastSubmitted,lastDownloaded,isPending,errors,warnings,isSitemapsIndex})=>({
    path,lastSubmitted:lastSubmitted??null,lastDownloaded:lastDownloaded??null,isPending:Boolean(isPending),
    errors:Number(errors??0),warnings:Number(warnings??0),isSitemapsIndex:Boolean(isSitemapsIndex),
  }));
  await cacheSave(key,{sitemaps});
  return {property,sitemaps,fetchedAt:new Date().toISOString()};
}
export async function findLiveBlog(slug:string){
  const [site,c]=await Promise.all([published(),config()]);
  const post=site.blog.posts.find(item=>item.slug===slug&&blogPostLive(item));
  if(!post)throw new HttpError(404,'This blog is not published in the current local CMS database.');
  return {post,url:blogUrl(c.publicOrigin,post.slug)};
}
export async function gscBlogKeywords(slug:string){
  const property=await currentProperty();
  const {post,url}=await findLiveBlog(slug);
  const dates=reportDates();
  const key='queries:'+urlHash(property+'|'+url+'|'+dates.end);
  const cached=await cacheGet<{queries:{query:string;clicks:number;impressions:number;ctr:number;position:number}[]}>(key,12*60*60*1000);
  if(cached)return {slug,title:post.title,url,property,...cached.data,fetchedAt:cached.fetchedAt,dates};
  const result=await searchAnalytics(property,{
    startDate:dates.start,endDate:dates.end,dimensions:['query'],type:'web',dataState:'final',rowLimit:25,
    dimensionFilterGroups:[{filters:[{dimension:'page',operator:'equals',expression:url}]}],
  });
  const queries=(result.rows??[]).map(row=>({query:row.keys?.[0]??'',clicks:row.clicks??0,
    impressions:row.impressions??0,ctr:row.ctr??0,position:row.position??0})).filter(row=>row.query);
  await cacheSave(key,{queries});
  return {slug,title:post.title,url,property,queries,dates,fetchedAt:new Date().toISOString()};
}
export async function cachedInspection(slug:string){
  const property=await currentProperty();
  const {post,url}=await findLiveBlog(slug);
  const key='inspect:'+urlHash(property+'|'+url);
  const [stored]=await rows<CacheRow>('SELECT payload,fetched_at FROM gsc_report_cache WHERE cache_key=?',[key]);
  if(!stored)return {slug,title:post.title,url,inspection:null,fetchedAt:null};
  return {slug,title:post.title,url,inspection:jsonFromDb(stored.payload),fetchedAt:new Date(stored.fetched_at).toISOString()};
}
export async function inspectBlog(slug:string){
  const property=await currentProperty();
  const {post,url}=await findLiveBlog(slug);
  const key='inspect:'+urlHash(property+'|'+url);
  const recent=await cacheGet<unknown>(key,60*60*1000);
  if(recent)return {slug,title:post.title,url,inspection:recent.data,fetchedAt:recent.fetchedAt,cached:true};
  const response=await googleJson<{inspectionResult?:{indexStatusResult?:Record<string,unknown>}}>(
    'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',{inspectionUrl:url,siteUrl:property});
  const result=response.inspectionResult?.indexStatusResult??null;
  const inspection=result?{
    verdict:result.verdict??'UNKNOWN',coverageState:result.coverageState??'',indexingState:result.indexingState??'',
    pageFetchState:result.pageFetchState??'',robotsTxtState:result.robotsTxtState??'',
    googleCanonical:result.googleCanonical??'',userCanonical:result.userCanonical??'',lastCrawlTime:result.lastCrawlTime??null,
    referringUrls:Array.isArray(result.referringUrls)?result.referringUrls.slice(0,5):[],
  }:null;
  await cacheSave(key,inspection);
  return {slug,title:post.title,url,inspection,fetchedAt:new Date().toISOString(),cached:false};
}

/** Safe to call from the existing maintenance cron. Skips unconfigured sites. */
export async function syncGscIfConnected(){
  if(!(await gscConfiguration()).ready)return false;
  const status=await gscStatus();
  if(!status.connected||!status.property)return false;
  await gscOverview(false);
  return true;
}
