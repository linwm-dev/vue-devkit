import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

/** 项目清单文件名（由 @vue-devkit/cli 生成与维护，格式见 docs/manifest.md）。 */
export const MANIFEST_FILE = 'vue-devkit.json';

interface ExceptionEntry {
  id: string;
  project?: string;
}

/** 从项目目录向上查找清单（monorepo 中清单位于工作区根目录）。 */
const findManifest = (from: string): string | undefined => {
  let current = resolve(from);
  for (;;) {
    const file = join(current, MANIFEST_FILE);
    if (existsSync(file)) return file;
    const parent = dirname(current);
    if (parent === current) return undefined;
    current = parent;
  }
};

/**
 * 读取适用于该项目的例外 id（如 `eslint:vue/no-v-html`）：不限项目的，以及 project 指向该项目的。
 * 预设只需要知道「哪些偏离已登记」，例外的原因与复查条件由 vue-devkit check 展示。
 * 找不到清单时（未接入 CLI 的项目）返回空集合：此时任何削弱预设规则的写法都会被拒绝。
 * @param projectRoot 项目根目录
 */
export const readExceptionIds = (projectRoot: string): Set<string> => {
  const file = findManifest(projectRoot);
  if (!file) return new Set();
  const projectPath = relative(dirname(file), resolve(projectRoot)).split(sep).join('/') || '.';
  const manifest = JSON.parse(readFileSync(file, 'utf8')) as { exceptions?: ExceptionEntry[] };
  return new Set(
    (manifest.exceptions ?? [])
      .filter(entry => entry.project === undefined || entry.project === projectPath)
      .map(entry => entry.id),
  );
};
