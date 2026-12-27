'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

export type Testimonial={
  name:string;
  quote:string;
  designation?:string;
  src:string;
  srcSet?:string;
  alt?:string;
  href?:string;
  fieldPath?:string;
};

export function AnimatedTestimonials({testimonials,label='Testimonials',autoplay=false,autoplaySeconds=2,className}:{
  testimonials:Testimonial[];
  label?:string;
  autoplay?:boolean;
  autoplaySeconds?:number;
  className?:string;
}) {
  const [selection,setSelection]=useState(0);
  const [paused,setPaused]=useState(false);

  // RML Work Sample Preview
  const [sample,setSample]=useState<Testimonial | null>(null);
  const sampleDialog=useRef<HTMLDialogElement>(null);
  const sampleTrigger=useRef<HTMLAnchorElement>(null);

  useEffect(()=>{
    if(sample && sampleDialog.current && !sampleDialog.current.open){
      sampleDialog.current.showModal();
    }
  },[sample]);
  const [hovered,setHovered]=useState(false);
  const [focused,setFocused]=useState(false);
  const [visible,setVisible]=useState(false);
  const [hidden,setHidden]=useState(false);
  const [announcement,setAnnouncement]=useState('');
  const root=useRef<HTMLDivElement>(null);
  const [reduceMotion,setReduceMotion]=useState(false);
  const [stepped,setStepped]=useState(false);
  useEffect(()=>{
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setReduceMotion(preference.matches);
    update();
    preference.addEventListener('change',update);
    return ()=>preference.removeEventListener('change',update);
  },[]);
  const count=testimonials.length;
  const active=selection<count?selection:0;
  const current=testimonials[active];
  const canAutoplay=autoplay&&count>1&&!reduceMotion;
  const autoplayDelay=Math.round(Math.min(20,Math.max(1,Number.isFinite(autoplaySeconds)?autoplaySeconds:2))*1000);

  useEffect(()=>{
    if(!canAutoplay)return;
    function updateVisibility(){setHidden(document.hidden);}
    updateVisibility();
    document.addEventListener('visibilitychange',updateVisibility);
    const observer=typeof IntersectionObserver==='undefined'?undefined:new IntersectionObserver(([entry])=>
      setVisible(entry.isIntersecting),{threshold:.15});
    if(root.current)observer?.observe(root.current);
    if(!observer)setVisible(true);
    return ()=>{
      document.removeEventListener('visibilitychange',updateVisibility);
      observer?.disconnect();
    };
  },[canAutoplay]);

  useEffect(()=>{
    if(!canAutoplay||paused||sample||hovered||focused||!visible||hidden)return;
    const timer=setTimeout(()=>{setStepped(true);setSelection((active+1)%count);},autoplayDelay);
    return ()=>clearTimeout(timer);
  },[active,autoplayDelay,canAutoplay,count,focused,hidden,hovered,paused,visible,sample]);

  function select(index:number){
    const next=(index+count)%count;
    if(next===active)return;
    setStepped(true);
    setSelection(next);
    setAnnouncement(`Project ${next+1} of ${count}: ${testimonials[next].name}`);
  }

  if(!current)return null;
  const fields=(key:string)=>current.fieldPath?current.fieldPath+'.'+key:undefined;
  return <div ref={root} className={cn('srv-work-carousel',className)} data-stepped={stepped||undefined}
    role={count>1?'region':undefined} aria-roledescription={count>1?'carousel':undefined} aria-label={count>1?label:undefined}
    onPointerEnter={(event)=>{if(event.pointerType!=='touch')setHovered(true);}} onPointerLeave={()=>setHovered(false)}
    onFocus={()=>setFocused(true)} onBlur={(event)=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}
    onKeyDown={(event)=>{
      if(count<2||(event.target as HTMLElement).closest('a,input,select,textarea'))return;
      if(event.key==='ArrowRight'){event.preventDefault();select(active+1);}
      if(event.key==='ArrowLeft'){event.preventDefault();select(active-1);}
    }}>
    <div className="srv-work-stack" data-single-project={count===1||undefined}>
      {testimonials.slice(0,3).map((_,depth)=>{
        const index=(active+depth)%count;
        const item=testimonials[index];
        return <div key={index} className="srv-work-photo" data-depth={depth} data-front={depth===0||undefined}
          aria-hidden={depth!==0||undefined}
          data-editor-fields={depth===0&&item.fieldPath?`${item.fieldPath}.image ${item.fieldPath}.alt`:undefined}>
          <img src={item.src} srcSet={item.srcSet} sizes={item.srcSet?'(max-width: 820px) 88vw, 520px':undefined}
            alt={depth===0?item.alt??item.name:''} loading="lazy" decoding="async" draggable={false}/>
        </div>;
      })}
    </div>
    <div className="srv-work-content">
      <article key={active} className="srv-work-project" data-service-example="" role={count>1?'group':undefined}
        aria-roledescription={count>1?'slide':undefined} aria-label={count>1?`Project ${active+1} of ${count}`:undefined}>
        <h3 data-editor-fields={fields('title')}>{current.name}</h3>
        {current.designation&&<p className="srv-work-designation">{current.designation}</p>}
        {(current.quote||current.fieldPath)&&<p className="srv-work-description" data-editor-fields={fields('body')}>
          {current.fieldPath||!current.quote||!stepped?current.quote:<>
            <span className="sr-only">{current.quote}</span>
            <span aria-hidden="true">{current.quote.split(/(\s+)/).map((word,index)=>
              !word.trim()?word:<span key={index} className="srv-work-word"
                style={{'--word-delay':`${Math.min(index*.009,.25)}s`} as CSSProperties}>{word}</span>)}</span>
          </>}
        </p>}
        {current.href&&<a href={current.href} className="srv-detail-action rml-page-button rml-page-button-soft"
          aria-label={'View work sample: '+current.name}
          data-editor-fields={fields('href')}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event)=>{
            const href=current.href || '';

            const isImage =
              /\.(png|jpe?g|webp|gif|avif|svg)(?:[?#]|$)/i.test(href) ||
              href.startsWith('/api/media/') ||
              href === current.src;

            if(!isImage || event.ctrlKey || event.metaKey || event.shiftKey)return;

            event.preventDefault();
            sampleTrigger.current=event.currentTarget;
            setSample(current);
          }}>
          View work sample <ArrowRight width={17} height={17} aria-hidden="true"/>
        </a>}
      </article>
      {count>1&&<div className="srv-work-controls">
        <button type="button" className="srv-work-arrow" aria-label="Previous project" onClick={()=>select(active-1)}><ArrowLeft size={20} aria-hidden="true"/></button>
        <button type="button" className="srv-work-arrow" aria-label="Next project" onClick={()=>select(active+1)}><ArrowRight size={20} aria-hidden="true"/></button>
        <div className="srv-work-dots" role="group" aria-label="Choose a project">
          {testimonials.map((item,index)=><button key={index} type="button" aria-label={`Show project ${index+1}: ${item.name}`}
            aria-pressed={active===index} onClick={()=>select(index)}/>)}
        </div>
        {canAutoplay&&<button type="button" className="srv-work-pause" onClick={()=>setPaused((value)=>!value)}>
          {paused?'Resume slideshow':'Pause slideshow'}
        </button>}
      </div>}
      <p className="sr-only" role="status">{announcement}</p>
    </div>


    <dialog
      ref={sampleDialog}
      className="srv-work-sample-dialog"
      aria-label="Work sample preview"
      onClose={(event)=>{
        event.stopPropagation();
        setSample(null);
        sampleTrigger.current?.focus({preventScroll:true});
      }}
      onCancel={(event)=>event.stopPropagation()}
      onKeyDown={(event)=>event.stopPropagation()}
      onClick={(event)=>{
        event.stopPropagation();
        if(event.target===event.currentTarget){
          sampleDialog.current?.close();
        }
      }}
    >
      {sample && (
        <div className="srv-work-sample-inner">

          <header className="srv-work-sample-header">

            <button
              type="button"
              className="srv-work-sample-back"
              onClick={()=>sampleDialog.current?.close()}
            >
              <ArrowLeft size={18}/>
              Back to work
            </button>

            <button
              type="button"
              className="srv-work-sample-close"
              aria-label="Close image"
              onClick={()=>sampleDialog.current?.close()}
            >
              ?
            </button>

          </header>

          <img
            src={sample.href || sample.src}
            alt={sample.alt || sample.name}
          />

        </div>
      )}
    </dialog>

  </div>;
}
