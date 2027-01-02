'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {api} from './api';
import type {GscBlogReport,GscMetric} from '../../lib/gsc-metrics';
import {changePercent} from '../../lib/gsc-metrics';
import './gsc.css';

type Status={ready:boolean;connected:boolean;property:string;connectedAt:string|null;publicOrigin:string;redirectUri:string;setupError?:string};
type Property={siteUrl:string;permissionLevel:string};
type Settings={clientId:string;publicOrigin:string;hasSecret:boolean;savedInDashboard:boolean;
  redirectUri:string;encryptionMode:string;requiresReconnect?:boolean};
type Overview={dates:{start:string;end:string;previousStart:string;previousEnd:string};
  property:string;publicOrigin:string;fetchedAt:string;rowLimitReached:boolean;caveat:string;
  total:GscMetric;previous:GscMetric;blogs:GscBlogReport[]};
type Keywords={queries:{query:string;clicks:number;impressions:number;ctr:number;position:number}[];fetchedAt:string};
type DimensionMetric={name:string;clicks:number;impressions:number;ctr:number;position:number};
type Dimensions={rows:{country:DimensionMetric[];device:DimensionMetric[]};fetchedAt:string;rowLimitReached:boolean;caveat:string};
type SitemapEntry={path:string;lastSubmitted:string|null;lastDownloaded:string|null;isPending:boolean;errors:number;warnings:number;isSitemapsIndex:boolean};
type Sitemaps={sitemaps:SitemapEntry[];fetchedAt:string};
type Inspection={verdict?:string;coverageState?:string;indexingState?:string;pageFetchState?:string;
  robotsTxtState?:string;googleCanonical?:string;userCanonical?:string;lastCrawlTime?:string|null};
type InspectionResult={inspection:Inspection|null;fetchedAt:string|null};
const numeral=new Intl.NumberFormat('en-US');
const decimal=new Intl.NumberFormat('en-US',{maximumFractionDigits:1});
const pct=(value:number)=>decimal.format(value*100)+'%';
const day=(value:string|null|undefined)=>value?new Date(value).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'—';
const metric=(value:number,kind:string)=>kind==='ctr'?pct(value):kind==='position'?(value?decimal.format(value):'—'):numeral.format(value);
function Delta({value,previous,lowerBetter=false}:{value:number;previous:number;lowerBetter?:boolean}){
  if(lowerBetter&&value===0)return <small className="gsc-delta">No position data for this period</small>;
  const change=changePercent(value,previous);
  if(change===null)return <small className="gsc-delta">New data (no earlier baseline)</small>;
  if(previous===0&&value===0)return <small className="gsc-delta">No data in either period</small>;
  const diff=lowerBetter?previous-value:value-previous;
  return <small className={'gsc-delta '+(diff>0?'gsc-positive':diff<0?'gsc-negative':'')}>
    {diff>0?'▲ ':diff<0?'▼ ':''}{lowerBetter?decimal.format(Math.abs(value-previous))+' positions':decimal.format(Math.abs(change))+'%'} {diff>0?'better':diff<0?'worse':'unchanged'} vs previous 28 days
  </small>;
}
function Stat({name,current,previous,kind}:{name:string;current:number;previous:number;kind:string}){
  return <div className="gsc-stat"><span>{name}</span><strong>{metric(current,kind)}</strong>
    <Delta value={current} previous={previous} lowerBetter={kind==='position'}/></div>;
}
function Trend({days}:{days:GscBlogReport['daily']}){
  const max=Math.max(1,...days.map(d=>d.clicks));
  const polyline=days.map((d,i)=>`${20+i*(640/27)},${120-(d.clicks/max)*100}`).join(' ');
  return <div className="gsc-trend"><svg role="img" aria-label="Daily Google organic clicks over the last 28 finalized days" viewBox="0 0 680 150" preserveAspectRatio="none">
    <line x1="20" y1="120" x2="660" y2="120" stroke="currentColor" opacity=".22"/>
    <line x1="20" y1="70" x2="660" y2="70" stroke="currentColor" opacity=".1" strokeDasharray="4 5"/>
    <polyline points={polyline} fill="none" stroke="var(--rml-blue)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    {days.map((d,i)=><circle key={d.date} cx={20+i*(640/27)} cy={120-(d.clicks/max)*100} r="2.5" fill="var(--rml-blue)"><title>{d.date}: {d.clicks} clicks</title></circle>)}
  </svg><div className="gsc-trend-ends"><span>{day(days[0]?.date)}</span><span>{day(days.at(-1)?.date)}</span></div></div>;
}

export function GscDashboard({admin}:{admin:boolean}){
  const [status,setStatus]=useState<Status|null>(null);
  const [settings,setSettings]=useState<Settings|null>(null);
  const [clientId,setClientId]=useState('');
  const [clientSecret,setClientSecret]=useState('');
  const [liveOrigin,setLiveOrigin]=useState('');
  const [overview,setOverview]=useState<Overview|null>(null);
  const [properties,setProperties]=useState<Property[]>([]);
  const [property,setProperty]=useState('');
  const [selected,setSelected]=useState('');
  const [keywords,setKeywords]=useState<Keywords|null>(null);
  const [inspection,setInspection]=useState<InspectionResult|null>(null);
  const [dimensions,setDimensions]=useState<Dimensions|null>(null);
  const [sitemaps,setSitemaps]=useState<Sitemaps|null>(null);
  const [detailsError,setDetailsError]=useState('');
  const [loading,setLoading]=useState(true);
  const [loadingMetrics,setLoadingMetrics]=useState(false);
  const [loadingPost,setLoadingPost]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const loadStatus=useCallback(async()=>{
    const response=await api<Status>('/gsc/status');
    setStatus(response);
    setProperty(old=>old||response.property||'');
    return response;
  },[]);
  const loadSettings=useCallback(async()=>{
    const value=await api<Settings>('/gsc/settings');
    setSettings(value);
    setClientId(value.clientId);
    setClientSecret('');
    setLiveOrigin(value.publicOrigin);
    return value;
  },[]);
  const loadOverview=useCallback(async(force=false)=>{
    setLoadingMetrics(true);
    try{
      const result=await (force?api<Overview>('/gsc/sync','POST'):api<Overview>('/gsc/overview'));
      setOverview(result);setError('');
      return result;
    }catch(e){setError((e as Error).message);throw e;}
    finally{setLoadingMetrics(false);}
  },[]);
  const loadSeoDetails=useCallback(async(force=false)=>{
    const result=force?await api<{dimensions:Dimensions;sitemaps:Sitemaps}>('/gsc/details/sync','POST'):
      await Promise.allSettled([api<Dimensions>('/gsc/dimensions'),api<Sitemaps>('/gsc/sitemaps')]);
    if(!Array.isArray(result)){setDimensions(result.dimensions);setSitemaps(result.sitemaps);setDetailsError('');return;}
    const [d,s]=result;
    if(d.status==='fulfilled')setDimensions(d.value);
    if(s.status==='fulfilled')setSitemaps(s.value);
    setDetailsError([d,s].filter(item=>item.status==='rejected').map(item=>item.status==='rejected'?
      (item.reason instanceof Error?item.reason.message:'Search Console details could not load'):'').join(' · '));
  },[]);
  const loadProperties=useCallback(async()=>{
    const response=await api<{properties:Property[]}>('/gsc/properties');
    setProperties(response.properties);
    setProperty(old=>old||response.properties[0]?.siteUrl||'');
  },[]);
  useEffect(()=>{
    let active=true;
    const hint=new URLSearchParams(window.location.search).get('gsc');
    if(hint==='connected')setNotice('Google account authorized. Choose the verified Search Console property below.');
    else if(hint==='error')setError('Google authorization did not complete. Check your OAuth redirect URI and try again.');
    if(admin)void loadSettings().catch(e=>{if(active)setError((e as Error).message);});
    void loadStatus().then(async s=>{
      if(!active)return;
      if(s.connected&&s.ready){
        if(s.property){await loadOverview().catch(()=>undefined);void loadSeoDetails().catch(()=>undefined);}
        if(admin)await loadProperties().catch(e=>{if(active)setError((e as Error).message);});
      }
    }).catch(e=>{if(active)setError((e as Error).message);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[admin,loadOverview,loadProperties,loadStatus,loadSettings,loadSeoDetails]);
  useEffect(()=>{
    if(!overview?.blogs.length){setSelected('');return;}
    const fromQuery=new URLSearchParams(window.location.search).get('gscview');
    const initial=overview.blogs.find(b=>b.slug===fromQuery)?.slug;
    setSelected(current=>overview.blogs.some(b=>b.slug===current)?current:initial||overview.blogs[0].slug);
  },[overview]);
  useEffect(()=>{
    if(!selected||!status?.property){setKeywords(null);setInspection(null);return;}
    let live=true;
    setKeywords(null);setInspection(null);setLoadingPost(true);
    Promise.allSettled([
      api<Keywords>('/gsc/post/'+encodeURIComponent(selected)+'/queries'),
      api<InspectionResult>('/gsc/post/'+encodeURIComponent(selected)+'/index'),
    ]).then(([q,i])=>{
      if(!live)return;
      if(q.status==='fulfilled')setKeywords(q.value);
      else setError(q.reason instanceof Error?q.reason.message:'Could not load queries.');
      if(i.status==='fulfilled')setInspection(i.value);
    }).finally(()=>{if(live)setLoadingPost(false);});
    return()=>{live=false;};
  },[selected,status?.property]);
  const active=useMemo(()=>overview?.blogs.find(blog=>blog.slug===selected),[overview,selected]);
  async function run(action:()=>Promise<unknown>,success:string){
    setBusy(true);setNotice('');setError('');
    try{await action();setNotice(success);}
    catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  return <div className="gsc-dashboard rml-stack" aria-label="Google Search Console blog analytics">
    <section className="rml-panel rml-stack gsc-banner">
      <div className="rml-head"><div><h2>Google Search Console · Blog SEO</h2>
        <p className="rml-muted">Read-only Google organic search analytics for your published blog URLs.</p></div>
        <span className={'gsc-pill '+(status?.connected?'gsc-pill-on':'')}>{status?.connected?'Google connected':'Not connected'}</span>
      </div>
      {loading?<p role="status">Checking Search Console connection…</p>:<>
        {status?.ready&&<div className="gsc-config"><span>Live tracking domain: <strong>{status.publicOrigin}</strong></span>
          {status.property&&<span>Property: <strong>{status.property}</strong></span>}</div>}
        {!status?.ready&&<div className="gsc-setup"><strong>One-time Google Cloud setup required</strong>
          <p>{status?.setupError||'Complete the Search Console connection settings below.'}</p>
          <p className="gsc-small">Authorized OAuth redirect URI: <code>{status?.redirectUri}</code></p>
          <p className="gsc-small">Create a Google Cloud Web OAuth client and enable Search Console API. Then enter the Client ID, Client Secret and live website URL in the Connection Settings form below. No Search Console .env fields are needed on localhost.</p>
          <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer">Open Google Cloud credentials ↗</a>
        </div>}
        {admin&&<div className="gsc-admin-credentials">
          <div className="gsc-settings-heading"><strong>Connection Settings</strong>
            <p className="rml-muted gsc-small">Set up Google Search Console entirely from this dashboard on localhost. The OAuth secret is encrypted on the server and never shown again.</p></div>
          <div className="gsc-settings-fields">
            <label>Google OAuth Client ID
              <input value={clientId} onChange={e=>setClientId(e.target.value)}
                placeholder="123456789-abc.apps.googleusercontent.com" autoComplete="off" disabled={busy}/>
            </label>
            <label>Google OAuth Client Secret
              <input value={clientSecret} type="password" onChange={e=>setClientSecret(e.target.value)}
                placeholder={settings?.hasSecret?'Saved securely — leave blank to keep':'Paste Google Cloud client secret'}
                autoComplete="new-password" disabled={busy}/>
            </label>
            <label>Public website URL (for blog reports)
              <input type="url" value={liveOrigin} onChange={e=>setLiveOrigin(e.target.value)}
                placeholder="https://raisulsmarketinglab.com" disabled={busy}/>
            </label>
          </div>
          <div className="gsc-redirect-note"><span>Copy this URL into Google Cloud → OAuth Client → Authorized redirect URIs:</span>
            <code>{settings?.redirectUri||status?.redirectUri||'http://localhost:3000/api/admin/gsc/callback'}</code></div>
          <div className="gsc-actions">
            <button type="button" className="rml-primary" disabled={busy||!clientId.trim()||!liveOrigin.trim()}
              onClick={()=>void run(async()=>{
                const value=await api<Settings>('/gsc/settings','POST',{
                  clientId,clientSecret,publicOrigin:liveOrigin,
                });
                setSettings(value);setClientSecret('');
                await loadStatus();
                if(value.requiresReconnect){setOverview(null);setProperties([]);setSelected('');}
              },'Connection settings saved securely.'+(status?.connected?' Reconnect Google if the credentials or domain changed.':''))}>
              Save Search Console Settings
            </button>
            <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer">Google Cloud Credentials ↗</a>
          </div>
          <small className="rml-muted">Encryption: {settings?.encryptionMode==='host-secret'?
            'For Vercel, set one persistent GSC_TOKEN_KEY in Vercel environment secrets.':'Local private server key is created automatically. Never upload .raisul-private to GitHub.'}</small>
        </div>}
        {status?.ready&&!status.connected&&admin&&<div className="gsc-actions">
          <a className="rml-button rml-primary" href="/api/admin/gsc/connect">Connect Google Account ↗</a>
          <small>Use the Google Account granted access to the client's verified Search Console property.</small>
        </div>}
        {status?.ready&&!status.connected&&!admin&&<p>Ask a website administrator to connect Google Search Console first.</p>}
        {status?.connected&&admin&&<div className="gsc-settings">
          <label>Verified Search Console property
            <select value={property} onChange={e=>setProperty(e.target.value)} disabled={busy}>
              <option value="">Select property…</option>
              {properties.map(p=><option key={p.siteUrl} value={p.siteUrl}>{p.siteUrl} ({p.permissionLevel})</option>)}
            </select>
          </label>
          <div className="gsc-actions">
            <button type="button" className="rml-primary" disabled={busy||!property||property===status.property}
              onClick={()=>void run(async()=>{await api('/gsc/property','POST',{property});await loadStatus();await loadOverview();},'Verified property selected and reports updated.')}>Save property</button>
            <a className="rml-button" href="/api/admin/gsc/connect">Reconnect Google</a>
            <button type="button" className="rml-danger" disabled={busy} onClick={()=>{
              if(!window.confirm('Disconnect Google Search Console and erase its local analytics cache?'))return;
              void run(async()=>{await api('/gsc/disconnect','POST');await loadStatus();setProperties([]);setOverview(null);},'Search Console disconnected.');
            }}>Disconnect</button>
          </div>
          {properties.length===0&&<p className="rml-muted gsc-small">No matching verified property found yet. Check client access and ensure the dashboard live website URL exactly matches the canonical domain.</p>}
        </div>}
      </>}
      {notice&&<p role="status" className="rml-note">{notice}</p>}
      {error&&<p role="alert" className="rml-error">{error}</p>}
    </section>
    {status?.connected&&!status.property&&<section className="rml-panel">
      <p>Google authorization is complete. {admin?'Select and save your verified website property above.':'An administrator must select the verified property before data is available.'}</p>
    </section>}
    {status?.connected&&status.property&&<>
      <section className="rml-panel rml-stack">
        <div className="rml-head"><div><h2>Organic search performance</h2><p className="rml-muted">
          {overview?'Comparing '+day(overview.dates.start)+' – '+day(overview.dates.end)+' with the previous 28 days.':'Loading your real Google data…'}
        </p></div>{admin&&<button type="button" disabled={busy||loadingMetrics}
          onClick={()=>void run(async()=>{await loadOverview(true);await loadSeoDetails(true);},'Updated metrics and search insights directly from Google Search Console.')}>{loadingMetrics?'Syncing…':'Sync Google data'}</button>}</div>
        {loadingMetrics&&!overview&&<p role="status">Retrieving Search Console metrics…</p>}
        {overview&&<>
          <div className="gsc-stats">
            <Stat name="Blog clicks" current={overview.total.clicks} previous={overview.previous.clicks} kind="clicks"/>
            <Stat name="Impressions" current={overview.total.impressions} previous={overview.previous.impressions} kind="impressions"/>
            <Stat name="Average CTR" current={overview.total.ctr} previous={overview.previous.ctr} kind="ctr"/>
            <Stat name="Avg. position" current={overview.total.position} previous={overview.previous.position} kind="position"/>
          </div>
          <small className="rml-muted">Last refreshed: {day(overview.fetchedAt)} · Includes only published blogs in this local CMS whose URLs match the configured live domain. These totals are not entire-site totals.</small>
          {overview.rowLimitReached&&<p className="rml-error">Google returned its maximum row count. Some long-tail blog page data might not be included in this report.</p>}
          {!overview.total.impressions&&<p className="gsc-empty">No Google Search performance data for these published blog URLs in this period. New pages may need time to be indexed and receive search impressions.</p>}
        </>}
      </section>
      <section className="rml-panel rml-stack" aria-label="Geographic and device search performance">
        <div className="rml-head"><h2>Country & device performance</h2><small className="rml-muted">Last 28 finalized days · current published blogs only</small></div>
        {detailsError&&<p role="alert" className="rml-error">{detailsError}</p>}
        {dimensions?.rowLimitReached&&<p className="rml-muted">Google row limit reached. Long-tail data may be incomplete.</p>}
        {(['country','device'] as const).map(name=><div className="gsc-section" key={name}><h3>{name==='country'?'Countries':'Devices'}</h3>
          {dimensions?.rows[name].length?<div className="rml-table-wrap"><table><thead><tr><th>{name==='country'?'Country code':'Device'}</th><th>Clicks</th><th>Impressions</th><th>CTR</th><th>Position</th></tr></thead>
            <tbody>{dimensions.rows[name].map(item=><tr key={item.name}><td>{item.name}</td><td>{numeral.format(item.clicks)}</td><td>{numeral.format(item.impressions)}</td><td>{pct(item.ctr)}</td><td>{metric(item.position,'position')}</td></tr>)}</tbody>
          </table></div>:<p className="gsc-empty">No reported {name} data yet.</p>}</div>)}
      </section>
      <section className="rml-panel rml-stack" aria-label="Submitted XML sitemaps">
        <h2>Submitted sitemap status</h2>
        <p className="rml-muted">Read-only status from Google Search Console. Sitemap generation is automatic, but Google submission is not automatic.</p>
        {sitemaps?.sitemaps.length?<div className="rml-table-wrap"><table><thead><tr><th>Sitemap</th><th>Submitted</th><th>Last downloaded</th><th>Status</th><th>Errors</th><th>Warnings</th></tr></thead><tbody>
          {sitemaps.sitemaps.map(item=><tr key={item.path}><td><a href={item.path} target="_blank" rel="noopener noreferrer">{item.path}</a></td>
            <td>{day(item.lastSubmitted)}</td><td>{day(item.lastDownloaded)}</td><td>{item.isPending?'Pending':'Processed / awaiting updates'}</td>
            <td>{item.errors}</td><td>{item.warnings}</td></tr>)}
        </tbody></table></div>:<p className="gsc-empty">No submitted sitemap is currently returned by Google. If needed, submit the live /sitemap.xml URL in Search Console.</p>}
      </section>
      {overview&&<section className="rml-panel rml-stack">
        <div className="rml-head"><h2>Performance by blog</h2><small className="rml-muted">Select an article to see trends, keywords and indexing.</small></div>
        {overview.blogs.length===0?<p>There are no published blog articles in the local database. Publish your blog first.</p>:
        <div className="rml-table-wrap"><table className="gsc-table"><thead><tr><th>Blog article</th><th>Clicks</th><th>Impressions</th><th>CTR</th><th>Position</th><th>Trend</th></tr></thead>
          <tbody>{overview.blogs.map(b=><tr key={b.slug} className={selected===b.slug?'gsc-selected':''}>
            <td><button type="button" className="gsc-blog-link" onClick={()=>setSelected(b.slug)} aria-pressed={selected===b.slug}>{b.title}</button>
              <small><a href={b.url} target="_blank" rel="noopener noreferrer">{b.slug} ↗</a></small></td>
            <td>{numeral.format(b.current.clicks)}</td><td>{numeral.format(b.current.impressions)}</td><td>{pct(b.current.ctr)}</td>
            <td>{metric(b.current.position,'position')}</td><td><Delta value={b.current.clicks} previous={b.previous.clicks}/></td></tr>)}</tbody>
        </table></div>}
      </section>}
      {active&&<section className="rml-panel rml-stack gsc-article">
        <div className="rml-head"><div><p className="gsc-small rml-muted">Selected published article</p><h2>{active.title}</h2></div>
          <a className="rml-button" href={active.url} target="_blank" rel="noopener noreferrer">Open live blog ↗</a></div>
        <div className="gsc-stats"><Stat name="Clicks" current={active.current.clicks} previous={active.previous.clicks} kind="clicks"/>
          <Stat name="Impressions" current={active.current.impressions} previous={active.previous.impressions} kind="impressions"/>
          <Stat name="CTR" current={active.current.ctr} previous={active.previous.ctr} kind="ctr"/>
          <Stat name="Avg. position" current={active.current.position} previous={active.previous.position} kind="position"/></div>
        <div className="gsc-section"><h3>Daily organic clicks</h3><Trend days={active.daily}/></div>
        <div className="gsc-section"><h3>Search queries</h3>
          {loadingPost&&!keywords?<p role="status">Loading Google search queries…</p>:null}
          {keywords?.queries.length?<div className="rml-table-wrap"><table><thead><tr><th>Search query</th><th>Clicks</th><th>Impressions</th><th>CTR</th><th>Position</th></tr></thead><tbody>
            {keywords.queries.map(q=><tr key={q.query}><td>{q.query}</td><td>{numeral.format(q.clicks)}</td><td>{numeral.format(q.impressions)}</td><td>{pct(q.ctr)}</td><td>{decimal.format(q.position)}</td></tr>)}
          </tbody></table></div>:!loadingPost?<p className="gsc-empty">No reported search queries yet. Google may anonymize low-volume queries.</p>:null}
        </div>
        <div className="gsc-section"><div className="rml-head"><h3>Google indexed-version inspection</h3>
          {admin&&<button disabled={busy} type="button" onClick={()=>void run(async()=>{
            const result=await api<InspectionResult>('/gsc/post/'+encodeURIComponent(active.slug)+'/index','POST');
            setInspection(result);
          },'Google index inspection updated.')}>Inspect in Google</button>}</div>
          {inspection?.inspection?<div className="gsc-inspection">
            <div><span>Verdict</span><strong>{inspection.inspection.verdict||'Unknown'}</strong></div>
            <div><span>Coverage</span><strong>{inspection.inspection.coverageState||'Not reported'}</strong></div>
            <div><span>Page fetch</span><strong>{inspection.inspection.pageFetchState||'Not reported'}</strong></div>
            <div><span>Robots.txt status</span><strong>{inspection.inspection.robotsTxtState||'Not reported'}</strong></div>
            <div><span>Indexing state</span><strong>{inspection.inspection.indexingState||'Not reported'}</strong></div>
            <div><span>Last crawl</span><strong>{day(inspection.inspection.lastCrawlTime)}</strong></div>
            {inspection.inspection.googleCanonical&&<div className="gsc-full"><span>Google-selected canonical</span><strong>{inspection.inspection.googleCanonical}</strong></div>}
            {inspection.inspection.userCanonical&&<div className="gsc-full"><span>Declared canonical</span><strong>{inspection.inspection.userCanonical}</strong></div>}
          </div>:<p className="gsc-empty">No inspection has been requested yet. {admin?'Click “Inspect in Google” to retrieve the known index status.':'Ask an administrator to inspect this URL.'}</p>}
          {inspection?.fetchedAt&&<small className="rml-muted">Inspection last checked: {day(inspection.fetchedAt)}. This checks Google's indexed version, not a live URL test. It cannot request indexing.</small>}
        </div>
      </section>}
      <p className="rml-muted gsc-footnote">Search Console metrics are delayed and may omit anonymized queries. Average position is not a guaranteed live ranking. Google indexing is not automatic after blog publication.</p>
    </>}
  </div>;
}
