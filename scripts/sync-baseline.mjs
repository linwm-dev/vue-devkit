/**
 * 把版本基线（pnpm-workspace.yaml 的 catalogs.baseline 与 overrides、根 package.json 的 engines /
 * packageManager、.nvmrc）写入 packages/config/baseline.json 与 packages/cli/baseline.json。
 *
 * 两个包各带一份相同的基线：
 * - @vue-devkit/config 的基线表示「这个版本的配置包要求项目使用的版本」，vue-devkit check 读取项目已安装的这一份；
 * - @vue-devkit/cli 的基线用于 create / upgrade 写入版本号，CLI 不依赖配置包，保持 pnpm dlx 时安装轻量。
 *
 * 用法：node scripts/sync-baseline.mjs          写入
 *       node scripts/sync-baseline.mjs --check  只核对，不一致时退出码为 1（pnpm check 使用）
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

const root = path.resolve(import.meta.dirname, '..');
const checkOnly = process.argv.includes('--check');

/** @param {string} file */
const readJson = file => JSON.parse(readFileSync(path.join(root, file), 'utf8'));

const workspace = parse(readFileSync(path.join(root, 'pnpm-workspace.yaml'), 'utf8'));
const rootPackage = readJson('package.json');
const nvmrc = readFileSync(path.join(root, '.nvmrc'), 'utf8').trim();

/** @type {Record<string, string>} */
const packages = workspace.catalogs?.baseline ?? {};
if (Object.keys(packages).length === 0)
  throw new Error('pnpm-workspace.yaml 中缺少 catalogs.baseline');

/** overrides 中引用 catalog 的值展开为具体版本，项目的 pnpm-workspace.yaml 直接照抄即可。 */
const overrides = Object.fromEntries(
  Object.entries(workspace.overrides ?? {}).map(([name, spec]) => {
    if (spec === 'catalog:baseline') {
      const version = packages[name];
      if (!version) throw new Error(`overrides.${name} 引用了 catalogs.baseline，但基线中没有该包`);
      return [name, version];
    }
    return [name, String(spec)];
  }),
);

const baseline = {
  $comment: '由 scripts/sync-baseline.mjs 根据 pnpm-workspace.yaml 生成，不要手动修改',
  toolchain: {
    node: rootPackage.engines.node,
    nvmrc,
    packageManager: rootPackage.packageManager,
  },
  packages: Object.fromEntries(Object.entries(packages).sort(([a], [b]) => a.localeCompare(b))),
  overrides,
};
const content = `${JSON.stringify(baseline, null, 2)}\n`;

let stale = 0;
for (const target of ['packages/config/baseline.json', 'packages/cli/baseline.json']) {
  const file = path.join(root, target);
  const current = existsSync(file) ? readFileSync(file, 'utf8') : '';
  if (current === content) continue;
  if (checkOnly) {
    console.error(`${target} 与 pnpm-workspace.yaml 不一致，请执行 pnpm sync:baseline`);
    stale += 1;
  } else {
    writeFileSync(file, content);
    console.log(`已更新 ${target}`);
  }
}
if (checkOnly && stale === 0) console.log('版本基线已同步');
process.exitCode = stale > 0 ? 1 : 0;
