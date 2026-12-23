// Keeps the encouragement notifications and the streak guard scheduled as the learner's settings
// say. Both are off until the learner turns them on or restores a backup that has them on, which is
// where the device's permission is asked for. A sync compares what is scheduled with what should be
// (./notices) and changes only the difference, and only the app's own: the daily reminder is left to
// ./reminders. Every change runs in the same queue as the daily reminder's.

import { ENCOURAGEMENT, type Encouragement } from '@/content/encouragement';
import { activeDays } from '@/features/streak/streak';
import i18n, { appLanguage, formatAppNumber } from '@/i18n';
import { surahName } from '@/quran/names';
import { ordinalOf } from '@/quran/reference';
import { openContent } from '@/state/contentStore';
import { appStore } from '@/state/deviceStore';
import { preferencesStore } from '@/state/preferencesStore';
import type { Preferences } from '@/storage/preferences';

import {
  changes,
  ENCOURAGEMENT_PREFIX,
  noticeOf,
  STREAK_GUARD_ID,
  type NoticeContext,
} from './notices';
import { planEncouragement, planStreakGuard } from './plan';
import {
  allowed,
  cancelReminder,
  inOrder,
  notifications,
  syncReminder,
  type ReminderResult,
} from './reminders';

/** Encouragement comes between these times (8:00 to 21:00), in minutes after midnight. */
export const WINDOW = { from: 8 * 60, to: 21 * 60 } as const;
/** When the streak guard comes, on a day the streak would end. */
export const GUARD_AT = 21 * 60;

const ENCOURAGEMENT_CHANNEL = 'encouragement';
const GUARD_CHANNEL = 'streak-guard';
/** Raise when what a notification says changes, so those scheduled are sent again. */
const VERSION = 1;

const ITEMS: readonly Encouragement[] = ENCOURAGEMENT.filter((entry) => entry.placement.reminder);
const BY_ID = new Map(ENCOURAGEMENT.map((entry) => [entry.id, entry]));

function context(): NoticeContext {
  const language = appLanguage();
  return {
    english: language === 'en',
    kindLabel: (kind) => i18n.t(`encouragement.kind.${kind}`),
    ayahReference: (surah, from, to) =>
      `${surahName(surah, language)} ${[from, to]
        .filter((n, index) => index === 0 || n !== from)
        .map(formatAppNumber)
        .join('–')}`,
  };
}

/** The plain-script text of each ayah entry among `ids`; none when the database is not at hand. */
async function ayahTexts(ids: readonly string[]): Promise<Map<string, string>> {
  const texts = new Map<string, string>();
  const ayat = ids
    .map((id) => BY_ID.get(id))
    .filter((entry): entry is Extract<Encouragement, { kind: 'ayah' }> => entry?.kind === 'ayah');
  if (ayat.length === 0) return texts;
  try {
    const store = await openContent();
    for (const entry of ayat) {
      const rows = await store.ayat(
        ordinalOf(entry.surah, entry.from),
        ordinalOf(entry.surah, entry.to),
      );
      const text = rows.map((row) => row.simple).join(' ');
      if (text !== '') texts.set(entry.id, text);
    }
  } catch {
    // Without the database, ayat are left out of this sync; the next one adds them.
  }
  return texts;
}

async function scheduled(): Promise<{ id: string; key: string }[]> {
  const all = await notifications().getAllScheduledNotificationsAsync();
  return all.map((request) => ({
    id: request.identifier,
    key: String((request.content.data as { key?: unknown } | null)?.key ?? ''),
  }));
}

async function encouragement(now: number, ask: boolean): Promise<ReminderResult | 'off'> {
  const { encouragementPerDay, reminderTime, streakGuard } =
    preferencesStore.getState().preferences;
  const N = notifications();
  if (encouragementPerDay > 0 && !(await allowed(ask))) return 'denied';
  const plan =
    encouragementPerDay > 0
      ? planEncouragement({
          now,
          perDay: encouragementPerDay,
          ...WINDOW,
          items: ITEMS.map((entry) => entry.id),
          reserved: (reminderTime === null ? 0 : 1) + (streakGuard ? 1 : 0),
        })
      : [];
  if (plan.length > 0) {
    await N.setNotificationChannelAsync(ENCOURAGEMENT_CHANNEL, {
      name: i18n.t('encouragement.channel'),
      importance: N.AndroidImportance.LOW,
    });
  }
  const texts = await ayahTexts(plan.map((slot) => slot.item));
  const language = appLanguage();
  const wanted = plan.flatMap((slot) => {
    const notice = noticeOf(BY_ID.get(slot.item)!, context(), texts.get(slot.item));
    return notice ? [{ ...slot, notice, key: `${slot.item}|${language}|${VERSION}` }] : [];
  });
  const { cancel, add } = changes(await scheduled(), wanted, (id) =>
    id.startsWith(ENCOURAGEMENT_PREFIX),
  );
  for (const id of cancel) await N.cancelScheduledNotificationAsync(id);
  for (const slot of add) {
    await N.scheduleNotificationAsync({
      identifier: slot.id,
      content: {
        title: slot.notice.title,
        body: slot.notice.body,
        data: { url: slot.notice.url, key: slot.key },
      },
      trigger: {
        type: N.SchedulableTriggerInputTypes.DATE,
        date: slot.at,
        channelId: ENCOURAGEMENT_CHANNEL,
      },
    });
  }
  return encouragementPerDay > 0 ? 'scheduled' : 'off';
}

async function guard(now: number, ask: boolean): Promise<ReminderResult | 'off'> {
  const { streakGuard } = preferencesStore.getState().preferences;
  const N = notifications();
  if (streakGuard && !(await allowed(ask))) return 'denied';
  await N.cancelScheduledNotificationAsync(STREAK_GUARD_ID);
  if (!streakGuard) return 'off';
  const { status, replay } = appStore.getState();
  if (status !== 'ready') return 'scheduled';
  const at = planStreakGuard({ now, days: activeDays(replay.reviews, now), at: GUARD_AT });
  if (at === null) return 'scheduled';
  await N.setNotificationChannelAsync(GUARD_CHANNEL, {
    name: i18n.t('streakGuard.channel'),
    importance: N.AndroidImportance.DEFAULT,
  });
  await N.scheduleNotificationAsync({
    identifier: STREAK_GUARD_ID,
    content: {
      title: i18n.t('streakGuard.title'),
      body: i18n.t('streakGuard.body'),
      data: { url: '/log' },
    },
    trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: GUARD_CHANNEL },
  });
  return 'scheduled';
}

/** Plans encouragement again; `ask` when the learner has just turned it on. */
export function syncEncouragement(ask = false): Promise<ReminderResult | 'off'> {
  return inOrder(() => encouragement(Date.now(), ask));
}

/** Plans the streak guard again: at launch, after each save, and when its setting changes. */
export function syncStreakGuard(ask = false): Promise<ReminderResult | 'off'> {
  return inOrder(() => guard(Date.now(), ask));
}

/**
 * At launch: plans both again (their words follow the interface language), and turns
 * off, as far as the setting shows, what the learner has since denied.
 */
export async function syncAtLaunch(): Promise<void> {
  const { encouragementPerDay, streakGuard } = preferencesStore.getState().preferences;
  if (encouragementPerDay === 0 && !streakGuard) return;
  await syncBoth();
}

async function syncBoth(): Promise<void> {
  try {
    if ((await syncEncouragement()) === 'denied') {
      preferencesStore.getState().update({ encouragementPerDay: 0 });
    }
    if ((await syncStreakGuard()) === 'denied') {
      preferencesStore.getState().update({ streakGuard: false });
    }
  } catch {
    // Notifications are a convenience: a failure here must never stop the app.
  }
}

const anyOn = (settings: Preferences) =>
  settings.reminderTime !== null || settings.encouragementPerDay > 0 || settings.streakGuard;

/**
 * Settings came in from a backup, in place of `before`: plans the notifications they ask for, and
 * stops those they turn off. The phone may be new, so its permission is asked for first, as when a
 * reminder is turned on; refused, they show as off.
 */
export async function syncRestored(before: Preferences): Promise<void> {
  const after = preferencesStore.getState().preferences;
  if (!anyOn(before) && !anyOn(after)) return;
  try {
    if (anyOn(after)) await inOrder(() => allowed(true));
    if (after.reminderTime === null) await cancelReminder();
  } catch {
    // As above.
  }
  await syncReminder();
  await syncBoth();
}
