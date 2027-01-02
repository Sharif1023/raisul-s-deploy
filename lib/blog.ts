import { z } from 'zod';
import { editableImage,editableLink,originUrl } from './urls';
import { blogStarterArticles,blogStarterIntro,blogStarterTestimonial,blogStarterTopics } from './blog-starter';
import { initialPageSections,orderedPageSections,pageSectionsSchema,type PageSection } from './page-sections';
import { blogRichPlainText,sanitizeBlogDocument } from './blog-rich-text';

export const blogListingSectionIds=['partners','posts','testimonial','contact'] as const;
export const blogSectionIds=['intro',...blogListingSectionIds] as const;
export const activeBlogListingSectionIds=['partners','posts','contact'] as const;

export function normalizeBlogSections(
    value?: readonly PageSection[] | null
) {
    return orderedPageSections(
        blogSectionIds,
        value
    ).map(item => ({
        ...item,
        enabled: item.enabled &&
            item.id !== 'testimonial'
    }));
}
export const blogSectionLabels={partners:'Partner logos',posts:'Articles',contact:'Contact invitation'};
const previousBlogSections=pageSectionsSchema(['intro','posts','contact']);
type BlogSection=(typeof blogSectionIds)[number];
function upgradeBlogSections(value:unknown) {
  if(!Array.isArray(value)||value.length!==3)return value;
  const previous=previousBlogSections.safeParse(value);
  if(!previous.success)return value;
  return previous.data.flatMap((item):PageSection<BlogSection>[]=>{
    if(item.id!=='posts')return [item];
    return [{id:'partners',enabled:true},item,{id:'testimonial',enabled:true}];
  });
}
export const blogMaxBytes=2*1024*1024;
const label=(length=120)=>z.string().trim().max(length);
const partnerSchema=z.object({id:z.uuid(),name:label(100),image:editableImage,href:editableLink});
const listingSchema=z.object({
  homeLabel:label(60),readLabel:label(60),showDate:z.boolean(),showCategory:z.boolean(),showFilters:z.boolean(),
  partnerLabel:label(),partners:z.array(partnerSchema).max(8),
  testimonial:z.object({
    heading:label(180),intro:label(450),quote:label(1200),name:label(100),role:label(),photo:editableImage,
    linkLabel:label(60),href:editableLink,
  }),
});
const articleLayoutSchema=z.object({
  showAuthor:z.boolean(),authorTitle:label(),authorName:label(),authorBio:label(1200),authorPhoto:editableImage,authorHref:editableLink,
  showAuthorSocials:z.boolean(),showAuthorCard:z.boolean(),showExcerpt:z.boolean(),showCover:z.boolean(),
  showByline:z.boolean(),showDate:z.boolean(),showCategory:z.boolean(),
  showRecent:z.boolean(),recentTitle:label(),recentLimit:z.number().int().min(1).max(8),
  showArchive:z.boolean(),archiveTitle:label(),archiveLimit:z.number().int().min(1).max(12),
  showRelated:z.boolean(),relatedTitle:label(),relatedLimit:z.number().int().min(1).max(4),
  showShare:z.boolean(),shareTitle:label(),backLabel:label(60),
});
export const defaultBlogListing:z.infer<typeof listingSchema>={
  homeLabel:'Home',readLabel:'Read article',showDate:true,showCategory:true,showFilters:true,
  partnerLabel:'Partners',partners:[],
  testimonial:{heading:'What clients say',intro:'',quote:'',name:'',role:'',photo:'',linkLabel:'',href:''},
};
export const defaultBlogArticleLayout:z.infer<typeof articleLayoutSchema>={
  showAuthor:true,authorTitle:'About the author',authorName:'',authorBio:'',authorPhoto:'',authorHref:'/about',
  showAuthorSocials:true,showAuthorCard:true,showExcerpt:true,showCover:true,showByline:true,showDate:true,showCategory:true,
  showRecent:true,recentTitle:'Recent articles',recentLimit:3,showArchive:true,archiveTitle:'Archive',archiveLimit:6,
  showRelated:true,relatedTitle:'Related articles',relatedLimit:2,showShare:true,shareTitle:'Share this article',backLabel:'Back to Blog',
};
export const blogSeoSchema=z.object({
  title:z.string().trim().max(150),description:z.string().trim().max(320),
  canonical:z.union([originUrl,z.literal('')]),shareImage:editableImage,index:z.boolean(),
  follow:z.boolean().default(true),focusKeyword:label(120).default(''),
  secondaryKeywords:z.array(label(120)).max(20).default([]),
  socialTitle:label(150).default(''),socialDescription:label(320).default(''),
  socialImage:editableImage.default(''),
});
export const defaultBlogSeo={title:'',description:'',canonical:'',shareImage:'',index:true,follow:true,
  focusKeyword:'',secondaryKeywords:[] as string[],socialTitle:'',socialDescription:'',socialImage:''};
const richDocument=(inline:boolean)=>z.unknown().transform((input,ctx)=>{
  const document=sanitizeBlogDocument(input,inline);
  if(document)return document;
  ctx.addIssue({code:'custom',message:'The formatted text is invalid or too complex. Simplify the formatting and try again.'});
  return z.NEVER;
}).optional();

export const blogPostSchema=z.object({
  id:z.uuid(),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/,'Use lower-case letters, numbers and single hyphens.').max(100),
  title:z.string().trim().min(1).max(180),excerpt:z.string().trim().max(600),
  image:editableImage,imageAlt:z.string().trim().max(240),body:z.string().trim().max(40000),
  titleRich:richDocument(true),excerptRich:richDocument(true),bodyRich:richDocument(false),
  author:label(),authorBio:label(1200).default(''),authorPhoto:editableImage.default(''),
  category:label(80).default(''),tags:z.array(label(70)).max(20).default([]),
  authorUrl:editableLink.default(''),imageTitle:label(180).default(''),imageCaption:label(500).default(''),
  imageWidth:z.number().int().min(0).max(8000).default(0),imageHeight:z.number().int().min(0).max(8000).default(0),
  imageVariants:z.object({wide:editableImage.optional(),landscape:editableImage.optional(),square:editableImage.optional()}).default(()=>({})),
  summary:z.array(z.string().trim().min(1).max(300)).max(5).default([]),
  editorialReview:z.object({searchIntent:z.boolean(),original:z.boolean(),factChecked:z.boolean(),naturalKeywords:z.boolean()})
    .default(()=>({searchIntent:false,original:false,factChecked:false,naturalKeywords:false})),
  faqs:z.array(z.object({question:z.string().trim().max(250),answer:z.string().trim().max(1600)})).max(12).default([]),
  status:z.enum(['draft','published','scheduled','archived']).optional(),
  scheduledAt:z.union([z.iso.datetime({offset:true}),z.literal('')]).default(''),
  updatedAt:z.union([z.iso.date(),z.literal('')]).default(''),relatedIds:z.array(z.uuid()).max(4).refine((ids)=>new Set(ids).size===ids.length).default([]),
  sample:z.boolean().optional(),published:z.boolean(),publishedAt:z.union([z.iso.date(),z.literal('')]),
  seo:blogSeoSchema.default(()=>({...defaultBlogSeo})),
}).transform((post)=>({
  ...post,
  title:post.titleRich?blogRichPlainText(post.titleRich):post.title,
  excerpt:post.excerptRich?blogRichPlainText(post.excerptRich):post.excerpt,
  body:post.bodyRich?blogRichPlainText(post.bodyRich):post.body,
})).superRefine((post,ctx)=>{
  if(!post.title||post.title.length>180)ctx.addIssue({code:'custom',path:['title'],message:'Add a title between 1 and 180 characters.'});
  if(post.excerpt.length>600)ctx.addIssue({code:'custom',path:['excerpt'],message:'Keep the excerpt to 600 characters or fewer.'});
  if(post.body.length>40000)ctx.addIssue({code:'custom',path:['body'],message:'Keep the article to 40,000 characters or fewer.'});
  if(post.published&&!post.body)ctx.addIssue({code:'custom',path:['body'],message:'Add article text before making this post visible.'});
  if(post.published&&!post.excerpt)ctx.addIssue({code:'custom',path:['excerpt'],message:'Add an excerpt before making this post visible.'});
});
const blogFieldsSchema=z.object({
  starterInitialized:z.literal(true).default(true),
  navLabel:z.string().trim().min(1).max(60),eyebrow:z.string().trim().max(120),
  title:z.string().trim().min(1).max(180),intro:z.string().trim().max(800),
  emptyTitle:z.string().trim().min(1).max(180),emptyBody:z.string().trim().max(650),
  ctaTitle:z.string().trim().min(1).max(180),ctaBody:z.string().trim().max(650),
  ctaLabel:z.string().trim().min(1).max(120),ctaHref:editableLink,
  listing:listingSchema.default(()=>structuredClone(defaultBlogListing)),
  articleLayout:articleLayoutSchema.default(()=>({...defaultBlogArticleLayout})),
  sectionOrder:z.preprocess(upgradeBlogSections,pageSectionsSchema(blogSectionIds)).transform(normalizeBlogSections),posts:z.array(blogPostSchema).max(50),seo:blogSeoSchema,
  redirects:z.array(z.object({from:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),to:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100)})).max(250).default([]),
  gone:z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100)).max(250).default([]),
}).superRefine((blog,ctx)=>{
  if(new TextEncoder().encode(JSON.stringify(blog)).byteLength>blogMaxBytes) {
    ctx.addIssue({code:'custom',path:['posts'],message:'Keep the total Blog content below 2 MB. Shorten articles or remove older articles before saving.'});
  }
  for (const post of blog.posts) {
    if(post.status==='scheduled'&&!post.scheduledAt)ctx.addIssue({code:'custom',path:['posts'],message:'Scheduled articles need a valid future publication time.'});
  }
  const slugs=new Set(blog.posts.map(post=>post.slug));
  if(new Set(blog.gone).size!==blog.gone.length||blog.gone.some(slug=>slugs.has(slug)||blog.redirects.some(rule=>rule.from===slug)))
    ctx.addIssue({code:'custom',path:['gone'],message:'Gone URLs must be unique, not published post paths, and cannot also be redirects.'});
  if(blog.redirects.some(({from,to})=>from===to||slugs.has(from))||new Set(blog.redirects.map(item=>item.from)).size!==blog.redirects.length)
    ctx.addIssue({code:'custom',path:['redirects'],message:'Redirect sources must be unique and must not be active article slugs.'});
  for(const key of ['id','slug'] as const) {
    if(new Set(blog.posts.map((post)=>post[key])).size!==blog.posts.length) {
      ctx.addIssue({code:'custom',path:['posts'],message:`Article ${key==='id'?'IDs':'slugs'} must be unique.`});
    }
  }
});
export type Blog=z.infer<typeof blogFieldsSchema>;
export type BlogPost=z.infer<typeof blogPostSchema>;
const previousBlog:Omit<Blog,'starterInitialized'>={
  navLabel:'Blog',eyebrow:'Insights & ideas',title:'Notes on strategy, advertising & measurement.',
  intro:'Practical perspectives on clearer campaigns, reliable measurement and meaningful business growth.',
  emptyTitle:'Fresh insights are on the way.',emptyBody:'New articles will appear here as they are published.',
  ctaTitle:'Ready to discuss your next stage of growth?',ctaBody:'Tell me what you’re working on and the outcome you want to improve.',
  ctaLabel:'Let’s talk',ctaHref:'/contact',sectionOrder:normalizeBlogSections(),posts:[],redirects:[],gone:[],
  listing:structuredClone(defaultBlogListing),articleLayout:{...defaultBlogArticleLayout},
  seo:{...defaultBlogSeo,title:'Blog | Raisul’s Marketing Lab',description:'Ideas on advertising strategy, conversion tracking and business growth from Raisul’s Marketing Lab.'},
};
function hasDefaultIntro(blog:Partial<Blog>) {
  return blog.title===previousBlog.title && blog.intro===previousBlog.intro && blog.eyebrow===previousBlog.eyebrow;
}

function hasDefaultTestimonial(testimonial:Blog['listing']['testimonial']) {
  return Object.entries(defaultBlogListing.testimonial).every(([key,value])=>
    testimonial[key as keyof typeof testimonial]===value);
}

export function addBlogStarterContent(blog:Blog):Blog {
  const {listing}=blog;
  const topics=listing.partners.length===0?structuredClone(blogStarterTopics):listing.partners;
  return {
    ...blog,
    ...(hasDefaultIntro(blog)?blogStarterIntro:{}),
    listing:{
      ...listing,
      partnerLabel:topics!==listing.partners && listing.partnerLabel===defaultBlogListing.partnerLabel?'Marketing topics':listing.partnerLabel,
      partners:topics,
      testimonial:hasDefaultTestimonial(listing.testimonial)?{...blogStarterTestimonial}:listing.testimonial,
    },
    posts:blog.posts.length?blog.posts:blogStarterArticles.map((article)=>({
      ...article,relatedIds:[...article.relatedIds],seo:{...defaultBlogSeo},
    })),
  };
}

// Only the empty starter from older installs is upgraded automatically.
function upgradeBlogStarter(input:unknown):unknown {
  if (!input || typeof input!=='object' || 'starterInitialized' in input) return input;
  const blog=input as Partial<Blog>;
  if (!hasDefaultIntro(blog) || !Array.isArray(blog.posts) || blog.posts.length) return input;
  if (blog.listing && (!Array.isArray(blog.listing.partners) || blog.listing.partners.length ||
    !blog.listing.testimonial || !hasDefaultTestimonial(blog.listing.testimonial))) return input;
  return addBlogStarterContent({
    ...previousBlog,...blog,starterInitialized:true,
    listing:blog.listing??structuredClone(defaultBlogListing),
  });
}

export const blogSchema=z.preprocess(upgradeBlogStarter,blogFieldsSchema);
export const initialBlog=addBlogStarterContent({...previousBlog,starterInitialized:true});

export function newBlogPost():BlogPost {
  const id=crypto.randomUUID();
  return {id,slug:'new-article-'+id.slice(0,8),title:'New article',excerpt:'',image:'',imageAlt:'',body:'',author:'',authorBio:'',authorUrl:'',authorPhoto:'',category:'',tags:[],imageTitle:'',imageCaption:'',imageWidth:0,imageHeight:0,imageVariants:{},summary:[],editorialReview:{searchIntent:false,original:false,factChecked:false,naturalKeywords:false},faqs:[],relatedIds:[],published:false,scheduledAt:'',updatedAt:'',publishedAt:'',seo:{...defaultBlogSeo}};
}
export function withBlogDefaults(saved:Blog|undefined):Blog {
  if (!saved) return structuredClone(initialBlog);
  const blog=upgradeBlogStarter(saved) as Blog;
  const sectionOrder=upgradeBlogSections(blog.sectionOrder);
  return {...blog,starterInitialized:true,redirects:blog.redirects??[],gone:blog.gone??[],
    listing:blog.listing??structuredClone(defaultBlogListing),articleLayout:blog.articleLayout??{...defaultBlogArticleLayout},
    sectionOrder:normalizeBlogSections(Array.isArray(sectionOrder)?sectionOrder:undefined),
    posts:blog.posts.map((post)=>({...post,authorBio:post.authorBio??'',authorPhoto:post.authorPhoto??'',
      authorUrl:post.authorUrl??'',category:post.category??'',tags:post.tags??[],imageTitle:post.imageTitle??'',imageCaption:post.imageCaption??'',
      imageWidth:post.imageWidth??0,imageHeight:post.imageHeight??0,imageVariants:post.imageVariants??{},
      summary:post.summary??[],editorialReview:post.editorialReview??{searchIntent:false,original:false,factChecked:false,naturalKeywords:false},faqs:post.faqs??[],updatedAt:post.updatedAt??'',scheduledAt:post.scheduledAt??'',
      relatedIds:post.relatedIds??[],seo:{...defaultBlogSeo,...post.seo}})),
  };
}
export function blogPostLive(post:BlogPost,now=Date.now()) {
  if(post.sample)return Boolean(post.published);
  if(post.status==='archived'||post.status==='draft')return false;
  if(post.status==='scheduled')return Boolean(post.scheduledAt)&&new Date(post.scheduledAt).getTime()<=now;
  return post.published;
}
export function publishedBlogPosts(blog:Blog) { return blog.posts.filter((post)=>blogPostLive(post)); }
export function blogSlug(title:string) { return title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100)||'article'; }
export function resolveBlogRedirect(blog:Blog,slug:string) {
  const redirect=blog.redirects?.find(item=>item.from===slug);
  return redirect&&publishedBlogPosts(blog).some(item=>item.slug===redirect.to)?redirect.to:undefined;
}
export function resolveBlogGone(blog:Blog,slug:string) {
  return (blog.gone??[]).includes(slug)&&!blog.posts.some(post=>post.slug===slug)&&!(blog.redirects??[]).some(rule=>rule.from===slug);
}
/** Automatic, immutable-source URL variants, generated by the server on request and CDN cached. */
export function mediaImageVariants(url:string) {
  if(!/^\/api\/media\/[0-9a-f-]{36}(?:\/[^?]*)?(?:\?[^#]*)?$/i.test(url))return {};
  const root=url.split('?')[0];
  return {wide:root+'?variant=wide',landscape:root+'?variant=landscape',square:root+'?variant=square'};
}
export function publishBlogState(next:Blog,previous:Blog,now=new Date()):Blog {
  const date=now.toISOString().slice(0,10);
  const former=new Map(previous.posts.map(item=>[item.id,item]));
  const posts=next.posts.map(post=>{
    const old=former.get(post.id);
    const live=blogPostLive(post,now.getTime());
    const wasLive=old&&blogPostLive(old,now.getTime());
    const meaningful=!old||['title','excerpt','body','bodyRich','image','imageAlt','imageCaption','summary','faqs','seo','category','tags'].some(key=>
      JSON.stringify(post[key as keyof BlogPost])!==JSON.stringify(old[key as keyof BlogPost]));
    const publishedAt=old?.publishedAt||post.publishedAt||(post.status==='scheduled'&&post.scheduledAt?post.scheduledAt.slice(0,10):live?date:'');
    return {...post,publishedAt,updatedAt:live&&meaningful?(wasLive?date:publishedAt||date):post.updatedAt};
  });
  const kept=new Set(posts.map(item=>item.slug));
  const oldRedirects=previous.redirects??[];
  const changed=posts.flatMap(post=>{const old=former.get(post.id);return old&&old.slug!==post.slug&&blogPostLive(old,now.getTime())?[{from:old.slug,to:post.slug}]:[];});
  const targets=new Map([...oldRedirects,...next.redirects,...changed].map(item=>[item.from,item.to]));
  const redirects=[...targets].flatMap(([from,destination])=>{
    let to=destination;const seen=new Set([from]);
    while(targets.has(to)&&!seen.has(to)){seen.add(to);to=targets.get(to)!;}
    return seen.has(to)||from===to||kept.has(from)||!kept.has(to)?[]:[{from,to}];
  });
  const gone=(next.gone??[]).filter(slug=>!kept.has(slug)&&!redirects.some(item=>item.from===slug));
  return {...next,posts,redirects:redirects.slice(-250),gone:gone.slice(-250)};
}
export function blogPostPath(post:Pick<BlogPost,'slug'>) { return '/blog/'+post.slug; }
export function blogFilters({month,category}:{month?:string|string[];category?:string|string[]}) {
  return {
    month:typeof month==='string'&&/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)?month:undefined,
    category:typeof category==='string'?category.trim().slice(0,80)||undefined:undefined,
  };
}
export function recentBlogPosts(posts:readonly BlogPost[]) {
  return [...posts].sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
}
export function blogArchive(posts:readonly BlogPost[]) {
  const counts=new Map<string,number>();
  for(const post of recentBlogPosts(posts)) {
    if(!post.publishedAt)continue;
    const month=post.publishedAt.slice(0,7);
    counts.set(month,(counts.get(month)??0)+1);
  }
  return [...counts].map(([month,count])=>({month,count}));
}
export function relatedBlogPosts(posts:readonly BlogPost[],post:BlogPost,limit:number) {
  const other=recentBlogPosts(posts).filter((item)=>item.id!==post.id);
  const ids=post.relatedIds;
  if(ids.length) {
    const selected=ids.flatMap((id)=>other.find((item)=>item.id===id)??[]);
    if(selected.length)return selected.slice(0,limit);
  }
  const same=post.category?other.filter((item)=>item.category.toLowerCase()===post.category.toLowerCase()):[];
  return [...same,...other.filter((item)=>!same.includes(item))].slice(0,limit);
}
export function blogContent({seo:_seo,redirects:_redirects,gone:_gone,posts,...content}:Blog) {
  return {...content,posts:posts.map(({seo:_postSeo,...post})=>post)};
}
export function blogSeo(blog:Blog) {
  return {page:blog.seo,redirects:blog.redirects,gone:blog.gone,posts:Object.fromEntries(blog.posts.filter((post)=>
    Object.entries(defaultBlogSeo).some(([key,value])=>JSON.stringify(post.seo[key as keyof typeof defaultBlogSeo]??value)!==JSON.stringify(value)))
    .map((post)=>[post.id,post.seo]))};
}
