import { beforeEach, describe, expect, it, vi } from 'vitest';

const kept = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => void kept.set(key, value),
    removeItemSync: (key: string) => void kept.delete(key),
  },
}));
let ids = 0;
vi.mock('expo', () => ({ uuid: { v4: () => `id-${(ids += 1)}` } }));

const answers =
  vi.fn<(url: string, request: { body: string; headers: object }) => Promise<unknown>>();
vi.stubGlobal('fetch', answers);
const says = (text: string, ok = true) => ({ ok, text: () => Promise.resolve(text) });
const offline = () => Promise.reject(new TypeError('Network request failed'));
const sentTexts = () =>
  answers.mock.calls.map(([, { body }]) => (JSON.parse(body) as { text: string }).text);

/** The app as it starts: what it kept is read again. */
async function launch() {
  vi.resetModules();
  return import('./feedback');
}

const note = { kind: 'bug', text: 'خلل', email: '', about: 'فؤادي 1.0.0' } as const;

beforeEach(() => {
  kept.clear();
  answers.mockReset();
});

describe('sendFeedback', () => {
  it('sends the note as written, and keeps nothing once it has arrived', async () => {
    const { sendFeedback } = await launch();
    answers.mockResolvedValue(says('ok'));
    expect(await sendFeedback(note)).toBe(true);
    const [inbox, { body, headers }] = answers.mock.calls[0]!;
    expect(inbox).toMatch(/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/);
    expect(headers).toEqual({ 'Content-Type': 'application/json; charset=utf-8' });
    expect(JSON.parse(body)).toEqual({ id: expect.any(String) as string, ...note });
    expect(kept.size).toBe(0);
  });

  it('keeps a note with no connection, and sends it under the same id at the next start', async () => {
    const first = await launch();
    answers.mockImplementation(offline);
    expect(await first.sendFeedback(note)).toBe(false);

    const second = await launch();
    answers.mockResolvedValue(says('ok'));
    await second.sendWaiting();
    const [before, after] = answers.mock.calls.map(([, { body }]) => JSON.parse(body) as object);
    expect(after).toEqual(before);
    expect(kept.size).toBe(0);
  });

  it('counts a note as arrived only when the inbox says so', async () => {
    const { sendFeedback } = await launch();
    // Google answers a failed script with a page of its own, and still says 200.
    answers.mockResolvedValue(says('<html>Error</html>'));
    expect(await sendFeedback(note)).toBe(false);
    answers.mockResolvedValue(says('ok', false));
    expect(await sendFeedback({ ...note, text: 'ثانية' })).toBe(false);
    expect(kept.size).toBe(1);
  });

  it('sends what waited first, each note once', async () => {
    const { sendFeedback, sendWaiting } = await launch();
    answers.mockImplementation(offline);
    await sendFeedback({ ...note, text: 'أولى' });
    answers.mockReset();
    answers.mockResolvedValue(says('ok'));
    // Coming back to the app while the form is sending.
    const [arrived] = await Promise.all([
      sendFeedback({ ...note, text: 'ثانية' }),
      sendWaiting(),
      sendWaiting(),
    ]);
    expect(arrived).toBe(true);
    expect(sentTexts()).toEqual(['أولى', 'ثانية']);
    expect(kept.size).toBe(0);
  });

  it('starts empty when what was kept cannot be read', async () => {
    kept.set('fouadi.feedback.v1', '{broken');
    const { sendWaiting } = await launch();
    await sendWaiting();
    expect(answers).not.toHaveBeenCalled();
  });
});
