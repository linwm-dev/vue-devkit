import { posix } from 'node:path';
import { format } from 'prettier';

import { CLI_VERSION } from './baseline.ts';
import { applyKitFields, kitPackageFields } from './packageJson.ts';
import { PRETTIER_OPTIONS } from './prettierOptions.ts';
import { deepMerge, renderLayers, resolveBaselineVersions } from './render.ts';
import { formatYamlMap } from './workspace.ts';

import type { Baseline } from './baseline.ts';
import type { AppFeatures, LibraryFeatures, Manifest, ProjectEntry } from './manifest.ts';
import type { RenderedFile, TemplateContext } from './render.ts';

/** package.json 片段中 @vue-devkit/* 依赖写 "toolchain"，渲染时替换为工具链版本、catalog: 或本地包。 */
const TOOLCHAIN_PLACEHOLDER = 'toolchain';

/** 每个项目的模板变量（只影响 seed 文件；托管文件只依赖 features，保证 check 时可以重新渲染比对）。 */
export interface ProjectVars {
  /** package.json#name */
  name: string;
  /** 页面标题等展示名称。 */
  title: string;
  /** 开发服务器端口。 */
  port: string;
}

export interface RenderOptions {
  manifest: Manifest;
  baseline: Baseline;
  /** 仓库名（单项目即 package.json#name）。 */
  repoName: string;
  /** 项目路径 → 变量；缺少时用默认值（check / upgrade 只用托管文件，不受影响）。 */
  vars?: Record<string, ProjectVars>;
  /**
   * 本地开发与验证用：@vue-devkit/* 依赖改为指向本地打包产物（包名 → file: 路径），不经过 npm 仓库。
   */
  localPackages?: Record<string, string>;
}

const appLayers = (features: AppFeatures): string[] => [
  'app',
  ...(features.ui === 'none' ? [] : [`ui-${features.ui}`]),
  ...(features.router ? ['router'] : []),
  ...(features.pinia ? ['pinia'] : []),
  ...(features.i18n ? ['i18n'] : []),
  ...(features.tsx ? ['tsx'] : []),
  ...(features.unitTest ? ['unit-test'] : []),
  ...(features.e2e ? ['e2e'] : []),
];

const libraryLayers = (features: LibraryFeatures): string[] => [
  'library',
  ...(features.vue ? ['library-vue'] : []),
  ...(features.unitTest ? ['library-unit-test'] : []),
];

export const layersFor = (entry: ProjectEntry): string[] =>
  entry.type === 'app' ? appLayers(entry.features) : libraryLayers(entry.features);

/** 模板条件：布尔能力直接作为 flag，ui 作为 key=value。 */
const featureContext = (entry: ProjectEntry): TemplateContext => ({
  app: entry.type === 'app',
  library: entry.type === 'library',
  ...entry.features,
});

const defaultVars = (path: string, repoName: string, index: number): ProjectVars => {
  const base = path === '.' ? repoName : posix.basename(path);
  return { name: base, title: base, port: String(5173 + index) };
};

type JsonObject = Record<string, unknown>;

/** package.json 顶层字段的书写顺序（参照 npm 文档的字段顺序），模板层合并后按它重排。 */
const PACKAGE_KEY_ORDER = [
  'name',
  'version',
  'private',
  'description',
  'type',
  'files',
  'main',
  'types',
  'exports',
  'scripts',
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'peerDependenciesMeta',
  'browserslist',
  'engines',
  'packageManager',
  'prettier',
];

const sortPackageKeys = (pkg: JsonObject): JsonObject => {
  const rank = (key: string) => {
    const index = PACKAGE_KEY_ORDER.indexOf(key);
    return index === -1 ? PACKAGE_KEY_ORDER.length : index;
  };
  return Object.fromEntries(Object.entries(pkg).sort(([a], [b]) => rank(a) - rank(b)));
};

/**
 * 渲染整个仓库应有的文件（路径相对仓库根目录），并按 Prettier 预设格式化。create 写入全部文件；check / upgrade 只使用托管与合并文件。
 */
export const renderRepository = async (
  options: RenderOptions,
): Promise<Map<string, RenderedFile>> => {
  const { manifest, baseline, repoName, vars = {}, localPackages } = options;
  const monorepo = manifest.layout === 'monorepo';
  const files = new Map<string, RenderedFile>();
  const usedBaseline = new Set<string>();
  const packageJsons = new Map<string, JsonObject>();

  const common: TemplateContext = {
    monorepo,
    single: !monorepo,
    repoName,
    scope: manifest.scope ?? '',
    nvmrc: baseline.toolchain.nvmrc,
    toolchainVersion: CLI_VERSION,
  };

  const collect = (prefix: string, rendered: Map<string, RenderedFile>) => {
    for (const [path, file] of rendered) {
      const target = prefix === '.' ? path : `${prefix}/${path}`;
      if (path === 'package.json') {
        packageJsons.set(target, JSON.parse(file.content) as JsonObject);
      } else {
        files.set(target, file);
      }
    }
  };

  const projectPaths = Object.keys(manifest.projects);
  if (monorepo) {
    collect(
      '.',
      renderLayers(['repo', 'workspace'], { ...common, name: repoName, title: repoName }),
    );
  }
  projectPaths.forEach((path, index) => {
    const entry = manifest.projects[path];
    if (!entry) return;
    const projectVars = vars[path] ?? defaultVars(path, repoName, index);
    const context: TemplateContext = {
      ...common,
      ...featureContext(entry),
      ...projectVars,
      // 端到端测试的预览服务端口，与开发服务器错开
      e2ePort: String(Number(projectVars.port) + 1000),
      projectPath: path,
    };
    const layers = layersFor(entry);
    collect(path, renderLayers(monorepo ? layers : ['repo', ...layers], context));
  });

  // package.json：解析基线版本与工具链版本，写入工具链字段
  for (const [path, pkg] of packageJsons) {
    for (const name of resolveBaselineVersions(pkg, baseline, monorepo ? 'catalog' : 'exact')) {
      usedBaseline.add(name);
    }
    for (const field of ['dependencies', 'devDependencies']) {
      const deps = pkg[field] as Record<string, string> | undefined;
      if (!deps) continue;
      for (const [name, spec] of Object.entries(deps)) {
        if (spec !== TOOLCHAIN_PLACEHOLDER) continue;
        deps[name] = localPackages?.[name] ?? (monorepo ? 'catalog:' : CLI_VERSION);
      }
    }
    const projectPath = monorepo && path === 'package.json' ? 'root' : posix.dirname(path);
    const withKit = applyKitFields(pkg, kitPackageFields(manifest, projectPath, baseline));
    files.set(path, {
      content: `${JSON.stringify(sortPackageKeys(withKit), null, 2)}\n`,
      ownership: 'merged',
    });
  }

  // pnpm-workspace.yaml 的 catalog（monorepo）与 overrides 在全部 package.json 解析后才能确定
  const workspaceFile = files.get('pnpm-workspace.yaml');
  if (workspaceFile) {
    const catalog: Record<string, string> = Object.fromEntries(
      [...usedBaseline].map(name => [name, baseline.packages[name] ?? '']),
    );
    if (monorepo && !localPackages) {
      catalog['@vue-devkit/config'] = CLI_VERSION;
      catalog['@vue-devkit/cli'] = CLI_VERSION;
    }
    files.set('pnpm-workspace.yaml', {
      ...workspaceFile,
      content: workspaceFile.content
        .replace('__CATALOG__', formatYamlMap(catalog))
        // 本地打包产物同时写入 overrides：CLI 依赖的 @vue-devkit/config 也要指向本地产物，而不是去仓库下载
        .replace('__OVERRIDES__', formatYamlMap({ ...baseline.overrides, ...localPackages })),
    });
  }

  // 按项目的 Prettier 配置格式化，生成的文件直接通过 prettier --check；托管文件的比对也基于格式化后的内容
  for (const [path, file] of files) {
    files.set(path, { ...file, content: await formatContent(path, file.content) });
  }
  return files;
};

/** Prettier 无法识别的文件类型（.nvmrc、.gitignore 等）原样返回。 */
const formatContent = async (path: string, content: string): Promise<string> => {
  try {
    return await format(content, { ...PRETTIER_OPTIONS, filepath: path });
  } catch (error) {
    if (error instanceof Error && error.name === 'UndefinedParserError') return content;
    throw new Error(
      `格式化 ${path} 失败：${error instanceof Error ? error.message : String(error)}`,
      {
        cause: error,
      },
    );
  }
};

/** 合并两个 package.json 对象（供 add 命令把新项目的依赖并入已有内容时使用）。 */
export const mergePackageJson = deepMerge;
