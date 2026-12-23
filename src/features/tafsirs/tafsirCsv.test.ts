import { describe, expect, it } from 'vitest';

import { ordinalOf } from '@/quran/reference';

import { readRecord, tafsirRows } from './tafsirCsv';

/** The Tafsir Center's own columns, as Itqan serves al-Saʿdi, al-Baghawi and al-Tabari. */
const NAMED =
  'المشروع,"نوع المشروع",السورة,"رقم السورة","رقم الآية",الآية,"مرحلة العمل","قابل للنشر",المستخدم,المحتوى,الهامش';

describe('readRecord', () => {
  it('reads plain and quoted fields, with commas, doubled quotes and line breaks inside quotes', () => {
    const text = 'a,b,c\r\n1,"x, ""y""\r\nz",3\n';
    const first = readRecord(text, 0)!;
    expect(first.fields).toEqual(['a', 'b', 'c']);
    const second = readRecord(text, first.next)!;
    expect(second.fields).toEqual(['1', 'x, "y"\r\nz', '3']);
    expect(readRecord(text, second.next)).toBeNull();
  });

  it('reads a last line with no line break, and an empty last field', () => {
    const text = 'a,b\n1,';
    const first = readRecord(text, 0)!;
    expect(readRecord(text, first.next)!.fields).toEqual(['1', '']);
  });
});

describe('tafsirRows', () => {
  it('reads the surah, ayah and text layout', () => {
    expect([...tafsirRows('surah,ayah,text\r\n103,2,"إن الإنسان, لفي خسر"\r\n')]).toEqual([
      { ordinal: ordinalOf(103, 2), text: 'إن الإنسان, لفي خسر' },
    ]);
  });

  it('reads the Tafsir Center’s named columns, after a byte-order mark', () => {
    const text = `﻿${NAMED}\r\nتفسير,مشروع,العصر,103,3,آية,مرحلة,نعم,أحد,"نص ¬حاشية¥",\r\n`;
    expect([...tafsirRows(text)]).toEqual([{ ordinal: ordinalOf(103, 3), text: 'نص ¬حاشية¥' }]);
  });

  it('leaves out a row its publisher has not cleared for publishing', () => {
    const text = `${NAMED}\nتفسير,مشروع,العصر,103,1,آية,مرحلة,لا,أحد,نص,\n`;
    expect([...tafsirRows(text)]).toEqual([]);
  });

  it('refuses a file it cannot read: no surah or text column, or an ayah that does not exist', () => {
    expect(() => [...tafsirRows('a,b\n1,2\n')]).toThrow();
    expect(() => [...tafsirRows('surah,ayah,text\n103,4,x\n')]).toThrow();
    expect(() => [...tafsirRows('surah,ayah,text\n103,two,x\n')]).toThrow();
  });
});
