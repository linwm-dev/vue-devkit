import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { resolveInside } from './paths.ts';

/**
 * 文件变更计划：先在内存中算出全部修改，确认无误后一次写入。
 * - 预演（--dry-run）与实际执行共用同一份计划，二者列出的修改必然一致；
 * - 任何一步读取或校验失败都发生在写入之前，不会留下改了一半的仓库。
 */
export class FilePlan {
  readonly #repoRoot: string;
  /** 路径（相对仓库根目录）→ 计划写入的内容。 */
  readonly #pending = new Map<string, string>();
  /** 给人看的修改说明，按发生顺序排列。 */
  readonly changes: string[] = [];

  constructor(repoRoot: string) {
    this.#repoRoot = repoRoot;
  }

  /** 读取文件：已计划修改的返回计划内容，否则读磁盘；不存在时返回 undefined。 */
  read(path: string): string | undefined {
    const pending = this.#pending.get(path);
    if (pending !== undefined) return pending;
    const full = resolveInside(this.#repoRoot, path);
    return existsSync(full) ? readFileSync(full, 'utf8') : undefined;
  }

  /** 计划写入文件，并记录修改说明（为空时不记录，用于同一文件的多次修改）。 */
  write(path: string, content: string, description?: string): void {
    resolveInside(this.#repoRoot, path);
    this.#pending.set(path, content);
    if (description) this.changes.push(description);
  }

  note(description: string): void {
    this.changes.push(description);
  }

  /** 计划中的文件路径。 */
  get paths(): string[] {
    return [...this.#pending.keys()];
  }

  /** 写入全部计划中的文件。 */
  commit(): void {
    for (const [path, content] of this.#pending) {
      const full = resolveInside(this.#repoRoot, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content);
    }
  }
}
