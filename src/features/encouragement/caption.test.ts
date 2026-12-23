import { describe, expect, it } from 'vitest';

import { ENCOURAGEMENT, type HadithEntry } from '@/content/encouragement';

import { captionOf } from './caption';

const entry = (id: string) => ENCOURAGEMENT.find((e): e is HadithEntry => e.id === id)!;

describe('the caption beside a narration', () => {
  it('shows hadeethenc’s English in the English interface', () => {
    const shown = entry('hadeethenc-5907');
    expect(captionOf(shown, true)).toEqual({
      meaning: shown.meaning,
      attribution: shown.attributionEn,
      grade: shown.gradeEn,
    });
  });

  it('falls back to the Arabic, with no meaning line, where the record has no English', () => {
    const arabicOnly = entry('hadeethenc-66227');
    expect(arabicOnly.meaning).toBe('');
    expect(captionOf(arabicOnly, true)).toEqual({
      meaning: null,
      attribution: arabicOnly.attribution,
      grade: arabicOnly.grade,
    });
  });

  it('shows the Arabic attribution, its formulas as symbols, in the Arabic interface', () => {
    const shown = entry('hadeethenc-6461');
    const caption = captionOf(shown, false);
    expect(caption.meaning).toBeNull();
    expect(caption.grade).toBe(shown.grade);
    expect(caption.attribution).not.toContain('رضي الله عنه');
    expect(caption.attribution).toContain(String.fromCharCode(0xfd41));
  });
});
