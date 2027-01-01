import test from 'node:test';
import assert from 'node:assert/strict';
import {initialBlog,newBlogPost,publishedBlogPosts,publishBlogState,resolveBlogRedirect,blogSchema} from '../lib/blog';
import {reviewBlogSeo} from '../lib/blog-seo-audit';
import {sanitizeBlogDocument} from '../lib/blog-rich-text';

test('scheduled articles stay private until the UTC publish instant',()=>{
  const post={...newBlogPost(),slug:'scheduled-entry',status:'scheduled' as const,scheduledAt:'2027-02-01T06:00:00.000Z',body:'Draft body',excerpt:'Draft excerpt',published:false};
  const blog={...initialBlog,posts:[post]};
  assert.equal(publishedBlogPosts(blog).length,0);
  assert.equal(blogSchema.safeParse(blog).success,true);
  const after=publishBlogState(blog,initialBlog,new Date('2027-01-01T09:00:00Z'));
  assert.equal(after.posts[0].publishedAt,'2027-02-01');
  assert.equal(publishedBlogPosts(after).length,0);
  const ready={...after,posts:after.posts.map(item=>({...item,status:'scheduled' as const,scheduledAt:'2027-01-01T06:00:00.000Z'}))};
  assert.equal(publishedBlogPosts(ready).length,1);
});

test('publish preserves original date and collapses redirect history',()=>{
  const base={...newBlogPost(),slug:'old-slug',title:'A complete new article',published:true,publishedAt:'2026-12-01',body:'A useful article',excerpt:'A short summary'};
  const before={...initialBlog,posts:[base],redirects:[{from:'original-slug',to:'old-slug'}]};
  const newer={...before,posts:[{...base,slug:'new-slug',body:'Revised useful article'}]};
  const result=publishBlogState(newer,before,new Date('2027-01-01T09:00:00Z'));
  assert.equal(result.posts[0].publishedAt,'2026-12-01');
  assert.equal(result.posts[0].updatedAt,'2027-01-01');
  assert.equal(resolveBlogRedirect(result,'old-slug'),'new-slug');
  assert.equal(resolveBlogRedirect(result,'original-slug'),'new-slug');
  assert.equal(blogSchema.safeParse(result).success,true);
});

test('content safety, image attributes and SEO checklist are visible',()=>{
  const doc=sanitizeBlogDocument({type:'doc',content:[
    {type:'heading',attrs:{level:1},content:[{type:'text',text:'Heading'}]},
    {type:'image',attrs:{src:'/api/media/image.webp',alt:'Descriptive image',width:1200,height:675}},
    {type:'paragraph',content:[{type:'text',text:'Script',marks:[{type:'link',attrs:{href:'javascript:alert(1)'}}]}]},
  ]});
  assert.equal(doc?.content?.[0]?.attrs?.level,2);
  assert.equal(doc?.content?.[1]?.attrs?.alt,'Descriptive image');
  assert.equal(doc?.content?.[2]?.content?.[0]?.marks,undefined);
  const post={...newBlogPost(),title:'Small article'};
  const seo=reviewBlogSeo(post,{...initialBlog,posts:[post]});
  assert.ok(seo.score<80);
  assert.ok(seo.critical.some(check=>check.id==='image'));
});
