// Honorific formulas in quoted narrations, shown as their Unicode symbols: «صلى الله عليه وسلم»,
// «رضي الله عنه» and the like are replaced by their symbols, to shorten the texts.
//
// For display only. The stored texts stay as their sources give them (a test holds each narration
// to its fetched record), and text the system draws, such as a notification, keeps the words:
// Android's own Arabic face has only ﷺ and ﷻ, while the app's (ui/Honorifics) draws every symbol
// below. Arabic only (the English keeps its phrases). Never touched: words quoted in «» (the
// Prophet's words stay as they are, vowelled), ayat quoted in ﴿﴾ or {}, and «رضي الله عنهم» stated
// of people (as in «رضي الله عنهم ورضوا عنه»). Pure.

export interface Honorific {
  /** The formula, unvowelled; matched with or without its vowel marks. */
  readonly words: string;
  readonly symbol: string;
}

const symbol = (code: number) => String.fromCharCode(code);

/** Longest first, so «رضي الله عنهما» is never taken for «رضي الله عنه». */
export const HONORIFICS: readonly Honorific[] = [
  { words: 'عليه الصلاة والسلام', symbol: symbol(0xfd4a) },
  { words: 'صلى الله عليه وسلم', symbol: symbol(0xfdfa) },
  { words: 'سبحانه وتعالى', symbol: symbol(0xfdfe) },
  { words: 'تبارك وتعالى', symbol: symbol(0xfd4e) },
  { words: 'رضي الله عنهما', symbol: symbol(0xfd44) },
  { words: 'رضي الله عنهم', symbol: symbol(0xfd43) },
  { words: 'رضي الله عنهن', symbol: symbol(0xfd45) },
  { words: 'رضي الله عنها', symbol: symbol(0xfd42) },
  { words: 'رضي الله عنه', symbol: symbol(0xfd41) },
  { words: 'رحمهم الله', symbol: symbol(0xfd4f) },
  { words: 'رحمه الله', symbol: symbol(0xfd40) },
  { words: 'جل جلاله', symbol: symbol(0xfdfb) },
  { words: 'عز وجل', symbol: symbol(0xfdff) },
];

const MARK = '[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]';
const LETTER = '\\u0621-\\u063A\\u0641-\\u064A\\u0671-\\u06D3';
const MARKS = '\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640';
const GAP = '(?:\\s|[\\u200B-\\u200F])+';
/** Spellings met in the sources: «صلي», «رضى», «ٱلله». */
const FORMS: Readonly<Record<string, string>> = { ى: '[ىي]', ي: '[يى]', ا: '[اٱ]' };
const OPEN = '[(\\-\\u2013\\u2014]';
const CLOSE = '[)\\-\\u2013\\u2014]';

function wordsPattern(words: string): string {
  return [...words]
    .map((char, index) => {
      if (char === ' ') return GAP;
      // «و سلم» is met as often as «وسلم».
      const gap = char === 'و' && (index === 0 || words[index - 1] === ' ') ? '\\s*' : '';
      return `${FORMS[char] ?? char}${MARK}*${gap}`;
    })
    .join('');
}

const FORMULA = new RegExp(
  // A delimiter before the formula («–رضي الله عنهما-», «(صلى الله عليه وسلم)»), or
  // anything but a letter or a mark, so «ورضي» or «برضي» is left alone.
  `(?:(${OPEN})(\\s*)|(^|[^${LETTER}${MARKS}]))` +
    `(${HONORIFICS.map(({ words }) => `(${wordsPattern(words)})`).join('|')})` +
    // Nothing joined after it, so «عنه» is never read inside «عنهما».
    `(?![${LETTER}${MARKS}])(?:(\\s*)(${CLOSE}))?`,
  'g',
);

/** A bracket closes only its own kind; any dash closes a dash. */
const paired = (open: string, close: string) => (open === '(' ? close === ')' : close !== ')');

const plain = (text: string) => text.replace(new RegExp(MARK, 'g'), '');
/** «رضي الله عنهم» as a statement: «قد رضي الله عنهم», «رضي الله عنهم ورضوا عنه». */
const STATED_BEFORE = /(?:^|\s)[وف]?ل?قد\s*$/;
const STATED_AFTER = /^\s*و?رضوا/;
/** «سبحانه وتعالى عما يشركون» is an ayah's statement, not a formula. */
const AYAH_AFTER = /^\s*عما/;

function shorten(text: string, symbols: ReadonlySet<string>): string {
  return text.replace(FORMULA, (match: string, ...args: unknown[]) => {
    // The groups in order: the delimiter before and its gap, or the character before;
    // the formula, then one group per honorific; the gap and delimiter after; offset.
    const groups = args as (string | undefined)[];
    const [open, openGap = '', prefix = '', formula = ''] = groups;
    const which = groups.slice(4, 4 + HONORIFICS.length).findIndex((group) => group !== undefined);
    const [closeGap = '', close] = groups.slice(4 + HONORIFICS.length, 6 + HONORIFICS.length);
    const offset = args[6 + HONORIFICS.length] as number;
    const honorific = HONORIFICS[which];
    if (honorific === undefined || !symbols.has(honorific.symbol)) return match;
    const start = offset + (open?.length ?? 0) + openGap.length + prefix.length;
    const before = plain(text.slice(0, start));
    const after = plain(text.slice(start + formula.length));
    const radi = honorific.words.startsWith('رضي');
    if (radi && (STATED_BEFORE.test(before) || STATED_AFTER.test(after))) return match;
    if (honorific.words === 'سبحانه وتعالى' && AYAH_AFTER.test(after)) return match;
    if (open !== undefined && close !== undefined && paired(open, close)) {
      // A dash may touch the word beside it («الكاتب- رضي الله عنه-»): keep a space.
      const lead = offset > 0 && !/\s/.test(text[offset - 1]!) ? ' ' : '';
      const next = text[offset + match.length];
      const trail = next !== undefined && !/[\s.,،:؛!?»)]/.test(next) ? ' ' : '';
      return lead + honorific.symbol + trail;
    }
    return (
      (open !== undefined ? open + openGap : prefix) +
      honorific.symbol +
      (close !== undefined ? closeGap + close : '')
    );
  });
}

/** Quoted words a narration carries, left as they are: ayat in ﴿…﴾ or {…}, speech in «…». */
const QUOTED = /(﴿[^﴾]*﴾|\{[^}]*\}|«[^»]*»)/;

/**
 * A narration with its honorific formulas shown as their symbols; only those in
 * `symbols` (all by default; SYSTEM_SYMBOLS where Android's own face draws the text).
 */
export function withHonorifics(
  text: string,
  symbols: ReadonlySet<string> = HONORIFIC_SYMBOLS,
): string {
  return text
    .split(QUOTED)
    .map((part, index) => (index % 2 === 1 ? part : shorten(part, symbols)))
    .join('');
}

/** Each symbol back in its words (unvowelled): for checking only. */
export function spelledOut(text: string): string {
  return HONORIFICS.reduce((out, { words, symbol }) => out.split(symbol).join(words), text);
}

/** Every symbol withHonorifics may show: ui/Honorifics draws them in one face. */
export const HONORIFIC_SYMBOLS: ReadonlySet<string> = new Set(HONORIFICS.map((h) => h.symbol));

/** The symbols Android's own Arabic face draws (Noto Naskh 1.08): for notifications. */
export const SYSTEM_SYMBOLS: ReadonlySet<string> = new Set([
  String.fromCharCode(0xfdfa),
  String.fromCharCode(0xfdfb),
]);
