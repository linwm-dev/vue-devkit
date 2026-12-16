import { parseDocument } from 'yaml';

import type { Document } from 'yaml';
import type { Baseline } from './baseline.ts';

export const WORKSPACE_FILE = 'pnpm-workspace.yaml';

/** pnpm-workspace.yaml 中与版本相关的部分。 */
export interface WorkspaceVersions {
  /** 默认 catalog（`catalog:` 与 `catalog:default` 引用它）。 */
  catalog: Record<string, string>;
  /** 命名 catalog（`catalog:<名称>` 引用 catalogs.<名称>）。 */
  catalogs: Record<string, Record<string, string>>;
  overrides: Record<string, string>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * 写回 YAML 的格式，与项目的 Prettier 配置一致（写回后 prettier --check 仍然通过）：
 * 不自动折行；需要引号的键（如 '@vue-devkit/config'）用单引号，yaml 库默认用双引号。
 */
const YAML_OUTPUT = { lineWidth: 0, singleQuote: true } as const;

const toStringRecord = (value: unknown): Record<string, string> =>
  isRecord(value)
    ? Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
          key,
          typeof item === 'string' ? item : JSON.stringify(item),
        ]),
      )
    : {};

/** 解析 pnpm-workspace.yaml；语法错误时抛出，不在错误的文档上继续修改。 */
export const parseWorkspace = (text: string): Document => {
  const doc = parseDocument(text);
  if (doc.errors.length > 0) {
    throw new Error(
      `${WORKSPACE_FILE} 解析失败：${doc.errors.map(error => error.message).join('；')}`,
    );
  }
  return doc;
};

/** 读取版本相关的部分。统一经 toJS() 转为普通对象：getIn() 返回的是 YAML 节点，不能直接遍历。 */
export const readWorkspaceVersions = (text: string | undefined): WorkspaceVersions => {
  if (text === undefined) return { catalog: {}, catalogs: {}, overrides: {} };
  const data: unknown = parseWorkspace(text).toJS();
  const root = isRecord(data) ? data : {};
  const catalogs = isRecord(root.catalogs) ? root.catalogs : {};
  return {
    catalog: toStringRecord(root.catalog),
    catalogs: Object.fromEntries(
      Object.entries(catalogs).map(([name, entries]) => [name, toStringRecord(entries)]),
    ),
    overrides: toStringRecord(root.overrides),
  };
};

/**
 * 解析依赖声明中的 catalog 引用（`catalog:`、`catalog:default`、`catalog:<名称>`）。
 * @returns catalog 名称与引用到的版本；catalog 或条目不存在时 version 为 undefined
 */
export const resolveCatalogSpec = (
  spec: string,
  name: string,
  workspace: WorkspaceVersions,
): { catalog: string; version: string | undefined } => {
  const catalogName = spec.slice('catalog:'.length) || 'default';
  const entries =
    catalogName === 'default'
      ? // pnpm 中 catalogs.default 与顶层 catalog 等价
        { ...workspace.catalogs.default, ...workspace.catalog }
      : workspace.catalogs[catalogName];
  return { catalog: catalogName, version: entries?.[name] };
};

export interface WorkspaceUpdate {
  content: string;
  changes: string[];
}

/**
 * 按基线调整 pnpm-workspace.yaml（upgrade 使用），返回新内容与修改说明，不写文件：
 * - 默认 catalog 与各命名 catalog 中受基线管理的条目改为基线版本；
 * - overrides 补齐 / 改为基线值；
 * - extraCatalog 中的条目写入默认 catalog（如 @vue-devkit/* 的版本）。
 * 保留注释与其他设置。
 * @param skip 不改动的包（登记了全局 version 例外的）
 */
export const reconcileWorkspaceVersions = (
  text: string,
  baseline: Baseline,
  extraCatalog: Record<string, string>,
  skip: Set<string>,
): WorkspaceUpdate => {
  const doc = parseWorkspace(text);
  const current = readWorkspaceVersions(text);
  const changes: string[] = [];
  const setEntry = (path: string[], label: string, from: string | undefined, to: string) => {
    if (from === to) return;
    doc.setIn(path, to);
    changes.push(`${label}: ${from ?? '（新增）'} → ${to}`);
  };

  const wanted: Record<string, string> = { ...extraCatalog };
  for (const name of Object.keys(current.catalog)) {
    const version = baseline.packages[name];
    if (version !== undefined && !skip.has(name) && !(name in extraCatalog)) wanted[name] = version;
  }
  for (const [name, version] of Object.entries(wanted)) {
    setEntry(['catalog', name], `catalog.${name}`, current.catalog[name], version);
  }
  for (const [catalogName, entries] of Object.entries(current.catalogs)) {
    for (const name of Object.keys(entries)) {
      const version = baseline.packages[name];
      if (version === undefined || skip.has(name)) continue;
      setEntry(
        ['catalogs', catalogName, name],
        `catalogs.${catalogName}.${name}`,
        entries[name],
        version,
      );
    }
  }
  for (const [name, version] of Object.entries(baseline.overrides)) {
    if (skip.has(name)) continue;
    setEntry(['overrides', name], `overrides.${name}`, current.overrides[name], version);
  }
  return { content: changes.length > 0 ? doc.toString(YAML_OUTPUT) : text, changes };
};

/**
 * 只把缺少的条目补进默认 catalog（add 使用）：新项目写的是 `catalog:`，不改动已有条目与 overrides。
 */
export const ensureCatalogEntries = (
  text: string,
  entries: Record<string, string>,
): WorkspaceUpdate => {
  const doc = parseWorkspace(text);
  const { catalog } = readWorkspaceVersions(text);
  const changes: string[] = [];
  for (const [name, version] of Object.entries(entries)) {
    if (name in catalog) continue;
    doc.setIn(['catalog', name], version);
    changes.push(`catalog.${name}: （新增）→ ${version}`);
  }
  return { content: changes.length > 0 ? doc.toString(YAML_OUTPUT) : text, changes };
};

/** 生成 pnpm-workspace.yaml 中 catalog 与 overrides 两段的文本（create 时写入模板）。 */
export const formatYamlMap = (entries: Record<string, string>, indent = '  '): string =>
  Object.entries(entries)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, version]) => `${indent}${/^[\w-]+$/.test(name) ? name : `'${name}'`}: ${version}`)
    .join('\n');
