'use client';

import { useId, useRef, useState } from 'react';
import { Play, X } from 'lucide-react';

export function HomeIntroVideo({source,embed,label,className,editorFields}:{source:string;embed?:string;label:string;className:string;editorFields?:string}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const id=useId();
  const [open,setOpen]=useState(false);
  const [failed,setFailed]=useState(false);

  function show() {
    if (!dialog.current || dialog.current.open) return;
    setFailed(false);
    dialog.current.showModal();
    setOpen(true);
  }

  return <>
    <button ref={trigger} type="button" className={className+' rml-hero-video-trigger'} data-editor-fields={editorFields}
      aria-haspopup={editorFields?undefined:'dialog'} aria-controls={editorFields?undefined:id} onClick={show}>
      <Play size={16} aria-hidden="true"/><span>{label}</span>
    </button>
    {!editorFields&&<dialog id={id} ref={dialog} className="rml-gallery-dialog rml-home-video-dialog" aria-labelledby={id+'-title'}
      onClose={()=>{setOpen(false);trigger.current?.focus({preventScroll:true});}}
      onClick={(event)=>{if(event.target===event.currentTarget)dialog.current?.close();}}>
      <div className="rml-home-video-content">
        <header className="rml-gallery-dialog-header"><h2 id={id+'-title'}>Introduction video</h2>
          <button type="button" aria-label="Close video" onClick={()=>dialog.current?.close()}><X size={22} aria-hidden="true"/></button>
        </header>
        {open&&!source&&<p className="rml-home-video-note">The introduction video is currently unavailable.</p>}
        {open&&source&&(embed
          ? <iframe className="rml-gallery-player" src={embed+(embed.includes('?')?'&':'?')+'autoplay=1'}
              title="Introduction video" referrerPolicy="strict-origin-when-cross-origin"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen/>
          : failed
            ? <p className="rml-home-video-note" role="status">Playback is unavailable. <a href={source} target="_blank" rel="noopener noreferrer">Open video</a></p>
            : <video className="rml-gallery-player" src={source} aria-label="Introduction video" controls autoPlay playsInline onError={()=>setFailed(true)}/>)}
        {open&&embed&&<p className="rml-home-video-note"><a href={source} target="_blank" rel="noopener noreferrer">Open video in a new tab</a></p>}
      </div>
    </dialog>}
  </>;
}
