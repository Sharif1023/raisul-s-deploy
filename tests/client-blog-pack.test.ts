import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {initialBlog,blogPostSchema,blogSchema,blogPostLive} from '../lib/blog';
import {reviewBlogSeo} from '../lib/blog-seo-audit';
import {initialSite} from '../lib/site';
import {blogMetadata} from '../app/blog/metadata';
import type {BlogPost} from '../lib/blog';

const source=JSON.parse(readFileSync(new URL('../scripts/client-blog-pack-2027.json',import.meta.url),'utf8')) as unknown[];
const posts=source.map(post=>blogPostSchema.parse(post));
const blog=blogSchema.parse({...initialBlog,posts,redirects:[]});

test('client pack has exactly the supplied article slugs and unique SEO metadata',()=>{
  assert.equal(posts.length,5);
  assert.deepEqual(posts.map(p=>p.slug),[
    'google-ads-strategy-increase-roi','facebook-ads-strategies-ecommerce-sales',
    'facebook-ads-funnel-strategy','high-converting-landing-page','what-is-google-analytics-4',
  ]);
  assert.equal(new Set(posts.map(p=>p.id)).size,5);
  assert.equal(new Set(posts.map(p=>p.seo.title)).size,5);
  assert.equal(new Set(posts.map(p=>p.seo.description)).size,5);
  assert.ok(posts.every(post=>post.seo.index&&post.seo.follow&&!post.seo.canonical));
});

test('every article body has no duplicate H1, accessible rich content, and checked SEO',()=>{
  const visit=(node:Record<string,unknown>):Record<string,unknown>[]=>[node,...
    (Array.isArray(node.content)?node.content.flatMap(x=>visit(x as Record<string,unknown>)):[])];
  for(const post of posts){
    assert.equal(blogPostLive(post),true);
    assert.equal(post.summary.length,4);
    assert.ok(post.body.length>450);
    const nodes=visit(post.bodyRich as Record<string,unknown>);
    assert.equal(nodes.filter(n=>n.type==='heading'&&(n.attrs as {level?:number})?.level===1).length,0);
    assert.ok(nodes.some(n=>n.type==='heading'&&(n.attrs as {level?:number})?.level===2));
    assert.ok(nodes.some(n=>n.type==='bulletList'));
    assert.ok(nodes.some(n=>n.type==='text'&&Array.isArray(n.marks)&&
      n.marks.some((m:{type:string})=>m.type==='link')));
    const review=reviewBlogSeo(post,blog);
    assert.deepEqual(review.critical.map(i=>i.id),[],post.slug+' must pass mandatory checks');
    assert.ok(review.score>=85,post.slug+' SEO readiness '+review.score);
    for(const image of [post.image,post.imageVariants.landscape,post.imageVariants.square]){
      assert.ok(image?.startsWith('/assets/blog/'));
      assert.ok(existsSync(resolve('public'+image)),'missing '+image);
    }
    const meta=blogMetadata({...initialSite,seo:{...initialSite.seo,index:true},blog},'http://localhost:3000',post);
    assert.equal(meta.alternates?.canonical,'http://localhost:3000/blog/'+post.slug);
    assert.equal(meta.title,post.seo.title);
    assert.equal(meta.description,post.seo.description);
  }
});

test('editorial FAQs and summary render as visible text, with no fake H1',async()=>{
  // React render checks the actual page. Other site design remains unchanged.
  const {BlogView}=await import('../app/blog/blog-view');
  const post=posts.find(p=>p.faqs.length) as BlogPost;
  const html=renderToStaticMarkup(createElement(BlogView,{
    site:{...initialSite,seo:{...initialSite.seo,index:true},blog},post,base:'http://localhost:3000',
  }));
  assert.match(html,/aria-label="Key takeaways"/);
  assert.match(html,/aria-label="Frequently asked questions"/);
  assert.match(html,/@type":"FAQPage"/);
  assert.match(html,/"@type":"BlogPosting"/);
  assert.equal((html.match(/<h1\b/g)||[]).length,1);
  assert.ok(html.includes('http://localhost:3000/blog/'));
});
