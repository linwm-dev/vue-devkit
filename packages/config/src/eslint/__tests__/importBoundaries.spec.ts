import { join, resolve } from 'node:path';
import { Linter } from 'eslint';
import { describe, expect, it } from 'vitest';

import { importBoundariesRule } from '../importBoundaries.ts';

import type { ImportBoundaryRuleOptions } from '../importBoundaries.ts';

// resolve 得到当前平台的绝对路径（Windows 上带盘符），ESLint 要求 cwd 为绝对路径
const root = resolve('/repo/apps/web');

/** 用规则单独检查一段代码，返回报错信息。 */
const lint = (code: string, file: string, options: Partial<ImportBoundaryRuleOptions> = {}) => {
  // cwd 指向虚拟项目根目录：flat config 的 files 相对 cwd 匹配，否则在 Windows 上找不到配置
  const linter = new Linter({ configType: 'flat', cwd: root });
  return linter
    .verify(
      code,
      [
        {
          files: ['**/*.ts'],
          plugins: { 'vue-devkit': { rules: { 'import-boundaries': importBoundariesRule } } },
          rules: {
            'vue-devkit/import-boundaries': [
              'error',
              { root, boundaries: [], testFiles: ['src/**/__tests__/**'], ...options },
            ],
          },
        },
      ],
      join(root, file),
    )
    .map(message => message.message);
};

describe('import-boundaries 工作区边界', () => {
  const workspace = { scope: '@acme' };

  it('相对路径离开当前项目时报错（不论路径中是否出现 apps / packages）', () => {
    expect(
      lint(`import x from '../../admin/src/main';\nx();`, 'src/main.ts', { workspace }),
    ).toHaveLength(1);
    expect(
      lint(`export * from '../../../packages/shared/src';`, 'src/a.ts', { workspace }),
    ).toHaveLength(1);
    expect(lint(`void import('../../admin/src/main');`, 'src/a.ts', { workspace })).toHaveLength(1);
  });

  it('项目内的相对路径（含名为 apps 的目录）不报错', () => {
    expect(lint(`import x from './apps/item';\nx();`, 'src/main.ts', { workspace })).toEqual([]);
    expect(lint(`import x from '../utils/clamp';\nx();`, 'src/views/a.ts', { workspace })).toEqual(
      [],
    );
  });

  it('直接导入工作区包的 src 时报错', () => {
    expect(
      lint(`import x from '@acme/utils/src/index';\nx();`, 'src/main.ts', { workspace }),
    ).toHaveLength(1);
    expect(lint(`import x from '@acme/utils';\nx();`, 'src/main.ts', { workspace })).toEqual([]);
  });
});

describe('import-boundaries 项目边界', () => {
  const boundaries = [
    {
      name: 'core',
      files: ['src/**/*.ts'],
      patterns: [{ group: ['vue'], message: '核心层不依赖 Vue' }],
    },
    {
      name: 'entry',
      files: ['src/main.ts'],
      paths: [{ name: 'axios', message: '入口不直接发请求' }],
    },
  ];

  it('同一文件命中多个边界时全部生效', () => {
    const messages = lint(
      `import { ref } from 'vue';\nimport axios from 'axios';\nref(axios);`,
      'src/main.ts',
      {
        boundaries,
      },
    );
    expect(messages).toEqual(['[core] 核心层不依赖 Vue', '[entry] 入口不直接发请求']);
  });

  it('模式匹配子路径，测试文件不受项目边界约束', () => {
    expect(
      lint(`import { h } from 'vue/dist/vue.esm-bundler.js';\nh();`, 'src/a.ts', { boundaries }),
    ).toHaveLength(1);
    expect(
      lint(`import { ref } from 'vue';\nref();`, 'src/__tests__/a.spec.ts', { boundaries }),
    ).toEqual([]);
  });
});
