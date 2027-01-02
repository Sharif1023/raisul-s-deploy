'use client';
import dynamic from 'next/dynamic';
import { useEffect,useId,useState } from 'react';
import { activeBlogListingSectionIds,blogPostPath,blogSectionLabels,mediaImageVariants,newBlogPost,type Blog,type BlogPost } from '../../lib/blog';
import type { BlogRichDocument } from '../../lib/blog-rich-text';
import type { Site } from '../../lib/site';
import { blogSlug } from '../../lib/blog';
import { reviewBlogSeo } from '../../lib/blog-seo-audit';
import { ImageInput } from './image-input';
import { PageSectionEditor } from './page-section-editor';
import { BlogLayoutEditor,BlogPartnersEditor } from './blog-layout-editor';
import {api} from './api';
import {BlogPerformance} from './blog-performance';

const loading=()=><div className="rml-blog-editor-loading" role="status">Loading formatting controls…</div>;
const RichEditor=dynamic(()=>import('./blog-rich-editor').then(module=>module.BlogRichEditor),{ssr:false,loading});
const LivePreview=dynamic(()=>import('./blog-live-preview').then(module=>module.BlogLivePreview),{ssr:false});

function ArticleTextField({label,plain,document,inline,disabled,maxLength,change}:{
  label:string;plain:string;document?:BlogRichDocument;inline?:boolean;disabled:boolean;maxLength:number;
  change:(plain:string,document?:BlogRichDocument)=>void;
}) {
  const labelId=useId();
  return <div>
    <span id={labelId} className="rml-blog-field-name">{label}</span>
    <RichEditor label={label} labelId={labelId} plain={plain} document={document} inline={inline} disabled={disabled} maxLength={maxLength} change={change}/>
  </div>;
}

export const blogEditorSections={listing:'Blog listing',...blogSectionLabels,reading:'Article layout'} as const;
export type BlogEditorSection=keyof typeof blogEditorSections;
type Seo=Blog['seo'];
type SeoSuggestion={seoTitle:string;metaDescription:string;focusKeyword:string;secondaryKeywords:string[];
  slug:string;excerpt:string;category:string;tags:string[];imageAlt:string;internalLinks:string[];recommendations:string[]};
function SeoFields({value,change,article=false}:{value:Seo;change:(patch:Partial<Seo>)=>void;article?:boolean}) {
  return <div className="rml-stack">
    {article&&<p className="rml-muted">Leave the title and description blank to use the article title and excerpt. The cover image is the default sharing image.</p>}
    <label>Page title<input value={value.title} maxLength={150} onChange={(event)=>change({title:event.target.value})}/></label>
    <label>Meta description<textarea value={value.description} maxLength={320} rows={3} onChange={(event)=>change({description:event.target.value})}/></label>
    <label>Canonical URL<input value={value.canonical} maxLength={500} placeholder="Leave blank for the website address" onChange={(event)=>change({canonical:event.target.value.trim()})}/></label>
    <ImageInput label="Sharing image (default)" value={value.shareImage} onChange={(shareImage)=>change({shareImage})}/>
    {article&&<>
      <label>Focus keyword<input value={value.focusKeyword||''} maxLength={120} onChange={e=>change({focusKeyword:e.target.value})}/></label>
      <label>Secondary keywords (comma separated)<textarea rows={2} value={(value.secondaryKeywords||[]).join(', ')}
        onChange={e=>change({secondaryKeywords:e.target.value.split(',').map(v=>v.trim()).filter(Boolean).slice(0,20)})}/></label>
      <h3>Social sharing overrides</h3>
      <p className="rml-muted">Optional: leave blank to use the SEO title, meta description and featured image for Facebook, LinkedIn and X.</p>
      <label>Social title<input value={value.socialTitle||''} maxLength={150} onChange={e=>change({socialTitle:e.target.value})}/></label>
      <label>Social description<textarea rows={2} value={value.socialDescription||''} maxLength={320} onChange={e=>change({socialDescription:e.target.value})}/></label>
      <ImageInput label="Social image override" value={value.socialImage||''} onChange={socialImage=>change({socialImage})}/>
    </>}
    <label className="rml-inline"><input type="checkbox" checked={value.index} onChange={(event)=>change({index:event.target.checked})}/> Allow search engines to index {article?'this article':'the Blog and its articles'}</label>
    <label className="rml-inline"><input type="checkbox" checked={value.follow??true} onChange={(event)=>change({follow:event.target.checked})}/> Allow following links (nofollow when off)</label>
  </div>;
}

export function BlogEditor({site,change,section,canEditContent,canEditSeo,disabled=false,selected=[]}:{
  site:Site;change:(site:Site)=>void;section?:BlogEditorSection;canEditContent:boolean;canEditSeo:boolean;disabled?:boolean;selected?:string[];
}) {
  const page=site.blog;
  const [activeTab,setTab]=useState<'content'|'posts'|'reading'|'sections'|'seo'>('content');
  const [postId,setPostId]=useState(page.posts[0]?.id||'');
  const [livePreview,setLivePreview]=useState(false);
  const [aiAvailable,setAiAvailable]=useState(false);
  const [previewHostname,setPreviewHostname]=useState('Your website');
  const [aiBusy,setAiBusy]=useState(false);
  const [aiError,setAiError]=useState('');
  const [aiSuggestion,setAiSuggestion]=useState<{postId:string;value:SeoSuggestion;note:string}|null>(null);
  useEffect(()=>{setPreviewHostname(window.location.hostname);},[]);
  useEffect(()=>{if(canEditSeo)void api<{available:boolean}>('/seo/ai/status')
    .then(result=>setAiAvailable(result.available)).catch(()=>setAiAvailable(false));},[canEditSeo]);
  const previewId=useId();
  const selectedIndex=selected.map((key)=>key.match(/^posts\.(\d+)\./)?.[1]).find((value)=>value!==undefined);
  const selectedId=selectedIndex===undefined?undefined:page.posts[Number(selectedIndex)]?.id;
  useEffect(()=>{if(selectedId)setPostId(selectedId);},[selectedId]);
  const tab=canEditContent?activeTab:'seo';
  const post=page.posts.find((item)=>item.id===postId)??page.posts[0];
  const index=post?page.posts.findIndex((item)=>item.id===post.id):-1;
  const update=(patch:Partial<Blog>)=>change({...site,blog:{...page,...patch}});
  const editListing=(patch:Partial<Blog['listing']>)=>update({listing:{...page.listing,...patch}});
  const editPost=(patch:Partial<BlogPost>)=>post&&update({posts:page.posts.map((item)=>item.id===post.id?{...item,
    ...(['title','titleRich','body','bodyRich','excerpt','excerptRich','faqs','summary','image','seo'].some(key=>
      Object.hasOwn(patch,key))?{editorialReview:{searchIntent:false,original:false,factChecked:false,naturalKeywords:false}}:{}),...patch}:item)});
  const score=post?reviewBlogSeo(post,page):null;
  const displayStatus=post?.status||(post?.published?'published':'draft');
  const show=(area:BlogEditorSection)=>canEditContent&&(section?section===area:
    area==='posts'?tab==='posts':area==='reading'?tab==='reading':tab==='content');
  async function generateSeoAi(){
    if(!post||!aiAvailable)return;
    setAiBusy(true);setAiError('');setAiSuggestion(null);
    try{
      const result=await api<{suggestions:SeoSuggestion;disclaimer:string}>('/seo/ai/suggest','POST',{post:{
        title:post.title,body:post.body,excerpt:post.excerpt,category:post.category,tags:post.tags,imageAlt:post.imageAlt,
      }});
      setAiSuggestion({postId:post.id,value:result.suggestions,note:result.disclaimer});
    }catch(error){setAiError(error instanceof Error?error.message:'AI suggestions could not be generated.');}
    finally{setAiBusy(false);}
  }
  function applySeoAi(){
    if(!post||!aiSuggestion||aiSuggestion.postId!==post.id)return;
    const suggested=aiSuggestion.value;
    editPost({seo:{...post.seo,title:suggested.seoTitle,description:suggested.metaDescription,
      focusKeyword:suggested.focusKeyword,secondaryKeywords:suggested.secondaryKeywords},
      excerpt:suggested.excerpt,excerptRich:undefined,category:suggested.category,tags:suggested.tags,
      imageAlt:post.image?suggested.imageAlt:post.imageAlt,
      // A slug is shown as a suggestion but never changed automatically: it
      // may have existing backlinks and should be confirmed manually.
    });
    setAiSuggestion(null);
  }
  function removeArticle(){
    if(!post)return;
    const usedUrl='/blog/'+post.slug;
    // Do not silently discard SEO history when a published article is removed.
    // SEO editors may choose a redirect, 404 or explicit 410 Gone.
    if(post.published||post.status==='scheduled'){
      const answer=window.prompt('Remove '+usedUrl+'? Enter 404, 410, or the destination slug for a permanent 301 redirect.',
        canEditSeo?'410':'404');
      if(answer===null)return;
      const choice=answer.trim().replace(/^\/blog\//,'');
      if(!canEditSeo&&choice!=='404'){window.alert('SEO editing permission is required to configure 301 or 410.');return;}
      if(choice!=='404'&&choice!=='410'&&(!page.posts.some(item=>item.id!==post.id&&item.slug===choice&&item.published)||choice===post.slug)){
        window.alert('Choose an existing published article slug, 404 or 410.');return;
      }
      if(!window.confirm('Remove this article from the next publication? This cannot be undone without restoring a revision.'))return;
      update({posts:page.posts.filter(item=>item.id!==post.id),
        redirects:[...page.redirects.filter(item=>item.from!==post.slug),...(choice!=='404'&&choice!=='410'?[{from:post.slug,to:choice}]:[])],
        gone:choice==='410'?[...(page.gone??[]).filter(item=>item!==post.slug),post.slug]:(page.gone??[]).filter(item=>item!==post.slug)});
      return;
    }
    if(!window.confirm('Remove this draft article?'))return;
    update({posts:page.posts.filter(item=>item.id!==post.id)});
  }
  function move(delta:number) {
    if(index<0||index+delta<0||index+delta>=page.posts.length)return;
    const posts=[...page.posts];[posts[index],posts[index+delta]]=[posts[index+delta],posts[index]];
    update({posts});
  }
  function chooser() {
    return page.posts.length?<label>Editing article<select aria-label="Editing article" value={post?.id||''} onChange={(event)=>setPostId(event.target.value)}>
      {page.posts.map((item)=><option key={item.id} value={item.id}>{item.title} {item.published?'':'(draft)'}</option>)}
    </select></label>:null;
  }
  if(!canEditContent&&!canEditSeo)return null;
  return <div className="rml-stack">
    {!section&&<nav className="rml-tabs" aria-label="Blog page settings">
      {canEditContent&&<><button type="button" aria-pressed={tab==='content'} onClick={()=>setTab('content')}>Page content</button>
        <button type="button" aria-pressed={tab==='posts'} onClick={()=>setTab('posts')}>Articles</button>
        <button type="button" aria-pressed={tab==='reading'} onClick={()=>setTab('reading')}>Article layout</button>
        <button type="button" aria-pressed={tab==='sections'} onClick={()=>setTab('sections')}>Section order</button></>}
      {canEditSeo&&<button type="button" aria-pressed={tab==='seo'} onClick={()=>setTab('seo')}>Page and article SEO</button>}
    </nav>}
    {show('listing')&&<section className="rml-panel rml-stack"><h2>Blog listing</h2>
      <label>Blog label and navigation text<input value={page.navLabel} maxLength={60} onChange={(event)=>update({navLabel:event.target.value})}/></label>
      <div className="rml-grid">
        <label>Read article label<input value={page.listing.readLabel} maxLength={60} onChange={(event)=>editListing({readLabel:event.target.value})}/></label>
        <label className="rml-inline"><input type="checkbox" checked={page.listing.showCategory} onChange={(event)=>editListing({showCategory:event.target.checked})}/> Show categories on cards</label>
        <label className="rml-inline"><input type="checkbox" checked={page.listing.showDate} onChange={(event)=>editListing({showDate:event.target.checked})}/> Show dates on cards</label>
        <label className="rml-inline"><input type="checkbox" checked={page.listing.showFilters} onChange={(event)=>editListing({showFilters:event.target.checked})}/> Show category filters</label>
      </div>
      <h3>When no articles are published</h3>
      <label>Empty state heading<input value={page.emptyTitle} maxLength={180} onChange={(event)=>update({emptyTitle:event.target.value})}/></label>
      <label>Empty state text<textarea value={page.emptyBody} rows={3} maxLength={650} onChange={(event)=>update({emptyBody:event.target.value})}/></label>
    </section>}
    {show('partners')&&<BlogPartnersEditor listing={page.listing} change={editListing}/>}
    {show('reading')&&<BlogLayoutEditor layout={page.articleLayout} change={(patch)=>update({articleLayout:{...page.articleLayout,...patch}})}/>}
    {show('posts')&&<section className="rml-panel rml-stack">
      <div className="rml-head"><h2>Blog articles</h2><button type="button" disabled={page.posts.length>=50} onClick={()=>{const next=newBlogPost();update({posts:[...page.posts,next]});setPostId(next.id);}}>Add article</button></div>
      <p className="rml-muted">Use live preview to check your formatting. Only articles marked visible appear on the website after publishing.</p>
      {chooser()}
      {post?<div className="rml-stack" key={post.id}>
        <div className="rml-actions"><button type="button" disabled={index===0} onClick={()=>move(-1)}>Move article up</button>
          <button type="button" disabled={index===page.posts.length-1} onClick={()=>move(1)}>Move article down</button>
          <button type="button" className="rml-danger" onClick={removeArticle}>Remove article</button></div>
        <ArticleTextField label="Article title" plain={post.title} document={post.titleRich} inline disabled={disabled} maxLength={180}
          change={(title,titleRich)=>editPost({title,titleRich,...(post.slug.startsWith('new-article-')||post.slug===blogSlug(post.title)?{slug:blogSlug(title)}:{})})}/>
        <label>Article slug<input value={post.slug} maxLength={100} aria-invalid={!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug)||page.posts.some((item)=>item.id!==post.id&&item.slug===post.slug)} onChange={(event)=>editPost({slug:event.target.value.toLowerCase().replace(/\s+/g,'-')})}/></label>
        <small className="rml-muted">Article address: {blogPostPath(post)}. Use a unique slug with lower-case letters, numbers and hyphens.</small>
        {(page.redirects.some(item=>item.from===post.slug)||page.gone?.includes(post.slug))&&<p className="rml-error" role="alert">
          This slug is reserved as a redirect or removed URL. Use another slug before saving.
        </p>}
        {post.published&&post.status!=='archived'&&<a className="rml-button" href={'/admin?gscview='+encodeURIComponent(post.slug)+'#gsc'} target="_blank" rel="noopener noreferrer">View this blog in Search Console</a>}
        <ArticleTextField label="Excerpt" plain={post.excerpt} document={post.excerptRich} inline disabled={disabled} maxLength={600}
          change={(excerpt,excerptRich)=>editPost({excerpt,excerptRich})}/>
        <ImageInput label="Article cover (auto WebP)" fileName={post.slug} value={post.image} onChange={(image,width,height)=>editPost({image,imageVariants:mediaImageVariants(image),
          ...(width&&height?{imageWidth:width,imageHeight:height}:{imageWidth:0,imageHeight:0})})}/>
        <p className="rml-muted">Recommended image: 1200 × 675 pixels (16:9). Uploaded images are automatically converted to WebP; responsive 16:9, 4:3 and 1:1 variants are generated and cached by the server.</p>
        {Boolean(post.image&&(post.imageVariants?.wide||post.imageVariants?.landscape||post.imageVariants?.square))&&
          <div className="rml-blog-variants" role="group" aria-label="Image aspect ratio variants">
          {([['wide','16:9'],['landscape','4:3'],['square','1:1']] as const).map(([variant,label])=>{
            const src=post.imageVariants[variant]||(variant==='wide'?post.image:'');
            return src?<figure key={variant}>
              <img src={src} alt="" loading="lazy" width={160} height={variant==='square'?160:variant==='wide'?90:120}/>
              <figcaption>{label}</figcaption></figure>:null;
          })}
        </div>}
        <div className="rml-grid"><label>Image title<input value={post.imageTitle||''} maxLength={180} onChange={e=>editPost({imageTitle:e.target.value})}/></label>
          <label>Image caption<input value={post.imageCaption||''} maxLength={500} onChange={e=>editPost({imageCaption:e.target.value})}/></label></div>
        {Boolean(post.imageWidth&&post.imageHeight)&&<small>Detected image dimensions: {post.imageWidth} × {post.imageHeight}</small>}
        <label>Cover image description<input value={post.imageAlt} maxLength={240} onChange={(event)=>editPost({imageAlt:event.target.value})}/></label>
        <ArticleTextField label="Article text" plain={post.body} document={post.bodyRich} disabled={disabled} maxLength={40000}
          change={(body,bodyRich)=>editPost({body,bodyRich})}/>
        <section className="rml-blog-editor-extra rml-stack" aria-label="Key takeaways">
          <h3>Key takeaways (TL;DR)</h3>
          <p className="rml-muted">Optional: write 3-5 short takeaways, one per line, for readers and answer engines.</p>
          <textarea rows={5} value={(post.summary||[]).join('\n')}
            onChange={e=>editPost({summary:e.target.value.split(/\r?\n/).map(value=>value.trim()).filter(Boolean).slice(0,5)})}/>
        </section>
        <section className="rml-blog-editor-extra rml-stack" aria-label="Article FAQs">
          <div className="rml-head"><h3>Frequently asked questions</h3>
            <button type="button" disabled={(post.faqs||[]).length>=12}
              onClick={()=>editPost({faqs:[...(post.faqs||[]),{question:'',answer:''}]})}>Add FAQ</button>
          </div>
          <p className="rml-muted">FAQs appear on the article and automatically produce matching FAQPage structured data. This does not guarantee Google FAQ rich results.</p>
          {(post.faqs||[]).map((faq,i)=><div key={i} className="rml-blog-faq-edit rml-stack">
            <label>Question {i+1}<input value={faq.question} maxLength={250}
              onChange={e=>editPost({faqs:post.faqs.map((v,j)=>j===i?{...v,question:e.target.value}:v)})}/></label>
            <label>Answer<textarea rows={3} value={faq.answer} maxLength={1600}
              onChange={e=>editPost({faqs:post.faqs.map((v,j)=>j===i?{...v,answer:e.target.value}:v)})}/></label>
            <button className="rml-danger" type="button" onClick={()=>editPost({faqs:post.faqs.filter((_,j)=>j!==i)})}>Remove FAQ</button>
          </div>)}
        </section>
        <div>
          <button type="button" aria-expanded={livePreview} aria-controls={previewId} onClick={()=>setLivePreview(open=>!open)}>
            {livePreview?'Hide live preview':'Show live preview'}
          </button>
        </div>
        <div id={previewId} hidden={!livePreview}>
          {livePreview&&<>
            <LivePreview post={post} layout={page.articleLayout} appearance={site.appearance}/>
            <details className="rml-blog-editor-extra">
              <summary>Mobile layout preview (390px viewport)</summary>
              <p className="rml-muted">This mobile frame loads the last saved draft. Save the article first to inspect unsaved changes accurately.</p>
              <iframe title="Mobile article preview" loading="lazy"
                src={'/preview?page=blog&post='+encodeURIComponent(post.slug)}
                width="390" height="650" style={{display:'block',maxWidth:'100%',border:'1px solid currentColor',borderRadius:12}}/>
            </details>
          </>}
        </div>
        <div className="rml-grid"><label>Author<input value={post.author} maxLength={120} onChange={(event)=>editPost({author:event.target.value})}/></label>
          <label>Original publication date<input type="date" value={post.publishedAt} readOnly={Boolean(post.publishedAt&&post.published)}
            onChange={(event)=>editPost({publishedAt:event.target.value})}/>
            {post.publishedAt&&post.published&&<small className="rml-muted">The original publication date is preserved when editing live articles.</small>}</label>
          <label>Article category<input value={post.category} maxLength={80} onChange={(event)=>editPost({category:event.target.value})}/></label>
          <label>Author profile URL<input value={post.authorUrl||''} maxLength={1800} onChange={e=>editPost({authorUrl:e.target.value})}/></label>
          <ImageInput label="Article author photo" value={post.authorPhoto} onChange={(authorPhoto)=>editPost({authorPhoto})}/>
        </div>
        <label>Article author bio<textarea value={post.authorBio} rows={3} maxLength={1200} onChange={(event)=>editPost({authorBio:event.target.value})}/></label>
        <label>Article tags (comma separated)<textarea value={(post.tags||[]).join(', ')} rows={2}
          onChange={e=>editPost({tags:e.target.value.split(',').map(value=>value.trim()).filter(Boolean).slice(0,20)})}/></label>
        <div className="rml-grid"><label>Publication status<select value={displayStatus} onChange={e=>{
          const status=e.target.value as NonNullable<BlogPost['status']>;
          editPost({status,published:status==='published'});
        }}><option value="draft">Draft</option><option value="published">Published (after site publish)</option>
        <option value="scheduled">Scheduled</option><option value="archived">Archived</option></select></label>
          {displayStatus==='scheduled'&&<label>Schedule publication (your local time)<input type="datetime-local" value={post.scheduledAt?new Date(post.scheduledAt).toLocaleString('sv-SE').replace(' ','T').slice(0,16):''}
            onChange={e=>editPost({scheduledAt:e.target.value?new Date(e.target.value).toISOString():''})}/></label>}
          {post.updatedAt&&<small>Last meaningful update: {post.updatedAt}</small>}
        </div>
        <section className="rml-blog-editor-extra rml-stack" aria-label="Human editorial review checklist">
          <h3>Human content quality review</h3>
          <p className="rml-muted">These answers are reviewed by a person, never inferred by an algorithm. Editing the article resets this review.</p>
          {([['searchIntent','The content answers the intended reader question'],
            ['original','Original, helpful content (not copied or mass-generated)'],
            ['factChecked','Facts, claims, statistics and citations checked'],
            ['naturalKeywords','No keyword stuffing or repetitive targeting']] as const).map(([field,label])=><label className="rml-inline" key={field}>
              <input type="checkbox" checked={Boolean(post.editorialReview?.[field])}
                onChange={e=>editPost({editorialReview:{...post.editorialReview,[field]:e.target.checked}})}/> {label}
            </label>)}
        </section>
        {canEditSeo&&score&&<section className="rml-blog-seo-report" aria-label="SEO readiness">
          <h3>SEO readiness: {score.score}% — {score.label}</h3>
          <progress max={100} value={score.score} aria-label="SEO checklist percentage"/>
          <p className="rml-muted">{score.note}</p>
          <details><summary>{score.missing.length} checks need attention (click to review)</summary><ul>
            {score.missing.map(check=><li key={check.id}><strong>{check.group}:</strong> {check.label}. {check.tip}</li>)}
          </ul></details>
        </section>}
        {page.posts.length>1&&<fieldset className="rml-field rml-stack">
          <legend>Related articles</legend><p className="rml-muted">Choose up to four articles or leave this blank to use the category and recent articles.</p>
          {page.posts.filter((item)=>item.id!==post.id).map((item)=>{
            const checked=post.relatedIds.includes(item.id);
            return <label key={item.id} className="rml-inline"><input type="checkbox" checked={checked} disabled={!checked&&post.relatedIds.length>=4}
              onChange={()=>editPost({relatedIds:checked?post.relatedIds.filter((id)=>id!==item.id):[...post.relatedIds,item.id]})}/>
              {item.title}{item.published?'':' (draft)'}</label>;
          })}
        </fieldset>}
        <label className="rml-inline"><input type="checkbox" checked={post.sample??false} onChange={(event)=>editPost({sample:event.target.checked})}/> Mark as a sample article</label>
        <p className="rml-muted">Drafts are not public. Scheduled posts become public after the set UTC instant, once website changes are published.</p>
        <a className="rml-button" href={'/preview?page=blog&post='+encodeURIComponent(post.slug)} target="_blank" rel="noopener noreferrer">Preview saved article</a>
      </div>:<p className="rml-muted">No articles yet. Add an article to start writing.</p>}
    </section>}
    {show('contact')&&<section className="rml-panel rml-stack"><h2>Contact invitation</h2>
      <label>Heading<input value={page.ctaTitle} maxLength={180} onChange={(event)=>update({ctaTitle:event.target.value})}/></label>
      <label>Text<textarea value={page.ctaBody} rows={3} maxLength={650} onChange={(event)=>update({ctaBody:event.target.value})}/></label>
      <label>Button label<input value={page.ctaLabel} maxLength={120} onChange={(event)=>update({ctaLabel:event.target.value})}/></label>
      <label>Button destination<input value={page.ctaHref} maxLength={1800} onChange={(event)=>update({ctaHref:event.target.value})}/></label>
    </section>}
    {!section&&canEditContent&&tab==='sections'&&<PageSectionEditor ids={activeBlogListingSectionIds} labels={blogSectionLabels}
      value={page.sectionOrder.flatMap(({id,enabled})=>id==='intro'||id==='testimonial'?[]:[{id,enabled}])}
      onChange={(sectionOrder)=>update({sectionOrder:[...page.sectionOrder.filter(({id})=>id==='intro'||id==='testimonial').map(item=>item.id==='testimonial'?{...item,enabled:false}:item),...sectionOrder]})}/>}
    {!section&&canEditSeo&&tab==='seo'&&<>
      <section className="rml-panel rml-stack"><h2>Blog page SEO</h2><SeoFields value={page.seo} change={(patch)=>update({seo:{...page.seo,...patch}})}/></section>
      <section className="rml-panel rml-stack"><h2>Article SEO</h2>{chooser()}
        {post?<><h3>{post.title}</h3><SeoFields article value={post.seo} change={(patch)=>editPost({seo:{...post.seo,...patch}})}/>
          <section className="rml-blog-editor-extra rml-stack" aria-label="Social media sharing preview">
            <h3>Facebook and LinkedIn sharing preview</h3>
            <p className="rml-muted">Both platforms read the same Open Graph tags. These are local simulations, not verified screenshots. A live public URL and each platform's crawler are required for a real check.</p>
            {(['Facebook','LinkedIn'] as const).map(platform=><div key={platform} className="rml-stack">
              <h4>{platform} (Open Graph)</h4>
              <div className="rml-blog-social-preview">
                {(post.seo.socialImage||post.seo.shareImage||post.image)&&<img src={post.seo.socialImage||post.seo.shareImage||post.image}
                  alt={post.imageAlt||'Social preview image'} loading="lazy" width="640" height="360"/>}
                <div><small>{previewHostname} · /blog/{post.slug}</small>
                  <strong>{post.seo.socialTitle||post.seo.title||post.title}</strong>
                  <p>{post.seo.socialDescription||post.seo.description||post.excerpt}</p></div>
              </div>
            </div>)}
            <p className="rml-muted">After publishing, verify the real article URL in
              {' '}<a href="https://developers.facebook.com/tools/debug/" target="_blank" rel="noopener noreferrer">Facebook Sharing Debugger</a> and
              {' '}<a href="https://www.linkedin.com/post-inspector/" target="_blank" rel="noopener noreferrer">LinkedIn Post Inspector</a>.
              LinkedIn-specific metadata overrides are not supported by standard Open Graph tags; change shared social fields if necessary.</p>
          </section>
          <section className="rml-blog-editor-extra rml-stack" aria-label="AI SEO suggestions">
            <div className="rml-head"><h3>AI-assisted SEO (optional)</h3><button type="button" disabled={!aiAvailable||aiBusy||!post.body||post.body.length<80}
              onClick={()=>void generateSeoAi()}>{aiBusy?'Generating…':'Generate SEO Settings with AI'}</button></div>
            <p className="rml-muted">{aiAvailable?'Clicking sends this article to your configured AI provider for editable suggestions. Nothing is automatically saved or published.':
              'Unavailable until an administrator adds SEO_AI_API_KEY to server environment settings. Manual SEO works independently.'}</p>
            {aiError&&<p role="alert" className="rml-error">{aiError}</p>}
            {aiSuggestion?.postId===post.id&&<div className="rml-stack">
              <p><strong>Suggested SEO title:</strong> {aiSuggestion.value.seoTitle}</p>
              <p><strong>Meta description:</strong> {aiSuggestion.value.metaDescription}</p>
              <p><strong>Focus keyword:</strong> {aiSuggestion.value.focusKeyword}</p>
              <p><strong>Suggested slug (review manually):</strong> /blog/{aiSuggestion.value.slug}</p>
              <p><strong>Suggested internal links:</strong> {aiSuggestion.value.internalLinks.join(', ')||'None'}</p>
              <ul>{aiSuggestion.value.recommendations.map((tip,i)=><li key={i}>{tip}</li>)}</ul>
              <small className="rml-muted">{aiSuggestion.note}</small>
              <div className="rml-actions"><button type="button" onClick={applySeoAi}>Apply suggestions to unsaved draft</button>
                <button type="button" onClick={()=>setAiSuggestion(null)}>Discard suggestions</button></div>
            </div>}
          </section>
          <div className="rml-blog-social-preview"><strong>Social share preview</strong><p>{post.seo.socialTitle||post.seo.title||post.title}</p>
            <small>{post.seo.socialDescription||post.seo.description||post.excerpt}</small></div>
          <BlogPerformance slug={post.slug} published={Boolean(post.published&&post.status!=='archived'&&post.status!=='draft')}/>
          {score&&<section className="rml-blog-seo-report"><h3>SEO checklist — {score.score}% ({score.label})</h3><progress value={score.score} max={100}/>
            <p className="rml-muted">{score.note}</p>
            {(['Technical SEO','Content & quality','Images & sharing'] as const).map(group=><details key={group} open><summary>{group}</summary>
              <ul>{score.checks.filter(check=>check.group===group).map(check=><li key={check.id}>
                {check.ok?'✓':'○'} {check.label} {!check.ok&&<small> — {check.tip}</small>}</li>)}</ul>
            </details>)}</section>}</>:<p className="rml-muted">Article SEO settings appear after an article is added.</p>}
      </section>
      <section className="rml-panel rml-stack"><h2>301 blog redirects & 410 Gone URLs</h2>
        <p className="rml-muted">Changing a published article slug creates a redirect on site publish. Manage existing redirects here. Sources must not be active article slugs.</p>
        {(page.redirects||[]).map((item,index)=><div className="rml-grid" key={index}>
          <label>Old slug<input value={item.from} onChange={e=>update({redirects:page.redirects.map((x,i)=>i===index?{...x,from:blogSlug(e.target.value)}:x)})}/></label>
          <label>Current slug<input value={item.to} onChange={e=>update({redirects:page.redirects.map((x,i)=>i===index?{...x,to:blogSlug(e.target.value)}:x)})}/></label>
          <button type="button" onClick={()=>update({redirects:page.redirects.filter((_,i)=>i!==index)})}>Remove redirect</button>
        </div>)}
        <button type="button" disabled={(page.redirects||[]).length>=250||!post} onClick={()=>post&&update({redirects:[...page.redirects,{from:'old-'+crypto.randomUUID().slice(0,8),to:post.slug}]})}>Add manual redirect</button>
        <h3>410 Gone (permanently removed articles)</h3>
        <p className="rml-muted">These paths return HTTP 410. Choose 301 instead when there is a relevant published replacement; use 404 when a URL should simply not exist.</p>
        {(page.gone??[]).map(slug=><div className="rml-grid" key={slug}><code>/blog/{slug}</code><button type="button"
          onClick={()=>update({gone:(page.gone??[]).filter(item=>item!==slug)})}>Remove 410 rule</button></div>)}
        <button type="button" disabled={(page.gone??[]).length>=250} onClick={()=>{
          const value=window.prompt('Blog slug to return 410 Gone (not a published post or redirect source):','');
          if(!value)return;
          const slug=blogSlug(value.trim().replace(/^\/blog\//,''));
          if(page.posts.some(post=>post.slug===slug)||page.redirects.some(rule=>rule.from===slug)||page.gone?.includes(slug)){
            window.alert('This URL is already reserved for another post or redirect.');return;
          }
          update({gone:[...(page.gone??[]),slug]});
        }}>Add 410 Gone rule</button>
      </section>
    </>}
  </div>;
}
