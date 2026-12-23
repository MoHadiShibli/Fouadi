import { describe, expect, it } from 'vitest';

import { ENCOURAGEMENT, type Encouragement, type HadithEntry } from '@/content/encouragement';

import { changes, noticeOf, routeOf, SHORT_BODY, type NoticeContext } from './notices';

const entry = (id: string) => ENCOURAGEMENT.find((e) => e.id === id)! as HadithEntry;
const context = (english: boolean): NoticeContext => ({
  english,
  kindLabel: (kind: Encouragement['kind']) => `[${kind}]`,
  ayahReference: (surah, from, to) => `${surah}:${from}-${to}`,
});
const SALAWAT = String.fromCharCode(0xfdfa);

describe('what a notification says', () => {
  it('sends a short narration whole, with ﷺ only and the words in «» as they are', () => {
    const short = entry('hadeethenc-5907');
    const notice = noticeOf(short, context(false))!;
    expect(notice.title).toBe('[hadith] · متفق عليه');
    expect(notice.body).toContain(`عن النبي ${SALAWAT} قال`);
    expect(notice.body).toContain('رضي الله عنه');
    expect(notice.url).toBe('/encouragement/hadeethenc-5907');
  });

  it('sends a long narration as its own title, never cut', () => {
    const long = entry('hadeethenc-5846');
    expect(long.text.length).toBeGreaterThan(SHORT_BODY);
    expect(noticeOf(long, context(false))!.body).toBe(long.title);
  });

  it('sends the English where the record has it, and the Arabic where it has none', () => {
    const keep = entry('hadeethenc-5907');
    const english = noticeOf(keep, context(true))!;
    expect(english.title).toBe(`[hadith] · ${keep.attributionEn}`);
    expect(english.body).toBe(keep.meaning.length <= SHORT_BODY ? keep.meaning : keep.titleEn);
    const arabicOnly = noticeOf(entry('hadeethenc-66227'), context(true))!;
    expect(arabicOnly.title).toBe('[hadith] · متفق عليه');
    expect(arabicOnly.body).toContain('أَدْوَمُهَا');
  });

  it('sends an ayah only with its text', () => {
    const ayah = ENCOURAGEMENT.find((e) => e.kind === 'ayah')!;
    expect(noticeOf(ayah, context(false))).toBeNull();
    expect(noticeOf(ayah, context(false), 'نص')!.body).toBe('﴿نص﴾');
  });
});

describe('where a tap may lead', () => {
  it('follows only the routes the app sends', () => {
    expect(routeOf({ url: '/encouragement/hadeethenc-5907' })).toBe(
      '/encouragement/hadeethenc-5907',
    );
    expect(routeOf({ url: '/log' })).toBe('/log');
    expect(routeOf({ url: '/encouragement/unknown' })).toBeNull();
    expect(routeOf({ url: '/settings' })).toBeNull();
    expect(routeOf({ url: 'https://example.com' })).toBeNull();
    expect(routeOf(null)).toBeNull();
    expect(routeOf({})).toBeNull();
  });
});

describe('what a sync changes', () => {
  const own = (id: string) => id.startsWith('e-');
  it('leaves what is already right, and replaces what differs', () => {
    const result = changes(
      [
        { id: 'e-1', key: 'a|ar' },
        { id: 'e-2', key: 'b|ar' },
        { id: 'e-3', key: 'c|ar' },
        { id: 'daily-reminder', key: '' },
      ],
      [
        { id: 'e-1', key: 'a|ar' },
        { id: 'e-2', key: 'b|en' },
        { id: 'e-4', key: 'd|ar' },
      ],
      own,
    );
    expect(result.cancel.sort()).toEqual(['e-2', 'e-3']);
    expect(result.add.map((slot) => slot.id)).toEqual(['e-2', 'e-4']);
  });
});
