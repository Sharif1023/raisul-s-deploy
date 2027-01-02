/**
 * LOCALHOST ONLY: replace the articles in draft + published CMS JSON.
 * Does not touch other CMS sections, production, or media tables.
 * Usage: node --env-file-if-exists=.env --import tsx scripts/import-client-blogs-local.ts --check|--apply
 */
import {mkdir,readFile,stat,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import sharp from 'sharp';
import {pool,rows,execute,transaction,jsonFromDb,audit} from '../server/db';
import {siteSchema,withSiteDefaults,type Site} from '../lib/site';
import {blogPostSchema,blogSchema} from '../lib/blog';
import {reviewBlogSeo} from '../lib/blog-seo-audit';
import type {BlogPost, Blog} from '../lib/blog';

const apply=process.argv.includes('--apply');
const check=process.argv.includes('--check');
if(apply===check)throw new Error('Pass exactly one flag: --check or --apply.');

const host=(process.env.DB_HOST||'').trim().toLowerCase();
const dbName=(process.env.DB_NAME||'').trim();
const siteOrigin=(process.env.SITE_ORIGIN||'').trim();
const apiOrigin=(process.env.INTERNAL_API_URL||'').trim();
const localHosts=new Set(['localhost','127.0.0.1','::1','host.docker.internal']);
const checkLocalUrl=(name:string,value:string)=>{
  if(!value)return;
  const parsed=URL.parse(value);
  if(!parsed||!['http:','https:'].includes(parsed.protocol)||!localHosts.has(parsed.hostname.toLowerCase())){
    throw new Error(name+' is not local. Check .env; no changes made.');
  }
};
if(process.env.VERCEL||process.env.VERCEL_ENV||process.env.RML_RUNTIME==='serverless'||process.env.NODE_ENV==='production'){
  throw new Error('Production or serverless runtime detected. This importer is local-only.');
}
if(!host||!process.env.DB_USER||!dbName||!('DB_PASSWORD' in process.env)){
  throw new Error('Existing .env is missing DB_HOST, DB_USER, DB_NAME or DB_PASSWORD. No changes made.');
}
if(!localHosts.has(host)||/(?:^|[_-])prod(?:uction)?(?:$|[_-])|raisul_marketing_lab_clean/i.test(dbName)||process.env.DB_DIALECT?.toLowerCase()==='tidb'){
  throw new Error('Remote/TiDB/production DB configuration detected. REFUSING to change that database. Configure an independent LOCAL MySQL database first.');
}
checkLocalUrl('SITE_ORIGIN',siteOrigin);
checkLocalUrl('INTERNAL_API_URL',apiOrigin);

type State={draft:Site|string;published:Site|string;version:number;published_at:Date|null};
type PackEntry=BlogPost;
const expectedSlugs=new Set([
  'google-ads-strategy-increase-roi',
  'facebook-ads-strategies-ecommerce-sales',
  'facebook-ads-funnel-strategy',
  'high-converting-landing-page',
  'what-is-google-analytics-4',
]);

function preparedBlog(current:Blog,entries:BlogPost[],date:string):Blog {
  const oldBySlug=new Map(current.posts.map(post=>[post.slug,post]));
  const posts=entries.map(post=>{
    const old=oldBySlug.get(post.slug);
    return {...post,
      publishedAt:old?.publishedAt||date,
      updatedAt:old&&old.body!==post.body?date:old?.updatedAt||date,
    };
  });
  const redirects=(current.redirects||[]).filter(redirect=>expectedSlugs.has(redirect.to)&&!expectedSlugs.has(redirect.from));
  const parsed=blogSchema.parse({...current,posts,redirects,
    sectionOrder:current.sectionOrder.map(section=>section.id==='posts'?{...section,enabled:true}:section),
  });
  return parsed;
}
const sameImportedSet=(existing:Blog,entries:BlogPost[])=>existing.posts.length===entries.length&&
  entries.every(post=>existing.posts.some(old=>old.id===post.id&&old.slug===post.slug));

try {
  const contents=JSON.parse(await readFile(new URL('./client-blog-pack-2027.json',import.meta.url),'utf8')) as unknown;
  if(!Array.isArray(contents)||contents.length!==5)throw new Error('Expected exactly five client articles.');
  const entries=contents.map(item=>blogPostSchema.parse(item));
  if(entries.some(post=>!expectedSlugs.has(post.slug))||new Set(entries.map(post=>post.id)).size!==5){
    throw new Error('The article pack has unexpected slugs or duplicate article IDs.');
  }
  for(const post of entries){
    const images=[post.image,post.imageVariants?.landscape,post.imageVariants?.square].filter((value):value is string=>Boolean(value));
    for(const image of images){
      if(!image.startsWith('/assets/blog/')||!image.endsWith('.webp'))throw new Error('Article asset is not local WebP: '+image);
      const path=resolve(process.cwd(),'public'+image);
      if((await stat(path)).size<1000)throw new Error('Article image is missing or empty: '+path);
      const meta=await sharp(path).metadata();
      if(meta.format!=='webp'||!meta.width||!meta.height)throw new Error('Invalid WebP: '+path);
      if(image===post.image&&(meta.width!==1200||meta.height!==675))throw new Error('Featured image must be 1200x675: '+path);
    }
  }
  const date=new Date().toISOString().slice(0,10);
  console.log('Verified five articles and local WebP image assets.');
  console.log('Database target: '+host+':'+(process.env.DB_PORT||3306)+' / '+dbName);
  if(check){
    const [state]=await rows<State>('SELECT draft,published,version,published_at FROM site_state WHERE id=1');
    if(!state)throw new Error('Missing site_state. Run migrations on your LOCAL database.');
    const draft=withSiteDefaults(jsonFromDb<Site>(state.draft));
    const live=withSiteDefaults(jsonFromDb<Site>(state.published));
    const candidate=preparedBlog(draft.blog,entries,date);
    const scores=entries.map(post=>({slug:post.slug,...reviewBlogSeo(post,candidate)}));
    if(scores.some(score=>score.critical.length))throw new Error('Client article pack fails mandatory local SEO checks.');
    console.log('Current blog articles: draft='+draft.blog.posts.length+', published='+live.blog.posts.length);
    for(const {slug,score,critical} of scores)console.log('  '+slug+' | internal SEO score '+score+'% | mandatory issues '+critical.length);
    console.log('Other pages and existing site settings will not be changed.');
    console.log('Dry-run OK. Run with --apply to BACK UP and REPLACE ONLY local blog articles.');
  } else {
    const result=await transaction(async db=>{
      const [state]=await rows<State>('SELECT draft,published,version,published_at FROM site_state WHERE id=1 FOR UPDATE',[],db);
      if(!state)throw new Error('Missing site_state. Run migrations on your LOCAL database.');
      const rawDraft=jsonFromDb<Site>(state.draft);
      const rawPublished=jsonFromDb<Site>(state.published);
      const oldDraft=withSiteDefaults(rawDraft);
      const oldLive=withSiteDefaults(rawPublished);
      if(sameImportedSet(oldDraft.blog,entries)&&sameImportedSet(oldLive.blog,entries)){
        return {skipped:true,oldCount:oldLive.blog.posts.length,indexable:oldLive.seo.index&&oldLive.blog.seo.index};
      }
      const nextDraftBlog=preparedBlog(oldDraft.blog,entries,date);
      const nextPublishedBlog=preparedBlog(oldLive.blog,entries,date);
      for(const post of nextPublishedBlog.posts){
        const check=reviewBlogSeo(post,nextPublishedBlog);
        if(check.critical.length)throw new Error('SEO mandatory fields missing for '+post.slug+': '+check.critical.map(item=>item.label).join(', '));
      }
      const newDraft={...rawDraft,blog:nextDraftBlog};
      const newPublished={...rawPublished,blog:nextPublishedBlog};
      const draftResult=siteSchema.safeParse(newDraft),publishedResult=siteSchema.safeParse(newPublished);
      if(!draftResult.success)throw new Error('Draft site validation failed: '+draftResult.error.message.slice(0,1200));
      if(!publishedResult.success)throw new Error('Published site validation failed: '+publishedResult.error.message.slice(0,1200));
      // Back up the complete original database JSON before any SQL INSERT/UPDATE.
      const backupFolder=resolve(process.cwd(),'.raisul-backups');
      await mkdir(backupFolder,{recursive:true});
      const backup=resolve(backupFolder,'blog-before-five-client-articles-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');
      await writeFile(backup,JSON.stringify({database:dbName,version:state.version,
        originalDraftCount:oldDraft.blog.posts.length,originalPublishedCount:oldLive.blog.posts.length,
        draft:rawDraft,published:rawPublished},null,2),{encoding:'utf8',flag:'wx',mode:0o600});
      const revision=await execute('INSERT INTO site_revisions (snapshot,user_id) VALUES (?,NULL)',[JSON.stringify(newPublished)],db);
      const update=await execute('UPDATE site_state SET draft=?,published=?,version=version+1,published_at=UTC_TIMESTAMP() WHERE id=1 AND version=?',
        [JSON.stringify(newDraft),JSON.stringify(newPublished),state.version],db);
      if(update.affectedRows!==1)throw new Error('Concurrent edit detected; changes rolled back.');
      await audit(null,'blog_client_articles_replaced','five-client-articles-local',db);
      return {skipped:false,oldCount:oldLive.blog.posts.length,backup,revision:revision.insertId,
        indexable:newPublished.seo.index&&nextPublishedBlog.seo.index};
    });
    if(result.skipped){
      console.log('Same 5 client article IDs already exist in draft and published. Preserved any CMS edits; nothing was replaced.');
    } else {
      console.log('SUCCESS: '+result.oldCount+' old local published blog articles replaced with 5 client posts.');
      console.log('Full local CMS backup: '+result.backup);
      console.log('Local revision ID: '+result.revision);
      if(!result.indexable)console.warn('NOTICE: global/site Blog SEO indexing is disabled; preserved that existing setting.');
      console.log('Check localhost:3000/blog and the 5 article URLs. Production is untouched.');
    }
  }
} catch(error){
  console.error('Local client-blog import failed. No production changes:',error);
  process.exitCode=1;
} finally {
  await pool.end();
}
