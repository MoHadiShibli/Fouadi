// The script that receives feedback, run with stand-ins for Google's services.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { expect, it } from 'vitest';

function script() {
  const mails: { to: string; subject: string; body: string }[] = [];
  const cache = new Map<string, string>();
  const context = {
    CacheService: {
      getScriptCache: () => ({
        get: (key: string) => cache.get(key) ?? null,
        put: (key: string, value: string) => cache.set(key, value),
      }),
    },
    ContentService: { createTextOutput: (text: string) => text },
    MailApp: { sendEmail: (mail: (typeof mails)[number]) => mails.push(mail) },
  } as Record<string, unknown>;
  runInNewContext(readFileSync('scripts/feedback/Code.gs', 'utf8'), context);
  const post = context.doPost as (e: { postData: { contents: string } }) => string;
  return { mails, send: (note: object) => post({ postData: { contents: JSON.stringify(note) } }) };
}

it('mails a note with its kind, versions and address', () => {
  const { mails, send } = script();
  const note = { id: 'a', kind: 'idea', text: ' فكرة ', email: 'a@b.co', about: 'فؤادي 1.0.0' };
  expect(send(note)).toBe('ok');
  expect(mails).toEqual([
    {
      to: 'fouadi.support@gmail.com',
      subject: 'ملاحظة على فؤادي: فكرة',
      body: 'فكرة\n\nفؤادي 1.0.0\n\nللرد: a@b.co',
    },
  ]);
});

it('mails the same note once, and nothing for an empty one', () => {
  const { mails, send } = script();
  send({ id: 'a', kind: 'bug', text: 'خلل' });
  send({ id: 'a', kind: 'bug', text: 'خلل' });
  send({ id: 'b', kind: 'bug', text: '  ' });
  expect(mails).toHaveLength(1);
});

it('mails a note without a kind under a plain subject', () => {
  const { mails, send } = script();
  send({ id: 'a', kind: null, text: 'نص' });
  expect(mails[0]?.subject).toBe('ملاحظة على فؤادي');
});
