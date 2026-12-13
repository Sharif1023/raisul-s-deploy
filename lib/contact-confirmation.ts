export type ContactConfirmationStatus =
  'queued' | 'pending' | 'verified' | 'unavailable' | 'rate-limited' | 'failed' | 'expired';

export type ContactConfirmation = { reference: string; status: ContactConfirmationStatus };

export const contactConfirmationPath = '/contact/confirm-email';

export function contactConfirmationLink(reference: string) {
  return `${contactConfirmationPath}#request=${encodeURIComponent(reference)}`;
}

export function enquiryConfirmationNotice(confirmation?: ContactConfirmation) {
  if (!confirmation?.reference || confirmation.status === 'verified') return null;
  const message = confirmation.status === 'queued' || confirmation.status === 'pending'
    ? 'Check your inbox for the link to confirm your email address.'
    : 'You can request a new email to confirm your address.';
  return {message,href:contactConfirmationLink(confirmation.reference)};
}
