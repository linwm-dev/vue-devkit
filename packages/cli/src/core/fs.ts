import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

import type { RenderedFile } from './render.ts';

/** 把渲染结果写到目录下；filter 返回 false 的文件跳过。返回写入的路径。 */
export const writeFiles = (
  root: string,
  files: Map<string, RenderedFile>,
  filter: (path: string, file: RenderedFile) => boolean = () => true,
): string[] => {
  const written: string[] = [];
  for (const [path, file] of files) {
    if (!filter(path, file)) continue;
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, file.content);
    written.push(path);
  }
  return written;
};

export const isEmptyDir = (dir: string): boolean =>
  !existsSync(dir) || readdirSync(dir).length === 0;

/** 读取 JSON 文件；结构由调用方按用途断言。 */
export const readJsonFile = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));

export const writeJsonFile = (file: string, value: unknown): void => {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
};

/**
 * 目录名转为合法的 npm 包名（小写、只保留字母数字与 - . _）。
 * 无法得到有效名称时（如目录名全是中文）返回空字符串，由调用方提示，避免多个项目回退成同一个名称。
 */
export const toPackageName = (dir: string): string =>
  basename(resolve(dir))
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[._-]+|[-.]+$/g, '');

/** 本地打包产物（scripts/verify-templates.mjs 使用）：目录下的 tgz → 包名对应的 file: 依赖。 */
export const findLocalPackages = (dir: string): Record<string, string> => {
  const result: Record<string, string> = {};
  for (const file of readdirSync(dir)) {
    const match = /^vue-devkit-(config|cli)-[\d.]+.*\.tgz$/.exec(file);
    if (match?.[1]) {
      result[`@vue-devkit/${match[1]}`] = `file:${resolve(dir, file).split('\\').join('/')}`;
    }
  }
  if (Object.keys(result).length !== 2) {
    throw new Error(`${dir} 中应包含 @vue-devkit/config 与 @vue-devkit/cli 的 tgz 打包产物`);
  }
  return result;
};
