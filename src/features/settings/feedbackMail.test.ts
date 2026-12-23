import { describe, expect, it } from 'vitest';

import { feedbackMail } from './feedbackMail';

describe('feedbackMail', () => {
  it('addresses the mail and leaves room to write above the versions', () => {
    const url = feedbackMail('ملاحظة على فؤادي', ['فؤادي 1.0.0', 'A&B?=#+، أندرويد 17']);
    const [address, query = ''] = url.split('?');
    expect(address).toBe('mailto:fouadi.support@gmail.com');
    const fields = query.split('&').map((field) => field.split('=').map(decodeURIComponent));
    expect(fields).toEqual([
      ['subject', 'ملاحظة على فؤادي'],
      ['body', '\r\n\r\n\r\nفؤادي 1.0.0\r\nA&B?=#+، أندرويد 17'],
    ]);
  });
});
