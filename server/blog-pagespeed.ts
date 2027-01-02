import {rows,execute,jsonFromDb} from './db';
import {published} from './site-state';
import {HttpError} from './http-error';
import {siteOrigin} from '../lib/deployment';
import {blogPostLive} from '../lib/blog';

type Strategy='mobile'|'desktop';
type Metric={lcpMs:number|null;inpMs:number|null;cls:number|null};
type Report={strategy:Strategy;url:string;performanceScore:number|null;lab:Metric;field:Metric|null;
  fieldScope:'url'|'origin'|'unavailable';opportunities:string[];measuredAt:string};
type Stored={payload:Report|string;measured_at:Date};
const numeric=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?value:null;

export function parsePagespeedReport(input:unknown,strategy:Strategy,url:string,measuredAt=new Date().toISOString()):Report {
  const result=input as {lighthouseResult?:{categories?:{performance?:{score?:number}};audits?:Record<string,{
    numericValue?:number;title?:string;score?:number;details?:{type?:string}}>} ;
    loadingExperience?:{metrics?:Record<string,{percentile?:number}>};
    originLoadingExperience?:{metrics?:Record<string,{percentile?:number}>}};
  const audits=result.lighthouseResult?.audits??{};
  const urlMetrics=result.loadingExperience?.metrics;
  const originMetrics=result.originLoadingExperience?.metrics;
  const data=urlMetrics?.LARGEST_CONTENTFUL_PAINT_MS||urlMetrics?.INTERACTION_TO_NEXT_PAINT||urlMetrics?.CUMULATIVE_LAYOUT_SHIFT_SCORE?
    urlMetrics:originMetrics?.LARGEST_CONTENTFUL_PAINT_MS||originMetrics?.INTERACTION_TO_NEXT_PAINT||originMetrics?.CUMULATIVE_LAYOUT_SHIFT_SCORE?originMetrics:undefined;
  const lcp=numeric(data?.LARGEST_CONTENTFUL_PAINT_MS?.percentile);
  const inp=numeric(data?.INTERACTION_TO_NEXT_PAINT?.percentile);
  const cls=numeric(data?.CUMULATIVE_LAYOUT_SHIFT_SCORE?.percentile);
  return {strategy,url,performanceScore:typeof result.lighthouseResult?.categories?.performance?.score==='number'?
    Math.round(result.lighthouseResult.categories.performance.score*100):null,
    lab:{lcpMs:numeric(audits['largest-contentful-paint']?.numericValue),
      inpMs:null,cls:numeric(audits['cumulative-layout-shift']?.numericValue)},
    field:data?{lcpMs:lcp,inpMs:inp,cls:cls===null?null:cls/100}:null,
    fieldScope:data===urlMetrics?'url':data?'origin':'unavailable',
    opportunities:Object.values(audits).filter(audit=>audit?.details?.type==='opportunity'&&
      typeof audit.score==='number'&&audit.score<0.9&&Boolean(audit.title)).slice(0,6)
      .map(audit=>audit.title!.slice(0,180)),measuredAt};
}

async function liveUrl(slug:string) {
  const site=await published();
  const post=site.blog.posts.find(post=>post.slug===slug&&blogPostLive(post)&&!post.sample);
  if(!post)throw new HttpError(404,'Publish the blog before testing its public PageSpeed performance.');
  const origin=siteOrigin();
  if(!origin.startsWith('https://'))throw new HttpError(409,'Set SITE_ORIGIN to your public HTTPS domain before running PageSpeed Insights.');
  const url=new URL('/blog/'+slug,origin).href;
  return url;
}

async function cached(slug:string,strategy:Strategy){
  const [row]=await rows<Stored>('SELECT payload,measured_at FROM seo_performance_cache WHERE slug=? AND strategy=?',[slug,strategy]);
  if(!row)return null;
  const report=jsonFromDb<Report>(row.payload);
  return {...report,measuredAt:new Date(row.measured_at).toISOString()};
}
export async function blogPerformance(slug:string){
  const url=await liveUrl(slug);
  const [mobile,desktop]=await Promise.all([cached(slug,'mobile'),cached(slug,'desktop')]);
  return {url,mobile,desktop};
}
async function measure(url:string,strategy:Strategy):Promise<Report> {
  const endpoint=new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
  endpoint.searchParams.set('url',url);
  endpoint.searchParams.set('strategy',strategy);
  endpoint.searchParams.set('category','performance');
  const key=process.env.PAGESPEED_API_KEY?.trim();
  if(key)endpoint.searchParams.set('key',key);
  let response:Response;
  try{response=await fetch(endpoint,{signal:AbortSignal.timeout(24000),cache:'no-store'});}
  catch{throw new HttpError(503,'PageSpeed Insights timed out or could not be reached.');}
  if(!response.ok)throw new HttpError(503,'Google PageSpeed Insights did not return a valid report. Verify the public URL and optional PAGESPEED_API_KEY.');
  const payload=await response.json();
  return parsePagespeedReport(payload,strategy,url);
}
export async function refreshBlogPerformance(slug:string){
  const url=await liveUrl(slug);
  // Running only mobile/desktop for an explicit admin action keeps API usage
  // predictable; failed tests never replace last successful cached results.
  const [mobile,desktop]=await Promise.allSettled([measure(url,'mobile'),measure(url,'desktop')]);
  const failures:string[]=[];
  for(const [strategy,result] of [['mobile',mobile],['desktop',desktop]] as const){
    if(result.status==='rejected') {failures.push(strategy+': '+(result.reason instanceof Error?result.reason.message:'Report unavailable'));continue;}
    await execute(`INSERT INTO seo_performance_cache (slug,strategy,payload,measured_at) VALUES (?,?,?,UTC_TIMESTAMP())
      ON DUPLICATE KEY UPDATE payload=VALUES(payload),measured_at=UTC_TIMESTAMP()`,[slug,strategy,JSON.stringify(result.value)]);
  }
  if(failures.length===2)throw new HttpError(503,failures.join(' · '));
  return {...await blogPerformance(slug),warnings:failures};
}
