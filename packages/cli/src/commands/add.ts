import { existsSync } from 'node:fs';

import { CLI_VERSION, loadCliBaseline } from '../core/baseline.ts';
import { withRepoLock } from '../core/lock.ts';
import { findRepoRoot, MANIFEST_FILE, readManifest, serializeManifest } from '../core/manifest.ts';
import { TOOLCHAIN_PACKAGES } from '../core/packageJson.ts';
import { checkProjectName, resolveInside } from '../core/paths.ts';
import { FilePlan } from '../core/plan.ts';
import { renderRepository } from '../core/project.ts';
import { ensureCatalogEntries, WORKSPACE_FILE } from '../core/workspace.ts';

import type { AppFeatures, LibraryFeatures, Manifest, ProjectEntry } from '../core/manifest.ts';
import type { ProjectVars } from '../core/project.ts';

export interface AddOptions {
  cwd: string;
  kind: 'app' | 'package';
  /** 目录名与包名的最后一段：小写字母开头，只含小写字母、数字与连字符。 */
  name: string;
  features: AppFeatures | LibraryFeatures;
}

/** 清单中与新路径只差大小写的已有项目（Windows / macOS 上会指向同一目录）。 */
const findConflict = (manifest: Manifest, projectPath: string): string | undefined =>
  Object.keys(manifest.projects).find(path => path.toLowerCase() === projectPath.toLowerCase());

/**
 * 在 monorepo 中新增应用（apps/<name>）或公共库（packages/<name>）：生成该项目的文件，
 * 登记到清单，并把它用到、catalog 中还没有的基线依赖补进 pnpm-workspace.yaml。不安装依赖。
 * 先在内存中渲染并校验全部内容，再持有仓库锁一次写入。
 */
export const addProject = async (options: AddOptions): Promise<string> => {
  const repoRoot = findRepoRoot(options.cwd);
  if (!repoRoot) throw new Error(`未找到 ${MANIFEST_FILE}：请在接入工具链的仓库中执行`);
  const manifest = readManifest(repoRoot);
  if (manifest.layout !== 'monorepo') {
    throw new Error('add 只用于 monorepo；单项目请拆分为工作区后再添加');
  }
  // 新项目的模板与依赖版本来自当前 CLI，必须与仓库的工具链版本一致，否则会混入另一版本的工程外壳
  if (manifest.version !== CLI_VERSION) {
    throw new Error(
      `仓库的工具链版本为 ${manifest.version}，当前 CLI 为 ${CLI_VERSION}：请使用仓库安装的 CLI（pnpm exec vue-devkit），或先执行 upgrade`,
    );
  }
  const nameProblem = checkProjectName(options.name);
  if (nameProblem) throw new Error(nameProblem);

  const projectPath = `${options.kind === 'app' ? 'apps' : 'packages'}/${options.name}`;
  const conflict = findConflict(manifest, projectPath);
  if (conflict !== undefined || existsSync(resolveInside(repoRoot, projectPath))) {
    throw new Error(`${conflict ?? projectPath} 已存在`);
  }
  const entry: ProjectEntry =
    options.kind === 'app'
      ? { type: 'app', features: options.features as AppFeatures }
      : { type: 'library', features: options.features as LibraryFeatures };
  const next: Manifest = { ...manifest, projects: { ...manifest.projects, [projectPath]: entry } };

  return withRepoLock(repoRoot, async () => {
    const plan = new FilePlan(repoRoot);
    const workspaceText = plan.read(WORKSPACE_FILE);
    if (workspaceText === undefined) throw new Error(`${WORKSPACE_FILE} 缺失`);
    const rootPkgText = plan.read('package.json');
    if (rootPkgText === undefined) throw new Error('package.json 缺失');
    const repoName = (JSON.parse(rootPkgText) as { name?: string }).name ?? 'workspace';

    const baseline = loadCliBaseline();
    const vars: Record<string, ProjectVars> = {
      [projectPath]: {
        // 公共库带 scope，便于在应用中以 @scope/name 引用；应用不发布，用目录名
        name:
          options.kind === 'app'
            ? options.name
            : `${manifest.scope ?? '@workspace'}/${options.name}`,
        title: options.name,
        port: String(5173 + Object.keys(manifest.projects).length),
      },
    };
    const files = await renderRepository({ manifest: next, baseline, repoName, vars });
    let count = 0;
    for (const [path, file] of files) {
      if (!path.startsWith(`${projectPath}/`)) continue;
      plan.write(path, file.content);
      count += 1;
    }

    // 新项目写的是 catalog:，把 catalog 中还没有的基线依赖与 @vue-devkit/* 补进去（已有的条目不改动）。
    // 用本地打包产物创建的仓库，根目录与第一个应用直接写 file: 路径、catalog 中没有工具链包；
    // 补上的版本号会被 overrides 中的本地产物覆盖，安装结果不变
    const pkg = JSON.parse(files.get(`${projectPath}/package.json`)?.content ?? '{}') as Record<
      string,
      Record<string, string> | undefined
    >;
    const needed: Record<string, string> = {};
    for (const field of ['dependencies', 'devDependencies'] as const) {
      for (const [name, spec] of Object.entries(pkg[field] ?? {})) {
        const version = (TOOLCHAIN_PACKAGES as readonly string[]).includes(name)
          ? CLI_VERSION
          : baseline.packages[name];
        if (spec === 'catalog:' && version !== undefined) needed[name] = version;
      }
    }
    const workspace = ensureCatalogEntries(workspaceText, needed);
    if (workspace.changes.length > 0) plan.write(WORKSPACE_FILE, workspace.content);
    plan.write(MANIFEST_FILE, serializeManifest(next));
    plan.commit();
    return `已创建 ${projectPath}（${String(count)} 个文件），执行 pnpm install 安装依赖`;
  });
};
