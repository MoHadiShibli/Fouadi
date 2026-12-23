import { describe, expect, it } from 'vitest';

import { crashDetails } from './crashDetails';

describe('crashDetails', () => {
  const error = new TypeError("Cannot read property 'spans' of undefined");
  error.stack = [
    `TypeError: ${error.message}`,
    ...Array.from(
      { length: 40 },
      (_, index) => `    at frame${index} (index.android.bundle:1:${index})`,
    ),
  ].join('\n');

  it('names the app and Android versions, then the error and where it was thrown', () => {
    const text = crashDetails(error, { app: '1.0.0-beta.1', android: 36 });
    const lines = text.split('\n');
    expect(lines[0]).toBe('Fouadi 1.0.0-beta.1, Android 36');
    expect(lines[1]).toBe("TypeError: Cannot read property 'spans' of undefined");
    expect(lines[2]).toBe('    at frame0 (index.android.bundle:1:0)');
  });

  it('keeps the stack short enough to paste', () => {
    const text = crashDetails(error, { app: '1.0.0', android: 36 });
    expect(text.split('\n').length).toBeLessThanOrEqual(2 + 20);
  });

  it('describes something thrown that is not an Error', () => {
    expect(crashDetails('broken', { app: '1.0.0', android: 34 }).split('\n')[1]).toBe('broken');
  });
});
