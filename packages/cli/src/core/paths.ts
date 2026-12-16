import { existsSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';

/** Windows 保留的设备名，不能用作文件或目录名（不区分大小写，带扩展名同样无效）。 */
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

/**
 * 校验清单中的相对路径（项目路径、ownedFiles、例外的 project）：
 * 统一使用 POSIX 分隔符，不允许绝对路径、盘符、空段、`.` / `..` 段，以及 Windows 上无效的名称。
 * 返回问题描述；合法时返回 undefined。
 */
export const checkRelativePath = (path: string): string | undefined => {
  if (path === '') return '路径不能为空';
  if (path.includes('\\')) return '请使用 / 作为路径分隔符';
  if (path.startsWith('/') || /^[a-zA-Z]:/.test(path)) return '必须是相对仓库根目录的路径';
  for (const segment of path.split('/')) {
    if (segment === '' || segment === '.' || segment === '..') {
      return '不能包含空段、"." 或 ".."';
    }
    // eslint-disable-next-line no-control-regex -- 控制字符正是要拒绝的非法字符（Windows 文件名不允许）
    if (/[<>:"|?*\u0000-\u001f]/.test(segment)) return `"${segment}" 包含非法字符`;
    if (/[. ]$/.test(segment)) return `"${segment}" 不能以点或空格结尾（Windows 无法使用）`;
    if (WINDOWS_RESERVED.test(segment)) return `"${segment}" 是 Windows 保留名称`;
  }
  return undefined;
};

/** 离目标最近的已存在路径的真实路径（解析符号链接与 Junction）。 */
const realpathOfNearest = (target: string): string => {
  let current = target;
  while (!existsSync(current)) {
    const parent = dirname(current);
    if (parent === current) return current;
    current = parent;
  }
  return relative(current, target) === ''
    ? realpathSync(current)
    : resolve(realpathSync(current), relative(current, target));
};

const isInside = (root: string, target: string): boolean => {
  const rel = relative(root, target);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};

/**
 * 把仓库内的相对路径解析为绝对路径，并确认它（含经过的符号链接）仍位于仓库根目录内。
 * 所有写文件的操作都经过这里，防止被改坏的清单或指向仓库外的链接导致改动仓库以外的文件。
 */
export const resolveInside = (repoRoot: string, path: string): string => {
  const root = resolve(repoRoot);
  const target = resolve(root, path);
  if (!isInside(root, target) || !isInside(realpathOfNearest(root), realpathOfNearest(target))) {
    throw new Error(`拒绝访问仓库以外的路径：${path}`);
  }
  return target;
};

/**
 * 校验应用 / 公共库名称（同时用作目录名与包名的最后一段）：小写字母开头，只含小写字母、数字与连字符。
 * 不合法时返回问题描述，不做静默修正，避免生成的名称与输入不符。
 */
export const checkProjectName = (name: string): string | undefined => {
  if (!/^[a-z][a-z0-9-]*$/.test(name)) {
    return `名称 "${name}" 只能包含小写字母、数字与连字符，并以字母开头`;
  }
  if (name.length > 50) return `名称 "${name}" 过长（最多 50 个字符）`;
  if (name.endsWith('-')) return `名称 "${name}" 不能以连字符结尾`;
  if (WINDOWS_RESERVED.test(name)) return `名称 "${name}" 是 Windows 保留名称`;
  return undefined;
};
