import { describe, expect, it } from 'vitest';

import { versionCodeOf } from './version.mjs';

describe('versionCodeOf', () => {
  it('grows with every release, a beta before its final version', () => {
    const versions = [
      '1.0.0-beta.1',
      '1.0.0-beta.2',
      '1.0.0-beta.98',
      '1.0.0',
      '1.0.1-beta.1',
      '1.0.1',
      '1.1.0-beta.1',
      '1.1.0',
      '1.99.99',
      '2.0.0-beta.1',
    ];
    const codes = versions.map(versionCodeOf);
    expect(codes).toEqual([...codes].sort((a, b) => a - b));
    expect(new Set(codes).size).toBe(codes.length);
    expect(versionCodeOf('1.0.0-beta.1')).toBe(1_000_001);
    expect(versionCodeOf('1.0.0')).toBe(1_000_099);
  });

  it('refuses a version it cannot order', () => {
    for (const version of ['1.0', '1.0.0-rc.1', '1.0.0-beta.0', '1.0.0-beta.99', '1.100.0', 'x']) {
      expect(() => versionCodeOf(version), version).toThrow(version);
    }
  });
});
