'use client';
import { activeHomeSection, visibleContentField } from '../../lib/site-content-fields';
import { useEffect, useRef, useState } from 'react';
import { can } from '../../lib/permissions';
import { caseStudiesKey } from '../../lib/case-studies';
import { isServiceSlug, type ServicePage, type ServiceSlug } from '../../lib/service-model';
import { fields, type Site, type User } from '../../lib/site';
import type { CanvasSelection, CanvasState } from './canvas/visual-canvas';
import { AppearanceEditor, CustomSectionFields, HomeField, shortGroups } from './editor';
import { ImageInput } from './image-input';
import { ContactEditor, type ContactEditorSection } from './contact-editor';
import { ServiceWorkEditor } from './service-work';
import { AboutEditor, aboutEditorSections, type AboutEditorSection } from './about-editor';
import { FooterEditor } from './footer-editor';
import { ReviewsEditor } from './reviews-editor';
import { BlogEditor, blogEditorSections, type BlogEditorSection } from './blog-editor';
import { CaseStudiesEditor, caseStudiesEditorSections, type CaseStudiesEditorSection } from './case-studies-editor';
import { PreviousWorkEditor } from './previous-work-editor';
import { CalculatorEditor, calculatorEditorSections, type CalculatorEditorSection } from './calculator-editor';
import { WebsiteControlsEditor } from './website-controls-editor';
import { calculatorKindForPage, workCategoryForPage } from './content-selection';

const serviceSections={deliverables:'Hero & service details',process:'Working process',examples:'Related work',faqs:'FAQs',contact:'Consultation'} as const;
type ServiceSection=keyof typeof serviceSections;
type EditorProps={site:Site;change:(site:Site)=>void};
type TextField={key:string;label:string;value:string;limit:number;image?:boolean;multiline?:boolean;edit:(value:string)=>void};
const cardSections=['deliverables','process','faqs'] as const;

function ServiceInspector({site,change,slug,section,selected}:EditorProps&{slug:ServiceSlug;section:ServiceSection;selected:string[]}) {
  const page=site.servicePages[slug];
  const update=(patch:Partial<ServicePage>)=>change({...site,servicePages:{...site.servicePages,[slug]:{...page,...patch}}});
  const inputs:TextField[]=[];
  function input(key:string,label:string,value:string,edit:(next:string)=>void,limit=160,multiline=false,image=false) {
    inputs.push({key,label,value,edit,limit,multiline,image});
  }
  function simple(key:'label'|'eyebrow'|'title'|'intro'|'heroImage'|'heroAlt'|'consultationTitle'|'consultationBody'|'consultationLabel',label:string,limit=160,multiline=false) {
    input(key,label,page[key],value=>update({[key]:value}),limit,multiline,key==='heroImage');
  }
  if(section==='deliverables') {
    simple('title','Main heading');simple('intro','Service description',1800,true);simple('eyebrow','Service badge');
    simple('label','Navigation label');simple('heroImage','Hero image',1800);simple('heroAlt','Image description',240);
    input('deliverablesClosing','Closing text',page.deliverablesClosing??'',value=>update({deliverablesClosing:value}),1800,true);
  }
  if(section==='contact') {
    simple('consultationTitle','Heading');simple('consultationBody','Description',1800,true);simple('consultationLabel','Button label');
    input('consultationHref','Button destination',page.consultationHref??'/contact',value=>update({consultationHref:value}),1800);
    input('whatsappLabel','WhatsApp button label',page.whatsappLabel??'Chat on WhatsApp',value=>update({whatsappLabel:value}));
  } else {
    input('headings.'+section,'Section heading',page.headings[section],value=>update({headings:{...page.headings,[section]:value}}));
  }
  const cards=cardSections.find(name=>name===section);
  if(cards)page[cards].forEach((item,index)=>{
    const edit=(key:'title'|'body',value:string)=>update({[cards]:page[cards].map((row,i)=>i===index?{...row,[key]:value}:row)});
    input(cards+'.'+index+'.title',`${cards==='faqs'?'Question':'Heading'} ${index+1}`,item.title,value=>edit('title',value));
    if(cards!=='deliverables')input(cards+'.'+index+'.body',`${cards==='faqs'?'Answer':'Description'} ${index+1}`,item.body,value=>edit('body',value),1800,true);
  });
  const focused=inputs.filter(field=>selected.includes(field.key));
  function control(field:TextField) {
    return field.image?<ImageInput key={field.key} label={field.label} value={field.value} onChange={field.edit}/>:
      <label key={field.key}>{field.label}{field.multiline?<textarea value={field.value} maxLength={field.limit} rows={3} onChange={event=>field.edit(event.target.value)}/>:
        <input value={field.value} maxLength={field.limit} onChange={event=>field.edit(event.target.value)}/>}</label>;
  }
  if(section==='examples')return <ServiceWorkEditor service={page} change={update}/>;
  return <div className="rml-stack">
    {(focused.length?focused:inputs).map(control)}
    {!!focused.length&&focused.length<inputs.length&&<details className="rml-group"><summary>More settings</summary>
      <div className="rml-stack">{inputs.filter(field=>!selected.includes(field.key)).map(control)}</div>
    </details>}
    {section==='contact'&&<label className="rml-inline"><input type="checkbox" checked={page.whatsappVisible!==false} onChange={event=>update({whatsappVisible:event.target.checked})}/>Show WhatsApp button</label>}
    {cards&&<details className="rml-group"><summary>Manage items ({page[cards].length})</summary><div className="rml-stack">
      {page[cards].map((item,index)=><div className="rml-field" key={index}><strong>{item.title||'Untitled item'}</strong><div className="rml-actions">
        {[-1,1].map(direction=><button key={direction} type="button" disabled={index+direction<0||index+direction>=page[cards].length} onClick={()=>{
          const items=[...page[cards]];[items[index],items[index+direction]]=[items[index+direction],items[index]];update({[cards]:items});
        }}>{direction===-1?'Move up':'Move down'}</button>)}
        <button type="button" className="rml-danger" onClick={()=>update({[cards]:page[cards].filter((_,i)=>i!==index)})}>Remove</button>
      </div></div>)}
      <button type="button" disabled={page[cards].length>=12} onClick={()=>update({[cards]:[...page[cards],{title:'New item',body:''}]})}>Add item</button>
    </div></details>}
  </div>;
}

export function VisualEditor({site,change,user,disabled,page,openFields}:EditorProps&{
  user:User;disabled:boolean;page:CanvasState['page'];openFields:(section?:'work'|'footer'|'reviews'|'settings')=>void;
}) {
  const canEdit=can(user,'content');
  const canAppear=can(user,'appearance');
  const administrator=user.role==='admin';
  const calculatorKind=calculatorKindForPage(page);
  const workCategory=workCategoryForPage(page);
  const [selection,setSelection]=useState<CanvasSelection>({area:canEdit?'home:home':canAppear?'appearance':'',keys:[]});
  const [viewport,setViewport]=useState<'desktop'|'mobile'>('desktop');
  const [bounds,setBounds]=useState({width:1,height:1});
  const [connection,setConnection]=useState(0);
  const connected=connection>0;
  const [jump,setJump]=useState(0);
  const frame=useRef<HTMLIFrameElement>(null);
  const viewportRef=useRef<HTMLDivElement>(null);
  const inspector=useRef<HTMLElement>(null);

  useEffect(()=>{
    setSelection({area:canEdit?(page==='home'?'home:home':page==='about'?'about:hero':page==='contact'?'contact:page':page==='blog'?'blog:listing':
      page===caseStudiesKey?caseStudiesKey+':hero':workCategory?'previous-work:'+workCategory:calculatorKind?(administrator?'calculator:hero':'home:header'):'service:deliverables'):canAppear?'appearance':'',keys:[]});
  },[page,canEdit,canAppear,calculatorKind,workCategory,administrator]);
  useEffect(()=>{
    if (matchMedia('(max-width: 600px)').matches) setViewport('mobile');
    const observer=new ResizeObserver(([entry])=>setBounds({width:entry.contentRect.width,height:entry.contentRect.height}));
    if (viewportRef.current) observer.observe(viewportRef.current);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    function receive(event:MessageEvent) {
      if (event.origin!==location.origin||event.source!==frame.current?.contentWindow) return;
      if (event.data?.type==='rml:ready') setConnection(value=>value+1);
      if (!canEdit||disabled||event.data?.type!=='rml:select') return;
      const next=event.data.selection as CanvasSelection;
      if(!next||typeof next.area!=='string'||!Array.isArray(next.keys)||!next.keys.every(key=>typeof key==='string'))return;
      const home=next.area.startsWith('home:');
      const branding=home&&next.keys.some((key)=>fields[key]?.group==='branding');
      const area=branding?'home:branding':next.area;
      setSelection({area,keys:next.keys});
      if (matchMedia('(max-width: 1100px)').matches) inspector.current?.scrollIntoView({block:'start',behavior:'instant'});
    }
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[canEdit,disabled]);
  useEffect(()=>{
    if (connected) frame.current?.contentWindow?.postMessage({type:'rml:render',page,site,selection,jump} satisfies CanvasState,location.origin);
  },[connection,connected,page,site,selection,jump]);

  function openSection(area:string) { setSelection({area,keys:[]});setJump((value)=>value+1); }

  const options:[string,string][]=[];
  if (canEdit) {
    options.push(['home:header',shortGroups.header],['home:branding',shortGroups.branding]);
    if (page==='home') site.layout.filter(item=>activeHomeSection(item.id)).forEach(({id})=>{
      options.push(['home:'+id,shortGroups[id]||id]);
      for (const block of site.blocks.filter((item)=>item.after===id)) options.push(['block:'+block.id,block.title||'Custom section']);
    });
    else if (page==='about') options.push(...Object.entries(aboutEditorSections).map(([key,label]):[string,string]=>['about:'+key,label]));
    else if (page==='blog') options.push(...Object.entries(blogEditorSections).map(([key,label]):[string,string]=>['blog:'+key,label]));
    else if (page===caseStudiesKey) options.push(...Object.entries(caseStudiesEditorSections).map(([key,label]):[string,string]=>[caseStudiesKey+':'+key,label]));
    else if (isServiceSlug(page)) options.push(...Object.entries(serviceSections).map(([key,label]):[string,string]=>['service:'+key,label]));
    if(workCategory)options.push(['previous-work:'+workCategory,'Projects & page settings']);
    if(calculatorKind&&administrator)options.push(...Object.entries(calculatorEditorSections).map(([key,label]):[string,string]=>['calculator:'+key,label]));
    if(administrator&&page==='home')options.push(['controls:home','AI links & growth CTA']);
    if(administrator&&page==='contact')options.push(['controls:contact','Contact layout & button labels']);
    options.push(['contact:whatsapp','WhatsApp card']);
    if (page==='home') options.push([caseStudiesKey+':links','Case Studies links on Home']);
    if (page==='contact') options.push(['contact:page','Contact page details']);
    options.push(['contact:socials','Social profiles']);
    if (page==='contact') options.push(['contact:booking','Consultation booking form']);
    options.push(['home:footer',shortGroups.footer]);
  }
  if (canAppear) options.push(['appearance','Theme and typography']);
  const activeArea=options.some(([key])=>key===selection.area)?selection.area:options[0]?.[0];
  const areaId=activeArea?.split(':')[1];
  const block=activeArea?.startsWith('block:')?site.blocks.find((item)=>item.id===areaId):undefined;
  const home=activeArea?.startsWith('home:')&&areaId;
  const homeKeys=home?Object.keys(fields).filter((key)=>fields[key].group===home&&visibleContentField(key)):[];
  const focused=homeKeys.filter((key)=>selection.keys.includes(key));
  const layoutItem=page==='home'&&home?site.layout.find((item)=>item.id===home):undefined;
  const selectedHomeWork=workCategoryForPage('previous-work/'+(selection.keys.find(key=>key.startsWith('previous-work.'))?.slice('previous-work.'.length)??''));
  const serviceLayout=isServiceSlug(page)&&activeArea?.startsWith('service:')?site.servicePages[page].sectionOrder.find(item=>item.id===areaId):undefined;
  const renderField=(key:string)=><HomeField key={key} fieldId={key} site={site} change={change}/>;
  const deviceWidth=viewport==='desktop'?1280:390;
  const scale=Math.min(1,Math.max(.05,bounds.width/deviceWidth));
  return <div className="rml-stack rml-visual">
    <div className="rml-visual-grid">
      <section className="rml-canvas-shell" aria-label="Visual page preview">
        <div className="rml-canvas-label">
          <span>{canEdit?'Select an element to edit':'Draft preview'}</span>
          <div className="rml-tabs" aria-label="Preview device">
            <button type="button" aria-pressed={viewport==='desktop'} onClick={()=>setViewport('desktop')}>Desktop</button>
            <button type="button" aria-pressed={viewport==='mobile'} onClick={()=>setViewport('mobile')}>Mobile</button>
          </div>
        </div>
        <div className="rml-canvas-viewport" ref={viewportRef}>
          {!connected&&<p role="status" className="rml-canvas-loading">Loading preview…</p>}
          <iframe ref={frame} src="/admin/canvas" title="Editable page preview"
            style={{width:deviceWidth,height:bounds.height/scale,transform:`scale(${scale})`,left:Math.max(0,(bounds.width-deviceWidth*scale)/2)}}/>
        </div>
      </section>
      <aside className="rml-inspector rml-panel rml-stack" ref={inspector} aria-label="Page editor inspector">
        {activeArea&&<label>Editing section<select value={activeArea} onChange={(event)=>openSection(event.target.value)}>
          {options.map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select></label>}
        {layoutItem&&<label className="rml-inline"><input type="checkbox" checked={layoutItem.enabled} onChange={(event)=>{
          const enabled=event.target.checked;
          change({...site,layout:site.layout.map((item)=>item.id===home?{...item,enabled}:item)});
        }}/> Section visible</label>}
        {serviceLayout&&isServiceSlug(page)&&<label className="rml-inline"><input type="checkbox" checked={serviceLayout.enabled} onChange={event=>{
          const service=site.servicePages[page];
          change({...site,servicePages:{...site.servicePages,[page]:{...service,sectionOrder:service.sectionOrder.map(item=>item.id===serviceLayout.id?{...item,enabled:event.target.checked}:item)}}});
        }}/>Section visible</label>}
        {home&&home!=='footer'&&home!=='reviews'&&home!=='work'&&<>
          {(focused.length?focused:homeKeys).map(renderField)}
          {!!focused.length&&focused.length<homeKeys.length&&<details className="rml-group"><summary>More settings</summary>
            <div className="rml-stack">{homeKeys.filter((key)=>!focused.includes(key)).map(renderField)}</div>
          </details>}
        </>}
        {home==='work'&&<PreviousWorkEditor site={site} change={change} category={selectedHomeWork} canEditContent={canEdit} canEditSeo={false}/>}
        {workCategory&&activeArea?.startsWith('previous-work:')&&<PreviousWorkEditor site={site} change={change} category={workCategory} canEditContent={canEdit} canEditSeo={false}/>}
        {calculatorKind&&administrator&&activeArea?.startsWith('calculator:')&&areaId&&<CalculatorEditor site={site} change={change} kind={calculatorKind} section={areaId as CalculatorEditorSection} canEditContent canEditSeo/>}
        {administrator&&activeArea==='controls:home'&&<WebsiteControlsEditor site={site} change={change} group='Home'/>}
        {administrator&&activeArea==='controls:contact'&&<WebsiteControlsEditor site={site} change={change} group='Contact'/>}
        {home==='footer'&&<FooterEditor site={site} change={change}/>}
        {page==='home'&&home==='reviews'&&<ReviewsEditor site={site} change={change} selected={selection.keys}/>}
        {block&&<CustomSectionFields site={site} change={change} block={block}/>}
        {isServiceSlug(page)&&activeArea?.startsWith('service:')&&areaId&&<ServiceInspector site={site} change={change} slug={page} section={areaId as ServiceSection} selected={selection.keys}/>}
        {page==='about'&&activeArea?.startsWith('about:')&&areaId&&<AboutEditor site={site} change={change} section={areaId as AboutEditorSection} canEditContent={canEdit} canEditSeo={false}/>}
        {page==='blog'&&activeArea?.startsWith('blog:')&&areaId&&<BlogEditor site={site} change={change} section={areaId as BlogEditorSection}
          selected={selection.keys} disabled={disabled} canEditContent={canEdit} canEditSeo={false}/>}
        {activeArea?.startsWith(caseStudiesKey+':')&&areaId&&<CaseStudiesEditor site={site} change={change} section={areaId as CaseStudiesEditorSection}
          selected={selection.keys} canEditContent={canEdit} canEditSeo={false}/>}
        {activeArea?.startsWith('contact:')&&areaId&&<ContactEditor site={site} change={change} section={areaId as ContactEditorSection}/>}
        {activeArea==='appearance'&&<AppearanceEditor site={site} change={change}/>}
        {!activeArea&&<p className="rml-muted">You can preview and publish the saved draft.</p>}
        {canEdit&&(!calculatorKind||administrator)&&<button type="button" onClick={()=>openFields(activeArea?.startsWith('controls:')?'settings':activeArea==='service:examples'?'work':page==='home'&&home==='footer'?'footer':page==='home'&&home==='reviews'?'reviews':undefined)}>
          {activeArea?.startsWith('controls:')?'Page settings':calculatorKind?'All calculator settings':workCategory?'All project settings':activeArea==='service:examples'?'Manage related projects':page==='home'&&home==='footer'?'Manage footer settings':page==='home'&&home==='reviews'?'Manage client reviews':page==='home'?'Manage section order and custom sections':page==='about'?'Manage About page and SEO':page==='contact'?'Manage contact and booking settings':page==='blog'?'Manage Blog articles and SEO':page===caseStudiesKey?'Manage Case Studies and SEO':'Manage service sections and page settings'}
        </button>}
      </aside>
    </div>
  </div>;
}
