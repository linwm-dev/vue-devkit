import { existsSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

import { diffKitFields, kitPackageFields } from '../core/packageJson.ts';
import { createResult } from './types.ts';

import type { Baseline } from '../core/baseline.ts';
import type { Manifest } from '../core/manifest.ts';
import type { RenderedFile } from '../core/render.ts';
import type { CheckResult } from './types.ts';

/** 统一换行后比较，避免 Windows 上 autocrlf 造成的误报。 */
const normalize = (text: string) => text.replace(/\r\n/g, '\n');

/** .gitignore 等合并文件中工具链要求存在的行（跳过注释与空行）。 */
export const requiredLines = (content: string): string[] =>
  content
    .split('\n')
    .map(line => line.trim())
    .filter(line => line !== '' && !line.startsWith('#'));

/** 项目的入口配置文件：属于种子文件，但能力启用后必须存在，否则对应的工具无法运行。 */
const ENTRY_CONFIG =
  /(^|\/)(vite|vitest|playwright)\.config\.ts$|(^|\/)(eslint|stylelint)\.config\.js$/;

const dependencyNames = (pkg: Record<string, unknown>): Set<string> =>
  new Set(
    ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'].flatMap(field =>
      Object.keys((pkg[field] ?? {}) as Record<string, string>),
    ),
  );

/**
 * 托管文件与工具链字段：
 * - ownedFiles 只能登记托管文件（合并、种子文件本来就归项目所有或按字段管理）；
 * - managed 文件内容必须与模板一致（ownedFiles 中登记接管的跳过）；
 * - .gitignore 必须包含模板中的规则；
 * - package.json 的工具链字段（engines.node、packageManager、prettier、检查脚本）必须一致，
 *   并包含当前 features 需要的全部依赖（修改 features 后需要手动补齐依赖与文件，upgrade 不切换能力）；
 * - 已启用能力的入口配置文件（vite / vitest / playwright / eslint / stylelint）必须存在。
 */
export const checkManagedFiles = (
  repoRoot: string,
  manifest: Manifest,
  baseline: Baseline,
  expected: Map<string, RenderedFile>,
): CheckResult => {
  const result = createResult('托管文件');
  const owned = new Set(manifest.ownedFiles);
  for (const path of owned) {
    if (expected.get(path)?.ownership !== 'managed') {
      result.errors.push(`ownedFiles 中的 ${path} 不是托管文件：只有托管文件需要登记接管`);
    }
  }
  for (const [path, file] of expected) {
    const full = join(repoRoot, path);
    if (file.ownership === 'managed') {
      // 接管只对托管文件生效；误登记的其他文件（上面已报错）仍按原规则检查，不能借此绕过检查
      if (owned.has(path)) {
        result.notes.push(`${path}：已由项目接管，不做比对`);
        continue;
      }
      if (!existsSync(full)) {
        result.errors.push(`${path}：缺失（执行 vue-devkit upgrade 恢复）`);
      } else if (normalize(readFileSync(full, 'utf8')) !== normalize(file.content)) {
        result.errors.push(
          `${path}：与工具链模板不一致（执行 vue-devkit upgrade 恢复；确需修改时登记到 ownedFiles）`,
        );
      }
    } else if (file.ownership === 'merged' && posix.basename(path) === '.gitignore') {
      const actual = existsSync(full)
        ? new Set(requiredLines(readFileSync(full, 'utf8')))
        : new Set();
      const missing = requiredLines(file.content).filter(line => !actual.has(line));
      if (missing.length > 0) result.errors.push(`${path}：缺少规则 ${missing.join('、')}`);
    } else if (posix.basename(path) === 'package.json') {
      if (!existsSync(full)) {
        result.errors.push(`${path}：缺失`);
        continue;
      }
      const dir = posix.dirname(path);
      const projectPath = manifest.layout === 'monorepo' && dir === '.' ? 'root' : dir;
      const pkg = JSON.parse(readFileSync(full, 'utf8')) as Record<string, unknown>;
      for (const problem of diffKitFields(pkg, kitPackageFields(manifest, projectPath, baseline))) {
        result.errors.push(`${path}：${problem}`);
      }
      const actual = dependencyNames(pkg);
      const missing = [
        ...dependencyNames(JSON.parse(file.content) as Record<string, unknown>),
      ].filter(name => !actual.has(name));
      if (missing.length > 0) {
        result.errors.push(
          `${path}：缺少当前 features 需要的依赖 ${missing.join('、')}（修改 features 后需手动补齐，见 docs/manifest.md）`,
        );
      }
    } else if (ENTRY_CONFIG.test(path) && !existsSync(full)) {
      result.errors.push(`${path}：缺失（当前 features 需要它，可参考新建项目生成的同名文件）`);
    }
  }
  return result;
};
