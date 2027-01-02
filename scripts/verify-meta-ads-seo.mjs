#!/usr/bin/env node
/**
 * Read-only end-to-end SEO smoke test for the actual published Meta Ads article.
 * Usage: node scripts/verify-meta-ads-seo.mjs http://localhost:3000
 * Does not log in, edit the database, publish content or submit to Search Console.
 * Third-party share caches, indexing and CWV lab/field scores require manual checks.
 */
const address=process.argv[2]||'http://localhost:3000';
const slug='facebook-ads-strategies-ecommerce-sales';
const expectedTitle='5 Meta Ads Strategies to Increase E-commerce Sales in 2027';
const expectedDescription='Discover 5 Meta Ads strategies for e-commerce sales, including audience targeting, catalog ads, retargeting, creative testing and conversion tracking.';
const expectedSocialDescription='Learn five practical Meta Ads strategies to reach better audiences, promote products, retarget shoppers, test creatives, and improve e-commerce sales.';
const checks=[],warnings=[];
let failures=0;
const mark=(label,ok,detail='')=>{
  checks.push({label,ok,detail});
  if(!ok)failures++;
  console.log(`${ok?'PASS':'FAIL'} ${label}${detail?' — '+detail:''}`);
};
const warn=msg=>{warnings.push(msg);console.log('MANUAL '+msg);};
const decode=s=>String(s??'').replace(/&(?:amp|quot|apos|lt|gt|#39|#x27|#x2F);/gi,x=>
  ({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&#39;':"'",'&#x27;':"'",'&#x2f;':'/'}[x.toLowerCase()]||x))
  .replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(Number(d)))
  .replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16)));
function attributes(tag){
  const result={};
  for(const found of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))result[found[1].toLowerCase()]=decode(found[2]??found[3]);
  return result;
}
function tags(html,name){return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(m=>attributes(m[0]));}
function meta(html,key){return tags(html,'meta').find(a=>a.property===key||a.name===key)?.content||'';}
async function fetchText(url){
  const response=await fetch(url,{redirect:'follow',headers:{'user-agent':'Raisul-SEO-Smoke-Test/1.0'},signal:AbortSignal.timeout(12000)});
  return {status:response.status,headers:response.headers,body:await response.text()};
}
function validIsoDate(value){return /^\d{4}-\d{2}-\d{2}(?:T[\d:.+-]+Z?)?$/.test(value||'')&&!Number.isNaN(Date.parse(value));}
let base;
try{base=new URL(address);if(!['http:','https:'].includes(base.protocol))throw new Error('Invalid protocol');}
catch{console.error('Usage: node scripts/verify-meta-ads-seo.mjs http://localhost:3000');process.exit(2);}
const articleUrl=new URL(`/blog/${slug}`,base).href;
console.log('Checking published HTML at: '+articleUrl);
let html;
try{
  const page=await fetchText(articleUrl);
  mark('Article returns HTTP 200',page.status===200,'HTTP '+page.status);
  html=page.body;
}catch(error){console.error('Unable to fetch the site: '+String(error));process.exit(2);}
const canonical=tags(html,'link').find(a=>a.rel==='canonical')?.href||'';
const title=decode((html.match(/<title[^>]*>([^<]*)<\/title>/i)||[])[1]||'');
mark('Server HTML includes article SEO title',title===expectedTitle,title);
mark('Meta description matches approved copy',meta(html,'description')===expectedDescription);
mark('Canonical points to this article',canonical===articleUrl,canonical);
const robots=meta(html,'robots')||'';
mark('Robots allow index + follow',!/(?:^|[,\s])noindex|nofollow/i.test(robots),robots||'Robots default to index/follow');
mark('No deprecated meta keywords tag',!tags(html,'meta').some(a=>a.name==='keywords'));
mark('OG type, title, description and URL',meta(html,'og:type')==='article'&&
  meta(html,'og:title')===expectedTitle&&meta(html,'og:description')===expectedSocialDescription&&meta(html,'og:url')===articleUrl);
const ogImage=meta(html,'og:image');
mark('OG image is configured',Boolean(ogImage),ogImage);
const h1Count=(html.match(/<h1\b/gi)||[]).length;
mark('Exactly one visible H1',h1Count===1,String(h1Count));
mark('Visible Home / Blog / article breadcrumb',/aria-label="Breadcrumb"/.test(html)&&
  /href="\/"[^>]*>Home<\/a>/.test(html)&&/href="\/blog"[^>]*>Blog<\/a>/.test(html));
mark('Article author is visible',/Raisul Islam/.test(html));
const cover=tags(html,'img').find(image=>/Meta Ads strategies/i.test(image.alt||''));
mark('Featured image has meaningful ALT text',Boolean(cover));
mark('Featured image dimensions match 1200 x 675',cover?.width==='1200'&&cover?.height==='675');
mark('Above-fold featured image is not lazy loaded',Boolean(cover)&&cover.loading!=='lazy');
mark('Responsive featured image has srcset and sizes',Boolean(cover?.srcset&&cover?.sizes));
const ldjson=[];
for(const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{ldjson.push(JSON.parse(decode(match[1])));}catch(error){warn('At least one JSON-LD block could not be parsed: '+String(error));}
}
const nodes=ldjson.flatMap(item=>Array.isArray(item['@graph'])?item['@graph']:[item]);
const schema=type=>nodes.find(n=>n['@type']===type);
const article=schema('BlogPosting'),crumb=schema('BreadcrumbList'),org=schema('Organization');
mark('Exactly one BlogPosting node',nodes.filter(n=>n['@type']==='BlogPosting').length===1);
mark('BlogPosting headline, author and article URL',article?.headline===expectedTitle&&article?.author?.name==='Raisul Islam'&&article?.url===articleUrl);
mark('BlogPosting publication date is real ISO',validIsoDate(article?.datePublished),String(article?.datePublished||'(missing)'));
mark('BlogPosting modified date is real ISO',validIsoDate(article?.dateModified),String(article?.dateModified||'(missing)'));
mark('Schema publisher uses actual organization name',org?.name==='Raisuls Marketing Lab'&&article?.publisher?.name===org.name);
mark('BreadcrumbList contains Home, Blog, article',crumb?.itemListElement?.length===3&&
  JSON.stringify(crumb.itemListElement.map(x=>x.name))===JSON.stringify(['Home','Blog',expectedTitle]));
mark('Article schema has a public featured image URL',Array.isArray(article?.image)&&article.image.length>=1&&
  article.image.every(s=>/^https?:\/\//.test(s)));
for(const [label,file] of [
  ['4:3 WebP variant',`/assets/blog/${slug}-4x3.webp`],
  ['1:1 WebP variant',`/assets/blog/${slug}-1x1.webp`],
]){
  try{
    const response=await fetch(new URL(file,base),{signal:AbortSignal.timeout(12000)});
    mark(label+' is publicly fetchable',response.ok&&/image\/webp/i.test(response.headers.get('content-type')||''),
      'HTTP '+response.status);
    await response.body?.cancel();
  }catch(e){mark(label+' is publicly fetchable',false,String(e));}
}
if(ogImage){
  try{const response=await fetch(new URL(ogImage,base),{signal:AbortSignal.timeout(12000)});
    mark('Open Graph image is publicly fetchable',response.ok&&/^image\//.test(response.headers.get('content-type')||''),
      'HTTP '+response.status+' / '+(response.headers.get('content-type')||'unknown'));
    await response.body?.cancel();
  }catch(e){mark('Open Graph image is publicly fetchable',false,String(e));}
}
for(const [label,path] of [
  ['Meta Ads service internal link','/facebook-ads-2'],
  ['Conversion tracking internal link','/web-analytics'],
  ['Related Facebook funnel article','/blog/facebook-ads-funnel-strategy'],
]){
  try{const page=await fetchText(new URL(path,base).href);mark(label+' resolves',page.status===200,'HTTP '+page.status);}
  catch(error){mark(label+' resolves',false,String(error));}
}
try{
  const sitemap=await fetchText(new URL('/sitemap.xml',base));
  mark('Sitemap responds HTTP 200',sitemap.status===200);
  mark('Sitemap includes canonical article URL',sitemap.body.includes(articleUrl));
  const robotsText=await fetchText(new URL('/robots.txt',base));
  mark('Robots file responds HTTP 200',robotsText.status===200);
  mark('Robots file contains sitemap reference',robotsText.body.includes('/sitemap.xml'));
  mark('Robots does not disallow Blog',!/^Disallow:\s*\/blog(?:\s|$)/im.test(robotsText.body));
}catch(e){mark('Sitemap and robots are accessible',false,String(e));}
warn('Verify Facebook Sharing Debugger & LinkedIn Post Inspector using the actual publicly accessible HTTPS URL. The code cannot verify third-party cached previews.');
warn('Verify external source pages, mobile rendering, Lighthouse/PageSpeed, Core Web Vitals, GSC indexing and sitemap submission from the live deployment.');
console.log(`\nRESULT ${checks.length-failures}/${checks.length} automated checks passed; ${failures} failed; ${warnings.length} manual follow-ups.`);
process.exitCode=failures?1:0;
