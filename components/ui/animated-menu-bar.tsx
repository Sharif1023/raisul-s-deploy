'use client';
import { defaultWebsiteControls, enabledCalculators, type CalculatorControls } from '../../lib/website-controls';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { BookOpen, Calculator, BriefcaseBusiness, ChevronRight, ClipboardList, House, Mail, UserRound } from 'lucide-react';
import { caseStudiesPath, isServiceSlug, serviceSlugs, type ServiceSlug } from '../../lib/public-routes';
import { MarketingCalculatorMenu } from '../../app/marketing-calculator-menu';

type MenuItem={label:string;ariaLabel?:string;href:string;icon:typeof House};

const items:MenuItem[]=[
  {label:'Home',href:'/',icon:House},
  {label:'Services',href:'/#services',icon:BriefcaseBusiness},
  {label:'About',href:'/about',icon:UserRound},
  {label:'Blog',href:'/blog',icon:BookOpen},
  {label:'Calculator',href:'/marketing-calculator',icon:Calculator},
  {label:'Contact',href:'/contact',icon:Mail},
];

function closeServices(menu:HTMLDetailsElement|null,restoreFocus=false) {
  if (!menu?.open) return;
  menu.open=false;
  if (restoreFocus) menu.querySelector('summary')?.focus({preventScroll:true});
}

export function AnimatedMenuBar({caseStudiesLabel,serviceLabels,mobileLabels={},calculatorSettings=defaultWebsiteControls().calculators}:{
  caseStudiesLabel:string;serviceLabels:Record<ServiceSlug,string>;calculatorSettings?:CalculatorControls;
  mobileLabels?:Partial<Record<'home'|'services'|'about'|'blog'|'contact',string>>;
}) {
  const path=usePathname()??'';
  const [hash,setHash]=useState('');
  const servicesMenu=useRef<HTMLDetailsElement>(null);

  useEffect(()=>{
    const sync=()=>{
      setHash(location.hash);
      closeServices(servicesMenu.current);
    };

    sync();

    const events=['hashchange','popstate','rml:section-navigation'];

    events.forEach(event=>window.addEventListener(event,sync));

    return ()=>events.forEach(event=>window.removeEventListener(event,sync));
  },[path]);

  useEffect(()=>{
    const outside=(event:Event)=>{
      const menu=servicesMenu.current;

      if(menu?.open && event.target instanceof Node && !menu.contains(event.target)) {
        closeServices(menu);
      }
    };

    const escape=(event:KeyboardEvent)=>{
      if(event.key==='Escape' && servicesMenu.current?.open){
        event.preventDefault();
        closeServices(servicesMenu.current,true);
      }
    };

    const mobile=window.matchMedia('(max-width:767px)');

    const resize=()=>{
      if(!mobile.matches) closeServices(servicesMenu.current);
    };

    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    document.addEventListener('keydown',escape);
    mobile.addEventListener('change',resize);

    return ()=>{
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
      document.removeEventListener('keydown',escape);
      mobile.removeEventListener('change',resize);
    };
  },[]);

  const labelKeys=['home','services','about','blog',undefined,'contact'] as const;
  const links=items.map((item,index)=>{
    const key=labelKeys[index];
    return key?{...item,label:mobileLabels[key]??item.label,ariaLabel:mobileLabels[key]===''?item.label:item.ariaLabel}:item;
  }).filter(item=>item.href!=='/marketing-calculator'||enabledCalculators(calculatorSettings).length>0);

  if(caseStudiesLabel.trim()) links.splice(3,0,{
    label:caseStudiesLabel,
    ariaLabel:caseStudiesLabel==='Work'?'Work, case studies':undefined,
    href:caseStudiesPath,
    icon:ClipboardList
  });

  const selected=path==='/' ? (hash==='#services'?1:0) : isServiceSlug(path.slice(1))?1 :
    links.findIndex(({href},index)=>index>1&&(path===href||path.startsWith(href+'/')));

  return <nav className="rml-mobile-nav" aria-label="Mobile navigation">
    {links.map(({label,ariaLabel,href,icon:Icon},index)=>href==='/marketing-calculator'?
  <MarketingCalculatorMenu key={href} settings={calculatorSettings} bottom/>:
  href==='/#services'?
      <details key={href} ref={servicesMenu} className="rml-mobile-services">

        <summary className="rml-mobile-service-trigger" data-active={selected===index?'':undefined}>
          <Icon size={20} strokeWidth={1.8} aria-hidden="true"/>
          <span>{label}</span>
          <i className="rml-mobile-service-chevron" aria-hidden="true"/>
        </summary>

        <ul className="rml-mobile-service-list" aria-label="Service pages">
          {serviceSlugs.map(slug=><li key={slug}>
            <a href={'/'+slug}
              aria-current={path==='/'+slug?'page':undefined}
              data-service-link=""
              onClick={()=>closeServices(servicesMenu.current,true)}>
              <span>{serviceLabels[slug]}</span>
              <ChevronRight size={16} aria-hidden="true"/>
            </a>
          </li>)}


        </ul>

      </details>:

      <a key={href} href={href}
        aria-label={ariaLabel}
        aria-current={selected===index?'page':undefined}
        onClick={(event)=>{
          if(event.button===0&&!event.shiftKey&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&path==='/'&&index===0) setHash('');
        }}>
        <Icon size={20} strokeWidth={1.8} aria-hidden="true"/>
        <span>{label}</span>
      </a>)}
  </nav>;
}
