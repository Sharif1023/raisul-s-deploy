'use client';

import { useRef, useState } from 'react';

type Link={id:string;label:string;icon:string;href:string};

export function AiLinkPanel({title,prompt,links,editing,editorFields,showPrompt=true}:{title:string;prompt:string;links:Link[];editing:boolean;editorFields?:string;showPrompt?:boolean}) {
  const [status,setStatus]=useState('');
  const details=useRef<HTMLDetailsElement>(null);
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus('Prompt copied.');
    } catch {
      if(details.current)details.current.open=true;
      setStatus('Select the prompt below to copy it.');
    }
  }
  return <div className="rml-about-ai" data-editor-fields={editorFields}>
    <h3>{title}</h3>
    <ul>
      {links.map(({id,label,icon,href})=>(
        <li key={id}><a href={editing?undefined:href} target="_blank" rel="noopener noreferrer">
          {icon&&<img src={icon} alt="" width="23" height="23" loading="lazy" referrerPolicy="no-referrer"/>}
          <span>{label}</span>
        </a></li>
      ))}
    </ul>
    {!editing&&showPrompt&&<>
      <details ref={details}><summary>View prompt</summary><textarea aria-label="AI prompt" value={prompt} readOnly rows={4} onFocus={(event)=>event.target.select()}/>
        <button type="button" onClick={()=>void copyPrompt()}>Copy prompt</button>
      </details>
      <span className="rml-about-ai-status" role="status">{status}</span>
    </>}
  </div>;
}
