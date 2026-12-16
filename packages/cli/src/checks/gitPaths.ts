import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { GIT_MAX_BUFFER } from '../core/git.ts';
import { createResult } from './types.ts';

import type { CheckResult } from './types.ts';

/**
 * 核对 Git 索引路径与磁盘真实路径的大小写。
 *
 * Windows / macOS 默认文件系统不区分大小写：只改目录或文件名大小写时，Git 索引可能仍是旧写法，
 * 本机一切正常，到区分大小写的 Linux 构建机上才报「找不到模块」。逐个核对已跟踪文件：
 * - 索引里两条路径只差大小写（同一文件被记录两次）；
 * - 索引路径与磁盘上的真实大小写不一致，或文件已不存在。
 * 只读取目录列表，不修改索引与文件；不在 Git 仓库中时跳过。
 */
export const checkGitPaths = (repoRoot: string): CheckResult => {
  const result = createResult('Git 路径大小写');
  let tracked: string[];
  try {
    tracked = execFileSync('git', ['ls-files', '-z'], {
      cwd: repoRoot,
      encoding: 'utf8',
      maxBuffer: GIT_MAX_BUFFER,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\0')
      .filter(Boolean);
  } catch {
    result.notes.push('不是 Git 仓库或未安装 Git，跳过');
    return result;
  }

  /** 目录 → 其下条目名（真实大小写）；目录不存在时为 null。 */
  const entriesCache = new Map<string, string[] | null>();
  const readEntries = (directory: string): string[] | null => {
    if (!entriesCache.has(directory)) {
      try {
        entriesCache.set(directory, readdirSync(join(repoRoot, directory)));
      } catch {
        entriesCache.set(directory, null);
      }
    }
    return entriesCache.get(directory) ?? null;
  };
  const resolveActualPath = (file: string): string | null => {
    const segments: string[] = [];
    for (const segment of file.split('/')) {
      const entries = readEntries(segments.join('/'));
      if (!entries) return null;
      // 先精确匹配；只有大小写不同的同名条目时才退回忽略大小写匹配
      const match =
        entries.find(entry => entry === segment) ??
        entries.find(entry => entry.toLowerCase() === segment.toLowerCase());
      if (match === undefined) return null;
      segments.push(match);
    }
    return segments.join('/');
  };

  const seen = new Map<string, string>();
  for (const file of tracked) {
    const key = file.toLowerCase();
    const previous = seen.get(key);
    if (previous !== undefined) result.errors.push(`索引大小写冲突：${previous} ↔ ${file}`);
    seen.set(key, file);
    const actual = resolveActualPath(file);
    if (actual !== file) result.errors.push(`索引路径不一致：${file} → ${actual ?? '文件不存在'}`);
  }
  result.notes.push(`已核对 ${tracked.length} 个文件`);
  return result;
};
