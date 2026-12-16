/**
 * 把数值限制在 [min, max] 区间内。
 * @param value 原始值
 * @param min 下限
 * @param max 上限（应不小于 min）
 */
export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);
