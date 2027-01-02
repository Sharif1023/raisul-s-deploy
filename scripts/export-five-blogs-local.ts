/**
 * Export ONLY the five published client blogs from an independent local MySQL DB.
 * Does not change database data. Never uses TiDB or production credentials.
 * Run: node --env-file-if-exists=.env --import tsx scripts/export-five-blogs-local.ts --output=.raisul-backups/client-blogs-local.json
 */
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {pool,rows,jsonFromDb} from '../server/db';
import {withSiteDefaults,type Site} from '../lib/site';
import {blogPostSchema} from '../lib/blog';
import {assertLocalSource,expectedSlugs,validateFivePosts} from './blog-production-guard.mjs';
const argument=(name:string)=>process.argv.find(x=>x.startsWith(name+'='))?.slice(name.length+1);
async function main(){
  const db=assertLocalSource(process.env);
  const output=argument('--output');
  if(!output)throw Error('Provide --output=.raisul-backups/local-client-blogs.json');
  const root=resolve(process.cwd(),'.raisul-backups');
  const path=resolve(process.cwd(),output);
  if(!path.startsWith(root+sep)||!path.endsWith('.json'))throw Error('Export must be a .json file inside .raisul-backups.');
  const [state]=await rows<{published:Site|string;version:number}>('SELECT published,version FROM site_state WHERE id=1');
  if(!state)throw Error('Local site_state was not found. No export made.');
  const blog=withSiteDefaults(jsonFromDb<Site>(state.published)).blog;
  const posts=blog.posts.filter(post=>expectedSlugs.has(post.slug)).map(post=>blogPostSchema.parse(post));
  validateFivePosts(posts);
  const doc={kind:'raisul-client-blogs-local-export-v1',source:'localhost-published',createdAt:new Date().toISOString(),
    localSiteStateVersion:state.version,slugs:posts.map(x=>x.slug),posts};
  await mkdir(root,{recursive:true,mode:0o700});
  await writeFile(path,JSON.stringify(doc,null,2),{flag:'wx',encoding:'utf8',mode:0o600});
  const fingerprint=createHash('sha256').update(JSON.stringify(posts)).digest('hex');
  console.log('Local published blog export saved at: '+path);
  console.log('Local database: '+db.host+' / '+db.database);
  console.log('Articles: '+posts.map(x=>x.slug).join(', '));
  console.log('Source content SHA256: '+fingerprint);
  console.log('No production connection was made during export.');
}
main().catch(error=>{console.error('Local-only export stopped:',(error as Error).message);process.exitCode=1;})
.finally(()=>pool.end());
