import { describe, expect, it } from 'vitest';

import {
  ensureCatalogEntries,
  readWorkspaceVersions,
  reconcileWorkspaceVersions,
  resolveCatalogSpec,
} from '../workspace.ts';

import type { Baseline } from '../baseline.ts';

const baseline: Baseline = {
  toolchain: { node: '>=22', nvmrc: '22', packageManager: 'pnpm@12.0.0' },
  packages: { vue: '3.5.46', vite: '8.4.0' },
  overrides: { postcss: '8.5.34' },
};

const yaml = `# 工作区
packages:
  - apps/*
catalog:
  vue: 3.0.0 # 旧版本
  lodash: 4.17.21
catalogs:
  legacy:
    vite: 5.0.0
overrides:
  postcss: 8.5.34
`;

describe('reconcileWorkspaceVersions', () => {
  it('更新已有 catalog 与命名 catalog，保留注释，重复执行无修改', () => {
    const first = reconcileWorkspaceVersions(yaml, baseline, {}, new Set());
    expect(first.changes).toEqual([
      'catalog.vue: 3.0.0 → 3.5.46',
      'catalogs.legacy.vite: 5.0.0 → 8.4.0',
    ]);
    expect(first.content).toContain('# 工作区');
    expect(readWorkspaceVersions(first.content).catalog.vue).toBe('3.5.46');
    expect(reconcileWorkspaceVersions(first.content, baseline, {}, new Set()).changes).toEqual([]);
  });

  it('全局例外的包不改动', () => {
    expect(
      reconcileWorkspaceVersions(yaml, baseline, {}, new Set(['vue', 'vite'])).changes,
    ).toEqual([]);
  });

  it('YAML 语法错误时抛出，不在错误的文档上修改', () => {
    expect(() => reconcileWorkspaceVersions('catalog: [', baseline, {}, new Set())).toThrow(
      '解析失败',
    );
  });
});

describe('ensureCatalogEntries', () => {
  it('只补缺少的条目，不改动已有版本与 overrides', () => {
    const result = ensureCatalogEntries(yaml, { vue: '3.5.46', vite: '8.4.0' });
    expect(result.changes).toEqual(['catalog.vite: （新增）→ 8.4.0']);
    expect(readWorkspaceVersions(result.content).catalog.vue).toBe('3.0.0');
  });
});

describe('写回格式', () => {
  it('需要引号的键用单引号，与项目的 Prettier 配置一致', () => {
    const result = ensureCatalogEntries(yaml, { '@vue-devkit/config': '0.1.0' });
    expect(result.content).toContain("  '@vue-devkit/config': 0.1.0\n");
  });
});

describe('resolveCatalogSpec', () => {
  it('解析默认与命名 catalog，缺失时 version 为 undefined', () => {
    const workspace = readWorkspaceVersions(yaml);
    expect(resolveCatalogSpec('catalog:', 'vue', workspace).version).toBe('3.0.0');
    expect(resolveCatalogSpec('catalog:default', 'vue', workspace).version).toBe('3.0.0');
    expect(resolveCatalogSpec('catalog:legacy', 'vite', workspace).version).toBe('5.0.0');
    expect(resolveCatalogSpec('catalog:other', 'vue', workspace).version).toBeUndefined();
  });
});
