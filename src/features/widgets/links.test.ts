// A widget's links must carry what their screens read back: the log its passages, the Heart tab
// the surah tapped.

import { describe, expect, it } from 'vitest';

import { decodePassages } from '@/features/logging/passages';
import { ordinalOf } from '@/quran/reference';

import { appPathOf, HEART_URI, heartLinkOf, logUri, surahUri } from './links';

describe('logUri', () => {
  it('opens the log empty without passages', () => {
    expect(logUri([])).toBe('fouadi:///log');
  });

  it('carries passages the log sheet decodes back', () => {
    const passages = [
      { from: ordinalOf(83, 1), to: ordinalOf(83, 36) },
      { from: ordinalOf(67, 1), to: ordinalOf(67, 30) },
    ];
    const uri = logUri(passages);
    const param = new URL(uri).searchParams.get('passages') ?? undefined;
    expect(decodePassages(param)).toEqual(passages);
  });
});

const params = (uri: string) => Object.fromEntries(new URL(uri).searchParams);

describe("the heart widget's links", () => {
  it('open the Heart tab, with the surah tapped', () => {
    expect(new URL(HEART_URI).pathname).toBe('/heart');
    expect(new URL(surahUri(67)).pathname).toBe('/heart');
    expect(heartLinkOf(params(HEART_URI))).toEqual({ surahId: null });
    expect(heartLinkOf(params(surahUri(67)))).toEqual({ surahId: 67 });
    expect(heartLinkOf(params(surahUri(114)))).toEqual({ surahId: 114 });
  });

  it('ask nothing of a Heart tab opened otherwise', () => {
    expect(heartLinkOf({})).toBeNull();
    expect(heartLinkOf({ surah: '67' })).toBeNull();
  });

  it('drop a surah that is not one', () => {
    for (const surah of ['0', '115', 'abc', '6.5', '']) {
      expect(heartLinkOf({ widget: '1', surah })).toEqual({ surahId: null });
    }
  });
});

describe('appPathOf', () => {
  it("gives the app path of the widgets' links", () => {
    expect(appPathOf(HEART_URI)).toBe('/heart?widget=1');
    expect(appPathOf(surahUri(67))).toBe('/heart?widget=1&surah=67');
    expect(appPathOf(logUri([{ from: 1, to: 7 }]))).toMatch(/^\/log\?passages=/);
  });

  it('leaves Home and other apps alone', () => {
    expect(appPathOf('fouadi:///')).toBeNull();
    expect(appPathOf('https://example.com/heart')).toBeNull();
    expect(appPathOf('exp+fouadi://expo-development-client/?url=x')).toBeNull();
  });

  it('refuses a path that would read as another host (a second slash)', () => {
    expect(appPathOf('fouadi:////example.com/heart')).toBeNull();
  });
});
