import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { checkRelativePath } from './paths.ts';
import { isValidVersion } from './version.ts';

/** 项目清单文件名，位于仓库根目录（单项目或 monorepo 工作区根目录）。 */
export const MANIFEST_FILE = 'vue-devkit.json';

export const UI_LIBRARIES = ['element-plus', 'vant', 'none'] as const;
export type UiLibrary = (typeof UI_LIBRARIES)[number];

/** 应用的能力选项：决定模板片段与配置预设，升级时按它重新生成托管文件。 */
export interface AppFeatures {
  /** 组件库。vant 同时启用移动端 px → vw 换算。 */
  ui: UiLibrary;
  router: boolean;
  pinia: boolean;
  i18n: boolean;
  /** 源码包含 TSX。 */
  tsx: boolean;
  /** 单元与组件测试（Vitest）。 */
  unitTest: boolean;
  /** 端到端测试（Playwright）。 */
  e2e: boolean;
  /** 生成 legacy 产物，兼容旧浏览器（模板的 browserslist 为 Chrome 64 / iOS 12 起）。 */
  legacy: boolean;
}

/** 公共库（monorepo 的 packages/*）的能力选项。 */
export interface LibraryFeatures {
  /** 包含 Vue 组件。 */
  vue: boolean;
  unitTest: boolean;
}

export type ProjectEntry =
  { type: 'app'; features: AppFeatures } | { type: 'library'; features: LibraryFeatures };

/**
 * 例外：项目有意偏离工程外壳的地方，必须写明原因，check 时列出来提醒定期复查。
 * id 的格式：
 * - `eslint:<规则名>`：在 eslint.config.js 中关闭了预设规则（由 ESLint 预设在加载时核对）；
 * - `tsconfig:<选项路径>`：覆盖了 tsconfig 预设中的选项，如 `tsconfig:vueCompilerOptions.strictVModel`；
 * - `version:<包名>`：受基线管理的依赖使用了不同版本。
 */
export interface ExceptionEntry {
  id: string;
  /**
   * 只对这个项目生效（相对仓库根目录的路径，如 apps/admin；monorepo 中 "." 表示工作区根目录）。
   * 不写表示全局生效：version 例外此时也允许共享的 catalog / overrides 偏离基线。
   */
  project?: string;
  /** 为什么需要这个例外。 */
  reason: string;
  /** 什么条件下复查或恢复，如「Element Plus 修复 v-model 类型后恢复」。 */
  review?: string;
}

export interface Manifest {
  $schema?: string;
  /** 最近一次 create / upgrade 使用的工具链版本。 */
  version: string;
  layout: 'single' | 'monorepo';
  /** monorepo 内部包的 npm scope，如 '@acme'。 */
  scope?: string;
  /** 项目路径（相对仓库根目录，单项目为 '.'）→ 类型与能力。 */
  projects: Record<string, ProjectEntry>;
  /** 项目已接管的托管文件（相对仓库根目录，只能登记托管文件），升级时不覆盖、检查时不比对内容。 */
  ownedFiles: string[];
  exceptions: ExceptionEntry[];
}

/** 从目录向上查找清单所在的仓库根目录。 */
export const findRepoRoot = (from: string): string | undefined => {
  let current = resolve(from);
  for (;;) {
    if (existsSync(join(current, MANIFEST_FILE))) return current;
    const parent = dirname(current);
    if (parent === current) return undefined;
    current = parent;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 各类项目 features 的字段与取值；与 schema/manifest.schema.json 保持一致。 */
const FEATURE_SCHEMA: Record<ProjectEntry['type'], Record<string, readonly unknown[]>> = {
  app: {
    ui: UI_LIBRARIES,
    router: [true, false],
    pinia: [true, false],
    i18n: [true, false],
    tsx: [true, false],
    unitTest: [true, false],
    e2e: [true, false],
    legacy: [true, false],
  },
  library: { vue: [true, false], unitTest: [true, false] },
};

/** monorepo 内部包的 npm scope。 */
export const SCOPE_PATTERN = /^@[a-z0-9][a-z0-9._-]*$/;

const EXCEPTION_ID = /^(eslint|tsconfig|version):\S+$/;

const validateFeatures = (
  path: string,
  type: ProjectEntry['type'],
  features: unknown,
): string[] => {
  const where = `projects["${path}"].features`;
  if (!isRecord(features)) return [`${where} 必须是对象`];
  const schema = FEATURE_SCHEMA[type];
  const problems: string[] = [];
  for (const [key, allowed] of Object.entries(schema)) {
    if (!(key in features)) problems.push(`${where} 缺少 ${key}`);
    else if (!allowed.includes(features[key])) {
      problems.push(
        `${where}.${key} 只能是 ${allowed.map(item => JSON.stringify(item)).join(' / ')}`,
      );
    }
  }
  for (const key of Object.keys(features)) {
    if (!(key in schema)) problems.push(`${where} 不支持 ${key}`);
  }
  return problems;
};

const validateProjects = (layout: unknown, projects: unknown): string[] => {
  if (!isRecord(projects) || Object.keys(projects).length === 0) {
    return ['projects 至少包含一个项目'];
  }
  const problems: string[] = [];
  const seen = new Map<string, string>();
  for (const [path, entry] of Object.entries(projects)) {
    if (layout === 'single') {
      if (path !== '.') problems.push(`单项目布局的 projects 只能包含 "."，不能包含 "${path}"`);
    } else if (path === '.' || path === 'root') {
      problems.push(`monorepo 的项目路径不能是 "${path}"（根目录是工作区本身）`);
    } else {
      const problem = checkRelativePath(path);
      if (problem) problems.push(`projects["${path}"]：${problem}`);
    }
    // Windows 与 macOS 默认不区分大小写，只差大小写的两个路径会指向同一目录
    const folded = path.toLowerCase();
    const previous = seen.get(folded);
    if (previous !== undefined)
      problems.push(`projects["${path}"] 与 "${previous}" 只有大小写不同`);
    seen.set(folded, path);
    if (!isRecord(entry) || (entry.type !== 'app' && entry.type !== 'library')) {
      problems.push(`projects["${path}"].type 只能是 app 或 library`);
    } else {
      problems.push(...validateFeatures(path, entry.type, entry.features));
    }
  }
  return problems;
};

const validateExceptions = (exceptions: unknown, projects: unknown): string[] => {
  if (!Array.isArray(exceptions)) return ['exceptions 必须是数组'];
  const problems: string[] = [];
  const projectPaths = isRecord(projects) ? Object.keys(projects) : [];
  const seen = new Set<string>();
  exceptions.forEach((entry: unknown, index) => {
    const where = `exceptions[${String(index)}]`;
    if (!isRecord(entry) || typeof entry.id !== 'string' || !EXCEPTION_ID.test(entry.id)) {
      problems.push(`${where}.id 格式应为 eslint:<规则> / tsconfig:<选项路径> / version:<包名>`);
      return;
    }
    if (typeof entry.reason !== 'string' || entry.reason.trim() === '') {
      problems.push(`${where}（${entry.id}）必须写明 reason`);
    }
    if (entry.review !== undefined && typeof entry.review !== 'string') {
      problems.push(`${where}（${entry.id}）的 review 必须是字符串`);
    }
    if (entry.project !== undefined) {
      // 单项目时根目录就是唯一的项目 "."；monorepo 时 "." 表示工作区根目录的 package.json
      if (
        typeof entry.project !== 'string' ||
        (entry.project !== '.' && !projectPaths.includes(entry.project))
      ) {
        problems.push(`${where}（${entry.id}）的 project 不是清单中的项目`);
      }
    }
    const key = `${typeof entry.project === 'string' ? entry.project : '*'}|${entry.id}`;
    if (seen.has(key)) problems.push(`${where}（${entry.id}）重复登记`);
    seen.add(key);
  });
  return problems;
};

/** 校验清单结构，返回问题列表（为空表示合法）。规则与 schema/manifest.schema.json 一致。 */
export const validateManifest = (value: unknown): string[] => {
  if (!isRecord(value)) return ['清单必须是 JSON 对象'];
  const problems: string[] = [];
  if (typeof value.version !== 'string' || !isValidVersion(value.version)) {
    problems.push('version 必须是 SemVer 版本号（如 1.2.3）');
  }
  if (value.layout !== 'single' && value.layout !== 'monorepo') {
    problems.push('layout 只能是 single 或 monorepo');
  }
  if (
    value.scope !== undefined &&
    (typeof value.scope !== 'string' || !SCOPE_PATTERN.test(value.scope))
  ) {
    problems.push('scope 格式应为 @名称（小写字母、数字、. _ -）');
  }
  if (value.layout === 'single' && value.scope !== undefined)
    problems.push('单项目布局不使用 scope');
  problems.push(...validateProjects(value.layout, value.projects));
  if (!Array.isArray(value.ownedFiles)) {
    problems.push('ownedFiles 必须是数组');
  } else {
    value.ownedFiles.forEach((path: unknown, index) => {
      const problem = typeof path === 'string' ? checkRelativePath(path) : '必须是字符串';
      if (problem) problems.push(`ownedFiles[${String(index)}]：${problem}`);
    });
  }
  problems.push(...validateExceptions(value.exceptions, value.projects));
  const known = new Set([
    '$schema',
    'version',
    'layout',
    'scope',
    'projects',
    'ownedFiles',
    'exceptions',
  ]);
  for (const key of Object.keys(value)) {
    if (!known.has(key)) problems.push(`不支持的字段 ${key}`);
  }
  return problems;
};

/** 读取清单原始内容（不校验结构），供 upgrade 在执行迁移前使用：旧版本的清单可能不符合当前结构。 */
export const readManifestRaw = (repoRoot: string): Record<string, unknown> => {
  const file = join(repoRoot, MANIFEST_FILE);
  let value: unknown;
  try {
    value = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(
      `${MANIFEST_FILE} 不是合法的 JSON：${error instanceof Error ? error.message : String(error)}`,
      {
        cause: error,
      },
    );
  }
  if (!isRecord(value)) throw new Error(`${MANIFEST_FILE} 必须是 JSON 对象`);
  return value;
};

/** 确认清单结构合法并返回；不合法时抛出包含全部问题的错误。 */
export const assertManifest = (value: unknown): Manifest => {
  const problems = validateManifest(value);
  if (problems.length > 0) {
    throw new Error(`${MANIFEST_FILE} 格式有误：\n  ${problems.join('\n  ')}`);
  }
  return value as Manifest;
};

export const readManifest = (repoRoot: string): Manifest =>
  assertManifest(readManifestRaw(repoRoot));

/** 清单文件内容（两空格缩进、末尾换行）。 */
export const serializeManifest = (manifest: Manifest): string =>
  `${JSON.stringify(manifest, null, 2)}\n`;

export const writeManifest = (repoRoot: string, manifest: Manifest): void => {
  writeFileSync(join(repoRoot, MANIFEST_FILE), serializeManifest(manifest));
};

/** 某个项目适用的例外（不限项目的，加上限定为该项目的）。用于 ESLint 规则与 tsconfig 选项。 */
export const exceptionsFor = (manifest: Manifest, projectPath: string): ExceptionEntry[] =>
  manifest.exceptions.filter(entry => entry.project === undefined || entry.project === projectPath);

/**
 * 某一作用域登记的例外 id（去掉前缀），如 version 例外的包名。
 * - scope 为 null：只取不限项目的「全局」例外，它们同时作用于共享的 pnpm-workspace.yaml（catalog、overrides）；
 * - scope 为项目路径：全局例外加上限定为该项目的例外，只作用于该项目 package.json 中直接声明的依赖。
 *   monorepo 中 "." 表示工作区根目录的 package.json。
 */
export const exceptionIds = (
  manifest: Manifest,
  prefix: 'eslint' | 'tsconfig' | 'version',
  scope: string | null,
): Set<string> =>
  new Set(
    manifest.exceptions
      .filter(entry => entry.project === undefined || (scope !== null && entry.project === scope))
      .filter(entry => entry.id.startsWith(`${prefix}:`))
      .map(entry => entry.id.slice(prefix.length + 1)),
  );
