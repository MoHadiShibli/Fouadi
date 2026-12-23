// What the learner writes on the feedback page, on its way to the support inbox
// (scripts/feedback/Code.gs). A note is kept on the device until the inbox says it has it: with no
// connection it waits, and FeedbackSync sends it later.

import { uuid } from 'expo';
import Storage from 'expo-sqlite/kv-store';

const KEY = 'fouadi.feedback.v1';
/** The script's address once deployed (docs/release.md). */
const INBOX =
  'https://script.google.com/macros/s/AKfycbwBX173bhB7v3_GA5rqTCEmw2rcQz3JbM2yXXGmV2epzqW_nQB9svZ_SjuDRj7kOWQ7/exec';
/** The script starts from cold, then mails: a few seconds, and more on a slow connection. */
const TIME_LIMIT = 30_000;
/** As much as the script mails. */
export const FEEDBACK_MAX = 5000;

export const FEEDBACK_KINDS = ['bug', 'content', 'idea'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export interface FeedbackNote {
  readonly kind: FeedbackKind | null;
  readonly text: string;
  /** Where to answer; empty when no answer is asked for. */
  readonly email: string;
  /** Fouadi's version and the phone's model. */
  readonly about: string;
}
/** The id stays the same however often the note is sent, so the script mails it once. */
type Waiting = FeedbackNote & { readonly id: string };

function load(): readonly Waiting[] {
  try {
    const value = JSON.parse(Storage.getItemSync(KEY) ?? '[]') as unknown;
    return Array.isArray(value) ? (value as Waiting[]) : [];
  } catch {
    return [];
  }
}

let waiting = load();

function keep(notes: readonly Waiting[]): void {
  if (notes.length === 0) Storage.removeItemSync(KEY);
  else Storage.setItemSync(KEY, JSON.stringify(notes));
  waiting = notes;
}

/** Whether the inbox took the note. Google says 200 for a script that failed, too. */
async function arrives(note: Waiting): Promise<boolean> {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), TIME_LIMIT);
  try {
    const response = await fetch(INBOX, {
      method: 'POST',
      // Without it the phone names no type, and the script has to guess how the Arabic is written.
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(note),
      signal: limit.signal,
    });
    return response.ok && (await response.text()) === 'ok';
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function sendAll(): Promise<void> {
  // Looked up each time: a note may join while another is on its way.
  for (let note = waiting[0]; note; note = waiting[0]) {
    if (!(await arrives(note))) return;
    const { id } = note;
    keep(waiting.filter((other) => other.id !== id));
  }
}

let sending: Promise<void> | null = null;

/** Sends what waits, oldest first, until one does not arrive. */
export function sendWaiting(): Promise<void> {
  sending ??= sendAll().finally(() => {
    sending = null;
  });
  return sending;
}

/** Keeps the note and sends it; false when it is still waiting. */
export async function sendFeedback(note: FeedbackNote): Promise<boolean> {
  const id = uuid.v4();
  keep([...waiting, { id, ...note }]);
  await sendWaiting();
  return !waiting.some((other) => other.id === id);
}
