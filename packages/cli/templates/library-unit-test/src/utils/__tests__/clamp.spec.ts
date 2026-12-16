import { describe, expect, it } from 'vitest';

import { clamp } from '../clamp';

describe('clamp', () => {
  it('区间内的值保持不变', () => {
    expect(clamp(5, 0, 10)).toBe(5);
  });

  it('超出区间时取边界值', () => {
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });
});
