'use client';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { api,useResource } from './api';

type EmailSettings={recipient:string;enabled:boolean};
type EmailStatus=EmailSettings&{provider:'gmail'|'resend'|'smtp';configured:boolean;waiting:number;accepted:number;delivered:number;relayAccepted:number;failed:number;visitorConfirmationConfigured:boolean;
  gmail:{configured:boolean;active:boolean;encryptionConfigured:boolean;address:string|null}};
const providerLabels={gmail:'Gmail',resend:'Resend',smtp:'SMTP'};

export function EnquiryEmailEditor() {
  const {value,error,pending,refresh}=useResource<EmailStatus>('/enquiry-email');
  const [edits,setEdits]=useState<EmailSettings>();
  const [appPassword,setAppPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [failure,setFailure]=useState('');
  const settings=edits??value??{recipient:'',enabled:false};
  const passwordHelp=useId();
  const gmail=value?.gmail;
  const recipient=settings.recipient.trim().toLowerCase();
  const gmailAddress=recipient.endsWith('@gmail.com');
  const addressChanged=Boolean(value&&recipient!==value.recipient.trim().toLowerCase());
  const needsPassword=Boolean(addressChanged&&gmail?.encryptionConfigured&&gmailAddress);
  const invalidGmail=Boolean(gmail?.configured&&addressChanged&&!gmailAddress);
  const hasChanges=addressChanged||settings.enabled!==value?.enabled||Boolean(appPassword.trim());
  const addressLabel=gmail?.encryptionConfigured||!value?.recipient||value.recipient.toLowerCase().endsWith('@gmail.com')
    ?'Gmail address':'Notification recipient email';
  const notificationStatus=!value?.enabled?'Notifications paused':!value.recipient?'Address needed':
    value.configured?`Enabled via ${providerLabels[value.provider]}`:'Email setup needed';
  useEffect(()=>{
    if(!value)return;
    setEdits((current)=>current&&current.recipient===value.recipient&&current.enabled===value.enabled?undefined:current);
  },[value]);
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy||pending||!value||invalidGmail)return;
    setBusy(true);setMessage('');setFailure('');
    try {
      const saved=await api<EmailStatus>('/enquiry-email','PUT',{
        recipient:settings.recipient.trim(),enabled:settings.enabled,...(appPassword.trim()&&{gmailAppPassword:appPassword.trim()}),
      });
      setAppPassword('');
      setEdits({recipient:saved.recipient,enabled:saved.enabled});refresh();
      setMessage(saved.gmail?.active&&appPassword?'Gmail connected. Email settings saved.':'Email settings saved.');
    } catch (error) {
      setFailure((error as Error).message);
    } finally {setBusy(false);}
  }
  return <section className="rml-panel rml-stack rml-email-settings">
    <div className="rml-head">
      <div><h2>Enquiry email</h2><p className="rml-muted">Receive Home and Contact enquiries in one Gmail inbox and send visitor confirmations from the same address.</p></div>
      {value&&<span className="rml-status-pill" data-state={value.enabled&&value.recipient&&value.configured?'live':'draft'}>
        {notificationStatus}
      </span>}
    </div>
    {gmail&&!gmail.encryptionConfigured&&<p className="rml-note">Set <code>GMAIL_MAILBOX_KEY</code> in the server environment and restart the app to connect Gmail. See the email setup in README.md.</p>}
    {gmail?.encryptionConfigured&&gmail.configured&&!gmail.active&&<p className="rml-note">Gmail needs to reconnect. Enter a new App Password for this address and save.</p>}
    <form onSubmit={save} className="rml-stack">
      <label>{addressLabel}<input type="email" maxLength={254}
        placeholder="you@gmail.com" autoComplete="off" disabled={busy||!value} value={settings.recipient}
        onChange={(event)=>{setEdits({...settings,recipient:event.target.value});setAppPassword('');}}/></label>
      {invalidGmail&&<p className="rml-muted">Enter an @gmail.com address for this Gmail connection.</p>}
      <label>Gmail App Password<input type="password" maxLength={32} autoComplete="new-password" value={appPassword}
        aria-describedby={passwordHelp} placeholder={gmail?.active&&!addressChanged?'App Password saved':'Enter the Google App Password'}
        pattern=" *(?:[A-Za-z0-9] *){16}" title="Enter the 16 characters shown by Google. Spaces are allowed."
        required={needsPassword} disabled={busy||!gmail?.encryptionConfigured||!gmailAddress}
        onChange={(event)=>setAppPassword(event.target.value)}/></label>
      <p className="rml-muted" id={passwordHelp}>{gmail?.active&&!addressChanged
        ?'Leave blank to keep the current App Password. Enter a new one to replace it. '
        :'Turn on 2-Step Verification for this Gmail account, then generate its App Password. '}
        <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">Open Google App Passwords</a>
      </p>
      <label className="rml-inline"><input type="checkbox" checked={settings.enabled} disabled={busy||!value}
        onChange={(event)=>setEdits({...settings,enabled:event.target.checked})}/> Email me when a visitor submits an enquiry</label>
      <div className="rml-actions">
        <button className="rml-primary" disabled={busy||pending||!value||invalidGmail||!hasChanges}>{busy?'Saving…':'Save email settings'}</button>
        <button type="button" disabled={pending||busy} onClick={refresh}>Refresh delivery status</button>
      </div>
    </form>
    {value&&<dl className="rml-email-counts">
      <div><dt>Queued for sending</dt><dd>{value.waiting-value.accepted}</dd></div>
      <div><dt>Awaiting delivery confirmation</dt><dd>{value.accepted}</dd></div>
      <div><dt>Delivered</dt><dd>{value.delivered}</dd></div>
      <div><dt>Delivery failed</dt><dd>{value.failed}</dd></div>
      {value.relayAccepted>0&&<div><dt>Accepted by mail server</dt><dd>{value.relayAccepted}</dd></div>}
    </dl>}
    {value&&<div className="rml-stack">
      <div className="rml-head">
        <strong>Visitor email confirmation</strong>
        <span className="rml-status-pill" data-state={value.visitorConfirmationConfigured?'live':'draft'}>
          {value.visitorConfirmationConfigured?'Configured':'Setup needed'}
        </span>
      </div>
      <p className="rml-muted">{value.visitorConfirmationConfigured
        ?gmail?.active
          ?`Confirmation emails go from ${gmail.address} to the address submitted with each enquiry. View verification status in Enquiries.`
          :'Confirmation links go to the address submitted with each enquiry. View verification status in Enquiries.'
        :gmail?.active
          ?<>Set <code>CONTACT_CONFIRMATION_SECRET</code> and the public <code>SITE_ORIGIN</code> in the server environment, then restart the app.</>
          :'Connect Gmail above and follow the visitor confirmation setup in README.md.'}</p>
    </div>}
    {(error||failure)&&<p className="rml-error" role="alert">{failure||error}</p>}
    {message&&<p className="rml-note" role="status">{message}</p>}
  </section>;
}
