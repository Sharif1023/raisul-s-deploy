'use client';

import { useEffect, useState } from 'react';
import { CircleCheck, MailCheck } from 'lucide-react';

const referencePattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const tokenPattern = /^[a-f0-9]{64}$/;
const messages = {
  loading: ['Confirm your email', 'Opening your confirmation link…'],
  ready: ['Confirm your email', 'We received your enquiry. Confirm your email address so our reply reaches you.'],
  request: ['Request a confirmation email', 'Send a confirmation link to the email address you entered with your enquiry.'],
  verified: ['Email confirmed', 'Your email address has been verified. Thank you for getting in touch.'],
  'already-verified': ['Email already confirmed', 'You’ve already verified the email address for this enquiry.'],
  invalid: ['This link is no longer valid', 'The link may have been replaced or copied incorrectly. If you have the latest confirmation email, open that link.'],
  expired: ['Confirmation link expired', 'Your enquiry is saved. Request a new link to confirm your email address.'],
  queued: ['Check your inbox', 'We’re sending your confirmation email. Check your spam or junk folder if it doesn’t arrive.'],
  'rate-limited': ['Please wait before requesting another link', 'A confirmation request was made recently or reached the daily limit. Use the newest email or try again later.'],
  unavailable: ['Email confirmation is temporarily unavailable', 'Your enquiry is saved. You can try requesting a new link later.'],
} as const;

type Screen = keyof typeof messages;
type Link = { reference: string; token: string | null };

export function ContactConfirmationView() {
  const [link, setLink] = useState<Link>();
  const [screen, setScreen] = useState<Screen>('loading');
  const [busy, setBusy] = useState<'verify' | 'resend'>();
  const [error, setError] = useState('');

  useEffect(() => {
    function readLink() {
      const params = new URLSearchParams(location.hash.slice(1));
      const reference = params.get('request') || '';
      const token = params.get('token');
      const hasReference = referencePattern.test(reference);
      setLink(hasReference ? { reference, token: token && tokenPattern.test(token) ? token : null } : undefined);
      setScreen(!hasReference ? 'invalid' : token === null ? 'request' : tokenPattern.test(token) ? 'ready' : 'invalid');
      setError('');
    }
    readLink();
    window.addEventListener('hashchange', readLink);
    return () => window.removeEventListener('hashchange', readLink);
  }, []);

  async function submit(action: 'verify' | 'resend') {
    if (!link || busy || (action === 'verify' && !link.token)) return;
    setBusy(action);
    setError('');
    try {
      const response = await fetch('/api/contact-confirmation/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: link.reference, ...(action === 'verify' ? { token: link.token } : {}) }),
      });
      const data = await response.json();
      if (typeof data.status === 'string' && Object.hasOwn(messages, data.status)) {
        setScreen(data.status as Screen);
      } else {
        setError(response.status === 429 ? 'Too many requests. Please try again later.' : 'We couldn’t complete your request. Please try again.');
      }
    } catch {
      setError('We couldn’t complete your request. Please try again.');
    } finally {
      setBusy(undefined);
    }
  }

  const [title, description] = messages[screen];
  const verified = screen === 'verified' || screen === 'already-verified';
  return <>
    <div className="rml-email-confirmation-icon" data-verified={verified || undefined}>
      {verified ? <CircleCheck aria-hidden="true"/> : <MailCheck aria-hidden="true"/>}
    </div>
    <div role="status">
      <h1 id="email-confirmation-title">{title}</h1>
      <p>{description}</p>
    </div>
    {error && <p className="rml-email-confirmation-error" role="alert">{error}</p>}
    <div className="rml-email-confirmation-actions">
      {screen === 'ready' && <button type="button" disabled={Boolean(busy)} onClick={() => void submit('verify')}>
        {busy === 'verify' ? 'Confirming…' : 'Confirm my email'}
      </button>}
      {link && !verified && screen !== 'loading' && screen !== 'ready' &&
        <button type="button" disabled={Boolean(busy)} onClick={() => void submit('resend')}>
          {busy === 'resend' ? 'Requesting…' : 'Resend confirmation email'}
        </button>}
      <a href="/contact">Back to Contact</a>
    </div>
  </>;
}
