import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readExceptionIds } from '../../exceptions.ts';
import { defineEslintConfig } from '../index.ts';

let repo: string;

const writeManifest = (exceptions: unknown[]) => {
  writeFileSync(join(repo, 'vue-devkit.json'), JSON.stringify({ exceptions }));
};

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'vue-devkit-eslint-'));
  mkdirSync(join(repo, 'apps/web'), { recursive: true });
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('readExceptionIds', () => {
  it('从上层目录读取清单，只取适用于该项目的例外', () => {
    writeManifest([
      { id: 'eslint:no-console', reason: 'a' },
      { id: 'eslint:vue/no-v-html', reason: 'b', project: 'apps/web' },
      { id: 'eslint:no-alert', reason: 'c', project: 'apps/admin' },
    ]);
    expect([...readExceptionIds(join(repo, 'apps/web'))]).toEqual([
      'eslint:no-console',
      'eslint:vue/no-v-html',
    ]);
  });

  it('没有清单时返回空集合', () => {
    expect(readExceptionIds(join(repo, 'apps/web')).size).toBe(0);
  });
});

describe('defineEslintConfig 例外核对', () => {
  const weaken = { name: 'weaken', rules: { 'vue/no-v-html': 'off' as const } };

  it('关闭预设中的 error 规则而未登记时报错', async () => {
    writeManifest([]);
    await expect(defineEslintConfig({ root: join(repo, 'apps/web') }, weaken)).rejects.toThrow(
      'vue/no-v-html',
    );
  });

  it('登记例外后允许关闭', async () => {
    writeManifest([{ id: 'eslint:vue/no-v-html', reason: '渲染可信的富文本' }]);
    const configs = await defineEslintConfig({ root: join(repo, 'apps/web') }, weaken);
    expect(configs.some(config => config.name === 'project:weaken')).toBe(true);
  });

  it('项目新增更严格的规则不需要登记', async () => {
    writeManifest([]);
    await expect(
      defineEslintConfig({ root: join(repo, 'apps/web') }, { rules: { 'no-alert': 'error' } }),
    ).resolves.toBeDefined();
  });
});

describe('defineEslintConfig 例外核对（按实际生效的预设）', () => {
  it('预设本来就关闭的规则再次关闭不需要登记', async () => {
    writeManifest([]);
    await expect(
      defineEslintConfig(
        { root: join(repo, 'apps/web') },
        // 预设已对 .vue 关闭 no-useless-assignment、对脚本目录关闭 no-console
        { files: ['**/*.vue'], rules: { 'no-useless-assignment': 'off' } },
        { files: ['scripts/**/*.{mjs,ts}'], rules: { 'no-console': 'off' } },
      ),
    ).resolves.toBeDefined();
  });

  it('被后续 Prettier 兼容配置覆盖的格式规则不需要登记', async () => {
    writeManifest([]);
    await expect(
      defineEslintConfig({ root: join(repo, 'apps/web') }, { rules: { 'vue/html-indent': 'off' } }),
    ).resolves.toBeDefined();
  });

  it('只对部分文件关闭仍然生效的规则需要登记', async () => {
    writeManifest([]);
    await expect(
      defineEslintConfig(
        { root: join(repo, 'apps/web') },
        { files: ['src/**/*.ts'], rules: { 'no-console': 'off' } },
      ),
    ).rejects.toThrow('no-console');
  });
});
