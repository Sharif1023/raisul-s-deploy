/** Restores ONLY local blog data from the importer backup (preserving later non-blog CMS edits). */
import {readFile} from 'node:fs/promises';
import {resolve,relative,isAbsolute} from 'node:path';
import {pool,rows,execute,audit,transaction,jsonFromDb} from '../server/db';
import {siteSchema,withSiteDefaults,type Site} from '../lib/site';
import {blogSchema} from '../lib/blog';

const local=new Set(['localhost','127.0.0.1','::1','host.docker.internal']);
const host=(process.env.DB_HOST||'').toLowerCase();
const database=process.env.DB_NAME||'';
const production=Boolean(process.env.VERCEL||process.env.VERCEL_ENV||process.env.NODE_ENV==='production'||
  process.env.RML_RUNTIME==='serverless')||!local.has(host)||process.env.DB_DIALECT?.toLowerCase()==='tidb'||
  /(?:^|[_-])prod(?:uction)?(?:$|[_-])|raisul_marketing_lab_clean/i.test(database);
if(production||!database||!process.env.DB_USER||!('DB_PASSWORD' in process.env)){
  throw new Error('Refusing non-local database or incomplete local credentials.');
}
const fileArg=process.argv.find(value=>value.startsWith('--backup='))?.slice(9);
if(!fileArg||!process.argv.includes('--apply'))throw new Error('Use --backup=.raisul-backups/blog-before-five-client-articles-...json --apply');
const backup=resolve(process.cwd(),fileArg);
const allowed=resolve(process.cwd(),'.raisul-backups');
const within=relative(allowed,backup);
if(!within||within.startsWith('..')||isAbsolute(within)||!/^blog-before-five-client-articles-.*\.json$/.test(within)){
  throw new Error('Restore file must be an importer backup inside this project .raisul-backups folder.');
}
try{
  const original=JSON.parse(await readFile(backup,'utf8')) as {database:string;draft:Site;published:Site};
  if(original.database!==database||!original.draft?.blog||!original.published?.blog){
    throw new Error('Backup does not match the active LOCAL database or is incomplete.');
  }
  const draftBlog=blogSchema.parse(withSiteDefaults(original.draft).blog);
  const publishedBlog=blogSchema.parse(withSiteDefaults(original.published).blog);
  await transaction(async db=>{
    const [row]=await rows<{draft:string|Site;published:string|Site;version:number}>(
      'SELECT draft,published,version FROM site_state WHERE id=1 FOR UPDATE',[],db);
    if(!row)throw new Error('Local site_state missing.');
    const currentDraft=jsonFromDb<Site>(row.draft);
    const currentPublished=jsonFromDb<Site>(row.published);
    const nextDraft={...currentDraft,blog:draftBlog};
    const nextPublished={...currentPublished,blog:publishedBlog};
    if(!siteSchema.safeParse(nextDraft).success||!siteSchema.safeParse(nextPublished).success){
      throw new Error('Backup restoration failed schema validation. No data changed.');
    }
    await execute('INSERT INTO site_revisions (snapshot,user_id) VALUES (?,NULL)',[JSON.stringify(currentPublished)],db);
    const updated=await execute('UPDATE site_state SET draft=?,published=?,version=version+1,published_at=UTC_TIMESTAMP() WHERE id=1 AND version=?',
      [JSON.stringify(nextDraft),JSON.stringify(nextPublished),row.version],db);
    if(updated.affectedRows!==1)throw new Error('Concurrent site edit detected.');
    await audit(null,'local_blog_restore','five-client-articles-rollback',db);
  });
  console.log('Restored old blog articles to LOCAL draft and published CMS. Other local page data was preserved.');
}catch(error){console.error('Restore failed; production was never targeted:',error);process.exitCode=1;}
finally{await pool.end();}
