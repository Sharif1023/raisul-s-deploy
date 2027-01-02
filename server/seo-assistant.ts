import {z} from 'zod';
import {published} from './site-state';
import {HttpError} from './http-error';
import {blogPostLive,blogSlug,blogPostPath} from '../lib/blog';

// Optional server-only integration. No external AI service is called until an
// authorized editor clicks Generate; output is a draft suggestion, never a save.
const inputSchema=z.object({post:z.object({
  title:z.string().trim().min(5).max(180),body:z.string().trim().min(80).max(40000),
  excerpt:z.string().trim().max(600),category:z.string().trim().max(80),
  tags:z.array(z.string().trim().max(70)).max(20),imageAlt:z.string().trim().max(240),
})});
const suggestionsSchema=z.object({
  seoTitle:z.string().trim().min(5).max(150),
  metaDescription:z.string().trim().min(20).max(320),
  focusKeyword:z.string().trim().min(2).max(120),
  secondaryKeywords:z.array(z.string().trim().max(120)).max(12),
  slug:z.string().trim().max(100),
  excerpt:z.string().trim().min(15).max(600),
  category:z.string().trim().max(80),
  tags:z.array(z.string().trim().max(70)).max(12),
  imageAlt:z.string().trim().max(240),
  internalLinks:z.array(z.string().trim().max(300)).max(8),
  recommendations:z.array(z.string().trim().max(300)).max(8),
}).strict();

export const seoAiReady=()=>Boolean(process.env.SEO_AI_API_KEY?.trim());
export async function suggestSeoWithAi(body:unknown) {
  const {post}=inputSchema.parse(body);
  const key=process.env.SEO_AI_API_KEY?.trim();
  if(!key)throw new HttpError(409,'AI SEO Suggestions are not configured. Set SEO_AI_API_KEY on the backend (optional).');
  const state=await published();
  const links=state.blog.posts.filter(post=>blogPostLive(post)&&!post.sample)
    .slice(0,60).map(post=>({title:post.title,path:blogPostPath(post)}));
  const messages=[
    {role:'system',content:`You assist a human website editor with useful, accurate blog SEO. Respond ONLY as a JSON object with keys seoTitle, metaDescription, focusKeyword, secondaryKeywords, slug, excerpt, category, tags, imageAlt, internalLinks, recommendations. Use the article as the ONLY source for factual claims. Do not invent source URLs, statistics, search volume, keyword difficulty, image details, or citations. Internal link recommendations must be chosen ONLY from the supplied published article list, as a path string, otherwise use []. Do not stuff keywords. The editor reviews and may reject everything. Keep suggestions concise and human-readable. Use an appropriate existing language from the article.`},
    {role:'user',content:JSON.stringify({article:{...post,body:post.body.slice(0,14000)},existingInternalBlogLinks:links})},
  ];
  let response:Response;
  try{
    response=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({model:process.env.SEO_AI_MODEL?.trim()||'gpt-4.1-mini',temperature:0.3,
        response_format:{type:'json_object'},messages}),signal:AbortSignal.timeout(25000),cache:'no-store'});
  }catch{
    throw new HttpError(503,'AI suggestions could not reach the configured provider. Try again later.');
  }
  if(!response.ok)throw new HttpError(503,'AI provider rejected the request. Verify SEO_AI_API_KEY, model access and quota.');
  const result=await response.json() as {choices?:{message?:{content?:string}}[]};
  let parsed:unknown;
  try{parsed=JSON.parse(result.choices?.[0]?.message?.content||'');}
  catch{throw new HttpError(502,'AI provider returned invalid JSON. No content was changed.');}
  const candidate=suggestionsSchema.safeParse(parsed);
  if(!candidate.success)throw new HttpError(502,'AI response was incomplete or invalid. No content was changed.');
  const approved=new Set(links.map(item=>item.path));
  const suggestions={...candidate.data,slug:blogSlug(candidate.data.slug||post.title),
    internalLinks:candidate.data.internalLinks.filter(href=>approved.has(href))};
  return {suggestions,disclaimer:'AI output is unverified editorial guidance, NOT measured search volume, rankings or factual verification. Review before applying. Nothing was saved or published.'};
}
