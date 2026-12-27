'use client';
import { useState } from 'react';
import { caseStudiesKey } from '../../lib/case-studies';
import { can } from '../../lib/permissions';
import { isServiceSlug } from '../../lib/service-model';
import type { Site, User } from '../../lib/site';
import { ContactEditor } from './contact-editor';
import { WebsiteEditor, type HomeEditorTab } from './editor';

import { EnquiryEmailEditor } from './enquiry-email';
import { ServiceEditor } from './services';
import { VisualEditor } from './visual-editor';
import { AboutEditor } from './about-editor';
import { BlogEditor } from './blog-editor';
import { CaseStudiesEditor } from './case-studies-editor';
import { ReviewsEditor } from './reviews-editor';
import { PreviousWorkEditor } from './previous-work-editor';
import { CalculatorEditor } from './calculator-editor';
import { WebsiteControlsEditor } from './website-controls-editor';
import { allowedModes, calculatorKindForPage, contentPageLabel, contentSelection, modeLabels, pages, workCategoryForPage, type ContentPage, type ContentSelection } from './content-selection';
export { contentSelection };
export type { ContentPage, ContentSelection };

export function ContentWorkspace({site,change,user,disabled,selection,onSelect,openEmailSettings}:{
  site:Site;change:(site:Site)=>void;user:User;disabled:boolean;
  selection:ContentSelection;onSelect:(selection:ContentSelection)=>void;openEmailSettings?:()=>void;
}) {
  const {page,mode}=contentSelection(user,selection.page,selection.mode);
  const [workPage,setWorkPage]=useState<ContentPage>();
  const [homeTab,setHomeTab]=useState<HomeEditorTab>('fields');
  const modes=allowedModes(user,page);
  const canEditContent=can(user,'content');
  const canEditSeo=can(user,'seo');
  const calculatorKind=calculatorKindForPage(page);
  const workCategory=workCategoryForPage(page);
  function editReviews() {
    onSelect({page:'home',mode:'reviews'});
  }
  return <div className="rml-stack">
    <section className="rml-panel rml-content-toolbar">
      <nav className="rml-page-navigation" aria-label="Website pages">
        {pages.filter(option=>allowedModes(user,option).length).map(option=><button key={option} type="button"
          disabled={disabled} aria-current={page===option?'page':undefined} onClick={()=>{
            setWorkPage(undefined);setHomeTab('fields');onSelect(contentSelection(user,option,mode));
          }}>{contentPageLabel(option)}</button>)}
      </nav>
      <div className="rml-content-page-heading">
      <div className="rml-tabs rml-content-modes" aria-label="Editing mode">
        {modes.map((option)=><button type="button" aria-pressed={option===mode} key={option} disabled={disabled}
          onClick={()=>{setWorkPage(undefined);onSelect({page,mode:option});}}>{modeLabels[option]}</button>)}
      </div>
      </div>
    </section>
    {mode==='email'&&<EnquiryEmailEditor openEmailSettings={openEmailSettings}/>}
    {mode==='visual'&&<VisualEditor site={site} change={change} user={user} disabled={disabled} page={page} openFields={(section)=>{
      if(page==='home'&&section==='reviews'){editReviews();return;}
      if(section==='settings'&&user.role==='admin'){onSelect({page,mode:'settings'});return;}
      setWorkPage(section==='work'?page:undefined);
      setHomeTab(section==='footer'?'footer':'fields');
      onSelect(contentSelection(user,page,'fields'));
    }}/>}
    {mode==='reviews'&&page==='home'&&canEditContent&&<ReviewsEditor site={site} change={change}/>}
    {mode==='settings'&&user.role==='admin'&&(page==='home'||page==='contact')&&
      <WebsiteControlsEditor key={page} site={site} change={change} group={page==='home'?'Home':'Contact'}/>}
    {mode==='fields'&&page==='home'&&canEditContent&&<WebsiteEditor site={site} change={change} activeTab={homeTab} onTabChange={setHomeTab}/>}
    {mode==='fields'&&page==='contact'&&canEditContent&&<ContactEditor site={site} change={change}/>}
    {mode==='fields'&&page==='about'&&<AboutEditor site={site} change={change} canEditContent={canEditContent} canEditSeo={canEditSeo}/>}
    {mode==='fields'&&page==='blog'&&<BlogEditor site={site} change={change} disabled={disabled} canEditContent={canEditContent} canEditSeo={canEditSeo}/>}
    {mode==='fields'&&page===caseStudiesKey&&<CaseStudiesEditor site={site} change={change} canEditContent={canEditContent} canEditSeo={canEditSeo}/>}
    {mode==='fields'&&isServiceSlug(page)&&<ServiceEditor key={page} site={site} change={change} slug={page}
      initialTab={workPage===page?'work':'hero'} canEditContent={canEditContent} canEditSeo={canEditSeo}/>}
    {mode==='fields'&&workCategory&&<PreviousWorkEditor key={page} site={site} change={change} category={workCategory} canEditContent={canEditContent} canEditSeo={canEditSeo}/>}
    {mode==='fields'&&calculatorKind&&user.role==='admin'&&<CalculatorEditor key={page} site={site} change={change} kind={calculatorKind} canEditContent canEditSeo/>}
  </div>;
}
