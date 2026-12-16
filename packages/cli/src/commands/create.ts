import { execFileSync } from 'node:child_process';
import { basename, resolve } from 'node:path';

import { CLI_VERSION, loadCliBaseline } from '../core/baseline.ts';
import { isEmptyDir, toPackageName, writeFiles } from '../core/fs.ts';
import { SCOPE_PATTERN, writeManifest } from '../core/manifest.ts';
import { checkProjectName, checkRelativePath } from '../core/paths.ts';
import { renderRepository } from '../core/project.ts';

import type { AppFeatures, Manifest } from '../core/manifest.ts';
import type { ProjectVars } from '../core/project.ts';

export interface CreateOptions {
  /** 目标目录（不存在或为空）。 */
  dir: string;
  layout: 'single' | 'monorepo';
  features: AppFeatures;
  /** monorepo：第一个应用的目录名（apps/<appName>），默认 web。 */
  appName?: string;
  /** monorepo：内部包的 npm scope，默认 @<仓库名>。 */
  scope?: string;
  /** 本地打包产物（包名 → file: 依赖），用于验证未发布的工具链。 */
  localPackages?: Record<string, string>;
  /** 不执行 git init。 */
  skipGit?: boolean;
}

export const DEFAULT_FEATURES: AppFeatures = {
  ui: 'element-plus',
  router: true,
  pinia: true,
  i18n: false,
  tsx: false,
  unitTest: true,
  e2e: false,
  legacy: false,
};

/** 创建新项目：生成文件、写入清单、初始化 Git。不安装依赖。返回仓库根目录。 */
export const createProject = async (
  options: CreateOptions,
): Promise<{ repoRoot: string; manifest: Manifest }> => {
  const repoRoot = resolve(options.dir);
  if (!isEmptyDir(repoRoot)) throw new Error(`目录 ${repoRoot} 不为空`);
  const repoName = toPackageName(repoRoot);
  if (repoName === '') {
    throw new Error(`无法从目录名 "${basename(repoRoot)}" 推导包名：请使用以英文字母开头的目录名`);
  }
  const dirProblem = checkRelativePath(basename(repoRoot));
  if (dirProblem) throw new Error(`目录名不可用：${dirProblem}`);
  const monorepo = options.layout === 'monorepo';
  const appName = options.appName ?? 'web';
  const appProblem = checkProjectName(appName);
  if (appProblem) throw new Error(appProblem);
  const projectPath = monorepo ? `apps/${appName}` : '.';
  const scope = monorepo ? (options.scope ?? `@${repoName}`) : undefined;
  if (scope !== undefined && !SCOPE_PATTERN.test(scope)) {
    throw new Error(`scope 格式应为 @名称（小写），当前为 ${scope}`);
  }

  const manifest: Manifest = {
    $schema: './node_modules/@vue-devkit/cli/schema/manifest.schema.json',
    version: CLI_VERSION,
    layout: options.layout,
    ...(scope && { scope }),
    projects: { [projectPath]: { type: 'app', features: options.features } },
    ownedFiles: [],
    exceptions: [],
  };
  const vars: Record<string, ProjectVars> = {
    [projectPath]: {
      name: monorepo ? appName : repoName,
      title: monorepo ? appName : repoName,
      port: '5173',
    },
  };
  const files = await renderRepository({
    manifest,
    baseline: loadCliBaseline(),
    repoName,
    vars,
    ...(options.localPackages && { localPackages: options.localPackages }),
  });
  writeFiles(repoRoot, files);
  writeManifest(repoRoot, manifest);

  if (!options.skipGit) {
    try {
      execFileSync('git', ['init', '-q'], { cwd: repoRoot, stdio: 'ignore' });
    } catch {
      // 未安装 Git 时跳过，不影响项目使用
    }
  }
  return { repoRoot, manifest };
};
