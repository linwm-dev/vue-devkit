import type { Baseline } from './baseline.ts';
import type { Manifest, ProjectEntry } from './manifest.ts';

/**
 * package.json 中由工具链负责的字段。create 写入，upgrade 覆盖，check 要求一致；其余字段归项目所有。
 * 项目需要追加的检查步骤写在 `lint:extra` 脚本里，工具链的 lint 会在最后调用它（不存在时跳过）。
 */
export interface KitPackageFields {
  /** 只出现在仓库根目录 package.json 的字段。 */
  root?: { engines: { node: string }; packageManager: string; prettier: string };
  scripts: Record<string, string>;
}

const STYLELINT =
  'stylelint "**/*.{vue,css,scss,html}" --max-warnings 0 --cache --cache-location node_modules/.cache/stylelint/';
const STYLELINT_FIX =
  'stylelint "**/*.{vue,css,scss,html}" --fix --cache --cache-location node_modules/.cache/stylelint/';
const LINT_EXTRA = 'pnpm run --if-present lint:extra';

const rootFields = (baseline: Baseline): NonNullable<KitPackageFields['root']> => ({
  engines: { node: baseline.toolchain.node },
  packageManager: baseline.toolchain.packageManager,
  prettier: '@vue-devkit/config/prettier',
});

/** 单个应用或公共库自己的检查脚本。prettier 在单项目中随应用执行，在 monorepo 中由根目录统一执行一次。 */
const projectScripts = (entry: ProjectEntry, withPrettier: boolean): Record<string, string> => {
  const usesStyles = entry.type === 'app' || entry.features.vue;
  const unitTest = entry.features.unitTest;
  const e2e = entry.type === 'app' && entry.features.e2e;
  const lint = [
    'eslint . --max-warnings 0',
    ...(usesStyles ? [STYLELINT] : []),
    ...(withPrettier ? ['prettier . --check --cache'] : []),
    LINT_EXTRA,
  ].join(' && ');
  const lintFix = [
    'eslint . --fix',
    ...(usesStyles ? [STYLELINT_FIX] : []),
    ...(withPrettier ? ['prettier . --write --cache'] : []),
  ].join(' && ');
  return {
    lint,
    'lint:fix': lintFix,
    'type-check': 'vue-tsc --build',
    ...(unitTest && { test: 'vitest run' }),
    ...(e2e && { 'test:e2e': 'playwright test' }),
  };
};

/**
 * 计算某个 package.json 应有的工具链字段。
 * @param manifest 项目清单
 * @param path 'root' 表示 monorepo 工作区根目录；其余为 projects 中的项目路径（单项目为 '.'）
 */
export const kitPackageFields = (
  manifest: Manifest,
  path: string,
  baseline: Baseline,
): KitPackageFields => {
  if (manifest.layout === 'monorepo' && path === 'root') {
    return {
      root: rootFields(baseline),
      scripts: {
        lint: 'prettier . --check --cache',
        'lint:fix': 'prettier . --write --cache',
        // 先核对工程外壳，再逐个执行各项目的检查（串行，输出不交错）
        check: 'vue-devkit check && pnpm lint && pnpm -r --workspace-concurrency=1 run check',
      },
    };
  }
  const entry = manifest.projects[path];
  if (!entry) throw new Error(`清单中没有项目 ${path}`);
  const single = manifest.layout === 'single';
  const scripts = projectScripts(entry, single);
  const steps = [
    ...(single ? ['vue-devkit check'] : []),
    'pnpm lint',
    'pnpm type-check',
    ...(scripts.test ? ['pnpm test'] : []),
  ];
  return {
    ...(single && { root: rootFields(baseline) }),
    scripts: { ...scripts, check: steps.join(' && ') },
  };
};

type JsonObject = Record<string, unknown>;

/** 工具链自身的包：固定同版本发布，版本跟随 CLI，不在基线中。 */
export const TOOLCHAIN_PACKAGES = ['@vue-devkit/cli', '@vue-devkit/config'] as const;

/** check 与 upgrade 处理的依赖字段（peerDependencies 是对使用方的声明，不按基线改写）。 */
export const DEPENDENCY_FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
] as const;

/**
 * 不按版本号核对的依赖协议：工作区内部包、本地路径、链接、Git 与压缩包地址等。
 * catalog: 单独解析，不在这里。
 */
export const isNonVersionSpec = (spec: string): boolean =>
  /^(workspace|file|link|portal|git|git\+[a-z]+|github|https?|npm):/.test(spec);

/**
 * 把工具链字段写入 package.json，返回新对象（深拷贝，不修改传入的对象）：
 * 覆盖同名脚本，保留项目自己的其他脚本；engines 只设置 node，保留项目声明的其他引擎。
 */
export const applyKitFields = (pkg: JsonObject, fields: KitPackageFields): JsonObject => {
  const next = structuredClone(pkg);
  next.scripts = { ...(next.scripts as Record<string, string> | undefined), ...fields.scripts };
  if (fields.root) {
    next.engines = {
      ...(next.engines as Record<string, string> | undefined),
      node: fields.root.engines.node,
    };
    next.packageManager = fields.root.packageManager;
    next.prettier = fields.root.prettier;
  }
  return next;
};

/** 比较 package.json 与工具链字段，返回不一致的说明。 */
export const diffKitFields = (pkg: JsonObject, fields: KitPackageFields): string[] => {
  const problems: string[] = [];
  if (fields.root) {
    const engines = (pkg.engines as { node?: string } | undefined)?.node;
    if (engines !== fields.root.engines.node) {
      problems.push(
        `engines.node 应为 "${fields.root.engines.node}"，当前为 "${engines ?? '（缺失）'}"`,
      );
    }
    if (pkg.packageManager !== fields.root.packageManager) {
      problems.push(
        `packageManager 应为 "${fields.root.packageManager}"，当前为 "${typeof pkg.packageManager === 'string' ? pkg.packageManager : '（缺失）'}"`,
      );
    }
    if (pkg.prettier !== fields.root.prettier) {
      problems.push(`prettier 应为 "${fields.root.prettier}"`);
    }
  }
  const scripts = (pkg.scripts ?? {}) as Record<string, string>;
  for (const [name, command] of Object.entries(fields.scripts)) {
    if (scripts[name] !== command) {
      problems.push(`scripts.${name} 应为 "${command}"（追加步骤请写在 lint:extra）`);
    }
  }
  return problems;
};
