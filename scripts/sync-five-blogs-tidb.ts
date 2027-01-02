/**
 * Explicitly authorized import of exactly five client blogs into TiDB site_state.
 * Only the blog posts and redirects change. No migrations, GSC, credentials,
 * media DB, site settings, or other published/draft sections are modified.
 * Call from Sync-Raisul-Blogs-TiDB.ps1; never automate on npm build/deploy.
 */
import {createHash,randomBytes} from 'node:crypto';
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import sharp from 'sharp';
import {pool,rows,execute,transaction,jsonFromDb,audit} from '../server/db';
import {siteSchema,withSiteDefaults,type Site} from '../lib/site';
import {blogSchema,blogPostSchema,type Blog,type BlogPost} from '../lib/blog';
import {reviewBlogSeo} from '../lib/blog-seo-audit';
import {assertProductionTarget,assertReadySchema,blogChangeSummary,expectedSlugs,validateFivePosts} from './blog-production-guard.mjs';

const argument=(name:string)=>process.argv.find(x=>x.startsWith(name+'='))?.slice(name.length+1);
const apply=process.argv.includes('--apply');
const check=process.argv.includes('--check');
if(apply===check)throw Error('Pass exactly one of --check and --apply.');
if(apply&&argument('--confirm')!=='REPLACE_PRODUCTION_BLOGS_WITH_5')throw Error('Production apply needs explicit confirmation.');

type State={draft:Site|string;published:Site|string;version:number;published_at:Date|null};
const sortedJson=(value:unknown):unknown=>{
  if(Array.isArray(value))return value.map(sortedJson);
  if(value&&typeof value==='object'){
    return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,sortedJson(v)]));
  }
  return value;
};
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(sortedJson(value))).digest('hex');
const today=()=>new Date().toISOString().slice(0,10);

function prepareBlog(current:Blog,source:BlogPost[],date:string):Blog{
  const existing=new Map(current.posts.map(post=>[post.slug,post]));
  const posts=source.map(post=>{
    const old=existing.get(post.slug);
    const publishedAt=post.publishedAt||old?.publishedAt||date;
    const changed=!old||old.body!==post.body||JSON.stringify(old.bodyRich)!==JSON.stringify(post.bodyRich)||
      old.title!==post.title||JSON.stringify(old.seo)!==JSON.stringify(post.seo);
    const updatedAt=(old&&!changed)?(old.updatedAt||post.updatedAt||date):(post.updatedAt||date);
    return {...post,publishedAt,updatedAt,published:true,status:'published' as const};
  });
  // Old URLs whose targets no longer exist must not remain as broken redirects.
  // Never auto-redirect unrelated old content to arbitrary client articles.
  const redirects=(current.redirects||[]).filter(item=>
    expectedSlugs.has(item.to)&&!expectedSlugs.has(item.from));
  return blogSchema.parse({...current,posts,redirects,
    sectionOrder:current.sectionOrder.map(section=>section.id==='posts'?{...section,enabled:true}:section),
  });
}
async function loadSource(){
  const path=argument('--source')||resolve(process.cwd(),'scripts/client-blog-pack-2027.json');
  const contents=JSON.parse(await readFile(path,'utf8')) as unknown;
  let raw:unknown;
  let mode:string;
  if(Array.isArray(contents)){
    raw=contents;
    mode='client-pack';
  }else if(contents&&typeof contents==='object'&&
     (contents as {kind?:unknown}).kind==='raisul-client-blogs-local-export-v1'&&
     (contents as {source?:unknown}).source==='localhost-published'){
    raw=(contents as {posts?:unknown}).posts;
    mode='local-published-export';
  }else throw Error('Unrecognized source format. Use the bundled client pack or a guarded localhost export.');
  if(!Array.isArray(raw))throw Error('Blog source must be an array.');
  const posts=raw.map(x=>blogPostSchema.parse(x));
  validateFivePosts(posts);
  const assetPaths=new Set<string>();
  for(const post of posts){
    for(const candidate of [post.image,post.imageVariants?.landscape,post.imageVariants?.square]){
      if(candidate?.startsWith('/assets/blog/'))assetPaths.add(candidate);
      else if(candidate?.startsWith('/api/media/'))throw Error('An article relies on a local media database. Transfer the media before import.');
    }
    // Check rich-text embedded images, not only the featured cover.
    const visit=(node:unknown):void=>{
      if(!node||typeof node!=='object')return;
      const item=node as {type?:unknown;attrs?:{src?:unknown};content?:unknown};
      if(item.type==='image'&&typeof item.attrs?.src==='string'){
        const src=item.attrs.src;
        if(src.startsWith('/assets/blog/'))assetPaths.add(src);
        if(src.startsWith('/api/media/')||/^(?:blob:|data:|http:\/\/)/i.test(src))
          throw Error('An embedded rich-text image is not production portable: '+src.slice(0,90));
      }
      if(Array.isArray(item.content))item.content.forEach(visit);
    };
    visit(post.bodyRich);
  }
  for(const image of assetPaths){
    if(!/^\/assets\/blog\/[a-z0-9-]+\.webp$/i.test(image))throw Error('Unsupported featured asset path '+image);
    const file=resolve(process.cwd(),'public'+image);
    if((await stat(file)).size<1024)throw Error('Featured image missing or empty: '+file);
    const metadata=await sharp(file).metadata();
    if(metadata.format!=='webp'||!metadata.width||!metadata.height)throw Error('Invalid WebP asset '+image);
    const cover=posts.find(post=>post.image===image);
    if(cover&&(metadata.width!==1200||metadata.height!==675))throw Error('Featured cover must be 1200x675: '+image);
  }
  return {posts,mode,sourceHash:hash(posts),assetCount:assetPaths.size};
}
function candidateSites(state:State,source:BlogPost[]){
  const originalDraft=jsonFromDb<Site>(state.draft);
  const originalPublished=jsonFromDb<Site>(state.published);
  const draft=withSiteDefaults(originalDraft),published=withSiteDefaults(originalPublished);
  const stamp=today();
  const nextDraftBlog=prepareBlog(draft.blog,source,stamp);
  const nextPublishedBlog=prepareBlog(published.blog,source,stamp);
  for(const post of nextPublishedBlog.posts){
    const report=reviewBlogSeo(post,nextPublishedBlog);
    if(report.critical.length)throw Error('Mandatory SEO fields missing for '+post.slug+': '+report.critical.map(x=>x.label).join(', '));
  }
  const nextDraft={...originalDraft,blog:nextDraftBlog};
  const nextPublished={...originalPublished,blog:nextPublishedBlog};
  const validDraft=siteSchema.safeParse(nextDraft),validPublished=siteSchema.safeParse(nextPublished);
  if(!validDraft.success)throw Error('Draft state cannot be safely updated: '+validDraft.error.message.slice(0,950));
  if(!validPublished.success)throw Error('Published state cannot be safely updated: '+validPublished.error.message.slice(0,950));
  return {
    nextDraft,nextPublished,
    previousDraft:originalDraft,previousPublished:originalPublished,
    summaryDraft:blogChangeSummary(draft.blog,nextDraftBlog.posts),
    summaryPublished:blogChangeSummary(published.blog,nextPublishedBlog.posts),
    unchanged:hash(draft.blog)===hash(nextDraftBlog)&&hash(published.blog)===hash(nextPublishedBlog),
    indexable:nextPublished.seo.index&&nextPublishedBlog.seo.index,
  };
}
async function main(){
  const target=assertProductionTarget(process.env,{
    host:argument('--expected-host'),database:argument('--expected-db'),origin:argument('--expected-origin'),
  });
  const [identity]=await rows<{db:string}>('SELECT DATABASE() AS db');
  if(identity?.db!==target.database)throw Error('SQL database identity differs from the approved target.');
  const history=await rows<{version:number;applied_at:Date|null}>('SELECT version,applied_at FROM schema_migrations WHERE version IN (16,17,18)');
  assertReadySchema(history);
  const source=await loadSource();
  const [state]=await rows<State>('SELECT draft,published,version,published_at FROM site_state WHERE id=1');
  if(!state)throw Error('Production site_state row missing. No changes.');
  const prepared=candidateSites(state,source.posts);
  console.log('TiDB target:',target.host+':'+target.port+'/'+target.database);
  console.log('Live canonical origin:',target.origin);
  console.log('Source:',source.mode,'| SHA256:',source.sourceHash);
  console.log('Optimized image assets checked locally:',source.assetCount);
  console.log('Production existing published articles:',prepared.summaryPublished.existing);
  console.log('Old slugs to remove:',prepared.summaryPublished.replaced.length?prepared.summaryPublished.replaced.join(', '):'none');
  console.log('New slugs to add:',prepared.summaryPublished.inserted.join(', ')||'none');
  console.log('Final published article count:',prepared.summaryPublished.newCount);
  if(!prepared.indexable)console.log('NOTICE: Production blog or site indexing is disabled; preserved that existing setting.');
  if(prepared.unchanged){console.log('NO CHANGE: Production already has the same five articles.');return;}
  if(check){console.log('DRY RUN PASSED: No database records were changed.');return;}

  // Backup the exact data/version read during preflight. Later, compare under the
  // transaction lock, so concurrent admin edits cannot be overwritten.
  const folder=resolve(process.cwd(),'.raisul-backups');
  await mkdir(folder,{recursive:true,mode:0o700});
  const file=join(folder,'blogs-before-production-sync-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(4).toString('hex')+'.json');
  await writeFile(file,JSON.stringify({createdAt:new Date().toISOString(),target,
    snapshotVersion:state.version,sourceHash:source.sourceHash,
    originalPublishedBlogCount:prepared.summaryPublished.existing,
    draft:prepared.previousDraft,published:prepared.previousPublished},null,2),
    {encoding:'utf8',flag:'wx',mode:0o600});
  console.log('Local, ignored PRE-WRITE backup:',file);
  const committed=await transaction(async (db)=>{
    const [locked]=await rows<State>('SELECT draft,published,version,published_at FROM site_state WHERE id=1 FOR UPDATE',[],db);
    if(!locked||locked.version!==state.version || hash(jsonFromDb(locked.draft))!==hash(prepared.previousDraft) ||
       hash(jsonFromDb(locked.published))!==hash(prepared.previousPublished)){
      throw Error('Concurrent website CMS update detected. Backup saved, no changes applied. Re-run dry-run.');
    }
    const again=candidateSites(locked,source.posts);
    if(again.unchanged)return {skipped:true};
    await execute('INSERT INTO site_revisions (snapshot,user_id) VALUES (?,NULL)',[JSON.stringify(again.nextPublished)],db);
    const updated=await execute('UPDATE site_state SET draft=?,published=?,version=version+1,published_at=UTC_TIMESTAMP() WHERE id=1 AND version=?',
      [JSON.stringify(again.nextDraft),JSON.stringify(again.nextPublished),locked.version],db);
    if(updated.affectedRows!==1)throw Error('Concurrent update detected; transaction rolled back.');
    await audit(null,'client_blog_production_sync','five-blog-client-update',db);
    return {skipped:false};
  });
  if(committed.skipped){console.log('NO CHANGE: Already synchronized.');return;}
  const [verified]=await rows<{published:Site|string;draft:Site|string;version:number}>('SELECT published,draft,version FROM site_state WHERE id=1');
  if(!verified)throw Error('Verification error: published site_state is not readable. Inspect backup.');
  for(const blob of [verified.published,verified.draft]){
    const posts=withSiteDefaults(jsonFromDb<Site>(blob)).blog.posts;
    validateFivePosts(posts);
    if(posts.length!==5)throw Error('Verification error: unexpected blog count. Inspect backup.');
    for(const expected of source.posts){
      const actual=posts.find(post=>post.slug===expected.slug);
      if(!actual||['title','excerpt','body','bodyRich','seo','image','imageAlt','imageVariants','faqs','summary','tags'].some(key=>
        hash(actual[key as keyof BlogPost])!==hash(expected[key as keyof BlogPost]))){
        throw Error('Post-publish content check failed for '+expected.slug+'. Consult the production backup.');
      }
    }
  }
  console.log('SUCCESS: Five client blogs now stored in Production TiDB draft AND published site_state.');
  console.log('Preserved all other CMS sections and GSC tables. Database state version:',verified.version);
  console.log('Blog: '+target.origin+'/blog');
  console.log('NOTE: Blog cover images need to be present in the deployed GitHub public/assets/blog/ directory.');
  console.log('NOTE: Search Console clicks and impressions update only after Google crawls and reports data.');
}
main().catch(error=>{console.error('PRODUCTION BLOG SYNC STOPPED:',(error as Error).message);process.exitCode=1;})
.finally(()=>pool.end());
