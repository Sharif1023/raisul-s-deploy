'use client';
import {useEffect,useState} from 'react';
import {api} from './api';

type Metric={lcpMs:number|null;inpMs:number|null;cls:number|null};
type Report={strategy:'mobile'|'desktop';url:string;performanceScore:number|null;lab:Metric;field:Metric|null;
  fieldScope:'url'|'origin'|'unavailable';opportunities:string[];measuredAt:string};
type Response={url:string;mobile:Report|null;desktop:Report|null;warnings?:string[]};
const show=(value:number|null,unit='')=>value===null?'Not available':(unit==='ms'?(value/1000).toFixed(2)+' s':value.toFixed(3))+'';
const field=(value:number|null,unit='')=>value===null?'Not available':unit==='ms'?Math.round(value)+' ms':value.toFixed(3);
function ReportPanel({report}:{report:Report}){
  const results=report.field;
  return <div className="rml-blog-speed-panel rml-stack"><h4>{report.strategy==='mobile'?'Mobile':'Desktop'}: {report.performanceScore===null?'—':report.performanceScore+'/100'} Lighthouse score</h4>
    <div className="rml-blog-speed-metrics">
      <span>Lab LCP: <strong>{show(report.lab.lcpMs,'ms')}</strong></span>
      <span>Lab CLS: <strong>{show(report.lab.cls)}</strong></span>
      <span>Field LCP: <strong>{field(results?.lcpMs??null,'ms')}</strong></span>
      <span>Field INP: <strong>{field(results?.inpMs??null,'ms')}</strong></span>
      <span>Field CLS: <strong>{field(results?.cls??null)}</strong></span>
    </div>
    <small className="rml-muted">Field data scope: {report.fieldScope} · Measured {new Date(report.measuredAt).toLocaleString()}. INP is only meaningful with real-user field data, not a lab substitution.</small>
    {report.opportunities.length>0&&<details><summary>PageSpeed optimization opportunities</summary><ul>{report.opportunities.map((text,index)=><li key={index}>{text}</li>)}</ul></details>}
  </div>;
}
export function BlogPerformance({slug,published}:{slug:string;published:boolean}){
  const [value,setValue]=useState<Response|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{
    if(!published){setValue(null);return;}
    let active=true;setError('');setValue(null);
    void api<Response>('/seo/performance/'+encodeURIComponent(slug)).then(result=>{if(active)setValue(result);})
      .catch(error=>{if(active)setError(error instanceof Error?error.message:'Could not load PageSpeed cache.');});
    return()=>{active=false;};
  },[slug,published]);
  return <section className="rml-blog-editor-extra rml-stack" aria-label="PageSpeed Insights monitoring">
    <div className="rml-head"><h3>PageSpeed & Core Web Vitals</h3>
      <button type="button" disabled={busy||!published} onClick={()=>void(async()=>{
        setBusy(true);setError('');
        try{setValue(await api<Response>('/seo/performance/'+encodeURIComponent(slug),'POST'));}
        catch(e){setError(e instanceof Error?e.message:'Google could not analyze this URL.');}
        finally{setBusy(false);}
      })()}>{busy?'Testing…':'Run mobile + desktop PageSpeed'}</button></div>
    {!published&&<p className="rml-muted">Publish this article first to test its live HTTPS URL.</p>}
    {error&&<p className="rml-error" role="alert">{error}</p>}
    {value&&<><small>Public URL: <a href={value.url} target="_blank" rel="noopener noreferrer">{value.url}</a></small>
      {value.warnings?.map((warning,i)=><p className="rml-error" key={i}>{warning}</p>)}
      {value.mobile?<ReportPanel report={value.mobile}/>:<p className="rml-muted">No cached mobile report yet.</p>}
      {value.desktop?<ReportPanel report={value.desktop}/>:<p className="rml-muted">No cached desktop report yet.</p>}</>}
    <p className="rml-muted">Targets: LCP ≤2.5s, INP ≤200ms and CLS ≤0.1. Reports are real API measurements, not inferred from SEO scores. Some articles lack sufficient field data.</p>
  </section>;
}
