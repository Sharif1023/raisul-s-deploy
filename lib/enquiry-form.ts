export const enquiryEndpoint='/api/enquiries';
export const enquiryFormEncoding='application/x-www-form-urlencoded';

export function enquirySubmissionError(status:number) {
  switch (status) {
    case 400:
    case 413:
    case 415:
      return 'Please review your enquiry details and try again.';
    case 403:
      return 'Online enquiries are currently unavailable.';
    case 429:
      return 'Too many enquiries. Please wait a few minutes before trying again.';
    default:
      return 'We could not send your enquiry. Please try again.';
  }
}
