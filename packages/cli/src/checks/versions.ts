import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { CLI_VERSION } from '../core/baseline.ts';
import { exceptionIds } from '../core/manifest.ts';
import { DEPENDENCY_FIELDS, isNonVersionSpec, TOOLCHAIN_PACKAGES } from '../core/packageJson.ts';
import { compareVersions } from '../core/version.ts';
import { readWorkspaceVersions, resolveCatalogSpec, WORKSPACE_FILE } from '../core/workspace.ts';
import { createResult } from './types.ts';

import type { Baseline } from '../core/baseline.ts';
import type { Manifest } from '../core/manifest.ts';
import type { WorkspaceVersions } from '../core/workspace.ts';
import type { CheckResult } from './types.ts';

type PackageJson = Record<string, unknown>;

const readPackageJson = (file: string): PackageJson | undefined =>
  existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as PackageJson) : undefined;

const dependenciesOf = (pkg: PackageJson): [string, string][] =>
  DEPENDENCY_FIELDS.flatMap(field => Object.entries((pkg[field] ?? {}) as Record<string, string>));

/** 清单中的项目与 monorepo 根目录（"."）各自的 package.json 位置。 */
const packageLocations = (manifest: Manifest): string[] => [
  ...new Set(['.', ...Object.keys(manifest.projects)]),
];

const labelOf = (projectPath: string) =>
  projectPath === '.' ? 'package.json' : `${projectPath}/package.json`;

/**
 * 核对版本基线：
 * - 仓库根目录的 engines.node、packageManager、.nvmrc（.nvmrc 已登记接管时不核对）；
 * - pnpm-workspace.yaml 的默认 catalog、命名 catalog 与 overrides；
 * - 各项目 package.json 中受基线管理的依赖：精确版本必须等于基线；`catalog:` 引用必须存在并按引用到的版本核对；
 *   `workspace:` 只能指向工作区内的项目。
 * 例外按作用域生效：全局例外（不写 project）作用于全部位置，限定项目的只作用于该项目直接声明的依赖。
 */
export const checkVersions = (
  repoRoot: string,
  manifest: Manifest,
  baseline: Baseline,
): CheckResult => {
  const result = createResult('依赖版本');
  const rootPkg = readPackageJson(join(repoRoot, 'package.json')) ?? {};
  const engines = rootPkg.engines as { node?: string } | undefined;
  if (engines?.node !== baseline.toolchain.node) {
    result.errors.push(`package.json engines.node 应为 "${baseline.toolchain.node}"`);
  }
  if (rootPkg.packageManager !== baseline.toolchain.packageManager) {
    result.errors.push(`package.json packageManager 应为 "${baseline.toolchain.packageManager}"`);
  }
  if (manifest.ownedFiles.includes('.nvmrc')) {
    result.notes.push('.nvmrc 已由项目接管，不核对 Node 版本');
  } else {
    const nvmrcFile = join(repoRoot, '.nvmrc');
    const nvmrc = existsSync(nvmrcFile) ? readFileSync(nvmrcFile, 'utf8').trim() : undefined;
    if (nvmrc !== baseline.toolchain.nvmrc) {
      result.errors.push(
        `.nvmrc 应为 "${baseline.toolchain.nvmrc}"，当前为 "${nvmrc ?? '（缺失）'}"`,
      );
    }
  }

  const workspaceFile = join(repoRoot, WORKSPACE_FILE);
  const workspace = readWorkspaceVersions(
    existsSync(workspaceFile) ? readFileSync(workspaceFile, 'utf8') : undefined,
  );
  const globalExceptions = exceptionIds(manifest, 'version', null);
  const report = (where: string, name: string, actual: string, exceptions: Set<string>) => {
    const expected = baseline.packages[name];
    if (expected === undefined || actual === expected) return;
    if (exceptions.has(name)) {
      result.notes.push(`${where} ${name}@${actual}（基线 ${expected}，已登记例外）`);
    } else {
      result.errors.push(`${where} ${name} 应为 ${expected}，当前为 ${actual}`);
    }
  };

  // 共享的 catalog 与 overrides 影响所有项目，只有全局例外能放行
  for (const [name, version] of Object.entries(workspace.catalog)) {
    report(`${WORKSPACE_FILE} catalog:`, name, version, globalExceptions);
  }
  for (const [catalogName, entries] of Object.entries(workspace.catalogs)) {
    for (const [name, version] of Object.entries(entries)) {
      report(`${WORKSPACE_FILE} catalogs.${catalogName}:`, name, version, globalExceptions);
    }
  }
  for (const [name, version] of Object.entries(baseline.overrides)) {
    if (workspace.overrides[name] !== version && !globalExceptions.has(name)) {
      result.errors.push(`${WORKSPACE_FILE} overrides.${name} 应为 ${version}`);
    }
  }

  const localNames = new Set<string>();
  const packages = new Map<string, PackageJson>();
  for (const projectPath of packageLocations(manifest)) {
    const pkg = readPackageJson(join(repoRoot, projectPath, 'package.json'));
    if (!pkg) continue;
    packages.set(projectPath, pkg);
    if (typeof pkg.name === 'string') localNames.add(pkg.name);
  }
  for (const [projectPath, pkg] of packages) {
    const where = labelOf(projectPath);
    const exceptions = exceptionIds(manifest, 'version', projectPath);
    for (const [name, spec] of dependenciesOf(pkg)) {
      if (spec.startsWith('catalog:')) {
        checkCatalogReference(result, where, name, spec, workspace);
      } else if (spec.startsWith('workspace:')) {
        if (!localNames.has(name)) {
          result.errors.push(`${where} ${name} 使用 workspace: 协议，但工作区中没有这个项目`);
        }
      } else if (!isNonVersionSpec(spec)) {
        report(where, name, spec, exceptions);
      }
    }
  }
  return result;
};

/** catalog: 引用必须能解析到版本；版本本身在核对 catalog 时已检查。 */
const checkCatalogReference = (
  result: CheckResult,
  where: string,
  name: string,
  spec: string,
  workspace: WorkspaceVersions,
) => {
  const { catalog, version } = resolveCatalogSpec(spec, name, workspace);
  if (version !== undefined) return;
  const location = catalog === 'default' ? 'catalog' : `catalogs.${catalog}`;
  result.errors.push(`${where} ${name} 引用 ${spec}，但 ${WORKSPACE_FILE} 的 ${location} 中没有它`);
};

/** 已安装的 @vue-devkit/config 版本；未安装时返回 undefined。 */
const installedConfigVersion = (projectRoot: string): string | undefined => {
  try {
    const require = createRequire(join(projectRoot, 'package.json'));
    const file = require.resolve('@vue-devkit/config/package.json');
    return (JSON.parse(readFileSync(file, 'utf8')) as { version: string }).version;
  } catch {
    return undefined;
  }
};

/**
 * 工具链自身的版本一致性：清单记录的版本、执行中的 CLI、各项目声明与实际安装的 @vue-devkit/*。
 * 版本不一致时，check 可能用一个版本的模板比对另一个版本的配置预设，结果不可信。
 */
export const checkToolchainVersions = (repoRoot: string, manifest: Manifest): CheckResult => {
  const result = createResult('工具链版本');
  result.notes.push(`清单版本 ${manifest.version}，执行中的 CLI ${CLI_VERSION}`);
  const order = compareVersions(CLI_VERSION, manifest.version);
  if (order > 0) {
    result.notes.push(
      `有新版本的工程外壳，可执行 vue-devkit upgrade（${manifest.version} → ${CLI_VERSION}）`,
    );
  } else if (order < 0) {
    result.errors.push(
      `当前 CLI ${CLI_VERSION} 比仓库的 ${manifest.version} 旧：请使用仓库安装的 CLI（pnpm exec vue-devkit）`,
    );
  }

  const workspaceFile = join(repoRoot, WORKSPACE_FILE);
  const workspace = readWorkspaceVersions(
    existsSync(workspaceFile) ? readFileSync(workspaceFile, 'utf8') : undefined,
  );
  let installedChecked = false;
  for (const projectPath of packageLocations(manifest)) {
    const projectRoot = join(repoRoot, projectPath);
    const pkg = readPackageJson(join(projectRoot, 'package.json'));
    if (!pkg) continue;
    const where = labelOf(projectPath);
    for (const [name, spec] of dependenciesOf(pkg)) {
      if (!(TOOLCHAIN_PACKAGES as readonly string[]).includes(name)) continue;
      const declared = spec.startsWith('catalog:')
        ? resolveCatalogSpec(spec, name, workspace).version
        : spec;
      // 本地产物（file:）等非版本号的声明用于验证未发布的工具链，不比对
      if (declared === undefined || isNonVersionSpec(declared)) continue;
      if (declared !== manifest.version) {
        result.errors.push(
          `${where} ${name} 应为 ${manifest.version}（与清单一致），当前为 ${declared}`,
        );
      }
    }
    const installed = installedConfigVersion(projectRoot);
    if (installed === undefined) continue;
    installedChecked = true;
    if (installed !== manifest.version) {
      result.errors.push(
        `${projectPath === '.' ? '根目录' : projectPath} 安装的 @vue-devkit/config 为 ${installed}，与清单的 ${manifest.version} 不一致：执行 pnpm install`,
      );
    }
  }
  if (!installedChecked) result.notes.push('尚未安装 @vue-devkit/config，跳过安装版本的核对');
  return result;
};
