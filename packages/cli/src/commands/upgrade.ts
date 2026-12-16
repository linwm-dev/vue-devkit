import { CLI_VERSION, loadCliBaseline } from '../core/baseline.ts';
import { requiredLines } from '../checks/files.ts';
import { assertCleanWorkingTree } from '../core/git.ts';
import { withRepoLock } from '../core/lock.ts';
import {
  assertManifest,
  exceptionIds,
  findRepoRoot,
  MANIFEST_FILE,
  readManifestRaw,
  serializeManifest,
} from '../core/manifest.ts';
import {
  applyKitFields,
  DEPENDENCY_FIELDS,
  isNonVersionSpec,
  kitPackageFields,
  TOOLCHAIN_PACKAGES,
} from '../core/packageJson.ts';
import { FilePlan } from '../core/plan.ts';
import { renderRepository } from '../core/project.ts';
import { compareVersions, isValidVersion } from '../core/version.ts';
import {
  readWorkspaceVersions,
  reconcileWorkspaceVersions,
  WORKSPACE_FILE,
} from '../core/workspace.ts';
import { MIGRATIONS } from '../migrations/index.ts';

import type { Baseline } from '../core/baseline.ts';
import type { Manifest } from '../core/manifest.ts';

export interface UpgradeOptions {
  cwd: string;
  /** 只列出将要做的修改，不写文件。与实际执行使用同一份变更计划。 */
  dryRun?: boolean;
  /** 工作区有未提交的改动或无法确认 Git 状态时仍然执行。 */
  force?: boolean;
}

const normalize = (text: string) => text.replace(/\r\n/g, '\n');

const parsePackageJson = (path: string, text: string | undefined): Record<string, unknown> => {
  if (text === undefined) throw new Error(`${path} 缺失：清单中的每个项目都必须有 package.json`);
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch (error) {
    throw new Error(`${path} 不是合法的 JSON`, { cause: error });
  }
};

/** 执行版本区间（仓库当前版本, CLI 版本] 内的迁移；迁移直接修改原始清单对象并通过计划读写文件。 */
const runMigrations = (
  plan: FilePlan,
  repoRoot: string,
  raw: Record<string, unknown>,
  from: string,
) => {
  const migrations = [...MIGRATIONS].sort((a, b) => compareVersions(a.version, b.version));
  for (const migration of migrations) {
    const inRange =
      compareVersions(migration.version, from) > 0 &&
      compareVersions(migration.version, CLI_VERSION) <= 0;
    if (!inRange) continue;
    plan.note(`迁移 ${migration.version}：${migration.description}`);
    for (const line of migration.run({ repoRoot, manifest: raw, files: plan })) {
      plan.note(`  ${line}`);
    }
  }
};

/** 托管文件（ownedFiles 中的跳过）与 .gitignore。 */
const planFiles = async (
  plan: FilePlan,
  manifest: Manifest,
  baseline: Baseline,
  repoName: string,
) => {
  const expected = await renderRepository({ manifest, baseline, repoName });
  const owned = new Set(manifest.ownedFiles);
  for (const [path, file] of expected) {
    const current = plan.read(path);
    if (file.ownership === 'managed') {
      // 与 check 一致：接管只对托管文件生效
      if (owned.has(path)) continue;
      if (current !== undefined && normalize(current) === normalize(file.content)) continue;
      plan.write(path, file.content, `${current === undefined ? '新增' : '覆盖'} ${path}`);
    } else if (file.ownership === 'merged' && path.split('/').at(-1) === '.gitignore') {
      const existing = new Set(requiredLines(current ?? ''));
      const missing = requiredLines(file.content).filter(line => !existing.has(line));
      if (missing.length === 0) continue;
      const base =
        current === undefined || current.endsWith('\n') ? (current ?? '') : `${current}\n`;
      plan.write(
        path,
        `${base}\n# 由 vue-devkit upgrade 补充\n${missing.join('\n')}\n`,
        `${path} 补充 ${missing.join('、')}`,
      );
    }
  }
};

/**
 * package.json：写入工具链字段；受基线管理的依赖改为基线版本（登记了 version 例外的跳过，
 * 例外按作用域生效：全局例外作用于全部项目，限定项目的只作用于该项目）；@vue-devkit/* 改为当前版本。
 */
const planPackageJsons = (plan: FilePlan, manifest: Manifest, baseline: Baseline) => {
  const projectPaths =
    manifest.layout === 'monorepo' ? ['root', ...Object.keys(manifest.projects)] : ['.'];
  for (const projectPath of projectPaths) {
    const dir = projectPath === 'root' ? '.' : projectPath;
    const path = dir === '.' ? 'package.json' : `${dir}/package.json`;
    const pkg = parsePackageJson(path, plan.read(path));
    const skip = exceptionIds(manifest, 'version', dir);
    const withKit = applyKitFields(pkg, kitPackageFields(manifest, projectPath, baseline));
    const updated = structuredClone(withKit);
    const dependencyChanges: string[] = [];
    for (const field of DEPENDENCY_FIELDS) {
      const deps = updated[field] as Record<string, string> | undefined;
      if (!deps) continue;
      for (const [name, spec] of Object.entries(deps)) {
        if (spec.startsWith('catalog:') || isNonVersionSpec(spec)) continue;
        const isToolchain = (TOOLCHAIN_PACKAGES as readonly string[]).includes(name);
        const target = isToolchain ? CLI_VERSION : baseline.packages[name];
        if (target === undefined || target === spec || (!isToolchain && skip.has(name))) continue;
        deps[name] = target;
        dependencyChanges.push(`${path} ${name}: ${spec} → ${target}`);
      }
    }
    if (JSON.stringify(updated) === JSON.stringify(pkg)) continue;
    const kitChanged = JSON.stringify(withKit) !== JSON.stringify(pkg);
    plan.write(
      path,
      `${JSON.stringify(updated, null, 2)}\n`,
      kitChanged ? `${path} 更新工具链字段` : undefined,
    );
    for (const line of dependencyChanges) plan.note(line);
  }
};

/** pnpm-workspace.yaml：catalog（含命名 catalog）与 overrides 改为基线版本，只跳过全局 version 例外。 */
const planWorkspace = (plan: FilePlan, manifest: Manifest, baseline: Baseline) => {
  const text = plan.read(WORKSPACE_FILE);
  if (text === undefined) throw new Error(`${WORKSPACE_FILE} 缺失：执行 vue-devkit check 查看详情`);
  // @vue-devkit/* 只在 catalog 已有、或有项目以 catalog: 引用时写入（用本地产物验证时两者都没有）
  const { catalog } = readWorkspaceVersions(text);
  const referenced = (name: string) =>
    ['.', ...Object.keys(manifest.projects)].some(dir => {
      const pkg = parsePackageJson(
        `${dir}/package.json`,
        plan.read(dir === '.' ? 'package.json' : `${dir}/package.json`),
      );
      return DEPENDENCY_FIELDS.some(field =>
        ((pkg[field] ?? {}) as Record<string, string>)[name]?.startsWith('catalog:'),
      );
    });
  const extraCatalog = Object.fromEntries(
    TOOLCHAIN_PACKAGES.filter(name => name in catalog || referenced(name)).map(name => [
      name,
      CLI_VERSION,
    ]),
  );
  const { content, changes } = reconcileWorkspaceVersions(
    text,
    baseline,
    extraCatalog,
    exceptionIds(manifest, 'version', null),
  );
  if (changes.length === 0) return;
  plan.write(WORKSPACE_FILE, content);
  for (const line of changes) plan.note(`${WORKSPACE_FILE} ${line}`);
};

/** 计算升级需要的全部修改（不写文件）。所有读取与校验都在这里完成，失败时仓库保持原样。 */
const planUpgrade = async (repoRoot: string): Promise<FilePlan> => {
  const plan = new FilePlan(repoRoot);
  // 先读原始清单再迁移：旧版本的清单可能不符合当前结构，迁移之后才按当前结构严格校验
  const raw = readManifestRaw(repoRoot);
  const from = raw.version;
  if (typeof from !== 'string' || !isValidVersion(from)) {
    throw new Error(`${MANIFEST_FILE} 的 version 不是合法的版本号`);
  }
  if (compareVersions(from, CLI_VERSION) > 0) {
    throw new Error(`仓库已使用 ${from}，比当前 CLI ${CLI_VERSION} 新：请改用新版本的 CLI`);
  }
  runMigrations(plan, repoRoot, raw, from);
  const manifest = assertManifest(raw);
  const baseline = loadCliBaseline();
  const rootPkg = parsePackageJson('package.json', plan.read('package.json'));
  const repoName = typeof rootPkg.name === 'string' ? rootPkg.name : 'app';

  await planFiles(plan, manifest, baseline, repoName);
  planPackageJsons(plan, manifest, baseline);
  planWorkspace(plan, manifest, baseline);
  const nextManifest = serializeManifest({ ...manifest, version: CLI_VERSION });
  if (normalize(plan.read(MANIFEST_FILE) ?? '') !== nextManifest) {
    plan.write(
      MANIFEST_FILE,
      nextManifest,
      from === CLI_VERSION
        ? `${MANIFEST_FILE} 规范化`
        : `${MANIFEST_FILE} version: ${from} → ${CLI_VERSION}`,
    );
  }
  return plan;
};

/**
 * 把仓库升级到当前 CLI 版本的工程外壳：
 * 1. 依次执行版本区间内的迁移脚本；
 * 2. 覆盖托管文件（ownedFiles 中的跳过），给 .gitignore 补齐缺少的规则；
 * 3. package.json：写入工具链字段，依赖改为基线版本，@vue-devkit/* 改为当前版本；
 * 4. pnpm-workspace.yaml：catalog 与 overrides 改为基线版本；
 * 5. 清单版本改为当前版本。
 * 先在内存中算出全部修改，再一次写入；预演与实际执行列出的修改一致，升级成功后再次执行没有修改。
 * 返回修改说明。之后由使用者执行 pnpm install 与 pnpm check，审查差异后提交。
 */
export const upgradeProject = async ({
  cwd,
  dryRun = false,
  force = false,
}: UpgradeOptions): Promise<string[]> => {
  const repoRoot = findRepoRoot(cwd);
  if (!repoRoot) throw new Error(`未找到 ${MANIFEST_FILE}：请在接入工具链的仓库中执行`);
  if (dryRun) return (await planUpgrade(repoRoot)).changes;
  if (!force) assertCleanWorkingTree(repoRoot);
  return withRepoLock(repoRoot, async () => {
    const plan = await planUpgrade(repoRoot);
    plan.commit();
    return plan.changes;
  });
};
