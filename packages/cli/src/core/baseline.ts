import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

/** 版本基线：由工具链仓库的 scripts/sync-baseline.mjs 生成。 */
export interface Baseline {
  toolchain: {
    /** package.json#engines.node */
    node: string;
    /** .nvmrc 的内容（Node 主版本）。 */
    nvmrc: string;
    /** package.json#packageManager，如 pnpm@12.15.0。 */
    packageManager: string;
  };
  /** 包名 → 精确版本。 */
  packages: Record<string, string>;
  /** 推荐写入 pnpm-workspace.yaml 的 overrides。 */
  overrides: Record<string, string>;
}

/** 本 CLI 包根目录（src/core 与 dist/core 到包根的相对位置相同）。 */
export const CLI_ROOT = new URL('../../', import.meta.url);

const readJson = (url: URL | string): unknown => JSON.parse(readFileSync(url, 'utf8'));

/** CLI 自带的基线：create / upgrade 按它写入版本号。 */
export const loadCliBaseline = (): Baseline =>
  readJson(new URL('baseline.json', CLI_ROOT)) as Baseline;

/** CLI 自身版本，也是写入项目的 @vue-devkit/* 依赖版本（两个包固定同版本发布）。 */
export const CLI_VERSION = (readJson(new URL('package.json', CLI_ROOT)) as { version: string })
  .version;

/**
 * 项目已安装的 @vue-devkit/config 自带的基线：check 按它核对，表示「项目当前使用的配置包所要求的版本」。
 * 未安装时（尚未 pnpm install）退回 CLI 自带的基线。
 * @param projectRoot 依赖 @vue-devkit/config 的项目目录
 */
export const loadInstalledBaseline = (
  projectRoot: string,
): { baseline: Baseline; source: string } => {
  const require = createRequire(join(projectRoot, 'package.json'));
  try {
    const file = require.resolve('@vue-devkit/config/baseline.json');
    return { baseline: readJson(file) as Baseline, source: '@vue-devkit/config（已安装）' };
  } catch {
    return { baseline: loadCliBaseline(), source: '@vue-devkit/cli（项目未安装配置包）' };
  }
};
