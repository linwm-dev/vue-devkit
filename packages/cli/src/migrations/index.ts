import type { FilePlan } from '../core/plan.ts';

export interface MigrationContext {
  /** 仓库根目录。 */
  repoRoot: string;
  /**
   * 原始清单对象（尚未按当前结构校验），迁移可以直接修改，例如改名 features 字段。
   * 全部迁移执行完后才按当前版本的结构严格校验。
   */
  manifest: Record<string, unknown>;
  /** 文件读写：写入先进入变更计划，全部步骤成功后才落盘；预演时不落盘。 */
  files: Pick<FilePlan, 'read' | 'write'>;
}

/**
 * 升级迁移：工具链出现破坏性变更（目录改名、规则要求批量改写代码、清单字段调整等）时，
 * 写一个迁移脚本自动完成项目侧的修改。upgrade 按版本号顺序执行「项目当前版本 < version ≤ 目标版本」的迁移。
 *
 * 编写要求：
 * - 幂等：重复执行不产生额外修改；
 * - 只改确定需要改的地方，拿不准的列在返回值里请人工处理；
 * - 只通过 files 读写文件，不直接操作磁盘（保证预演准确、失败时不留下部分修改）；
 * - 返回值是给人看的修改说明，每条一行。
 */
export interface Migration {
  /** 引入该迁移的工具链版本（SemVer）。 */
  version: string;
  description: string;
  run: (context: MigrationContext) => string[];
}

/** 按版本号登记（upgrade 会再按版本排序）。当前版本没有破坏性变更。 */
export const MIGRATIONS: Migration[] = [];
