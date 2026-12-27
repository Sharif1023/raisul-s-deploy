'use client';
import { useState } from 'react';
import type { Site } from '../../lib/site';
import type { WebsiteControls } from '../../lib/website-controls';
import { CalculatorEditor } from './calculator-editor';
import type { CalculatorKind } from '../../lib/marketing-calculator';

type Props={site:Site;change:(site:Site)=>void};
function TextField({label,value,onChange,multiline=false,placeholder,max=180}:{label:string;value:string;onChange:(v:string)=>void;multiline?:boolean;placeholder?:string;max?:number}){
 return <label>{label}{multiline?<textarea rows={4} maxLength={max} value={value} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/>:<input maxLength={max} value={value} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/>}</label>;
}
function Flag({label,value,onChange}:{label:string;value:boolean;onChange:(v:boolean)=>void}){return <label className="rml-inline"><input type="checkbox" checked={value} onChange={e=>onChange(e.target.checked)}/>{label}</label>;}
function NumberField({label,value,onChange,min,max,step=1}:{label:string;value:number;onChange:(v:number)=>void;min:number;max:number;step?:number}){return <label>{label}<input type="number" min={min} max={max} step={step} value={value} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isFinite(n))onChange(Math.min(max,Math.max(min,step===1?Math.round(n):Math.round(n*100)/100)));}}/></label>;}
function ColorField({label,value,onChange}:{label:string;value:string;onChange:(v:string)=>void}){return <label>{label}<input type="color" value={value} onChange={e=>onChange(e.target.value)}/><small>{value}</small></label>;}
const groups=['Home','Global design','Contact','Motion','Marketing calculator'] as const;
export type WebsiteControlsGroup = typeof groups[number];
export function WebsiteControlsEditor({site,change,group,initialTab='Home'}:Props & {group?:WebsiteControlsGroup;initialTab?:WebsiteControlsGroup}){
 const [selectedTab,setTab]=useState<WebsiteControlsGroup>(initialTab);
 const tab=group??selectedTab;
 const [kind,setKind]=useState<CalculatorKind>('roas');
 const settings=site.websiteControls;
 const update=(patch:Partial<WebsiteControls>)=>change({...site,websiteControls:{...settings,...patch}});
 const about=site.aboutPage;
 const f=(key:'homeAiVisible'|'homeGrowthVisible'|'fixedConsultationVisible'|'bounceEnabled'|'pillButtons'|'carouselAuto',label:string)=><Flag key={key} label={label} value={settings[key]} onChange={v=>update({[key]:v})}/>;
 const color=(key:'green'|'greenText'|'advantageBackground'|'advantageText'|'advantageBody'|'heroHeadingDark'|'heroDescriptionDark'|'contactCardColor',label:string)=><ColorField key={key} label={label} value={settings[key]} onChange={v=>update({[key]:v})}/>;
 const num=(key:'ctaRadius'|'contactWidth'|'contactHeight'|'contactInputHeight'|'contactCardPercent'|'contactRadius'|'reviewSeconds'|'carouselSeconds'|'bounceDistance'|'bounceDuration',label:string,min:number,max:number)=><NumberField key={key} label={label} value={settings[key]} min={min} max={max} onChange={v=>update({[key]:v})}/>;
 return <div className="rml-stack">
  {!group&&<section className="rml-panel rml-stack"><h2>Website controls</h2>
   <div className="rml-tabs" aria-label="Website controls">{groups.map(group=><button key={group} type="button" aria-pressed={tab===group} onClick={()=>setTab(group)}>{group}</button>)}</div>
  </section>}
  {tab==='Home'&&<>
   <section className="rml-panel rml-stack"><h2>Hero AI links</h2>{f('homeAiVisible','Show AI links on the Home hero (desktop only)')}<TextField label="Home AI heading" value={settings.homeAiTitle} onChange={v=>update({homeAiTitle:v})}/></section>
   <section className="rml-panel rml-stack"><h2>Home growth CTA</h2>{f('homeGrowthVisible','Show growth CTA before the footer')}
   <TextField label="Home heading (blank = About CTA heading)" value={settings.homeGrowthTitle} placeholder={about.ctaTitle} onChange={v=>update({homeGrowthTitle:v})}/>
   <TextField label="Home description (blank = About CTA description)" multiline max={2500} value={settings.homeGrowthBody} placeholder={about.ctaBody} onChange={v=>update({homeGrowthBody:v})}/>
   <TextField label="Home button label (blank = About CTA label)" max={120} value={settings.homeGrowthLabel} placeholder={about.ctaLabel} onChange={v=>update({homeGrowthLabel:v})}/>
   <TextField label="Home button destination (blank = About CTA link)" max={1800} value={settings.homeGrowthHref} placeholder={about.ctaHref} onChange={v=>update({homeGrowthHref:v})}/>
   </section>
  </>}
  {tab==='Global design'&&<>
   <section className="rml-panel rml-stack"><h2>Shared green CTA and Contact colour</h2><div className="rml-grid">{color('green','Green background')}{color('greenText','Text on green')}{num('ctaRadius','CTA corner radius (px)',12,40)}</div>{f('pillButtons','Use pill-shaped Home / CTA buttons')}</section>
   <section className="rml-panel rml-stack"><h2>Advantage and Hero colours</h2><div className="rml-grid">{color('advantageBackground','Advantage card background')}{color('advantageText','Advantage title and numbers')}{color('advantageBody','Advantage descriptions')}{color('heroHeadingDark','Hero highlighted heading in Night mode')}{color('heroDescriptionDark','Hero description in Night mode')}</div></section>
   <section className="rml-panel rml-stack"><h2>Fixed consultation button</h2>{f('fixedConsultationVisible','Show fixed consultation button on public pages')}
    <TextField label="Button text" value={settings.fixedConsultationLabel} onChange={v=>update({fixedConsultationLabel:v})}/>
    {f('bounceEnabled','Bounce on pointer hover')}
    <div className="rml-grid">{num('bounceDistance','Bounce distance (px)',1,16)}{num('bounceDuration','Bounce duration (ms)',200,1400)}</div>
    <p className="rml-muted">Always excluded from the Contact/booking page and administration. Destination stays /contact.</p>
   </section>
  </>}
  {tab==='Contact'&&<section className="rml-panel rml-stack"><h2>Contact split layout</h2><div className="rml-grid">{num('contactWidth','Desktop section maximum width (px)',1000,1800)}{num('contactHeight','Desktop booking box maximum height (px)',600,1000)}{num('contactCardPercent','Right booking card share (%)',50,68)}{num('contactInputHeight','Input height (px)',44,70)}{num('contactRadius','Green section radius (px)',16,48)}{color('contactCardColor','Booking card background')}</div><h3>Booking step and button labels</h3><div className="rml-grid">{(['details','time','confirmed','next','review','back','skip','backTimes'] as const).map(key=><TextField key={key} label={key} value={settings.bookingCopy[key]} onChange={v=>update({bookingCopy:{...settings.bookingCopy,[key]:v}})}/>)}</div><a className="rml-button" href="/preview?page=contact" target="_blank" rel="noreferrer">Preview saved Contact draft</a></section>}
  {tab==='Motion'&&<section className="rml-panel rml-stack"><h2>Carousel and reviews</h2>{f('carouselAuto','Automatically advance the featured project carousel')}
   <div className="rml-grid">{num('carouselSeconds','Project change interval (seconds)',1,20)}{num('reviewSeconds','Review scrolling seconds per tile (lower is faster)',1,30)}</div></section>}
  {tab==='Marketing calculator'&&<>
   <div className="rml-tabs" aria-label="Calculator page">{(['roas','roi'] as const).map(value=><button key={value} type="button" aria-pressed={kind===value} onClick={()=>setKind(value)}>{value.toUpperCase()}</button>)}</div>
   <CalculatorEditor key={kind} site={site} change={change} kind={kind}/>
  </>}
 </div>;
}
