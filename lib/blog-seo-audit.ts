import type {Blog,BlogPost} from './blog';
import {blogSlug} from './blog';

export type SeoCheck={id:string;group:'Technical SEO'|'Content & quality'|'Images & sharing';label:string;weight:number;ok:boolean;tip:string;critical?:boolean};
export function reviewBlogSeo(post:BlogPost,blog:Blog){
  const rich=post.bodyRich;
  const serialized=rich?JSON.stringify(rich):post.body;
  const h2=rich?serialized.includes('"type":"heading"')&&serialized.includes('"level":2'):/(?:^|\n)##\s/m.test(post.body);
  const link=rich?/"type":"link"/.test(serialized):/https?:\/\//.test(post.body);
  const internal=rich?/"href":"\//.test(serialized):/\/facebook-ads-2|\/google-ads|\/web-analytics/.test(post.body);
  const titles=blog.posts.filter(p=>p.id!==post.id);
  const seoTitle=post.seo.title||post.title,description=post.seo.description||post.excerpt;
  const isMedia=post.image.startsWith('/api/media/')||post.image.toLowerCase().endsWith('.webp');
  const checks:SeoCheck[]=[];
  const add=(group:SeoCheck['group'],id:string,label:string,weight:number,ok:boolean,tip:string,critical=false)=>
    checks.push({group,id,label,weight,ok,tip,critical});
  add('Technical SEO','title','Useful SEO title',8,seoTitle.trim().length>=15,'Use a descriptive article title.',true);
  add('Technical SEO','description','Meta description',8,description.trim().length>=50,'Describe the actual article in 50–160 characters.',true);
  add('Technical SEO','slug','Unique readable URL',8,Boolean(post.slug)&&post.slug===blogSlug(post.slug)&&!titles.some(p=>p.slug===post.slug),'Use a unique lowercase hyphenated slug.',true);
  add('Technical SEO','metadata','No repeated title / description',5,!titles.some(p=>(p.seo.title||p.title).toLowerCase()===seoTitle.toLowerCase()||(p.seo.description||p.excerpt).toLowerCase()===description.toLowerCase()),'Choose distinct titles and descriptions.',true);
  add('Technical SEO','focus','Focus keyword',5,Boolean(post.seo.focusKeyword?.trim()),'Add the primary search phrase; avoid stuffing.',true);
  add('Technical SEO','canonical','Canonical URL',5,!post.seo.canonical||/^https:\/\//.test(post.seo.canonical),'Blank automatically uses the article URL.');
  add('Technical SEO','robots','Robots and follow directives',4,typeof post.seo.index==='boolean'&&typeof(post.seo.follow??true)==='boolean','Choose index/noindex and follow/nofollow independently.');
  add('Technical SEO','schema','Automatic article and breadcrumb schema',5,Boolean(post.title&&post.excerpt&&(post.author||blog.articleLayout.authorName)),'Schema comes from visible article data.');
  add('Technical SEO','social','OG and X sharing defaults',4,Boolean(seoTitle&&description),'Custom social fields are optional; article metadata is the default.');
  add('Content & quality','body','Article content',9,post.body.trim().length>450,'Publish detailed and helpful original content.',true);
  add('Content & quality','heading','Logical H2 sections',6,h2,'Use H2 for main sections and H3 for subsections.');
  add('Content & quality','author','Visible author name',4,Boolean(post.author||blog.articleLayout.authorName),'Identify the article author.');
  add('Content & quality','summary','Useful key takeaways',3,(post.summary||[]).length>=3,'Add 3-5 factual takeaways for quick reading.');
  add('Content & quality','faqs','Complete visible FAQ answers',2,(post.faqs||[]).every(faq=>faq.question.length>=5&&faq.answer.length>=20),'Finish or remove incomplete FAQs before publishing so visible answers match FAQPage data.',true);
  add('Content & quality','links','Contextual internal links',5,internal,'Link to a relevant published service or article.');
  add('Content & quality','references','Relevant external references',3,link,'Where useful, cite authoritative sources.');
  add('Images & sharing','image','Featured image uploaded',10,Boolean(post.image),'Upload a relevant 16:9 featured image.',true);
  add('Images & sharing','alt','Accurate image ALT',8,Boolean(post.image&&post.imageAlt.trim()),'Describe the actual image without keyword stuffing.',true);
  add('Images & sharing','optimized','Optimized image file',5,Boolean(isMedia),'Uploaded images are converted to compressed WebP.');
  add('Images & sharing','dimensions','Image dimensions available',3,Boolean(post.imageWidth&&post.imageHeight),'Upload through the media manager to detect dimensions.');
  const total=checks.reduce((sum,c)=>sum+c.weight,0);
  const earned=checks.reduce((sum,c)=>sum+(c.ok?c.weight:0),0);
  const score=Math.round(100*earned/total);
  return {checks,score,label:score<50?'Needs Improvement':score<80?'Good':'Well Optimized',
    missing:checks.filter(c=>!c.ok),critical:checks.filter(c=>c.critical&&!c.ok),
    note:'Internal technical SEO checklist only. It is not a Google ranking score or guarantee. Originality, search intent and factual accuracy require human review.'};
}
