'use client';
import { useState } from 'react';
import type { Site } from '../../lib/site';
import type { WebsiteControls,CalculatorControls,CalculatorPageControls } from '../../lib/website-controls';
import { currencies } from '../../lib/marketing-currencies';
import type { CalculatorKind } from '../../lib/marketing-calculator';

type Props={site:Site;change:(site:Site)=>void};
function TextField({label,value,onChange,multiline=false,placeholder,max=180}:{label:string;value:string;onChange:(v:string)=>void;multiline?:boolean;placeholder?:string;max?:number}){
 return <label>{label}{multiline?<textarea rows={4} maxLength={max} value={value} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/>:<input maxLength={max} value={value} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/>}</label>;
}
function Flag({label,value,onChange}:{label:string;value:boolean;onChange:(v:boolean)=>void}){return <label className="rml-inline"><input type="checkbox" checked={value} onChange={e=>onChange(e.target.checked)}/>{label}</label>;}
function NumberField({label,value,onChange,min,max,step=1}:{label:string;value:number;onChange:(v:number)=>void;min:number;max:number;step?:number}){return <label>{label}<input type="number" min={min} max={max} step={step} value={value} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isFinite(n))onChange(Math.min(max,Math.max(min,step===1?Math.round(n):Math.round(n*100)/100)));}}/></label>;}
function ColorField({label,value,onChange}:{label:string;value:string;onChange:(v:string)=>void}){return <label>{label}<input type="color" value={value} onChange={e=>onChange(e.target.value)}/><small>{value}</small></label>;}
const groups=['Home','Global design','Contact','Motion','Marketing calculator'] as const;
export function WebsiteControlsEditor({site,change}:Props){
 const [tab,setTab]=useState<typeof groups[number]>('Home');
 const [kind,setKind]=useState<CalculatorKind>('roas');
 const settings=site.websiteControls;
 const update=(patch:Partial<WebsiteControls>)=>change({...site,websiteControls:{...settings,...patch}});
 const calc=settings.calculators;
 const updateCalc=(patch:Partial<CalculatorControls>)=>update({calculators:{...calc,...patch}});
 const page=calc[kind];
 const updatePage=(patch:Partial<CalculatorPageControls>)=>updateCalc({[kind]:{...page,...patch}});
 const about=site.aboutPage;

        const content=page.guide;

        const tocOrder:(string|null)[]=
            content.sections.map(item=>item.id);

        tocOrder.splice(
            Math.min(
                content.faqPosition??tocOrder.length,
                tocOrder.length
            ),
            0,
            null
        );

        function moveToc(index:number,direction:number){

            const target=index+direction;

            if(target<0||target>=tocOrder.length)return;

            const next=[...tocOrder];

            [next[index],next[target]]=[
                next[target],next[index]
            ];

            updatePage({
                guide:{
                    ...content,
                    faqPosition:next.indexOf(null),
                    sections:next
                        .filter((id):id is string=>id!==null)
                        .map(id=>content.sections.find(
                            item=>item.id===id
                        )!)
                }
            });
        }

        function moveFaq(index:number,direction:number){

            const target=index+direction;

            if(target<0||target>=content.faqs.length)return;

            const faqs=[...content.faqs];

            [faqs[index],faqs[target]]=[
                faqs[target],faqs[index]
            ];

            updatePage({
                guide:{...content,faqs}
            });
        }
 const f=(key:'homeAiVisible'|'homeGrowthVisible'|'fixedConsultationVisible'|'bounceEnabled'|'pillButtons'|'carouselAuto',label:string)=><Flag key={key} label={label} value={settings[key]} onChange={v=>update({[key]:v})}/>;
 const color=(key:'green'|'greenText'|'advantageBackground'|'advantageText'|'advantageBody'|'heroHeadingDark'|'heroDescriptionDark'|'contactCardColor',label:string)=><ColorField key={key} label={label} value={settings[key]} onChange={v=>update({[key]:v})}/>;
 const num=(key:'ctaRadius'|'contactWidth'|'contactHeight'|'contactInputHeight'|'contactCardPercent'|'contactRadius'|'reviewSeconds'|'carouselSeconds'|'bounceDistance'|'bounceDuration',label:string,min:number,max:number)=><NumberField key={key} label={label} value={settings[key]} min={min} max={max} onChange={v=>update({[key]:v})}/>;
 return <div className="rml-stack">
  <section className="rml-panel rml-stack"><h2>Website controls</h2><p className="rml-muted">Manage the current website refinements. Save draft, preview and publish using the existing toolbar. Removed sections and controls are not available here. Existing page editors still manage content, media, SEO and bookings.</p>
   <div className="rml-tabs" aria-label="Website controls">{groups.map(group=><button key={group} type="button" aria-pressed={tab===group} onClick={()=>setTab(group)}>{group}</button>)}</div>
  </section>
  {tab==='Home'&&<>
   <section className="rml-panel rml-stack"><h2>Hero AI links</h2>{f('homeAiVisible','Show AI links on the Home hero (desktop only)')}<TextField label="Home AI heading" value={settings.homeAiTitle} onChange={v=>update({homeAiTitle:v})}/><p className="rml-muted">Provider labels, icons, links and prompts remain under About - Ask AI links. The Home prompt button is retired.</p></section>
   <section className="rml-panel rml-stack"><h2>Home growth CTA</h2>{f('homeGrowthVisible','Show growth CTA before the footer')}
   <TextField label="Home heading (blank = About CTA heading)" value={settings.homeGrowthTitle} placeholder={about.ctaTitle} onChange={v=>update({homeGrowthTitle:v})}/>
   <TextField label="Home description (blank = About CTA description)" multiline max={2500} value={settings.homeGrowthBody} placeholder={about.ctaBody} onChange={v=>update({homeGrowthBody:v})}/>
   <TextField label="Home button label (blank = About CTA label)" max={120} value={settings.homeGrowthLabel} placeholder={about.ctaLabel} onChange={v=>update({homeGrowthLabel:v})}/>
   <TextField label="Home button destination (blank = About CTA link)" max={1800} value={settings.homeGrowthHref} placeholder={about.ctaHref} onChange={v=>update({homeGrowthHref:v})}/>
   </section>
   <section className="rml-panel rml-stack"><h2>Home layout and images</h2><p>Use Pages & content - Home - Section order to reorder the retained sections. Hero image, separate Advantage image, statistics and service/work text remain editable in Home content fields. The old sections have been retired.</p><a className="rml-button" href="/preview" target="_blank" rel="noreferrer">Preview saved Home draft</a></section>
  </>}
  {tab==='Global design'&&<>
   <section className="rml-panel rml-stack"><h2>Shared green CTA and Contact colour</h2><div className="rml-grid">{color('green','Green background')}{color('greenText','Text on green')}{num('ctaRadius','CTA corner radius (px)',12,40)}</div>{f('pillButtons','Use pill-shaped Home / CTA buttons')}<p className="rml-muted">Page-specific CTA text and destination stay in their existing page editors. CTA visibility follows each page's existing section settings. Home and calculator CTA visibility have separate controls.</p></section>
   <section className="rml-panel rml-stack"><h2>Advantage and Hero colours</h2><div className="rml-grid">{color('advantageBackground','Advantage card background')}{color('advantageText','Advantage title and numbers')}{color('advantageBody','Advantage descriptions')}{color('heroHeadingDark','Hero highlighted heading in Night mode')}{color('heroDescriptionDark','Hero description in Night mode')}</div><p className="rml-muted">The original Hero background remains unchanged; the removed grid and experimental blue glows are not restored.</p></section>
   <section className="rml-panel rml-stack"><h2>Fixed consultation button</h2>{f('fixedConsultationVisible','Show fixed consultation button on public pages')}
    <TextField label="Button text" value={settings.fixedConsultationLabel} onChange={v=>update({fixedConsultationLabel:v})}/>
    {f('bounceEnabled','Bounce on pointer hover')}
    <div className="rml-grid">{num('bounceDistance','Bounce distance (px)',1,16)}{num('bounceDuration','Bounce duration (ms)',200,1400)}</div>
    <p className="rml-muted">Always excluded from the Contact/booking page and administration. Destination stays /contact.</p>
   </section>
  </>}
  {tab==='Contact'&&<section className="rml-panel rml-stack"><h2>Contact split layout</h2><div className="rml-grid">{num('contactWidth','Desktop section maximum width (px)',1000,1800)}{num('contactHeight','Desktop booking box maximum height (px)',600,1000)}{num('contactCardPercent','Right booking card share (%)',50,68)}{num('contactInputHeight','Input height (px)',44,70)}{num('contactRadius','Green section radius (px)',16,48)}{color('contactCardColor','Booking card background')}</div><h3>Booking step and button labels</h3><div className="rml-grid">{(['details','time','confirmed','next','review','back','skip','backTimes'] as const).map(key=><TextField key={key} label={key} value={settings.bookingCopy[key]} onChange={v=>update({bookingCopy:{...settings.bookingCopy,[key]:v}})}/>)}</div><p className="rml-muted">The approved Details - Pick a time - Review/Confirmed flow remains intact. All fields, required settings, questions, WhatsApp information and available times are in Pages & content - Contact. The removed public email button is not an option. Email delivery settings are retained.</p><a className="rml-button" href="/preview?page=contact" target="_blank" rel="noreferrer">Preview saved Contact draft</a></section>}
  {tab==='Motion'&&<section className="rml-panel rml-stack"><h2>Carousel and reviews</h2>{f('carouselAuto','Automatically advance the featured project carousel')}
   <div className="rml-grid">{num('carouselSeconds','Project change interval (seconds)',1,20)}{num('reviewSeconds','Review scrolling seconds per tile (lower is faster)',3,30)}</div><p className="rml-muted">Click-to-center, continuous review scrolling, no review hover-pause and no visitor Pause Motion button remain as approved. Reduced-motion accessibility is preserved.</p></section>}
  {tab==='Marketing calculator'&&<>
   <section className="rml-panel rml-stack"><h2>Calculator navigation and reports</h2>
    <div className="rml-grid">
     <TextField label="Desktop navigation label" value={calc.menuLabel} onChange={v=>updateCalc({menuLabel:v})}/>
     <TextField label="Mobile navigation label" value={calc.mobileLabel} onChange={v=>updateCalc({mobileLabel:v})}/>
     <label>Default currency<select value={calc.defaultCurrency} onChange={e=>updateCalc({defaultCurrency:e.target.value})}>{[...currencies].sort((a,b)=>a.code.localeCompare(b.code)).map(c=><option key={c.code} value={c.code}>{c.code} - {c.name}</option>)}</select></label>
     <NumberField label="Compact currency dropdown width (px)" value={calc.currencyWidth} min={130} max={320} onChange={v=>updateCalc({currencyWidth:v})}/>
     <TextField label="Report brand" value={calc.reportBrand} onChange={v=>updateCalc({reportBrand:v})}/>
    </div>
    <Flag label="Enable Copy Results" value={calc.copyEnabled} onChange={v=>updateCalc({copyEnabled:v})}/><TextField label="Copy Results button label" value={calc.copyLabel} onChange={v=>updateCalc({copyLabel:v})}/>
    <Flag label="Enable Copy as Image" value={calc.imageEnabled} onChange={v=>updateCalc({imageEnabled:v})}/><TextField label="Copy as Image button label" value={calc.imageLabel} onChange={v=>updateCalc({imageLabel:v})}/>
    <h3>Try Example amounts</h3><div className="rml-grid">{(['revenue','spend','investment','product','other'] as const).map(key=><NumberField key={key} label={key} value={calc.example[key]} min={0} max={1e12} step={.01} onChange={v=>updateCalc({example:{...calc.example,[key]:v}})}/>)}</div>
    <p className="rml-muted">All currencies remain searchable by country, name, code and symbol. The display stays code-only. Currency selection does not perform exchange-rate conversion. Formulas and the actual arithmetic cannot be edited.</p>
   </section>
   <section className="rml-panel rml-stack"><h2>Calculator page settings</h2><div className="rml-tabs">{(['roas','roi'] as const).map(k=><button key={k} type="button" aria-pressed={kind===k} onClick={()=>setKind(k)}>{k.toUpperCase()}</button>)}</div>
    <Flag label="Enable this calculator page and navigation entry" value={page.enabled} onChange={v=>updatePage({enabled:v})}/>
    <TextField label="Navigation label" value={page.navLabel} onChange={v=>updatePage({navLabel:v})}/>
    <TextField label="Page heading" value={page.title} onChange={v=>updatePage({title:v})}/>
    <TextField label="Selector subtitle" value={page.full} onChange={v=>updatePage({full:v})}/>
    <TextField label="SEO description (not visible on the hero)" value={page.seoDescription} multiline max={320} onChange={v=>updatePage({seoDescription:v})}/>
    <Flag label="Allow search indexing" value={page.index} onChange={v=>updatePage({index:v})}/>
    <Flag label="Show bottom CTA" value={page.ctaVisible} onChange={v=>updatePage({ctaVisible:v})}/>
    <TextField
            label="CTA button text"
            value={page.ctaLabel}
            onChange={v=>updatePage({ctaLabel:v})}
        />

        <TextField label="CTA heading" value={page.ctaTitle} onChange={v=>updatePage({ctaTitle:v})}/>
    <TextField label="CTA description" value={page.ctaBody} multiline max={2500} onChange={v=>updatePage({ctaBody:v})}/>
    <Flag label="Show accordion guide and FAQs" value={page.guideVisible} onChange={v=>updatePage({guideVisible:v})}/>
    <TextField label="Table of Contents heading" value={page.guideHeading} onChange={v=>updatePage({guideHeading:v})}/>
    <a className="rml-button" href={'/preview?page=calculator&kind='+kind} target="_blank" rel="noreferrer">Preview saved {kind.toUpperCase()} draft</a>
   </section>
   <section className="rml-panel rml-stack"><h2>Guide content</h2>

        <h3>Table of Contents order</h3>

        <ol className="rml-stack">

            {tocOrder.map((id,index)=>

                <li
                    key={id===null?'faq-group':'guide-'+id}
                    className="rml-head"
                >

                    <span>
                        {index+1}. {
                            id===null
                            ? 'FAQs'
                            : content.sections.find(
                                item=>item.id===id
                            )?.title
                        }
                    </span>

                    <div className="rml-actions">

                        <button
                            type="button"
                            disabled={index===0}
                            onClick={()=>moveToc(index,-1)}
                        >
                            Move up
                        </button>

                        <button
                            type="button"
                            disabled={index===tocOrder.length-1}
                            onClick={()=>moveToc(index,1)}
                        >
                            Move down
                        </button>

                    </div>

                </li>
            )}

        </ol>
        {page.guide.sections.map((item,index)=>{
     const patch=(value:Partial<typeof item>)=>updatePage({guide:{...page.guide,sections:page.guide.sections.map((row,i)=>i===index?{...row,...value}:row)}});
     return <details className="rml-group" key={item.id}><summary>{item.title}</summary><div className="rml-stack">
      <TextField label="Question / section title" value={item.title} onChange={v=>patch({title:v})}/>
      <TextField label="Answer (one paragraph per line)" value={item.paragraphs.join('\n')} multiline max={12000} onChange={v=>patch({paragraphs:v.split('\n')})}/>
      {item.formula!==undefined&&<p className="rml-muted">Calculation formula: {item.formula}</p>}
      {item.example!==undefined&&<TextField label="Worked example text" value={item.example} max={2500} multiline onChange={v=>patch({example:v})}/>}
      {item.points!==undefined&&<TextField label="List items (one per line)" value={item.points.join('\n')} max={12000} multiline onChange={v=>patch({points:v.split('\n')})}/>}
     </div></details>;
   })}</section>
   <section className="rml-panel rml-stack"><h2>Frequently asked questions</h2>{page.guide.faqs.map((item,index)=>{
    const patch=(value:Partial<typeof item>)=>updatePage({guide:{...page.guide,faqs:page.guide.faqs.map((row,i)=>i===index?{...row,...value}:row)}});
    return <div className="rml-field rml-stack" key={index}>

        <div className="rml-head">

            <strong>FAQ {index+1}</strong>

            <div className="rml-actions">

                <button
                    type="button"
                    disabled={index===0}
                    onClick={()=>moveFaq(index,-1)}
                >
                    Move up
                </button>

                <button
                    type="button"
                    disabled={index===content.faqs.length-1}
                    onClick={()=>moveFaq(index,1)}
                >
                    Move down
                </button>

            </div>

        </div>
        <TextField label="Question" value={item.question} max={240} onChange={v=>patch({question:v})}/><TextField label="Answer" value={item.answer} max={2500} multiline onChange={v=>patch({answer:v})}/><button className="rml-danger" type="button" onClick={()=>updatePage({guide:{...page.guide,faqs:page.guide.faqs.filter((_,i)=>i!==index)}})}>Remove FAQ</button></div>;
   })}<button type="button" disabled={page.guide.faqs.length>=20} onClick={()=>updatePage({guide:{...page.guide,faqs:[...page.guide.faqs,{question:'New question',answer:''}]}})}>Add FAQ</button></section>
  </>}
 </div>;
}
