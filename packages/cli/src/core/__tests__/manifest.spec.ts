import { describe, expect, it } from 'vitest';

import { exceptionsFor, validateManifest } from '../manifest.ts';

import type { Manifest } from '../manifest.ts';

const valid: Manifest = {
  version: '0.1.0',
  layout: 'monorepo',
  scope: '@acme',
  projects: {
    'apps/web': {
      type: 'app',
      features: {
        ui: 'vant',
        router: true,
        pinia: true,
        i18n: false,
        tsx: false,
        unitTest: true,
        e2e: false,
        legacy: false,
      },
    },
    'packages/shared': { type: 'library', features: { vue: true, unitTest: true } },
  },
  ownedFiles: [],
  exceptions: [
    { id: 'eslint:vue/no-v-html', reason: '渲染后端返回的富文本', project: 'apps/web' },
    { id: 'version:vite', reason: '等待插件兼容' },
  ],
};

describe('validateManifest', () => {
  it('合法清单没有问题', () => {
    expect(validateManifest(valid)).toEqual([]);
  });

  it('例外必须有合法的 id 与原因', () => {
    const problems = validateManifest({
      ...valid,
      exceptions: [
        { id: 'rule:x', reason: 'a' },
        { id: 'eslint:no-console', reason: ' ' },
      ],
    });
    expect(problems).toHaveLength(2);
  });

  it('单项目只能包含 "." 项目，ui 取值受限', () => {
    const problems = validateManifest({
      ...valid,
      layout: 'single',
      projects: { 'apps/web': { type: 'app', features: { ui: 'antd' } } },
    });
    expect(problems.join('\n')).toContain('"."');
    expect(problems.join('\n')).toContain('ui');
  });
});

describe('exceptionsFor', () => {
  it('包含不限项目的例外与限定该项目的例外', () => {
    expect(exceptionsFor(valid, 'apps/web').map(entry => entry.id)).toEqual([
      'eslint:vue/no-v-html',
      'version:vite',
    ]);
    expect(exceptionsFor(valid, 'packages/shared').map(entry => entry.id)).toEqual([
      'version:vite',
    ]);
  });
});
