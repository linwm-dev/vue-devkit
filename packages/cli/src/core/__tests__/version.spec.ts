import { describe, expect, it } from 'vitest';

import { compareVersions, isValidVersion } from '../version.ts';

describe('compareVersions', () => {
  it('按 SemVer 比较，预发布版本低于正式版本', () => {
    expect(compareVersions('1.2.3', '1.2.3')).toBe(0);
    expect(compareVersions('1.10.0', '1.9.0')).toBeGreaterThan(0);
    expect(compareVersions('1.3.0-beta.1', '1.3.0')).toBeLessThan(0);
    expect(compareVersions('1.3.0-beta.2', '1.3.0-beta.10')).toBeLessThan(0);
    expect(compareVersions('1.3.0-alpha', '1.3.0-alpha.1')).toBeLessThan(0);
    expect(compareVersions('1.3.0+build.5', '1.3.0')).toBe(0);
  });

  it('非法版本号直接报错', () => {
    expect(isValidVersion('abc')).toBe(false);
    expect(() => compareVersions('abc', '1.0.0')).toThrow('SemVer');
  });
});
