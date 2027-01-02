import test from 'node:test';
import assert from 'node:assert/strict';
import {initialBlog,newBlogPost,blogSchema,resolveBlogGone,mediaImageVariants,publishBlogState} from '../lib/blog';
import {reviewBlogSeo,shouldValidateBlogPublishing,invalidBlogSchedule} from '../lib/blog-seo-audit';
import {auditArticleLinks} from '../lib/blog-link-check';
import {buildBlogStructuredData,inspectBlogStructuredData} from '../lib/blog-structured-data';
import {initialSite} from '../lib/site';
import {summarizeGscDimension} from '../lib/gsc-metrics';

const url='/api/media/123e4567-e89b-42d3-a456-426614174000/cover.webp';
const post=()=>({...newBlogPost(),slug:'seo-guide',title:'Useful guide to measuring marketing',
  excerpt:'A relevant description that explains what the reader will understand from this detailed article.',
  image:url,imageAlt:'Campaign reporting dashboard showing charts',imageWidth:1200,imageHeight:675,
  body:'An original, detailed article with practical examples. '.repeat(14),
  author:'Editorial Team',published:true,status:'published' as const,publishedAt:'2026-12-01',
  seo:{...newBlogPost().seo,title:'Practical guide to measuring marketing campaigns',
    focusKeyword:'marketing measurement'},
});

test('legacy media URLs expose all three aspect ratios without backfilling stored media',()=>{
  const variants=mediaImageVariants(url);
  assert.match(variants.wide!,/variant=wide/);
  assert.match(variants.landscape!,/variant=landscape/);
  assert.match(variants.square!,/variant=square/);
  assert.deepEqual(mediaImageVariants('https://external.example/photo.jpg'),{});
});
test('410 history preserves removed URL and cannot conflict with a current article',()=>{
  const removed={...initialBlog,posts:[],gone:['retired-guide']};
  assert.equal(resolveBlogGone(removed,'retired-guide'),true);
  assert.equal(blogSchema.safeParse(removed).success,true);
  assert.equal(blogSchema.safeParse({...removed,posts:[{...post(),slug:'retired-guide'}]}).success,false);
});
test('live edits are revalidated while unrelated CMS content keeps existing blogs unchanged',()=>{
  const prior=post();
  assert.equal(shouldValidateBlogPublishing({...prior},prior),false);
  assert.equal(shouldValidateBlogPublishing({...prior,seo:{...prior.seo,description:'Different'}},prior),true);
  assert.equal(shouldValidateBlogPublishing({...prior,body:'Changed article'},prior),true);
  assert.equal(shouldValidateBlogPublishing(prior,undefined),true);
  const oldBlog={...initialBlog,posts:[prior]};
  const revised=publishBlogState({...oldBlog,posts:[{...prior,body:'Revised '+prior.body}]},oldBlog,new Date('2027-01-02T00:00:00Z'));
  assert.equal(revised.posts[0].publishedAt,'2026-12-01');
  assert.equal(revised.posts[0].updatedAt,'2027-01-02');
});
test('new scheduled articles require future UTC times, but due legacy schedules remain permitted',()=>{
  const due={...post(),published:false,status:'scheduled' as const,scheduledAt:'2025-01-01T00:00:00Z'};
  const now=new Date('2027-01-02T00:00:00Z');
  assert.equal(invalidBlogSchedule(due,undefined,now),true);
  assert.equal(invalidBlogSchedule(due,due,now),false);
  assert.equal(invalidBlogSchedule({...due,scheduledAt:'2028-01-01T00:00:00Z'},due,now),false);
});
test('link checker detects missing internal URLs in rich editor marks, not arbitrary plain text',()=>{
  const value={...post(),bodyRich:{type:'doc',content:[{type:'paragraph',content:[
    {type:'text',text:'Existing',marks:[{type:'link',attrs:{href:'/google-ads'}}]},
    {type:'text',text:'Broken',marks:[{type:'link',attrs:{href:'/blog/nonexistent'}}]},
  ]}]}};
  const blog={...initialBlog,posts:[value]};
  assert.deepEqual(auditArticleLinks(value,blog).broken,['/blog/nonexistent']);
  const seo=reviewBlogSeo(value,blog);
  assert.ok(seo.critical.some(check=>check.id==='brokenLinks'));
});
test('published JSON-LD matches visible BlogPosting/Breadcrumb and FAQ content',()=>{
  const item={...post(),faqs:[{question:'What does LCP measure?',answer:'It measures when the largest page element has rendered.'}]};
  const site={...initialSite,blog:{...initialBlog,posts:[item]}};
  const schema=buildBlogStructuredData(site,item,'https://example.com');
  assert.deepEqual(inspectBlogStructuredData(schema,item),[]);
  assert.equal(schema['@graph'].filter(node=>node['@type']==='FAQPage').length,1);
  assert.equal(schema['@graph'].filter(node=>node['@type']==='BlogPosting').length,1);
});
test('country/device GSC data is restricted to the published blog URL set',()=>{
  const rows=[{keys:['https://example.com/blog/seo-guide','bd'],clicks:3,impressions:10,position:2},
    {keys:['https://example.com/blog/no-longer-live','us'],clicks:90,impressions:100,position:4}];
  const result=summarizeGscDimension(rows,['https://example.com/blog/seo-guide']);
  assert.equal(result.reduce((count,row)=>count+row.clicks,0),3);
});
