import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MANIFEST_FILE } from '../../core/manifest.ts';
import { addProject } from '../add.ts';
import { runCheck } from '../check.ts';
import { createProject, DEFAULT_FEATURES } from '../create.ts';
import { upgradeProject } from '../upgrade.ts';

import type { Manifest } from '../../core/manifest.ts';

/** 生成的文件中不应残留模板语法。 */
const TEMPLATE_SYNTAX = /<%=|__CATALOG__|__OVERRIDES__|@(?:if|elseif|else|endif)\b/;

let workspace: string;

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'vue-devkit-'));
});

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true });
});

const errorsOf = async (dir: string) =>
  (await runCheck(dir)).results.flatMap(result => result.errors);

describe('单项目', () => {
  it('创建后检查通过；修改托管文件后报错，接管后放行，升级后恢复', async () => {
    const dir = join(workspace, 'app');
    await createProject({
      dir,
      layout: 'single',
      features: { ...DEFAULT_FEATURES, i18n: true, e2e: true, tsx: true },
      skipGit: true,
    });
    for (const file of [
      'src/main.ts',
      'src/views/home/HomePage.vue',
      'tsconfig.json',
      'vite.config.ts',
    ]) {
      expect(readFileSync(join(dir, file), 'utf8')).not.toMatch(TEMPLATE_SYNTAX);
    }
    expect(await errorsOf(dir)).toEqual([]);

    // 修改托管文件（仍继承预设：接管文件只放开内容比对，不放开 tsconfig 必须继承预设的要求）
    writeFileSync(
      join(dir, 'tsconfig.node.json'),
      JSON.stringify({ extends: '@vue-devkit/config/tsconfig/node.json', include: ['*.ts'] }),
    );
    expect((await errorsOf(dir)).join('\n')).toContain('tsconfig.node.json');

    // 登记接管后不再比对
    const manifestFile = join(dir, MANIFEST_FILE);
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as Manifest;
    writeFileSync(
      manifestFile,
      JSON.stringify({ ...manifest, ownedFiles: ['tsconfig.node.json'] }),
    );
    expect(await errorsOf(dir)).toEqual([]);

    // 取消接管，升级恢复托管文件与被改动的工具链脚本
    writeFileSync(manifestFile, JSON.stringify(manifest));
    const pkgFile = join(dir, 'package.json');
    const pkg = JSON.parse(readFileSync(pkgFile, 'utf8')) as { scripts: Record<string, string> };
    writeFileSync(
      pkgFile,
      JSON.stringify({ ...pkg, scripts: { ...pkg.scripts, lint: 'eslint .' } }),
    );
    expect((await errorsOf(dir)).join('\n')).toContain('scripts.lint');

    const changes = await upgradeProject({ cwd: dir, force: true });
    expect(changes.join('\n')).toContain('tsconfig.node.json');
    expect(await errorsOf(dir)).toEqual([]);
  });

  it('依赖版本偏离基线时报错，登记例外后只提示', async () => {
    const dir = join(workspace, 'app');
    await createProject({ dir, layout: 'single', features: DEFAULT_FEATURES, skipGit: true });
    const pkgFile = join(dir, 'package.json');
    const pkg = JSON.parse(readFileSync(pkgFile, 'utf8')) as {
      dependencies: Record<string, string>;
    };
    pkg.dependencies.vue = '3.0.0';
    writeFileSync(pkgFile, JSON.stringify(pkg));
    expect((await errorsOf(dir)).join('\n')).toContain('vue');

    const manifestFile = join(dir, MANIFEST_FILE);
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as Manifest;
    manifest.exceptions.push({ id: 'version:vue', reason: '测试' });
    writeFileSync(manifestFile, JSON.stringify(manifest));
    expect(await errorsOf(dir)).toEqual([]);
  });
});

describe('monorepo', () => {
  it('创建、新增应用与公共库后检查通过', async () => {
    const dir = join(workspace, 'repo');
    await createProject({
      dir,
      layout: 'monorepo',
      features: { ...DEFAULT_FEATURES, ui: 'vant' },
      scope: '@acme',
      skipGit: true,
    });
    await addProject({
      cwd: dir,
      kind: 'package',
      name: 'shared',
      features: { vue: true, unitTest: true },
    });
    await addProject({
      cwd: dir,
      kind: 'app',
      name: 'admin',
      features: { ...DEFAULT_FEATURES, ui: 'element-plus' },
    });

    const manifest = JSON.parse(readFileSync(join(dir, MANIFEST_FILE), 'utf8')) as Manifest;
    expect(Object.keys(manifest.projects)).toEqual(['apps/web', 'packages/shared', 'apps/admin']);
    const workspaceFile = readFileSync(join(dir, 'pnpm-workspace.yaml'), 'utf8');
    // 新应用用到的 element-plus 被补进 catalog
    expect(workspaceFile).toContain('element-plus:');
    const shared = JSON.parse(readFileSync(join(dir, 'packages/shared/package.json'), 'utf8')) as {
      name: string;
    };
    expect(shared.name).toBe('@acme/shared');
    expect(await errorsOf(dir)).toEqual([]);

    await expect(
      addProject({
        cwd: dir,
        kind: 'package',
        name: 'shared',
        features: { vue: false, unitTest: false },
      }),
    ).rejects.toThrow('已存在');
  });
});
