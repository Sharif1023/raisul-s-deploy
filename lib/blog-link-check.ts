import {blogPostLive,type Blog,type BlogPost} from './blog';
import type {BlogRichDocument} from './blog-rich-text';
import {serviceSlugs} from './public-routes';

const publicPaths=new Set(['/', '/about','/blog','/contact','/case-studies','/marketing-calculator',
  ...serviceSlugs.map(slug=>'/'+slug)]);
/** Inspect link destinations actually stored in the editor, not prose that merely contains a URL. */
export function storedArticleLinks(post:Pick<BlogPost,'body'|'bodyRich'>){
  const paths=new Set<string>();
  function walk(node:BlogRichDocument,depth=0){
    if(depth>24)return;
    for(const mark of node.marks??[]){
      if(mark.type==='link'&&typeof mark.attrs?.href==='string')paths.add(mark.attrs.href);
    }
    for(const child of node.content??[])walk(child,depth+1);
  }
  if(post.bodyRich)walk(post.bodyRich);
  else {
    const markdown=/\]\(([^)]+)\)|\bhref=["']([^"']+)["']/g;
    for(const match of post.body.matchAll(markdown))paths.add((match[1]||match[2]).trim());
  }
  return [...paths].filter(Boolean);
}
/** A local path is broken when it does not exist in the published-compatible
 * site routes. External links/anchors require live or human verification. */
export function auditArticleLinks(post:Pick<BlogPost,'body'|'bodyRich'>,blog:Blog){
  const links=storedArticleLinks(post);
  const internal:string[]=[];
  const broken:string[]=[];
  const livePaths=new Set([...publicPaths,...blog.posts.filter(item=>blogPostLive(item))
    .map(item=>'/blog/'+item.slug)]);
  for(const href of links){
    if(!href.startsWith('/')||href.startsWith('//'))continue;
    let path:string;
    try{path=decodeURIComponent(new URL(href,'https://site.invalid').pathname).replace(/\/$/,'')||'/';}
    catch{broken.push(href);continue;}
    internal.push(href);
    if(path.startsWith('/api/media/')||path.startsWith('/assets/')||path.startsWith('/_next/')||path.startsWith('/images/'))continue;
    // A legacy portfolio category is a configured dynamic route.
    if(path.startsWith('/previous-work'))continue;
    if(!livePaths.has(path))broken.push(href);
  }
  return {links,internal,broken};
}
