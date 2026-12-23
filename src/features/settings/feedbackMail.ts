// The mail Settings opens for feedback: the learner writes above the versions, reads everything,
// and sends it from their own mail app.

export const SUPPORT_ADDRESS = 'fouadi.support@gmail.com';

export function feedbackMail(subject: string, versions: readonly string[]): string {
  // Mail links take CRLF line ends.
  const body = ['', '', '', ...versions].join('\r\n');
  return `mailto:${SUPPORT_ADDRESS}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
