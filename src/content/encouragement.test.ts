// Encouragement ships only as its sources give it: every hadith, dhikr and Companions' report is
// its hadeethenc.com record's text, character for character, with an accepted grade, the numbers
// the record (or a named copy of the collection) confirms, and the place chosen for it.

import { describe, expect, it } from 'vitest';

import { getSurah, SURAH_COUNT } from '@/quran/reference';

import { ENCOURAGEMENT, type HadithEntry } from './encouragement';
import fixture from './encouragement/hadeethenc.json';

interface Side {
  readonly title: string;
  readonly hadeeth: string;
  readonly attribution: string;
  readonly grade: string;
}
type Record = { readonly ar: Side & { readonly reference: string }; readonly en?: Side };
const records = fixture as unknown as { readonly [id: string]: Record };

const INVISIBLE = /[​-‏⁦-⁩﻿]/g;
const clean = (text: string) => text.replace(INVISIBLE, '').trim();
const hadith = ENCOURAGEMENT.filter((entry): entry is HadithEntry => entry.kind !== 'ayah');
const record = (entry: HadithEntry) => records[String(entry.record)]!;

describe('encouragement', () => {
  it('has each entry once', () => {
    const ids = ENCOURAGEMENT.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('quotes every narration as its record gives it, character for character', () => {
    for (const entry of hadith) {
      const source = record(entry);
      expect(source, entry.id).toBeDefined();
      expect(entry.text).toBe(clean(source.ar.hadeeth));
      expect(entry.title).toBe(clean(source.ar.title));
      expect(entry.attribution).toBe(clean(source.ar.attribution));
      expect(entry.grade).toBe(source.ar.grade);
      // English only where the record has it.
      expect(entry.meaning).toBe(source.en ? clean(source.en.hadeeth) : '');
      expect(entry.titleEn).toBe(source.en ? clean(source.en.title) : '');
      expect(INVISIBLE.test(entry.text + entry.meaning + entry.title)).toBe(false);
    }
  });

  it('ships only the grades admitted', () => {
    for (const entry of hadith) expect(['صحيح', 'حسن', 'صحيح لغيره']).toContain(entry.grade);
  });

  it('cites numbers the record states, or a named copy of the collection confirms', () => {
    for (const entry of hadith) {
      for (const reference of entry.references) {
        const stated = record(entry).ar.reference.includes(`(${reference.number})`);
        expect(stated || reference.checkedAgainst?.startsWith('https://'), entry.id).toBe(true);
      }
      expect(entry.checkedAgainst).toBe(
        `https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=${entry.record}`,
      );
      expect(entry.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('places every entry on Home, in reminders, or both', () => {
    for (const entry of ENCOURAGEMENT) {
      expect(entry.placement.home || entry.placement.reminder, entry.id).toBe(true);
    }
  });

  it('points every ayah at a real place, within one surah', () => {
    for (const entry of ENCOURAGEMENT) {
      if (entry.kind !== 'ayah') continue;
      expect(entry.surah).toBeGreaterThanOrEqual(1);
      expect(entry.surah).toBeLessThanOrEqual(SURAH_COUNT);
      expect(entry.from).toBeGreaterThanOrEqual(1);
      expect(entry.to).toBeGreaterThanOrEqual(entry.from);
      expect(entry.to).toBeLessThanOrEqual(getSurah(entry.surah).ayahCount);
    }
  });
});
