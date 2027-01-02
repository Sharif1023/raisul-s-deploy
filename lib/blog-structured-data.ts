import type {Site} from './site';
import type {BlogPost} from './blog';
import {blogPostPath,mediaImageVariants} from './blog';

type SchemaNode=Record<string,unknown>;
/** One shared, server-renderable source for Article/Breadcrumb/Organization/WebSite/FAQ JSON-LD. */
export function buildBlogStructuredData(site:Site,post:BlogPost,base:string){
  const article=site.blog;
  const canonical=post.seo.canonical||new URL(blogPostPath(post),base).href;
  const origin=new URL('/',base).href;
  const author=post.author||article.articleLayout.authorName||site.aboutPage.name;
  const authorUrl=post.authorUrl||article.articleLayout.authorHref;
  // Publisher logo must refer to an actual public logo, not an invented asset.
  const logo=site.fields['shared.logo']||site.seo.favicon;
  const variants={...mediaImageVariants(post.image),...post.imageVariants};
  const image=[variants.wide||post.image,variants.landscape,variants.square].filter((value):value is string=>Boolean(value));
  const graph:SchemaNode[]=[
    {'@type':'BlogPosting','@id':canonical+'#article',headline:post.title,description:post.excerpt,
      mainEntityOfPage:{'@type':'WebPage','@id':canonical},url:canonical,
      ...(author?{author:{'@type':'Person',name:author,
        ...(authorUrl&&/^https?:\/\//.test(new URL(authorUrl,base).href)?{url:new URL(authorUrl,base).href}:{})}}:{}),
      publisher:{'@type':'Organization','@id':origin+'#organization',name:'Raisuls Marketing Lab',url:origin,
        ...(logo?{logo:new URL(logo,base).href}:{})},
      ...(post.category?{articleSection:post.category}:{}),
      ...(post.publishedAt?{datePublished:post.publishedAt}:{}),
      ...((post.updatedAt||post.publishedAt)?{dateModified:post.updatedAt||post.publishedAt}:{}),
      ...(image.length?{image:image.map(value=>new URL(value,base).href)}:{}),
    },
    {'@type':'BreadcrumbList','@id':canonical+'#breadcrumb','itemListElement':[
      {'@type':'ListItem',position:1,name:'Home',item:origin},
      {'@type':'ListItem',position:2,name:site.blog.navLabel||'Blog',item:new URL('/blog',base).href},
      {'@type':'ListItem',position:3,name:post.title,item:canonical},
    ]},
    {'@type':'Organization','@id':origin+'#organization',name:'Raisuls Marketing Lab',url:origin,
      ...(logo?{logo:new URL(logo,base).href}:{})},
    {'@type':'WebSite','@id':origin+'#website',name:'Raisuls Marketing Lab',url:origin},
    ...(post.faqs?.length?[{'@type':'FAQPage','@id':canonical+'#faq',mainEntity:post.faqs.map(faq=>({
      '@type':'Question',name:faq.question,acceptedAnswer:{'@type':'Answer',text:faq.answer},
    }))}]:[]),
  ];
  return {'@context':'https://schema.org','@graph':graph};
}

/** Verify the data we control, not claim to be Google's external Rich Results Test. */
export function inspectBlogStructuredData(schema:ReturnType<typeof buildBlogStructuredData>,post:BlogPost){
  const errors:string[]=[];
  const graph=schema['@graph'];
  const nodes=(type:string)=>graph.filter(node=>node['@type']===type);
  const [article]=nodes('BlogPosting');
  const [breadcrumb]=nodes('BreadcrumbList');
  const url=article?.url;
  if(!article||article.headline!==post.title||article.description!==post.excerpt)errors.push('Article headline and description must match the visible content.');
  if(typeof url!=='string'||!/^https?:\/\//.test(url))errors.push('Article must have a publicly addressable canonical URL.');
  if(article?.datePublished!==post.publishedAt||!/^\d{4}-\d\d-\d\d$/.test(String(article.datePublished||'')))
    errors.push('Article must have a publication date that matches the website.');
  if(!article?.author)errors.push('Article needs a named author.');
  if(!Array.isArray(article?.image)||!article.image.length)errors.push('Article needs a publicly addressable image.');
  if(!article?.publisher)errors.push('Article needs an Organization publisher.');
  if(!breadcrumb||!Array.isArray(breadcrumb.itemListElement)||breadcrumb.itemListElement.length!==3)
    errors.push('Article needs a three-level breadcrumb matching navigation.');
  const [faq]=nodes('FAQPage');
  const expectedFaq=post.faqs.map(item=>({
    '@type':'Question',name:item.question,acceptedAnswer:{'@type':'Answer',text:item.answer},
  }));
  if(post.faqs.length&&(!faq||JSON.stringify(faq.mainEntity)!==JSON.stringify(expectedFaq)))
    errors.push('FAQ JSON-LD must exactly match visible question/answer content.');
  if(!post.faqs.length&&faq)errors.push('Remove empty FAQ structured data.');
  return errors;
}
