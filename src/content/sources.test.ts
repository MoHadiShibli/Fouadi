// The website's sources pages are written by hand: they say what the app's own page says.
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';

import { SOURCE_GROUPS, SOURCES } from './sources';

describe.each([
  { language: 'ar', words: ar.sources, file: 'site/sources/index.html' },
  { language: 'en', words: en.sources, file: 'site/en/sources/index.html' },
] as const)('$file', ({ language, words, file }) => {
  const main = readFileSync(file, 'utf8').match(/<main[^]*<\/main>/)![0];
  const listed = SOURCE_GROUPS.map((group) => ({
    group,
    sources: SOURCES.filter((source) => source.group === group),
  }));

  it('credits every source as the app does, word for word', () => {
    const text = main
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const expected = listed.flatMap(({ group, sources }) => [
      words[group],
      ...sources.flatMap((source) => [
        source.title[language],
        source.used[language],
        ...(source.licence ? [words.licence.replace('{{licence}}', source.licence)] : []),
      ]),
    ]);
    expect(text).toBe([words.title, words.intro, ...expected].join(' '));
  });

  it('links each to its own site', () => {
    const links = [...main.matchAll(/href="([^"]+)"/g)].map(([, url]) => url);
    expect(links).toEqual(listed.flatMap(({ sources }) => sources.map((source) => source.url)));
  });
});
