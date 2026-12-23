// Learner preferences: display choices and the daily review budget. Stored
// apart from the event log; they never change learning history.

import { PRINTS, type MushafSlug } from '@/quran/mushaf/mushafs';

/**
 * The look: Wood (dark) or Stone (light), or as the system's dark or light setting says (only these
 * two themes, chosen by the learner).
 */
export type ThemeChoice = 'system' | 'wood' | 'stone';
export const THEME_CHOICES: readonly ThemeChoice[] = ['system', 'wood', 'stone'];
// In early builds the look was a light or dark mode (saved as `mode`, and before that as `theme`).
const FROM_MODE = new Map<unknown, ThemeChoice>([
  ['system', 'system'],
  ['dark', 'wood'],
  ['light', 'stone'],
]);
/** Digits used in the Arabic interface: Eastern Arabic (٠١٢) or Western (012). */
export type Numerals = 'arab' | 'latn';
export type CalendarPreference = 'hijri' | 'gregorian';
/** How the list of surahs is ordered; the mushaf's order comes first and is the default. */
export type SurahSort = 'mushaf' | 'weakest' | 'due' | 'recent';
export const SURAH_SORTS: readonly SurahSort[] = ['mushaf', 'weakest', 'due', 'recent'];

/** What the daily portion is counted in (not only pages). */
export type PortionUnit = 'ayah' | 'page' | 'hizb' | 'juz';
export const PORTION_UNITS: readonly PortionUnit[] = ['ayah', 'page', 'hizb', 'juz'];
export interface Portion {
  readonly unit: PortionUnit;
  readonly amount: number;
}
/** One weekday's own amounts, when some days differ: memorization may be none, review never. */
export interface DayPlan {
  readonly memorize: Portion | null;
  readonly review: Portion;
}

/**
 * The daily wird (docs/decisions.md#wird). `portion` is the one daily amount; apart, new
 * memorization and review each have their own; then a weekday may have amounts of its own
 * (`week`, indexed by Date.getDay(): Sunday is 0). Off and alike by default.
 */
export interface WirdPlan {
  readonly apart: boolean;
  readonly memorize: Portion;
  readonly review: Portion;
  readonly days: boolean;
  readonly week: readonly DayPlan[];
}

/** The smallest and largest daily portion in each unit: up to ten juz a day in all of them. */
export const PORTION_LIMITS: Readonly<Record<PortionUnit, { min: number; max: number }>> = {
  ayah: { min: 1, max: 300 },
  page: { min: 0.5, max: 200 },
  hizb: { min: 0.5, max: 20 },
  juz: { min: 0.5, max: 10 },
};

/**
 * How the Mushaf tab shows the Qur'an: a mushaf's own pages, or its ayat as text that wraps to the
 * screen. The text flows as one, or goes ayah by ayah when a translation, a tafsir or the
 * transliteration is written under each ayah (`readingOf`).
 */
export type MushafView = 'page' | 'text';
export const MUSHAF_VIEWS: readonly MushafView[] = ['page', 'text'];
/**
 * The script the text views write the ayat in, apart from the print the pages view shows (the print
 * belongs to the pages, and the text has a font of its own): the KFGQPC Hafs typeface, or IndoPak.
 */
export type TextScript = 'hafs' | 'indopak';
export const TEXT_SCRIPTS: readonly TextScript[] = ['hafs', 'indopak'];
/** The Qur'an text's size in the text, in points. */
export const TEXT_SIZES = [18, 20, 22, 24, 26, 28, 32, 36, 40] as const;
/** The size of what is written under each ayah, as a share of its usual size. */
export const MEANING_SCALES = [0.85, 1, 1.15, 1.3, 1.5, 1.7] as const;
// A stored choice of a layout that is not a print falls back to the print inside the app.
const MUSHAF_SLUGS: readonly MushafSlug[] = PRINTS.map((mushaf) => mushaf.slug);

export interface Preferences {
  /** The look (docs/decisions.md#looks). */
  readonly theme: ThemeChoice;
  readonly numerals: Numerals;
  readonly calendar: CalendarPreference;
  /** Size of the suggested daily session, in the unit the learner counts in. */
  readonly portion: Portion;
  readonly wird: WirdPlan;
  /** Longest a memorized passage may go without review, in days (the learner's cycle). */
  readonly reviewCycleDays: number;
  readonly onboarded: boolean;
  /** A tap or a step answered with a small vibration. */
  readonly haptics: boolean;
  /** When the daily reminder comes, in minutes after midnight; null when there is none. */
  readonly reminderTime: number | null;
  /** When the learner last made the first-run pledge (تعاهد), in ms since 1970; null before. */
  readonly pledgedAt: number | null;
  readonly surahSort: SurahSort;
  /** The mushaf the Mushaf tab opens (chosen in Settings). */
  readonly mushaf: MushafSlug;
  /** Tajweed colours in the Mushaf, in the chosen mushaf's own letters. */
  readonly tajweed: boolean;
  readonly mushafView: MushafView;
  readonly textScript: TextScript;
  /** The Qur'an text's size in the text: one of TEXT_SIZES. */
  readonly textSize: number;
  /** Translations under each ayah in the text; null until set: by language (on in English). */
  readonly translation: boolean | null;
  /**
   * The translations shown, in order, by book id (bundled 'sahih-en', 'mukhtasar-en'
   * or a download 'qe:<key>'); null until chosen: by the interface's language.
   */
  readonly translations: readonly string[] | null;
  /** The translations' size: one of MEANING_SCALES. */
  readonly meaningScale: number;
  /** Tafsirs under each ayah in the text. */
  readonly tafsir: boolean;
  /**
   * The tafsirs shown, in order, by book id (bundled 'muyassar', 'mukhtasar' or a download
   * 'it:<slug>'), chosen like the translations.
   */
  readonly tafsirs: readonly string[];
  /** The tafsirs' size: one of MEANING_SCALES. */
  readonly tafsirScale: number;
  /** Transliteration under each ayah in the text; null until set: by language. */
  readonly transliteration: boolean | null;
  /** The transliteration's size: one of MEANING_SCALES. */
  readonly translitScale: number;
  /** The word card's English gloss and transliteration; null until set: by language. */
  readonly wordEnglish: boolean | null;
  /** The Mushaf turns to the page of the ayah being recited (on unless turned off). */
  readonly followRecitation: boolean;
  /**
   * Hiding the page to recite it hides the ayat's numbers too; off unless turned on in the hiding
   * bar.
   */
  readonly hideAyahNumbers: boolean;
  /** Encouragement notifications a day, 0 (off, the default) to ENCOURAGEMENT_MAX. */
  readonly encouragementPerDay: number;
  /** One notification on a day the streak would end, before the day is out. */
  readonly streakGuard: boolean;
  /** Lite mode, for old or slow phones: every feature, fewer effects (docs/decisions.md#lite). */
  readonly lite: boolean;
  /**
   * What the heart wears, a cosmetic the learner chooses: nothing, or a crown of Damascene and
   * Levantine flowers (features/heart/flowers.ts).
   */
  readonly heartStyle: HeartStyle;
}

export const HEART_STYLES = [
  'plain',
  'jasmine',
  'rose',
  'anemone',
  'almond',
  'bougainvillea',
  // The five together, mostly jasmine.
  'bouquet',
] as const;
export type HeartStyle = (typeof HEART_STYLES)[number];

export const ENCOURAGEMENT_MAX = 5;
/** What turning encouragement on starts at: two a day. */
export const ENCOURAGEMENT_DEFAULT = 2;

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  numerals: 'arab',
  calendar: 'hijri',
  portion: { unit: 'page', amount: 2 },
  wird: {
    apart: false,
    memorize: { unit: 'ayah', amount: 5 },
    review: { unit: 'page', amount: 2 },
    days: false,
    week: Array.from({ length: 7 }, () => ({
      memorize: { unit: 'ayah', amount: 5 },
      review: { unit: 'page', amount: 2 },
    })),
  },
  reviewCycleDays: 30,
  onboarded: false,
  haptics: true,
  reminderTime: null,
  pledgedAt: null,
  surahSort: 'mushaf',
  // The one print inside the app: any other would start a large download nobody asked for.
  mushaf: 'madinah-1441',
  tajweed: false,
  mushafView: 'page',
  textScript: 'hafs',
  textSize: 24,
  translation: null,
  translations: null,
  meaningScale: 1,
  tafsir: false,
  tafsirs: ['muyassar'],
  tafsirScale: 1,
  transliteration: null,
  translitScale: 1,
  wordEnglish: null,
  followRecitation: true,
  hideAyahNumbers: false,
  encouragementPerDay: 0,
  streakGuard: false,
  lite: false,
  heartStyle: 'plain',
};

export const MINUTES_PER_DAY = 1440;
export const REVIEW_CYCLE_MIN = 7;
export const REVIEW_CYCLE_MAX = 120;

const clampNumber = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

/** The step nearest a stored number, or the fallback for anything else. */
const nearestStep = (value: unknown, steps: readonly number[], fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value)
    ? steps.reduce((best, step) => (Math.abs(step - value) < Math.abs(best - value) ? step : best))
    : fallback;

const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

/** A valid portion, or `fallback` when its unit cannot be read. */
function portionOr(value: unknown, fallback: Portion): Portion {
  if (typeof value !== 'object' || value === null) return fallback;
  const input = value as Record<string, unknown>;
  const unit = oneOf(input.unit, PORTION_UNITS, fallback.unit);
  if (unit !== input.unit) return fallback;
  const { min, max } = PORTION_LIMITS[unit];
  return { unit, amount: clampNumber(input.amount, min, max, Math.max(min, fallback.amount)) };
}

/** A valid portion; a setting saved before units existed (`dailyPages`) reads as pages. */
function sanitizePortion(value: unknown, dailyPages: unknown): Portion {
  const fallback = DEFAULT_PREFERENCES.portion;
  if (typeof value !== 'object' || value === null) {
    const { min, max } = PORTION_LIMITS.page;
    return { unit: 'page', amount: clampNumber(dailyPages, min, max, fallback.amount) };
  }
  return portionOr(value, fallback);
}

/** A valid plan: seven days always, each with a review amount; a day may have no memorization. */
function sanitizeWird(value: unknown): WirdPlan {
  const fallback = DEFAULT_PREFERENCES.wird;
  const input = (typeof value === 'object' && value !== null ? value : {}) as Record<
    string,
    unknown
  >;
  const memorize = portionOr(input.memorize, fallback.memorize);
  const review = portionOr(input.review, fallback.review);
  const week: readonly unknown[] = Array.isArray(input.week) ? input.week : [];
  return {
    apart: input.apart === true,
    memorize,
    review,
    days: input.days === true,
    week: Array.from({ length: 7 }, (_, k) => {
      const day = (typeof week[k] === 'object' && week[k] !== null ? week[k] : {}) as Record<
        string,
        unknown
      >;
      return {
        memorize: day.memorize === null ? null : portionOr(day.memorize, memorize),
        review: portionOr(day.review, review),
      };
    }),
  };
}

/** Accepts anything (stored JSON, a newer app's format) and returns valid preferences. */
export function sanitizePreferences(value: unknown): Preferences {
  const input = (typeof value === 'object' && value !== null ? value : {}) as Record<
    string,
    unknown
  >;
  return {
    theme: oneOf(
      input.theme,
      THEME_CHOICES,
      FROM_MODE.get(input.mode ?? input.theme) ?? DEFAULT_PREFERENCES.theme,
    ),
    numerals: oneOf(input.numerals, ['arab', 'latn'], DEFAULT_PREFERENCES.numerals),
    calendar: oneOf(input.calendar, ['hijri', 'gregorian'], DEFAULT_PREFERENCES.calendar),
    portion: sanitizePortion(input.portion, input.dailyPages),
    wird: sanitizeWird(input.wird),
    reviewCycleDays: clampNumber(
      input.reviewCycleDays,
      REVIEW_CYCLE_MIN,
      REVIEW_CYCLE_MAX,
      DEFAULT_PREFERENCES.reviewCycleDays,
    ),
    onboarded: input.onboarded === true,
    haptics: input.haptics !== false,
    reminderTime:
      typeof input.reminderTime === 'number' &&
      Number.isInteger(input.reminderTime) &&
      input.reminderTime >= 0 &&
      input.reminderTime < MINUTES_PER_DAY
        ? input.reminderTime
        : null,
    pledgedAt:
      typeof input.pledgedAt === 'number' && Number.isFinite(input.pledgedAt) && input.pledgedAt > 0
        ? input.pledgedAt
        : null,
    surahSort: oneOf(input.surahSort, SURAH_SORTS, DEFAULT_PREFERENCES.surahSort),
    mushaf: oneOf(input.mushaf, MUSHAF_SLUGS, DEFAULT_PREFERENCES.mushaf),
    tajweed: input.tajweed === true,
    // The translation view became the text with translations under its ayat.
    mushafView:
      input.mushafView === 'translation'
        ? 'text'
        : oneOf(input.mushafView, MUSHAF_VIEWS, DEFAULT_PREFERENCES.mushafView),
    // Until chosen, the text keeps the script it was written in before: the chosen print's.
    textScript: oneOf(
      input.textScript,
      TEXT_SCRIPTS,
      typeof input.mushaf === 'string' && input.mushaf.startsWith('indopak') ? 'indopak' : 'hafs',
    ),
    textSize: nearestStep(input.textSize, TEXT_SIZES, DEFAULT_PREFERENCES.textSize),
    translation: typeof input.translation === 'boolean' ? input.translation : null,
    translations: Array.isArray(input.translations)
      ? input.translations.filter((id): id is string => typeof id === 'string' && id !== '')
      : null,
    meaningScale: nearestStep(input.meaningScale, MEANING_SCALES, DEFAULT_PREFERENCES.meaningScale),
    tafsir: input.tafsir === true,
    // Before the tafsirs were a list, one was chosen of two (`tafsirBook`).
    tafsirs: Array.isArray(input.tafsirs)
      ? input.tafsirs.filter((id): id is string => typeof id === 'string' && id !== '')
      : input.tafsirBook === 'mukhtasar'
        ? ['mukhtasar']
        : DEFAULT_PREFERENCES.tafsirs,
    tafsirScale: nearestStep(input.tafsirScale, MEANING_SCALES, DEFAULT_PREFERENCES.tafsirScale),
    transliteration: typeof input.transliteration === 'boolean' ? input.transliteration : null,
    translitScale: nearestStep(
      input.translitScale,
      MEANING_SCALES,
      DEFAULT_PREFERENCES.translitScale,
    ),
    wordEnglish: typeof input.wordEnglish === 'boolean' ? input.wordEnglish : null,
    followRecitation: input.followRecitation !== false,
    hideAyahNumbers: input.hideAyahNumbers === true,
    encouragementPerDay: Math.round(
      clampNumber(input.encouragementPerDay, 0, ENCOURAGEMENT_MAX, 0),
    ),
    streakGuard: input.streakGuard === true,
    lite: input.lite === true,
    heartStyle: oneOf(input.heartStyle, HEART_STYLES, DEFAULT_PREFERENCES.heartStyle),
  };
}
