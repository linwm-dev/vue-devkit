import { execFileSync } from 'node:child_process';

/** git 输出可能很大（大型仓库的文件列表），给足缓冲区，避免被截断后误判。 */
export const GIT_MAX_BUFFER = 256 * 1024 * 1024;

type GitState = { kind: 'not-repo' } | { kind: 'clean' } | { kind: 'dirty'; files: string[] };

const stderrOf = (error: unknown): string => {
  if (typeof error === 'object' && error !== null && 'stderr' in error) {
    const { stderr } = error;
    if (typeof stderr === 'string') return stderr.trim();
    if (stderr instanceof Buffer) return stderr.toString('utf8').trim();
  }
  return error instanceof Error ? error.message : String(error);
};

/**
 * 读取工作区状态。区分「不是 Git 仓库」与「Git 无法执行」：
 * 后者（未安装、仓库损坏、权限不足、safe.directory 拒绝等）抛出错误，不能当作「不是仓库」放行。
 */
export const readGitState = (repoRoot: string): GitState => {
  try {
    execFileSync('git', ['rev-parse', '--is-inside-work-tree'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error('未找到 git 命令，无法确认工作区状态', { cause: error });
    }
    const stderr = stderrOf(error);
    if (/not a git repository/i.test(stderr)) return { kind: 'not-repo' };
    throw new Error(`无法读取 Git 状态：${stderr}`, { cause: error });
  }
  const output = execFileSync('git', ['status', '--porcelain', '-z'], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: GIT_MAX_BUFFER,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const files = output.split('\0').filter(Boolean);
  return files.length === 0 ? { kind: 'clean' } : { kind: 'dirty', files };
};

/**
 * 会覆盖文件的命令（upgrade）执行前确认工作区干净：改动应是一份独立、可审查、可整体丢弃的提交。
 * 无法确认时（不是 Git 仓库、Git 不可用）同样拒绝，由使用者确认后加 --force。
 */
export const assertCleanWorkingTree = (repoRoot: string): void => {
  let state: GitState;
  try {
    state = readGitState(repoRoot);
  } catch (error) {
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}；确认没有需要保留的改动后可加 --force`,
      { cause: error },
    );
  }
  if (state.kind === 'not-repo') {
    throw new Error('不是 Git 仓库，升级后无法审查与回退；确认已备份后可加 --force');
  }
  if (state.kind === 'dirty') {
    const preview = state.files.slice(0, 5).join('、');
    throw new Error(
      `工作区有未提交的改动（${preview}${state.files.length > 5 ? ' 等' : ''}）：请先提交或贮藏（git stash），让升级结果成为一份独立的改动；确需继续时加 --force`,
    );
  }
};
