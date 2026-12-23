import { describe, expect, it } from 'vitest';

import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';

import { COLOUR_NOTES, MARK_KEYS, MARK_SECTIONS } from './mushafGuide';

describe('the Mushaf guide', () => {
  it('explains every colour it names, each with an example', () => {
    expect(COLOUR_NOTES.map((entry) => entry.key).sort()).toEqual(
      Object.keys(ar.guide.groups).sort(),
    );
    for (const entry of COLOUR_NOTES) {
      expect(entry.examples.length).toBeGreaterThan(0);
      expect(entry.notes.length).toBeGreaterThan(0);
    }
  });

  it('holds the marks in the order the screen names them, in both languages', () => {
    expect(
      MARK_SECTIONS.map((section) => [section.key, section.items.map((item) => item.key)]),
    ).toEqual(Object.entries(MARK_KEYS).map(([section, keys]) => [section, [...keys]]));
    const keys = Object.values(MARK_KEYS).flat().sort();
    expect(Object.keys(ar.guide.names).sort()).toEqual(keys);
    expect(Object.keys(en.guide.names).sort()).toEqual(keys);
  });

  it('gives every quote its place: an ayah, or a page of the Mushaf', () => {
    const entries = [...COLOUR_NOTES, ...MARK_SECTIONS.flatMap((section) => section.items)];
    const notes = [
      ...entries.flatMap((entry) => entry.notes),
      ...MARK_SECTIONS.flatMap((s) => s.notes),
    ];
    for (const note of notes) {
      expect(note.text.trim()).not.toBe('');
      expect('page' in note ? note.page !== '' : note.surah > 0 && note.ayah > 0).toBe(true);
    }
  });
});
