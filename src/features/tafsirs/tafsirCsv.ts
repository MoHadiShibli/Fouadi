// A tafsir as Itqan's asset library serves it: a CSV file, one row per ayah, in one of two layouts.
// Most are `surah,ayah,text`; the Tafsir Center's al-Saʿdi, al-Baghawi and al-Tabari keep its own
// columns, named in Arabic, with «قابل للنشر» saying whether a row may be published. Read a record
// at a time, so the largest file (al-Tabari, 44 MB) is never split into rows all at once. Pure.

import { ordinalOf } from '@/quran/reference';

/** One record from `start`, by RFC 4180's quoting; null at the end of the text. */
export function readRecord(text: string, start: number): { fields: string[]; next: number } | null {
  if (start >= text.length) return null;
  const fields: string[] = [];
  let at = start;
  for (;;) {
    if (text[at] === '"') {
      // Quoted: up to the next lone quote; a doubled quote is one quote.
      let value = '';
      let from = at + 1;
      for (;;) {
        const quote = text.indexOf('"', from);
        if (quote < 0) {
          value += text.slice(from);
          at = text.length;
          break;
        }
        if (text[quote + 1] === '"') {
          value += text.slice(from, quote + 1);
          from = quote + 2;
          continue;
        }
        value += text.slice(from, quote);
        at = quote + 1;
        break;
      }
      fields.push(value);
    } else {
      // Unquoted: up to the next comma or line end.
      let end = at;
      while (end < text.length && text[end] !== ',' && text[end] !== '\n' && text[end] !== '\r') {
        end += 1;
      }
      fields.push(text.slice(at, end));
      at = end;
    }
    if (text[at] === ',') {
      at += 1;
      continue;
    }
    if (text[at] === '\r') at += 1;
    if (text[at] === '\n') at += 1;
    return { fields, next: at };
  }
}

const SURAH = ['surah', 'sura', 'رقم السورة'];
const AYAH = ['ayah', 'aya', 'رقم الآية'];
const TEXT = ['text', 'المحتوى'];
const PUBLISHABLE = 'قابل للنشر';
const YES = 'نعم';

export interface TafsirRow {
  readonly ordinal: number;
  readonly text: string;
}

/**
 * The rows of a tafsir file, in its order. Throws on a file it cannot read: no surah, ayah or
 * text column, or a row naming an ayah that does not exist.
 */
export function* tafsirRows(file: string): Generator<TafsirRow> {
  const text = file.startsWith('﻿') ? file.slice(1) : file;
  const header = readRecord(text, 0);
  if (!header) throw new Error('tafsir: empty file');
  const column = (names: readonly string[]) => {
    const index = header.fields.findIndex((name) => names.includes(name.trim()));
    if (index < 0) throw new Error(`tafsir: no ${names[0]} column`);
    return index;
  };
  const surah = column(SURAH);
  const ayah = column(AYAH);
  const body = column(TEXT);
  const publishable = header.fields.findIndex((name) => name.trim() === PUBLISHABLE);
  let next = header.next;
  for (;;) {
    const record = readRecord(text, next);
    if (!record) return;
    next = record.next;
    const { fields } = record;
    // A blank line, as some files end.
    if (fields.length === 1 && fields[0] === '') continue;
    if (publishable >= 0 && fields[publishable]?.trim() !== YES) continue;
    const ordinal = ordinalOf(Number(fields[surah]), Number(fields[ayah]));
    yield { ordinal, text: fields[body] ?? '' };
  }
}
