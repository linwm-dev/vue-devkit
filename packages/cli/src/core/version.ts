/** 工具链版本号（SemVer）的解析与比较，用于清单版本、迁移区间与 CLI 版本的判断。 */

const SEMVER =
  /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/;

interface ParsedVersion {
  core: [number, number, number];
  /** 预发布标识（如 beta.1 → ['beta', '1']）；正式版为空数组。 */
  prerelease: string[];
}

export const isValidVersion = (version: string): boolean => SEMVER.test(version);

const parseVersion = (version: string): ParsedVersion => {
  const match = SEMVER.exec(version);
  if (!match) throw new Error(`版本号 "${version}" 不符合 SemVer 格式（如 1.2.3、1.3.0-beta.1）`);
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    prerelease: match[4]?.split('.') ?? [],
  };
};

/** 预发布标识逐段比较：纯数字按数值，其余按字符串，数字段小于字母段（SemVer 第 11 条）。 */
const compareIdentifiers = (left: string, right: string): number => {
  const leftNumeric = /^\d+$/.test(left);
  const rightNumeric = /^\d+$/.test(right);
  if (leftNumeric && rightNumeric) return Number(left) - Number(right);
  if (leftNumeric !== rightNumeric) return leftNumeric ? -1 : 1;
  return left < right ? -1 : left > right ? 1 : 0;
};

/**
 * 按 SemVer 比较两个版本：返回负数表示 a < b，0 表示相等，正数表示 a > b。
 * 同一 x.y.z 的预发布版本低于正式版本；构建元数据不参与比较。格式不合法时抛出错误。
 */
export const compareVersions = (a: string, b: string): number => {
  const left = parseVersion(a);
  const right = parseVersion(b);
  for (const index of [0, 1, 2] as const) {
    const diff = left.core[index] - right.core[index];
    if (diff !== 0) return diff;
  }
  if (left.prerelease.length === 0 || right.prerelease.length === 0) {
    // 正式版高于预发布版；都是正式版时相等
    return right.prerelease.length - left.prerelease.length;
  }
  const length = Math.max(left.prerelease.length, right.prerelease.length);
  for (let index = 0; index < length; index += 1) {
    const l = left.prerelease[index];
    const r = right.prerelease[index];
    // 前面各段都相同时，段数少的较低
    if (l === undefined) return -1;
    if (r === undefined) return 1;
    const diff = compareIdentifiers(l, r);
    if (diff !== 0) return diff;
  }
  return 0;
};
