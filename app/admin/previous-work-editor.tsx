'use client';
import { useState } from 'react';
import type { Site } from '../../lib/site';
import { previousWorkCategories, previousWorkNames, previousWorkProjectLimit, type PreviousWorkCategory, type PreviousWorkPage, type PreviousWorkProject } from '../../lib/previous-work';
import { ImageInput } from './image-input';

export function PreviousWorkEditor({site,change,category,canEditContent=true,canEditSeo=true}:{
  site:Site;change:(site:Site)=>void;category?:PreviousWorkCategory;canEditContent?:boolean;canEditSeo?:boolean;
}) {
  const [selected,setSelected]=useState<PreviousWorkCategory>('facebook-ads');
  const key=category??selected;
  const settings=site.previousWork;
  const page=settings.categories[key];
  const update=(patch:Partial<typeof settings>)=>change({...site,previousWork:{...settings,...patch}});
  const edit=(patch:Partial<PreviousWorkPage>)=>update({categories:{...settings.categories,[key]:{...page,...patch}}});
  const project=(index:number,patch:Partial<PreviousWorkProject>)=>edit({projects:page.projects.map((item,i)=>i===index?{...item,...patch}:item)});
  function move(index:number,delta:number) {
    const projects=[...page.projects];
    [projects[index],projects[index+delta]]=[projects[index+delta],projects[index]];
    edit({projects});
  }
  return <div className="rml-stack">
    {!category&&<section className="rml-panel rml-stack"><label>Category<select value={key} onChange={event=>setSelected(event.target.value as PreviousWorkCategory)}>
      {previousWorkCategories.map(value=><option key={value} value={value}>{previousWorkNames[value]}</option>)}
    </select></label></section>}
    {canEditContent&&<>
      <section className="rml-panel rml-stack"><h2>Previous work</h2>
        <label>Home section heading<input value={settings.heading} maxLength={180} onChange={event=>update({heading:event.target.value})}/></label>
        <div className="rml-grid">
          <label>Card action label<input value={settings.actionLabel} maxLength={60} onChange={event=>update({actionLabel:event.target.value})}/></label>
          <label>Empty gallery message<input value={settings.emptyMessage} maxLength={320} onChange={event=>update({emptyMessage:event.target.value})}/></label>
        </div>
      </section>
      <section className="rml-panel rml-stack"><h2>{previousWorkNames[key]}</h2>
        <div className="rml-grid">
          <label className="rml-inline"><input type="checkbox" checked={page.enabled} onChange={event=>edit({enabled:event.target.checked})}/>Page enabled</label>
          <label className="rml-inline"><input type="checkbox" checked={page.homeVisible} onChange={event=>edit({homeVisible:event.target.checked})}/>Show card on Home</label>
          <label>Page heading<input value={page.title} maxLength={180} onChange={event=>edit({title:event.target.value})}/></label>
          <label>Home card label<input value={page.homeTitle} maxLength={180} onChange={event=>edit({homeTitle:event.target.value})}/></label>
          <ImageInput label="Home card logo" value={page.logo} onChange={logo=>edit({logo})}/>
          <ImageInput label="Home gallery fallback image" value={page.fallbackImage} onChange={fallbackImage=>edit({fallbackImage})}/>
          <ImageInput label="Page gallery fallback image" value={page.pageFallbackImage} onChange={pageFallbackImage=>edit({pageFallbackImage})}/>
        </div>
      </section>
      <section className="rml-panel rml-stack">
        <div className="rml-head"><h2>Projects ({page.projects.length})</h2><button type="button" disabled={page.projects.length>=previousWorkProjectLimit}
          onClick={()=>edit({projects:[...page.projects,{title:'New project',body:'',image:'',alt:'',href:'',visible:true}]})}>Add project</button></div>
        {page.projects.map((item,index)=><details className="rml-field rml-group" key={key+':'+index}>
          <summary>{item.title||'Untitled project'}</summary>
          <div className="rml-stack">
            <label className="rml-inline"><input type="checkbox" checked={item.visible} onChange={event=>project(index,{visible:event.target.checked})}/>Project visible</label>
            <label>Title<input value={item.title} maxLength={160} onChange={event=>project(index,{title:event.target.value})}/></label>
            <label>Description<textarea rows={3} value={item.body} maxLength={1800} onChange={event=>project(index,{body:event.target.value})}/></label>
            <ImageInput label="Project image" value={item.image} onChange={image=>project(index,{image})}/>
            <label>Image description<input value={item.alt} maxLength={240} onChange={event=>project(index,{alt:event.target.value})}/></label>
            <label>Project link<input value={item.href} maxLength={1800} onChange={event=>project(index,{href:event.target.value})}/></label>
            <div className="rml-actions">
              <button type="button" disabled={index===0} onClick={()=>move(index,-1)}>Move up</button>
              <button type="button" disabled={index===page.projects.length-1} onClick={()=>move(index,1)}>Move down</button>
              <button type="button" className="rml-danger" onClick={()=>edit({projects:page.projects.filter((_,i)=>i!==index)})}>Remove project</button>
            </div>
          </div>
        </details>)}
      </section>
    </>}
    {canEditSeo&&<section className="rml-panel rml-stack"><h2>Page SEO</h2>
      <label>SEO title<input value={page.seo.title} maxLength={150} onChange={event=>edit({seo:{...page.seo,title:event.target.value}})}/></label>
      <label>Description<textarea rows={3} value={page.seo.description} maxLength={320} onChange={event=>edit({seo:{...page.seo,description:event.target.value}})}/></label>
      <label>Canonical URL<input value={page.seo.canonical} maxLength={500} placeholder="Automatic" onChange={event=>edit({seo:{...page.seo,canonical:event.target.value}})}/></label>
      <ImageInput label="Share image" value={page.seo.shareImage} onChange={shareImage=>edit({seo:{...page.seo,shareImage}})}/>
      <label className="rml-inline"><input type="checkbox" checked={page.seo.index} onChange={event=>edit({seo:{...page.seo,index:event.target.checked}})}/>Allow search engines</label>
    </section>}
  </div>;
}
