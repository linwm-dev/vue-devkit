// 模板验证：把三个包打成 tgz（与发布内容一致），从 tgz 安装后用 create-vue-devkit 生成多种组合的项目，
// 安装依赖后执行项目自己的检查、升级预演（应无修改）与构建。
// 生成的项目放在 .verify/（已被 Git 忽略），每次运行前清空对应目录。
//
// 用法：
//   pnpm verify:templates                 验证全部组合
//   pnpm verify:templates single-default  只验证指定组合（可写多个）
//   pnpm verify:templates --skip-build    不执行构建
//
// 依赖安装优先使用本机 pnpm 缓存（--prefer-offline），首次运行需要联网。
import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = resolve(import.meta.dirname, '..');
const VERIFY_DIR = join(ROOT, '.verify');
const PACKS_DIR = join(VERIFY_DIR, 'packs');
/** 从打包产物安装 CLI 的目录：与使用者首次通过包仓库安装 CLI 的方式一致，验证 bin、模板与依赖是否完整。 */
const RUNNER_DIR = join(VERIFY_DIR, 'runner');

/**
 * 验证组合：覆盖每个组件库、每个能力开关（开与关各至少一次）以及 monorepo 的 add 命令。
 * create 为传给 vue-devkit create 的参数；add 为生成后依次执行的 vue-devkit add 参数。
 */
const SCENARIOS = [
  { name: 'single-default', create: ['--i18n', '--e2e'] },
  {
    name: 'single-vant',
    create: ['--ui', 'vant', '--no-router', '--no-pinia', '--i18n', '--tsx', '--legacy'],
  },
  { name: 'single-plain', create: ['--ui', 'none', '--no-pinia'] },
  {
    name: 'monorepo',
    create: ['--monorepo', '--ui', 'vant', '--scope', '@acme'],
    add: [
      ['package', 'shared', '--vue'],
      ['package', 'utils', '--no-unit-test'],
      ['app', 'admin', '--ui', 'element-plus', '--no-unit-test', '--no-i18n'],
    ],
    monorepo: true,
  },
];

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'skip-build': { type: 'boolean' } },
});

/**
 * 执行命令并把输出直接打到终端，失败时抛出异常。
 * @param {string} command
 * @param {string[]} args
 * @param {string} cwd
 */
const run = (command, args, cwd) => {
  // Windows 上 pnpm 是 .cmd 脚本，需要经过 shell 执行；参数自行加引号，不依赖 shell 选项拼接
  const line = [command, ...args]
    .map(arg => (/[\s"]/.test(arg) ? JSON.stringify(arg) : arg))
    .join(' ');
  console.log(`\n$ ${line}   (${cwd})`);
  execSync(line, { cwd, stdio: 'inherit' });
};

const selected =
  positionals.length > 0 ? SCENARIOS.filter(s => positionals.includes(s.name)) : SCENARIOS;
if (selected.length === 0) {
  console.error(`没有匹配的组合，可选：${SCENARIOS.map(s => s.name).join('、')}`);
  process.exit(1);
}

// 1. 构建并打包
run('pnpm', ['-r', 'run', 'build'], ROOT);
rmSync(PACKS_DIR, { recursive: true, force: true });
mkdirSync(PACKS_DIR, { recursive: true });
for (const pkg of ['config', 'cli', 'create-vue-devkit']) {
  run('pnpm', ['pack', '--pack-destination', PACKS_DIR], join(ROOT, 'packages', pkg));
}
const packs = readdirSync(PACKS_DIR);
console.log(`\n打包产物：${packs.join('、')}`);

// 2. 从打包产物安装 create-vue-devkit 与 CLI（create-vue-devkit 依赖的 CLI 同样指向本地产物，不去包仓库下载）
/** @param {string} prefix 打包文件名前缀，如 vue-devkit-cli- */
const packPath = prefix => {
  const file = packs.find(name => name.startsWith(prefix));
  if (!file) throw new Error(`缺少打包产物 ${prefix}*.tgz`);
  return join(PACKS_DIR, file);
};
rmSync(RUNNER_DIR, { recursive: true, force: true });
mkdirSync(RUNNER_DIR, { recursive: true });
/** @param {string} path */
const fileSpec = path => `file:${path.split('\\').join('/')}`;
writeFileSync(
  join(RUNNER_DIR, 'package.json'),
  `${JSON.stringify({ name: 'verify-runner', private: true, dependencies: { '@vue-devkit/cli': fileSpec(packPath('vue-devkit-cli-')), 'create-vue-devkit': fileSpec(packPath('create-vue-devkit-')) } }, null, 2)}\n`,
);
writeFileSync(
  join(RUNNER_DIR, 'pnpm-workspace.yaml'),
  `overrides:\n  '@vue-devkit/cli': '${fileSpec(packPath('vue-devkit-cli-'))}'\n`,
);
run('pnpm', ['install', '--prefer-offline'], RUNNER_DIR);
/**
 * 读取已安装包的 bin 入口路径。
 * @param {string} name 包名
 * @param {string} bin 命令名
 */
const binOf = (name, bin) => {
  const dir = join(RUNNER_DIR, 'node_modules', name);
  return join(dir, JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).bin[bin]);
};
const CLI = binOf('@vue-devkit/cli', 'vue-devkit');
/** 与 pnpm create vue-devkit 执行的是同一个入口。 */
const CREATE = binOf('create-vue-devkit', 'create-vue-devkit');

// 3. 逐个组合生成并检查
const failures = [];
for (const scenario of selected) {
  const dir = join(VERIFY_DIR, scenario.name);
  rmSync(dir, { recursive: true, force: true });
  try {
    run(
      'node',
      [CREATE, scenario.name, '--yes', '--local-packages', PACKS_DIR, ...scenario.create],
      VERIFY_DIR,
    );
    for (const addArgs of scenario.add ?? []) {
      run('node', [CLI, 'add', ...addArgs, '--yes'], dir);
    }
    run('pnpm', ['install', '--prefer-offline'], dir);
    run('pnpm', ['check'], dir);
    // 新生成的项目已是最新：升级预演必须没有任何修改（预演与实际升级共用同一份计划）
    const dryRun = execSync(`node "${CLI}" upgrade --dry-run`, { cwd: dir, encoding: 'utf8' });
    if (!dryRun.includes('已是最新')) throw new Error(`新项目的升级预演出现修改：\n${dryRun}`);
    console.log('\n✓ 升级预演：已是最新');
    if (!values['skip-build']) {
      run('pnpm', scenario.monorepo ? ['-r', 'run', 'build'] : ['build'], dir);
    }
    console.log(`\n✓ ${scenario.name}`);
  } catch (error) {
    failures.push(scenario.name);
    console.error(`\n✗ ${scenario.name}${error instanceof Error ? `：${error.message}` : ''}`);
  }
}

console.log(
  failures.length === 0
    ? `\n全部组合验证通过：${selected.map(s => s.name).join('、')}`
    : `\n验证失败：${failures.join('、')}（生成的项目保留在 .verify/ 中，便于排查）`,
);
process.exitCode = failures.length === 0 ? 0 : 1;
