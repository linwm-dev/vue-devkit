/**
 * 编程接口：供脚本、CI 或其他工具调用，与命令行行为一致。
 */
export { runCli } from './cli.ts';
export { addProject } from './commands/add.ts';
export type { AddOptions } from './commands/add.ts';
export { runCheck } from './commands/check.ts';
export type { CheckReport } from './commands/check.ts';
export { createProject, DEFAULT_FEATURES } from './commands/create.ts';
export type { CreateOptions } from './commands/create.ts';
export { upgradeProject } from './commands/upgrade.ts';
export type { UpgradeOptions } from './commands/upgrade.ts';
export type { CheckResult } from './checks/types.ts';
export type { Baseline } from './core/baseline.ts';
export { MANIFEST_FILE, readManifest, validateManifest } from './core/manifest.ts';
export type {
  AppFeatures,
  ExceptionEntry,
  LibraryFeatures,
  Manifest,
  ProjectEntry,
  UiLibrary,
} from './core/manifest.ts';
export { MIGRATIONS } from './migrations/index.ts';
export type { Migration, MigrationContext } from './migrations/index.ts';
