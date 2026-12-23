// What each scheduled notification says, where a tap on it may lead, and what a sync must change.
// Pure: the native side is ./sync.
//
// Notifications are drawn by Android in its own face, so a narration shows only the
// honorific symbols that face draws (ﷺ, ﷻ); the words in «» and the English stay as
// their source gives them. A narration is never cut: the body is the whole text, or,
// when long, hadeethenc's own title for it, and a tap opens the whole. An ayah is in
// the plain script (the Qur'an faces are the app's own), from the content database.

import { ENCOURAGEMENT, type Encouragement } from '@/content/encouragement';
import { SYSTEM_SYMBOLS, withHonorifics } from '@/content/honorifics';

/** A narration longer than this is sent as its title. */
export const SHORT_BODY = 220;
export const ENCOURAGEMENT_PREFIX = 'encouragement-';
export const STREAK_GUARD_ID = 'streak-guard';

export interface NoticeText {
  readonly title: string;
  readonly body: string;
  /** The in-app route a tap opens. */
  readonly url: string;
}

export interface NoticeContext {
  readonly english: boolean;
  /** The kind's label: «حديث», «Hadith»… */
  readonly kindLabel: (kind: Encouragement['kind']) => string;
  /** «القمر ١٧», «Al-Qamar 17–18»… */
  readonly ayahReference: (surah: number, from: number, to: number) => string;
}

const system = (text: string) => withHonorifics(text, SYSTEM_SYMBOLS);

/** The notification for an entry; null for an ayah whose text is not at hand. */
export function noticeOf(
  entry: Encouragement,
  context: NoticeContext,
  ayahText?: string,
): NoticeText | null {
  const url = `/encouragement/${entry.id}`;
  if (entry.kind === 'ayah') {
    if (!ayahText) return null;
    return {
      title: context.ayahReference(entry.surah, entry.from, entry.to),
      body: `﴿${ayahText}﴾`,
      url,
    };
  }
  const label = context.kindLabel(entry.kind);
  if (context.english && entry.meaning !== '') {
    const body =
      entry.meaning.length <= SHORT_BODY || entry.titleEn === '' ? entry.meaning : entry.titleEn;
    return { title: [label, entry.attributionEn].filter(Boolean).join(' · '), body, url };
  }
  const text = system(entry.text);
  return {
    title: [label, system(entry.attribution)].filter(Boolean).join(' · '),
    body: text.length <= SHORT_BODY ? text : system(entry.title),
    url,
  };
}

const ENTRY_ROUTE = /^\/encouragement\/([\w-]+)$/;
const KNOWN = new Set(ENCOURAGEMENT.map((entry) => entry.id));

/** Where a tapped notification may lead: only routes the app sends, for entries it has. */
export function routeOf(data: unknown): string | null {
  const url = (data as { url?: unknown } | null | undefined)?.url;
  if (typeof url !== 'string') return null;
  if (url === '/log') return url;
  const match = ENTRY_ROUTE.exec(url);
  return match && KNOWN.has(match[1]!) ? url : null;
}

export interface Slot {
  readonly id: string;
  /** What it says and in which language: a different key means it is sent again. */
  readonly key: string;
}

/** What a sync cancels and schedules: only the app's own ids, only what differs. */
export function changes<T extends Slot>(
  scheduled: readonly Slot[],
  wanted: readonly T[],
  own: (id: string) => boolean,
): { readonly cancel: string[]; readonly add: T[] } {
  const want = new Map(wanted.map((slot) => [slot.id, slot.key]));
  const have = new Map(scheduled.filter((slot) => own(slot.id)).map((s) => [s.id, s.key]));
  return {
    cancel: [...have].filter(([id, key]) => want.get(id) !== key).map(([id]) => id),
    add: wanted.filter((slot) => have.get(slot.id) !== slot.key),
  };
}
