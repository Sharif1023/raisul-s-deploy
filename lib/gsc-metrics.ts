/** Google Search Console data calculations; no database or Google calls. */
export type GscMetric={clicks:number;impressions:number;ctr:number;position:number};
export type GscApiRow={keys?:string[];clicks?:number;impressions?:number;ctr?:number;position?:number};
export type GscBlog={slug:string;title:string;url:string};
export type GscBlogReport=GscBlog&{current:GscMetric;previous:GscMetric;daily:{date:string;clicks:number;impressions:number}[]};

type Running={clicks:number;impressions:number;weightedPosition:number};
const running=():Running=>({clicks:0,impressions:0,weightedPosition:0});
function add(total:Running,row:GscApiRow){
  const clicks=Math.max(0,Number(row.clicks)||0);
  const impressions=Math.max(0,Number(row.impressions)||0);
  total.clicks+=clicks;
  total.impressions+=impressions;
  total.weightedPosition+=impressions*(Number(row.position)||0);
}
function finish(total:Running):GscMetric{
  const {clicks,impressions,weightedPosition}=total;
  return {clicks,impressions,ctr:impressions?clicks/impressions:0,position:impressions?weightedPosition/impressions:0};
}
export function changePercent(current:number,previous:number):number|null{
  if(previous===0)return current===0?0:null;
  return (current-previous)/previous*100;
}
export function reportDates(now:Date=new Date()){
  const end=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()-3));
  const date=(minus:number)=>new Date(end.getTime()-minus*86400000).toISOString().slice(0,10);
  return {start:date(27),end:date(0),previousStart:date(55),previousEnd:date(28)};
}
export function blogUrl(base:string,slug:string):string{
  return new URL('/blog/'+encodeURIComponent(slug),base).href;
}
export function propertyMatchesOrigin(property:string,origin:string){
  const site=new URL(origin);
  if(site.protocol!=='https:')return false;
  if(property.startsWith('sc-domain:')){
    const domain=property.slice(10).toLowerCase();
    return Boolean(domain)&&!domain.includes('/')&&(site.hostname.toLowerCase()===domain||site.hostname.toLowerCase().endsWith('.'+domain));
  }
  try {
    const prefix=new URL(property);
    return prefix.protocol==='https:'&&site.href.startsWith(prefix.href) && prefix.pathname==='/' && !prefix.search && !prefix.hash;
  }catch{return false;}
}
function normalizedPage(raw:string){
  try {
    const url=new URL(raw);
    return url.origin+url.pathname.replace(/\/$/,'')+url.search;
  }catch{return raw;}
}
export function assembleGscReport(blogs:readonly GscBlog[],rows:readonly GscApiRow[],dates:ReturnType<typeof reportDates>){
  const results=new Map<string,{blog:GscBlog;current:Running;previous:Running;daily:Map<string,Running>}>();
  const byPage=new Map<string,string>();
  for(const blog of blogs){
    results.set(blog.slug,{blog,current:running(),previous:running(),daily:new Map()});
    byPage.set(normalizedPage(blog.url),blog.slug);
  }
  for(const row of rows){
    if(!row.keys||row.keys.length<2)continue;
    const [page,date]=row.keys;
    const slug=byPage.get(normalizedPage(page));
    if(!slug)continue;
    const item=results.get(slug)!;
    if(date>=dates.start&&date<=dates.end){
      add(item.current,row);
      const daily=item.daily.get(date)??running();
      add(daily,row);item.daily.set(date,daily);
    }else if(date>=dates.previousStart&&date<=dates.previousEnd)add(item.previous,row);
  }
  const blogReports:GscBlogReport[]=[...results.values()].map(({blog,current,previous,daily})=>({
    ...blog,current:finish(current),previous:finish(previous),
    daily:[...Array(28)].map((_,index)=>{
      const date=new Date(Date.parse(dates.start+'T00:00:00.000Z')+index*86400000).toISOString().slice(0,10);
      const entry=daily.get(date);return {date,clicks:entry?.clicks??0,impressions:entry?.impressions??0};
    }),
  }));
  const total=running(),oldTotal=running();
  for(const report of blogReports){
    add(total,report.current);
    add(oldTotal,report.previous);
  }
  return {dates,blogs:blogReports,total:finish(total),previous:finish(oldTotal),rowLimitReached:rows.length>=25000};
}

/** Filter historical GSC rows to the CURRENT published blog URL set before
 * showing country/device aggregates, avoiding deleted/foreign pages. */
export function summarizeGscDimension(rows:readonly GscApiRow[], urls:readonly string[]) {
  const allowed=new Set(urls);
  const totals=new Map<string,{clicks:number;impressions:number;weightedPosition:number}>();
  for(const row of rows){
    const [url,name]=row.keys??[];
    if(!url||!name||!allowed.has(url))continue;
    const clicks=row.clicks??0,impressions=row.impressions??0,position=row.position??0;
    const current=totals.get(name)??{clicks:0,impressions:0,weightedPosition:0};
    current.clicks+=clicks;current.impressions+=impressions;current.weightedPosition+=position*impressions;
    totals.set(name,current);
  }
  return [...totals].map(([name,value])=>({name,clicks:value.clicks,impressions:value.impressions,
    ctr:value.impressions?value.clicks/value.impressions:0,
    position:value.impressions?value.weightedPosition/value.impressions:0}))
    .sort((a,b)=>b.clicks-a.clicks||b.impressions-a.impressions).slice(0,30);
}
