/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access -- 测试按路径改写任意 JSON 夹具，逐层声明类型只会增加噪音 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { loadCliBaseline } from '../../core/baseline.ts';
import { MANIFEST_FILE } from '../../core/manifest.ts';
import { addProject } from '../add.ts';
import { runCheck } from '../check.ts';
import { createProject, DEFAULT_FEATURES } from '../create.ts';
import { upgradeProject } from '../upgrade.ts';

import type { Manifest } from '../../core/manifest.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- 同上：JSON 夹具的结构由各个用例决定
type Json = Record<string, any>;

const baseline = loadCliBaseline();
let workspace: string;

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'vue-devkit-upgrade-'));
});

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true });
});

const readJson = (file: string): Json => JSON.parse(readFileSync(file, 'utf8')) as Json;
const writeJson = (file: string, value: unknown) => {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
};
const updateJson = (file: string, update: (value: Json) => void) => {
  const value = readJson(file);
  update(value);
  writeJson(file, value);
};
const errorsOf = async (dir: string) =>
  (await runCheck(dir)).results.flatMap(result => result.errors).join('\n');

const createSingle = async () => {
  const dir = join(workspace, 'app');
  await createProject({ dir, layout: 'single', features: DEFAULT_FEATURES, skipGit: true });
  return dir;
};

const createMonorepo = async () => {
  const dir = join(workspace, 'repo');
  await createProject({
    dir,
    layout: 'monorepo',
    features: DEFAULT_FEATURES,
    scope: '@acme',
    skipGit: true,
  });
  await addProject({
    cwd: dir,
    kind: 'package',
    name: 'shared',
    features: { vue: true, unitTest: true },
  });
  return dir;
};

describe('upgrade 的正确性', () => {
  it('新建项目已是最新：预演没有修改', async () => {
    expect(await upgradeProject({ cwd: await createSingle(), dryRun: true })).toEqual([]);
    expect(await upgradeProject({ cwd: await createMonorepo(), dryRun: true })).toEqual([]);
  });

  it('只有依赖版本变化时也会写回 package.json，再次执行没有修改', async () => {
    const dir = await createSingle();
    updateJson(join(dir, 'package.json'), pkg => {
      pkg.dependencies.vue = '3.0.0';
    });
    const changes = await upgradeProject({ cwd: dir, force: true });
    expect(changes).toEqual([`package.json vue: 3.0.0 → ${baseline.packages.vue ?? ''}`]);
    expect(readJson(join(dir, 'package.json')).dependencies.vue).toBe(baseline.packages.vue);
    expect(await upgradeProject({ cwd: dir, force: true })).toEqual([]);
  });

  it('monorepo 已有 catalog 的版本被更新，再次执行没有修改', async () => {
    const dir = await createMonorepo();
    const file = join(dir, 'pnpm-workspace.yaml');
    writeFileSync(file, readFileSync(file, 'utf8').replace(/^(\s+vue:\s*).+$/m, '$13.0.0'));
    const preview = await upgradeProject({ cwd: dir, dryRun: true });
    const changes = await upgradeProject({ cwd: dir, force: true });
    // 预演与实际执行列出的修改一致
    expect(changes).toEqual(preview);
    expect(changes).toEqual([
      `pnpm-workspace.yaml catalog.vue: 3.0.0 → ${baseline.packages.vue ?? ''}`,
    ]);
    expect(await upgradeProject({ cwd: dir, force: true })).toEqual([]);
  });

  it('不是 Git 仓库时默认拒绝，加 --force 后执行', async () => {
    const dir = await createSingle();
    await expect(upgradeProject({ cwd: dir })).rejects.toThrow('不是 Git 仓库');
    await expect(upgradeProject({ cwd: dir, force: true })).resolves.toEqual([]);
  });

  it('中途遇到非法 package.json 时整体失败，不留下部分修改', async () => {
    const dir = await createMonorepo();
    const managed = join(dir, 'apps/web/tsconfig.json');
    writeFileSync(managed, '{}\n');
    writeFileSync(join(dir, 'packages/shared/package.json'), '{ 非法 JSON');
    await expect(upgradeProject({ cwd: dir, force: true })).rejects.toThrow(
      'packages/shared/package.json',
    );
    // 排在前面的托管文件也没有被覆盖
    expect(readFileSync(managed, 'utf8')).toBe('{}\n');
  });

  it('保留项目声明的其他引擎', async () => {
    const dir = await createSingle();
    updateJson(join(dir, 'package.json'), pkg => {
      pkg.engines = { node: '>=18', pnpm: '>=10' };
    });
    await upgradeProject({ cwd: dir, force: true });
    expect(readJson(join(dir, 'package.json')).engines).toEqual({
      node: baseline.toolchain.node,
      pnpm: '>=10',
    });
  });
});

describe('check 的可信度', () => {
  it('清单中的路径必须位于仓库内', async () => {
    const dir = await createSingle();
    updateJson(join(dir, MANIFEST_FILE), manifest => {
      manifest.layout = 'monorepo';
      manifest.scope = '@acme';
      manifest.projects = { '../outside': manifest.projects['.'] };
    });
    await expect(runCheck(dir)).rejects.toThrow('..');
  });

  it('features 取值必须是布尔值，例外的 project 必须存在', async () => {
    const dir = await createSingle();
    updateJson(join(dir, MANIFEST_FILE), manifest => {
      manifest.projects['.'].features.unitTest = 'false';
      manifest.exceptions = [{ id: 'version:vue', reason: '测试', project: 'apps/none' }];
    });
    const error = await runCheck(dir).catch((reason: unknown) => String(reason));
    expect(error).toContain('unitTest');
    expect(error).toContain('project 不是清单中的项目');
  });

  it('工具链包的版本必须与清单一致', async () => {
    const dir = await createSingle();
    updateJson(join(dir, 'package.json'), pkg => {
      pkg.devDependencies['@vue-devkit/config'] = '0.0.1';
    });
    expect(await errorsOf(dir)).toContain('@vue-devkit/config 应为');
  });

  it('catalog 引用必须存在', async () => {
    const dir = await createMonorepo();
    updateJson(join(dir, 'apps/web/package.json'), pkg => {
      pkg.dependencies.vue = 'catalog:other';
    });
    expect(await errorsOf(dir)).toContain('catalogs.other');
  });

  it('限定项目的 version 例外不放行共享的 catalog 与其他项目', async () => {
    const dir = await createMonorepo();
    updateJson(join(dir, MANIFEST_FILE), (manifest: Json) => {
      (manifest as Manifest).exceptions.push({
        id: 'version:vue',
        reason: '测试',
        project: 'apps/web',
      });
    });
    updateJson(join(dir, 'apps/web/package.json'), pkg => {
      pkg.dependencies.vue = '3.0.0';
    });
    expect(await errorsOf(dir)).toBe('');
    updateJson(join(dir, 'packages/shared/package.json'), pkg => {
      pkg.peerDependencies = undefined;
      pkg.devDependencies.vue = '3.0.0';
    });
    expect(await errorsOf(dir)).toContain('packages/shared/package.json vue');
    // 升级同样只跳过 apps/web 自己的声明
    const changes = await upgradeProject({ cwd: dir, force: true });
    expect(changes.join('\n')).toContain('packages/shared/package.json vue');
    expect(changes.join('\n')).not.toContain('apps/web/package.json vue');
  });

  it('ownedFiles 只能登记托管文件；缺少 features 需要的依赖时报错', async () => {
    const dir = await createSingle();
    updateJson(join(dir, MANIFEST_FILE), manifest => {
      manifest.ownedFiles = ['package.json'];
    });
    updateJson(join(dir, 'package.json'), pkg => {
      delete pkg.devDependencies.vitest;
    });
    const errors = await errorsOf(dir);
    expect(errors).toContain('不是托管文件');
    expect(errors).toContain('vitest');
  });
});

describe('add 的输入校验', () => {
  it('拒绝不合法的名称', async () => {
    const dir = await createMonorepo();
    for (const name of ['../evil', 'Admin', 'con', 'a/b']) {
      await expect(
        addProject({ cwd: dir, kind: 'app', name, features: DEFAULT_FEATURES }),
      ).rejects.toThrow();
    }
  });

  it('用本地打包产物创建的 monorepo，新项目引用的工具链包也补进 catalog', async () => {
    const dir = join(workspace, 'local');
    await createProject({
      dir,
      layout: 'monorepo',
      features: DEFAULT_FEATURES,
      scope: '@acme',
      skipGit: true,
      localPackages: {
        '@vue-devkit/config': 'file:/packs/vue-devkit-config.tgz',
        '@vue-devkit/cli': 'file:/packs/vue-devkit-cli.tgz',
      },
    });
    await addProject({
      cwd: dir,
      kind: 'package',
      name: 'utils',
      features: { vue: false, unitTest: false },
    });
    expect(
      readJson(join(dir, 'packages/utils/package.json')).devDependencies['@vue-devkit/config'],
    ).toBe('catalog:');
    expect(await errorsOf(dir)).toBe('');
  });

  it('CLI 与仓库的工具链版本不一致时拒绝', async () => {
    const dir = await createMonorepo();
    updateJson(join(dir, MANIFEST_FILE), manifest => {
      manifest.version = '0.0.1';
    });
    await expect(
      addProject({
        cwd: dir,
        kind: 'package',
        name: 'utils',
        features: { vue: false, unitTest: false },
      }),
    ).rejects.toThrow('工具链版本');
  });
});
