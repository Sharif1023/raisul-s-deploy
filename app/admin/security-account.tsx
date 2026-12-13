'use client';
import { useEffect, useState, type FormEvent } from 'react';
import type { User } from '../../lib/site';
import { api, useResource } from './api';

type Setup = { secret:string; uri:string };
export function VerificationCodeField({recovery=false,focus=false}:{recovery?:boolean;focus?:boolean}) {
  return <label>{recovery?'Authenticator or recovery code':'Authenticator code'}
    <input name="code" inputMode={recovery?'text':'numeric'} autoComplete="one-time-code"
      pattern={recovery?'(?:[0-9]{6}|[A-Fa-f0-9]{4}(?:-[A-Fa-f0-9]{4}){3})':'[0-9]{6}'} maxLength={recovery?19:6} autoFocus={focus} required/>
  </label>;
}

export function SecurityAccount({unsavedChanges,user,onUserChange,onFactorChange}:{
  unsavedChanges:boolean;user:User;onUserChange:(user:User)=>void;onFactorChange:(enabled:boolean)=>void;
}) {
  const {value,error:loadError,refresh}=useResource<{enabled:boolean;configured:boolean}>('/2fa');
  const [setup,setSetup]=useState<Setup|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [recoveryCodes,setRecoveryCodes]=useState<string[]>([]);
  const enabled=value?.enabled??false;
  useEffect(()=>{if(value)onFactorChange(value.enabled);},[value,onFactorChange]);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy||unsavedChanges||!value?.configured)return;
    const form=event.currentTarget;
    const formData=new FormData(form);
    const password=String(formData.get('password')||'');
    const code=String(formData.get('code')||'');
    setBusy(true);setError('');setMessage('');
    try {
      if(enabled||setup) {
        const result=await api<{enabled:boolean;recoveryCodes?:string[]}>('/2fa/'+(enabled?'disable':'enable'),'POST',{password,code});
        setSetup(null);
        setRecoveryCodes(result?.recoveryCodes||[]);
        onFactorChange(!enabled);
        setMessage(enabled?'Two-factor authentication has been turned off.':'Two-factor authentication is enabled.');
        refresh();
      } else {
        setSetup(await api<Setup>('/2fa/setup','POST',{password}));
      }
      form.reset();
    } catch(error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return <>
  <section className="rml-panel rml-stack" aria-labelledby="rml-2fa-title">
    <div className="rml-head"><h2 id="rml-2fa-title">Two-factor authentication</h2>
      {value&&<span className="rml-status-pill" data-state={enabled?'live':'draft'}>{enabled?'Enabled':'Off'}</span>}
    </div>
    {loadError&&<p role="alert" className="rml-error">{loadError}</p>}
    {!value&&!loadError&&<p role="status">Loading two-factor settings…</p>}
    {value&&!value.configured&&<p className="rml-muted">Authenticator setup is unavailable until the server has a security encryption key.</p>}
    {value?.configured&&<form className="rml-stack" onSubmit={submit}>
      {!setup&&<p className="rml-muted">{enabled?'Enter your password and a current authenticator code to turn off this protection.':'Use an authenticator app to add a one-time code to your sign-in.'}</p>}
      {setup&&<div className="rml-field rml-stack">
        <p>Add an account in your authenticator app using this key. Choose a time-based code.</p>
        <label>Authenticator setup key<input readOnly autoComplete="off" value={setup.secret} onFocus={(event)=>event.target.select()}/></label>
        <p className="rml-muted">Enter the first code from your app to finish setup. Keep the setup key private.</p>
      </div>}
      <label>Current password<input name="password" type="password" autoComplete="current-password" maxLength={128} required/></label>
      {(setup||enabled)&&<VerificationCodeField recovery={enabled}/>}
      {unsavedChanges&&<p className="rml-muted">Save your website draft before changing sign-in settings.</p>}
      <div className="rml-actions">
        <button type="submit" className={enabled?'rml-danger':'rml-primary'} disabled={busy||unsavedChanges}>
          {busy?'Working…':enabled?'Turn off 2FA':setup?'Confirm and enable':'Set up authenticator'}
        </button>
        {setup&&<button type="button" disabled={busy} onClick={()=>{setSetup(null);setError('');}}>Cancel setup</button>}
      </div>
    </form>}
    {error&&<p role="alert" className="rml-error">{error}</p>}
    {message&&<p role="status" className="rml-note">{message}</p>}
    {!!recoveryCodes.length&&<div className="rml-field rml-stack">
      <h3>Save your recovery codes</h3><p>Each code works once. Store them somewhere private. These codes are shown only now.</p>
      <ul className="rml-grid">{recoveryCodes.map((code)=><li key={code}><code>{code}</code></li>)}</ul>
      <div><button type="button" onClick={()=>setRecoveryCodes([])}>Done</button></div>
    </div>}
  </section>
  {value&&<SignInEmail email={user.email} requiresCode={enabled} disabled={busy||unsavedChanges} onUserChange={onUserChange}/>}
  </>;
}

function SignInEmail({email,requiresCode,disabled,onUserChange}:{
  email:string;requiresCode:boolean;disabled:boolean;onUserChange:(user:User)=>void;
}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy||disabled)return;
    const form=event.currentTarget;
    const data=new FormData(form);
    setBusy(true);setError('');setNotice('');
    try {
      const {user}=await api<{user:User}>('/email','POST',{
        email:String(data.get('email')||'').trim(),password:String(data.get('password')||''),
        ...(requiresCode?{code:String(data.get('code')||'')}:{})
      });
      form.reset();
      onUserChange(user);
      setNotice('Sign-in email updated.');
    }catch(error){setError((error as Error).message);}
    finally{setBusy(false);}
  }
  return <details className="rml-panel rml-group">
    <summary>Change sign-in email</summary>
    <form onSubmit={submit} className="rml-stack">
      <label>New sign-in email<input key={email} name="email" type="email" defaultValue={email} autoComplete="email" maxLength={160} required/></label>
      <label>Current password for email change<input name="password" type="password" autoComplete="current-password" maxLength={128} required/></label>
      {requiresCode&&<VerificationCodeField recovery/>}
      <div><button type="submit" disabled={busy||disabled}>{busy?'Saving…':'Update sign-in email'}</button></div>
      {notice&&<p role="status" className="rml-note">{notice}</p>}
      {error&&<p role="alert" className="rml-error">{error}</p>}
    </form>
  </details>;
}
