// One Arabic normalizer for matching Qur'an text: the content build uses it to
// find the phrases الحفظ الميسر marks as similar, and search uses it for queries
// and the index, so both always agree. It only ever compares; text shown to the
// learner is never normalized. Pure.

const MARKS = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export function normalizeArabic(text: string): string {
  return text
    .replace(MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeWords(text: string): string[] {
  const normalized = normalizeArabic(text);
  return normalized === '' ? [] : normalized.split(' ');
}
