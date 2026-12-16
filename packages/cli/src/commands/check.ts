import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { checkManagedFiles } from '../checks/files.ts';
import { checkGitPaths } from '../checks/gitPaths.ts';
import { checkTsconfig } from '../checks/tsconfig.ts';
import { createResult } from '../checks/types.ts';
import { checkToolchainVersions, checkVersions } from '../checks/versions.ts';
import { loadInstalledBaseline } from '../core/baseline.ts';
import { findRepoRoot, MANIFEST_FILE, readManifest } from '../core/manifest.ts';
import { renderRepository } from '../core/project.ts';

import type { CheckResult } from '../checks/types.ts';

export interface CheckReport {
  repoRoot: string;
  results: CheckResult[];
  ok: boolean;
}

/**
 * 核对仓库是否符合工程外壳：清单、依赖版本、托管文件、package.json 工具链字段、tsconfig 偏离、Git 路径大小写，
 * 并列出已登记的例外。ESLint 规则的偏离由 @vue-devkit/config 的 ESLint 预设在 lint 时核对。
 * @param cwd 仓库内任意目录
 */
export const runCheck = async (cwd: string): Promise<CheckReport> => {
  const repoRoot = findRepoRoot(cwd);
  if (!repoRoot) throw new Error(`未找到 ${MANIFEST_FILE}：请在接入工具链的仓库中执行`);
  const manifest = readManifest(repoRoot);
  const { baseline, source } = loadInstalledBaseline(repoRoot);
  const repoName =
    (JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8')) as { name?: string }).name ??
    'app';
  const expected = await renderRepository({ manifest, baseline, repoName });

  const toolchain = checkToolchainVersions(repoRoot, manifest);
  toolchain.notes.push(`基线来自 ${source}`);

  const exceptions = createResult('已登记的例外');
  for (const entry of manifest.exceptions) {
    const scope = entry.project ? `[${entry.project}] ` : '';
    const review = entry.review ? `；复查：${entry.review}` : '';
    exceptions.notes.push(`${scope}${entry.id}：${entry.reason}${review}`);
  }

  const results = [
    toolchain,
    checkVersions(repoRoot, manifest, baseline),
    checkManagedFiles(repoRoot, manifest, baseline, expected),
    checkTsconfig(repoRoot, manifest, expected),
    checkGitPaths(repoRoot),
    exceptions,
  ];
  return { repoRoot, results, ok: results.every(result => result.errors.length === 0) };
};

export const printReport = ({ results, ok }: CheckReport): void => {
  for (const result of results) {
    if (result.errors.length === 0 && result.notes.length === 0) continue;
    const status = result.errors.length > 0 ? '✗' : '✓';
    console.log(`${status} ${result.name}`);
    for (const error of result.errors) console.log(`    ✗ ${error}`);
    for (const note of result.notes) console.log(`    · ${note}`);
  }
  console.log(ok ? '\n工程外壳检查通过' : '\n工程外壳检查未通过，请按上面的提示修复');
};
