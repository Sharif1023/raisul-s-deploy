'use client';
import { useState } from 'react';
import { initialServiceHeadings,serviceHeadingKeys,activeServiceSectionIds,serviceSectionIds,type ServicePage, type ServiceSlug } from '../../lib/service-model';
import { PageSectionEditor } from './page-section-editor';
import { orderedPageSections } from '../../lib/page-sections';
import type { Site } from '../../lib/site';
import { ImageInput } from './image-input';
import { ServiceWorkEditor } from './service-work';

const groups = [
  ['deliverables','What You Will Get From Me'],
  ['process','Working process'], ['faqs','Frequently asked questions'],
] as const;
type Group=typeof groups[number][0];

export function ServiceEditor({site,change,slug,initialTab='hero',canEditContent,canEditSeo}:{
  site:Site;change:(site:Site)=>void;slug:ServiceSlug;initialTab?:'hero'|'work';canEditContent:boolean;canEditSeo:boolean;
}) {
  const [activeTab,setTab]=useState<string>(initialTab);
  const tab=canEditContent ? (!canEditSeo&&activeTab==='seo'?'hero':activeTab) : 'seo';
  const service=site.servicePages[slug];
  const update=(patch:Partial<ServicePage>)=>change({...site,servicePages:{...site.servicePages,[slug]:{...service,...patch}}});
  const setSeo=(patch:Partial<ServicePage['seo']>)=>update({seo:{...service.seo,...patch}});
  function card(group:Group,index:number,patch:Partial<ServicePage[Group][number]>) {
    update({[group]:service[group].map((item,position)=>position===index?{...item,...patch}:item)});
  }
  function move(group:Group,index:number,delta:number) {
    const updated=[...service[group]];
    [updated[index],updated[index+delta]]=[updated[index+delta],updated[index]];
    update({[group]:updated});
  }
  if(!canEditContent&&!canEditSeo)return null;
  return <div className="rml-stack">
    <nav className="rml-tabs" aria-label="Service content tabs">
      {[...(canEditContent?[['hero','Page and consultation'],['sections','Content sections'],['work','Related work']]:[]),...(canEditSeo?[['seo','Page SEO']]:[])].map(([key,label])=><button type="button" key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</button>)}
    </nav>
    {tab==='hero'&&<section className="rml-panel rml-stack">
      <div className="rml-grid">
        <label>Navigation label<input value={service.label} maxLength={160} onChange={(e)=>update({label:e.target.value})}/></label>

      </div>
      <label>Service badge
          <input
            value={service.eyebrow}
            maxLength={160}
            onChange={e=>update({eyebrow:e.target.value})}
          />
        </label>

        <label>Main heading<input value={service.title} maxLength={160} onChange={(e)=>update({title:e.target.value})}/></label>
      <label>Service description<textarea value={service.intro} maxLength={1800} rows={3} onChange={(e)=>update({intro:e.target.value})}/></label>
      <div className="rml-grid">
        <ImageInput label="Hero image" value={service.heroImage} onChange={(heroImage)=>update({heroImage})}/>
        <label>Hero image description<input value={service.heroAlt} maxLength={240} onChange={(e)=>update({heroAlt:e.target.value})}/></label>
      </div>

      <label>Closing text
            <textarea
                value={service.deliverablesClosing??''}
                maxLength={1800}
                rows={3}
                onChange={e=>update({
                    deliverablesClosing:e.target.value
                })}
            />
        </label>

        <h2>Consultation</h2>
      <label>Consultation heading<input value={service.consultationTitle} maxLength={160} onChange={(e)=>update({consultationTitle:e.target.value})}/></label>
      <label>Consultation text<textarea value={service.consultationBody} maxLength={1800} rows={3} onChange={(e)=>update({consultationBody:e.target.value})}/></label>
      <label>Consultation button label<input value={service.consultationLabel} maxLength={160} onChange={(e)=>update({consultationLabel:e.target.value})}/></label>
      <label>Consultation button destination<input value={service.consultationHref??'/contact'} maxLength={1800} onChange={(e)=>update({consultationHref:e.target.value})}/></label>
      <label className="rml-inline"><input type="checkbox" checked={service.whatsappVisible!==false} onChange={(e)=>update({whatsappVisible:e.target.checked})}/> Show WhatsApp button</label>
      <label>WhatsApp button label<input value={service.whatsappLabel??'Chat on WhatsApp'} maxLength={160} onChange={(e)=>update({whatsappLabel:e.target.value})}/></label>
    </section>}
    {tab==='sections'&&<PageSectionEditor ids={activeServiceSectionIds} value={orderedPageSections(activeServiceSectionIds,service.sectionOrder)} onChange={(order)=>update({sectionOrder:orderedPageSections(serviceSectionIds,order).map(item=>({...item,enabled:activeServiceSectionIds.some(id=>id===item.id)&&item.enabled}))})}
      labels={{
        deliverables:'Service description and checklist',
        process:service.headings.process,
        examples:service.headings.examples,
        faqs:service.headings.faqs,
        contact:'Consultation invitation'
    }}/>}
    {tab==='sections'&&<details className="rml-panel rml-group">
      <summary>Section headings</summary>
      <div className="rml-grid">{serviceHeadingKeys.filter(name=>['deliverables','process','faqs'].includes(name)).map((name)=><label key={name}>{initialServiceHeadings[name]}
        <input value={service.headings[name]} maxLength={160} onChange={(e)=>update({headings:{...service.headings,[name]:e.target.value}})}/>
      </label>)}</div>
    </details>}



    {tab==='sections'&&groups.map(([group,label])=><details className="rml-panel rml-group" key={group}>
      <summary>{label} <small>{service[group].length} items</small></summary>
      <div className="rml-stack">
        {service[group].map((item,index)=><div className="rml-field" key={index}>
          <label>{group==='faqs'?'Question':'Heading'}<input value={item.title} maxLength={160} onChange={(e)=>card(group,index,{title:e.target.value})}/></label>
          {group!=='deliverables'&&<label>{group==='faqs'?'Answer':'Description'}<textarea value={item.body} maxLength={1800} rows={3} onChange={(e)=>card(group,index,{body:e.target.value})}/></label>}
          <div className="rml-actions">
            <button type="button" disabled={index===0} onClick={()=>move(group,index,-1)}>Move up</button>
            <button type="button" disabled={index===service[group].length-1} onClick={()=>move(group,index,1)}>Move down</button>
            <button type="button" className="rml-danger" onClick={()=>update({[group]:service[group].filter((_,i)=>index!==i)})}>Remove</button>
          </div>
        </div>)}
        <div className="rml-actions"><button type="button" disabled={service[group].length>=12}
          onClick={()=>update({[group]:[...service[group],{title:group==='faqs'?'New question':'New item',body:group==='deliverables'?'':'Add a description.'}]})}>Add item</button></div>
      </div>
    </details>)}
    {tab==='work'&&<ServiceWorkEditor service={service} change={update}/>}
    {tab==='seo'&&<section className="rml-panel rml-stack">
      <h2>Search and social sharing</h2>
      <label>Page title<input value={service.seo.title} maxLength={160} onChange={(e)=>setSeo({title:e.target.value})}/></label>
      <label>Meta description<textarea value={service.seo.description} maxLength={320} rows={3} onChange={(e)=>setSeo({description:e.target.value})}/></label>
      <label>Canonical URL<input value={service.seo.canonical} placeholder={'Default: site origin + /'+slug} onChange={(e)=>setSeo({canonical:e.target.value})}/></label>
      <ImageInput label="Share image" value={service.seo.shareImage} onChange={(shareImage)=>setSeo({shareImage})}/>
      <label className="rml-inline"><input type="checkbox" checked={service.seo.index} onChange={(e)=>setSeo({index:e.target.checked})}/> Include the service page in search indexing and sitemap</label>
    </section>}
  </div>;
}
