// What the encouragement card shows beside a narration: in the English interface, hadeethenc's
// English where the record has it; otherwise the Arabic attribution and grade, and no meaning line.
// Records with no English (66227, 65256) are on Home too. Pure.

import type { HadithEntry } from '@/content/encouragement';
import { withHonorifics } from '@/content/honorifics';

export interface Caption {
  /** The English meaning, or null when none is shown. */
  readonly meaning: string | null;
  readonly attribution: string;
  readonly grade: string;
}

export function captionOf(entry: HadithEntry, english: boolean): Caption {
  return {
    meaning: english && entry.meaning !== '' ? entry.meaning : null,
    attribution:
      english && entry.attributionEn !== ''
        ? entry.attributionEn
        : withHonorifics(entry.attribution),
    grade: english && entry.gradeEn !== '' ? entry.gradeEn : entry.grade,
  };
}
