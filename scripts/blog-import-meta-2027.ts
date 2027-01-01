/** One-off, idempotent seed: inserts client-supplied article into the existing draft only. */
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pool,rows,execute,jsonFromDb,transaction} from '../server/db';
import {siteSchema,type Site} from '../lib/site';
import {blogPostSchema,withBlogDefaults} from '../lib/blog';

const slug='facebook-ads-strategies-ecommerce-sales';
if(!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_NAME){
  console.error('Set DB_HOST, DB_USER, DB_NAME, DB_PASSWORD in your existing .env before importing. No data was changed.');
  process.exitCode=1;
}else{
 try{
   const raw=await readFile(new URL('./blog-meta-2027.json',import.meta.url),'utf8');
   const post=blogPostSchema.parse(JSON.parse(raw));
   const state=await transaction(async db=>{
     const [row]=await rows<{draft:string|Site;version:number}>('SELECT draft,version FROM site_state WHERE id=1 FOR UPDATE',[],db);
     if(!row)throw new Error('site_state is missing. Run the existing database migrations first.');
     const saved=jsonFromDb<Site>(row.draft);
     const blog=withBlogDefaults(saved.blog);
     if(blog.posts.some(item=>item.slug===slug||item.id===post.id))return {skipped:true};
     if(blog.posts.length>=50)throw new Error('Blog post limit reached; nothing has been changed.');
     const candidate=siteSchema.parse({...saved,blog:{...blog,posts:[...blog.posts,post]}});
     const backup=resolve('.raisul-backups','blog-before-meta-2027-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');
     await mkdir(resolve('.raisul-backups'),{recursive:true});
     await writeFile(backup,JSON.stringify(saved,null,2),'utf8');
     const result=await execute('UPDATE site_state SET draft=?,version=version+1 WHERE id=1 AND version=?',
       [JSON.stringify(candidate),row.version],db);
     if(result.affectedRows!==1)throw new Error('Concurrent update detected, please try again.');
     return {skipped:false,backup};
   });
   console.log(state.skipped?'Client article already exists; no changes made.':
     'Client article added to Blog DRAFT. Backup: '+state.backup);
   console.log('Review in Admin > Blog > Articles; upload the real featured image before publishing.');
 }catch(error){console.error('Blog draft import failed:',error);process.exitCode=1;}
 finally{await pool.end();}
}
