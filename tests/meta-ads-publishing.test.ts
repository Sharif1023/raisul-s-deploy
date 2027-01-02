import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import sharp from 'sharp';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {blogPostSchema,blogSchema,initialBlog,blogPostLive} from '../lib/blog';
import {storedArticleLinks,auditArticleLinks} from '../lib/blog-link-check';
import {reviewBlogSeo} from '../lib/blog-seo-audit';
import {blogMetadata} from '../app/blog/metadata';
import {initialSite} from '../lib/site';
import {buildBlogStructuredData,inspectBlogStructuredData} from '../lib/blog-structured-data';
import {BlogView} from '../app/blog/blog-view';

const raw=JSON.parse(readFileSync(new URL('../scripts/client-blog-pack-2027.json',import.meta.url),'utf8'));
const posts: Array<ReturnType<typeof blogPostSchema.parse>> = raw.map((item:unknown)=>blogPostSchema.parse(item));
const article=posts.find(item=>item.slug==='facebook-ads-strategies-ecommerce-sales');
if(!article)throw new Error('The requested 2027 Meta Ads article fixture is missing.');
const blog=blogSchema.parse({...initialBlog,posts,redirects:[]});
const origin='https://raisulsmarketinglab.com';
const url=origin+'/blog/facebook-ads-strategies-ecommerce-sales';
const site={...initialSite,seo:{...initialSite.seo,index:true},blog};

test('Meta Ads post matches supplied publication text, SEO and social settings',()=>{
  assert.equal(article.title,'5 Meta Ads Strategies to Increase E-commerce Sales in 2027');
  assert.equal(article.category,'Social Media Advertising');
  assert.equal(article.author,'Raisul Islam');
  assert.equal(article.seo.title,article.title);
  assert.equal(article.seo.description,'Discover 5 Meta Ads strategies for e-commerce sales, including audience targeting, catalog ads, retargeting, creative testing and conversion tracking.');
  assert.equal(article.seo.socialDescription,'Learn five practical Meta Ads strategies to reach better audiences, promote products, retarget shoppers, test creatives, and improve e-commerce sales.');
  assert.equal(article.seo.index,true);
  assert.equal(article.seo.follow,true);
  assert.equal(article.seo.canonical,'');
  assert.equal(article.seo.focusKeyword,'Facebook Ads for E-commerce');
  assert.equal(article.tags.length,10);
  assert.equal(article.seo.secondaryKeywords.length,8);
  assert.ok(article.imageAlt.includes('navy background'),'Cover ALT describes actual illustration rather than imagined tactic diagrams');
  assert.equal(blogPostLive(article),true);
});

test('Meta Ads article serves validated local WebP aspect ratios',async()=>{
  for(const [source,width,height] of [
    [article.image,1200,675],
    [article.imageVariants.landscape,1200,900],
    [article.imageVariants.square,1000,1000],
  ] as const){
    assert.ok(source?.startsWith('/assets/blog/')&&source.endsWith('.webp'));
    const metadata=await sharp(resolve('public'+source)).metadata();
    assert.equal(metadata.format,'webp');
    assert.equal(metadata.width,width);
    assert.equal(metadata.height,height);
  }
  const seo=reviewBlogSeo(article,blog);
  assert.ok(seo.checks.find(c=>c.id==='responsive')?.ok,'Static 16:9 cover plus 4:3 and 1:1 variants must pass');
});

test('Meta Ads article links only to known internal paths and four official Meta references',()=>{
  const links=storedArticleLinks(article);
  assert.deepEqual(auditArticleLinks(article,blog).broken,[]);
  for(const path of ['/facebook-ads-2','/web-analytics','/blog/facebook-ads-funnel-strategy'])assert.ok(links.includes(path));
  for(const path of [
    'https://www.facebook.com/business/ads/meta-advantage-plus/sales-campaigns',
    'https://www.facebook.com/business/ads/meta-advantage-plus/catalog-ads',
    'https://www.facebook.com/business/tools/conversions-api',
    'https://www.facebook.com/business/measurement/ab-testing',
  ])assert.ok(links.includes(path));
});

test('a future scheduled related article is not treated as an already-live internal link',()=>{
  const future={...posts[0],id:'ad2c2fe4-2d07-4b55-8ee8-d03574e3b1ae',slug:'future-related-article',
    status:'scheduled' as const,published:false,scheduledAt:'2028-09-01T00:00:00.000Z'};
  const linking={...article,bodyRich:{type:'doc',content:[{type:'paragraph',content:[
    {type:'text',text:'See the future article',marks:[{type:'link',attrs:{href:'/blog/future-related-article'}}]},
  ]}]}};
  const result=auditArticleLinks(linking,{...blog,posts:[...blog.posts,future]});
  assert.deepEqual(result.broken,['/blog/future-related-article']);
});

test('OG + LinkedIn share metadata contain the same approved canonical and optimized image',()=>{
  const metadata=blogMetadata(site,origin,article);
  assert.equal(metadata.title,article.title);
  assert.equal(metadata.description,article.seo.description);
  assert.equal(metadata.alternates?.canonical,url);
  assert.equal(metadata.openGraph && 'type' in metadata.openGraph ? metadata.openGraph.type : undefined, 'article');
  assert.equal(metadata.openGraph?.url,url);
  assert.equal(metadata.openGraph?.title,article.seo.socialTitle);
  assert.equal(metadata.openGraph?.description,article.seo.socialDescription);
  const images=metadata.openGraph?.images;
  assert.ok(Array.isArray(images));
  assert.deepEqual(images[0],{url:article.image,alt:article.imageAlt,width:1200,height:675});
  assert.deepEqual(metadata.robots,{index:true,follow:true});
});

test('Meta Ads BlogPosting and visible breadcrumb match, using the real CMS logo',()=>{
  // Fixtures intentionally leave dates blank; the importer or Admin publishing
  // sets actual dates. Do NOT invent publication history in the source pack.
  const live={...article,publishedAt:'2027-01-03',updatedAt:'2027-01-03'};
  const page={...site,blog:{...blog,posts:posts.map(post=>post.id===live.id?live:post)}};
  const schema=buildBlogStructuredData(page,live,origin);
  assert.deepEqual(inspectBlogStructuredData(schema,live),[]);
  const publisher=schema['@graph'].find(node=>node['@type']==='Organization');
  const expectedLogo=page.fields['shared.logo']||page.seo.favicon;
  if(expectedLogo)assert.equal(publisher?.logo,new URL(expectedLogo,origin).href);
  const html=renderToStaticMarkup(createElement(BlogView,{site:page,post:live,base:origin}));
  assert.match(html,/aria-label="Breadcrumb"/);
  assert.match(html,/href="\/">Home<\/a>/);
  assert.match(html,/href="\/blog">Blog<\/a>/);
  assert.match(html,/"@type":"BlogPosting"/);
  assert.equal((html.match(/<h1\b/g)||[]).length,1);
});
