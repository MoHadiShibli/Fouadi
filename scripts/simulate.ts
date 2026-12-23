// Runs the real engine through synthetic learners so model parameters can be
// judged by their consequences: decay speed, review intervals and daily workload.
// Synthetic behaviour only — these are not predictions about real learners.
//
// Usage: npm run simulate [-- --only=2,3 --densityHalf=10 --penalty=0.6 --dueThreshold=70] Any
// ModelParams / ScheduleParams field can be overridden with --name=value. Section 4 adds a juz read
// from the mushaf every evening, which since v5 changes nothing in memory.

import type { AppEvent } from '@/engine/events';
import { READING_INPUT_VERSION, SESSION_INPUT_VERSION } from '@/engine/events';
import { quality, strengthAt, type MemoryState } from '@/engine/model';
import {
  DEFAULT_MODEL,
  DEFAULT_SCHEDULE,
  MODEL_VERSION,
  type ModelParams,
  type ScheduleParams,
} from '@/engine/params';
import { replay } from '@/engine/replay';
import { buildSchedule, reviewDueAt } from '@/engine/scheduler';
import { applySession } from '@/engine/session';
import { predict } from '@/engine/summary';
import { DAY_MS, HOUR_MS, MINUTE_MS, formatTimestamp } from '@/engine/time';
import { juzSpan } from '@/quran/divisions';
import { rangeOf, spanWords, surahSpan } from '@/quran/ranges';
import { REFERENCE_BUNDLE_ID } from '@/quran/reference';

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((arg) => /^--([\w]+)=(.+)$/.exec(arg))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => [match[1]!, match[2]!]),
);
const override = <T extends object>(defaults: T): T =>
  Object.fromEntries(
    Object.entries(defaults).map(([key, value]) => [key, key in args ? Number(args[key]) : value]),
  ) as T;

const MODEL: ModelParams = override(DEFAULT_MODEL);
const SCHEDULE: ScheduleParams = override(DEFAULT_SCHEDULE);
const sections = new Set((args.only ?? '1,2,3').split(','));

const START = Date.parse('2026-01-01T05:00:00.000Z'); // 08:00 in UTC+3
const fmt = (value: number, digits = 1) => value.toFixed(digits).padStart(6);
const heading = (text: string) => console.log(`\n${text}\n${'─'.repeat(text.length)}`);

console.log(`Model ${MODEL_VERSION}`);
console.log(`Model params: ${JSON.stringify(MODEL)}`);
console.log(`Schedule params: ${JSON.stringify(SCHEDULE)}`);

// 1 ─ Decay shape ------------------------------------------------------------
if (sections.has('1')) {
  heading('1. Strength after a score of 95, by half-life (days since review)');
  const days = [0, 1, 3, 7, 14, 30, 60, 120];
  console.log(`   H \\ day ${days.map((d) => String(d).padStart(6)).join('')}`);
  for (const halfLife of [1, 3, 7, 30, 90, 180]) {
    const state: MemoryState = {
      score: 95,
      halfLife,
      evidence: 0,
      assessedAt: 0,
      lastQuality: 1,
      assessments: 1,
    };
    console.log(
      `  ${String(halfLife).padStart(5)}   ${days.map((d) => fmt(strengthAt(state, d * DAY_MS))).join('')}`,
    );
  }
}

// 2 ─ One passage, reviewed exactly when due ------------------------------------
function followSchedule(label: string, mistakesPer100Words: number) {
  heading(`2. Al-Mulk reviewed whenever due — ${label}`);
  const words = spanWords(surahSpan(67));
  const mistakes = Math.round((mistakesPer100Words * words) / 100);
  const q = quality(mistakes, words, MODEL);
  console.log(`  ${words} words, ${mistakes} mistakes per review (q = ${q.toFixed(2)})`);
  console.log('   review    day  interval  half-life  score');
  let state = applySession(undefined, 1, START, MODEL);
  let review = 1;
  console.log(
    `  ${String(review).padStart(6)} ${fmt(0, 0)} ${fmt(0, 0)}    ${fmt(state.halfLife)}  ${fmt(state.score)}`,
  );
  while (review < 25) {
    // Review the morning after it falls due (at least half a day later).
    const due = Math.max(reviewDueAt(state, SCHEDULE), state.assessedAt + DAY_MS / 2);
    const next = START + Math.ceil((due - START) / DAY_MS) * DAY_MS;
    if (next - START > 730 * DAY_MS) break;
    const interval = (next - (state.lastSessionAt ?? state.assessedAt)) / DAY_MS;
    state = applySession(state, q, next, MODEL);
    review += 1;
    console.log(
      `  ${String(review).padStart(6)} ${fmt((next - START) / DAY_MS, 0)} ${fmt(interval, 0)}    ${fmt(state.halfLife)}  ${fmt(state.score)}`,
    );
  }
}
if (sections.has('2')) {
  followSchedule('always flawless', 0);
  followSchedule('1 mistake per 100 words', 1);
  followSchedule('3 mistakes per 100 words', 3);
}

// 3 ─ Daily workload for a hafiz declaring existing memorization ------------------
function workload(juzFrom: number, juzTo: number, budget: number, totalDays: number) {
  heading(
    `3. Declares juz ${juzFrom}–${juzTo}, ${budget} pages/day, recites the suggestion flawlessly`,
  );
  const ranges = [];
  for (let juz = juzFrom; juz <= juzTo; juz += 1) ranges.push(rangeOf(juzSpan(juz)));
  let id = 0;
  const events: AppEvent[] = [
    {
      type: 'coverage.added',
      id: `sim-${(id += 1)}`,
      v: 1,
      recordedAt: formatTimestamp(START, 180),
      ranges,
      referenceBundleId: REFERENCE_BUNDLE_ID,
    },
  ];
  console.log('    day  suggested  due(pages)  of which new  baseline left');
  for (let day = 0; day < totalDays; day += 1) {
    const now = START + day * DAY_MS;
    const history = replay(events, MODEL);
    const schedule = buildSchedule(history, now, { pages: budget }, SCHEDULE);
    const sum = (list: readonly { pages: number }[]) => list.reduce((s, c) => s + c.pages, 0);
    if (day < 14 || day % 7 === 0) {
      console.log(
        `  ${fmt(day, 0)}  ${fmt(sum(schedule.suggested))}     ${fmt(schedule.duePages)}      ${fmt(
          sum(schedule.due.filter((c) => c.pool === 'consolidation')),
        )}       ${fmt(sum(schedule.baseline))}`,
      );
    }
    for (const candidate of schedule.suggested) {
      const time = formatTimestamp(now + (id % 60) * 60_000, 180);
      events.push({
        type: 'review.logged',
        id: `sim-${(id += 1)}`,
        v: 1,
        recordedAt: time,
        recitedAt: time,
        passages: [{ ...rangeOf(candidate.span), recitations: 1 }],
        mistakes: [{ surah: candidate.surahId, count: 0 }],
        referenceBundleId: REFERENCE_BUNDLE_ID,
        inputVersion: SESSION_INPUT_VERSION,
        prediction: {
          modelVersion: MODEL_VERSION,
          bySurah: [
            {
              surah: candidate.surahId,
              strength: predict(history, candidate.span, Date.parse(time)),
            },
          ],
        },
      });
    }
  }
}
if (sections.has('3')) {
  workload(29, 30, 5, 120);
  workload(21, 30, 10, 120);
}

// 4 ─ A hafiz who recites the suggestion and also reads a juz every day -----------
if (sections.has('4')) {
  heading('4. Declares juz 29–30, 5 pages/day recited, and reads juz 30 every evening');
  const events: AppEvent[] = [
    {
      type: 'coverage.added',
      id: 'sim-declare',
      v: 1,
      recordedAt: formatTimestamp(START, 180),
      ranges: [rangeOf(juzSpan(29)), rangeOf(juzSpan(30))],
      referenceBundleId: REFERENCE_BUNDLE_ID,
    },
  ];
  const juz30 = juzSpan(30);
  let id = 0;
  console.log('    day  recited  due(pages)  longest gap since a recitation (days, juz 29–30)');
  for (let day = 0; day < 120; day += 1) {
    const now = START + day * DAY_MS;
    const history = replay(events, MODEL);
    const schedule = buildSchedule(history, now, { pages: 5 }, SCHEDULE);
    let longest = 0;
    for (let ordinal = juzSpan(29).from; ordinal <= juz30.to; ordinal += 1) {
      const last = history.lastRecitedAt[ordinal]!;
      if (last > 0) longest = Math.max(longest, (now - last) / DAY_MS);
    }
    const recited = schedule.suggested.reduce((sum, c) => sum + c.pages, 0);
    if (day < 10 || day % 10 === 0) {
      console.log(
        `  ${fmt(day, 0)}  ${fmt(recited)}  ${fmt(schedule.duePages)}      ${fmt(longest)}`,
      );
    }
    for (const candidate of schedule.suggested) {
      const time = formatTimestamp(now + (id % 60) * MINUTE_MS, 180);
      events.push({
        type: 'review.logged',
        id: `sim-${(id += 1)}`,
        v: 1,
        recordedAt: time,
        recitedAt: time,
        passages: [{ ...rangeOf(candidate.span), recitations: 1 }],
        mistakes: [{ surah: candidate.surahId, count: 0 }],
        referenceBundleId: REFERENCE_BUNDLE_ID,
        inputVersion: SESSION_INPUT_VERSION,
        prediction: {
          modelVersion: MODEL_VERSION,
          bySurah: [{ surah: candidate.surahId, strength: null }],
        },
      });
    }
    const evening = formatTimestamp(now + 12 * HOUR_MS, 180);
    events.push({
      type: 'review.logged',
      id: `sim-${(id += 1)}`,
      v: 1,
      recordedAt: evening,
      recitedAt: evening,
      passages: [{ ...rangeOf(juz30), recitations: 1 }],
      referenceBundleId: REFERENCE_BUNDLE_ID,
      inputVersion: READING_INPUT_VERSION,
      prediction: null,
    });
  }
}
