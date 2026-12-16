import { unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** 仓库级互斥锁文件：add / upgrade 修改清单与多个文件，同时运行会互相覆盖。 */
export const LOCK_FILE = '.vue-devkit.lock';

/**
 * 持有仓库锁执行 fn。锁文件以独占方式创建（已存在即失败），执行结束（含异常）后删除。
 * 进程被强制结束时锁文件会残留，提示使用者确认后手动删除。
 */
export const withRepoLock = async <T>(repoRoot: string, fn: () => Promise<T>): Promise<T> => {
  const file = join(repoRoot, LOCK_FILE);
  try {
    writeFileSync(file, `${String(process.pid)}\n`, { flag: 'wx' });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      throw new Error(
        `另一个 vue-devkit 命令正在修改仓库；确认没有命令在运行后删除 ${LOCK_FILE} 再重试`,
        { cause: error },
      );
    }
    throw error;
  }
  try {
    return await fn();
  } finally {
    unlinkSync(file);
  }
};
