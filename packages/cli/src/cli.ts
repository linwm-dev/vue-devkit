/**
 * 命令行实现：解析参数并分发到各命令。bin 入口（index.ts）与 create-vue-devkit 共用这里的 runCli。
 */
import { parseArgs } from 'node:util';

import { addProject } from './commands/add.ts';
import { printReport, runCheck } from './commands/check.ts';
import { createProject, DEFAULT_FEATURES } from './commands/create.ts';
import { upgradeProject } from './commands/upgrade.ts';
import { CLI_VERSION } from './core/baseline.ts';
import { findLocalPackages } from './core/fs.ts';
import { UI_LIBRARIES } from './core/manifest.ts';
import { createPrompter } from './core/prompts.ts';

import type { AppFeatures, LibraryFeatures, UiLibrary } from './core/manifest.ts';

const HELP = `vue-devkit ${CLI_VERSION}：Vue 3 工程工具链

用法：
  vue-devkit create <目录> [选项]     创建项目（单项目或 pnpm monorepo）
  vue-devkit add app <名称> [选项]    在 monorepo 中新增应用（apps/<名称>）
  vue-devkit add package <名称>       在 monorepo 中新增公共库（packages/<名称>）
  vue-devkit check                    核对工程外壳：版本基线、托管文件、tsconfig 偏离、Git 路径
  vue-devkit upgrade [--dry-run]      升级到当前 CLI 版本的工程外壳

create / add app 选项（不传时交互式询问；非交互环境使用默认值）：
  --monorepo              创建 pnpm monorepo（apps/* + packages/*）
  --app <名称>            monorepo 第一个应用的目录名，默认 web
  --scope <@名称>         monorepo 内部包的 npm scope，默认 @<目录名>
  --ui <库>               element-plus | vant | none，默认 element-plus
  --no-router --no-pinia  不使用 Vue Router / Pinia
  --i18n --tsx --e2e --legacy
  --no-unit-test          不使用 Vitest
  -y, --yes               不询问，未指定的选项使用默认值

add package 选项：
  --vue                   公共库包含 Vue 组件
  --no-unit-test

其他：
  --force                 upgrade：工作区有未提交改动时仍然执行
  -v, --version
  -h, --help
`;

const parseCliArgs = (args: string[]) =>
  parseArgs({
    args,
    allowPositionals: true,
    allowNegative: true,
    options: {
      monorepo: { type: 'boolean' },
      app: { type: 'string' },
      scope: { type: 'string' },
      ui: { type: 'string' },
      router: { type: 'boolean' },
      pinia: { type: 'boolean' },
      i18n: { type: 'boolean' },
      tsx: { type: 'boolean' },
      'unit-test': { type: 'boolean' },
      e2e: { type: 'boolean' },
      legacy: { type: 'boolean' },
      vue: { type: 'boolean' },
      yes: { type: 'boolean', short: 'y' },
      'dry-run': { type: 'boolean' },
      force: { type: 'boolean' },
      /** 验证用：@vue-devkit/* 依赖指向该目录中的 tgz 打包产物。 */
      'local-packages': { type: 'string' },
      'skip-git': { type: 'boolean' },
      version: { type: 'boolean', short: 'v' },
      help: { type: 'boolean', short: 'h' },
    },
  });

type CliValues = ReturnType<typeof parseCliArgs>['values'];

/** 命令共用的上下文：解析后的选项，以及能否交互式询问（终端且未传 --yes）。 */
interface CliContext {
  values: CliValues;
  interactive: boolean;
}

const parseUi = (value: string | undefined): UiLibrary | undefined => {
  if (value === undefined) return undefined;
  if (!UI_LIBRARIES.includes(value as UiLibrary)) {
    throw new Error(`--ui 只能是 ${UI_LIBRARIES.join(' / ')}`);
  }
  return value as UiLibrary;
};

/** 命令行已给出的选项直接使用；其余在交互环境中询问，非交互环境取默认值。 */
const resolveAppFeatures = async ({ values, interactive }: CliContext): Promise<AppFeatures> => {
  const given: Partial<AppFeatures> = {
    ...(parseUi(values.ui) && { ui: parseUi(values.ui) }),
    ...(values.router !== undefined && { router: values.router }),
    ...(values.pinia !== undefined && { pinia: values.pinia }),
    ...(values.i18n !== undefined && { i18n: values.i18n }),
    ...(values.tsx !== undefined && { tsx: values.tsx }),
    ...(values['unit-test'] !== undefined && { unitTest: values['unit-test'] }),
    ...(values.e2e !== undefined && { e2e: values.e2e }),
    ...(values.legacy !== undefined && { legacy: values.legacy }),
  };
  if (!interactive) return { ...DEFAULT_FEATURES, ...given };
  const prompter = createPrompter();
  try {
    const ask = async (key: keyof Omit<AppFeatures, 'ui'>, question: string) =>
      given[key] ?? (await prompter.confirm(question, DEFAULT_FEATURES[key]));
    return {
      ui: given.ui ?? (await prompter.choose('组件库', UI_LIBRARIES, DEFAULT_FEATURES.ui)),
      router: await ask('router', '使用 Vue Router？'),
      pinia: await ask('pinia', '使用 Pinia？'),
      i18n: await ask('i18n', '使用 vue-i18n 国际化？'),
      tsx: await ask('tsx', '源码包含 TSX？'),
      unitTest: await ask('unitTest', '使用 Vitest 单元测试？'),
      e2e: await ask('e2e', '使用 Playwright 端到端测试？'),
      legacy: await ask('legacy', '需要兼容旧浏览器（Chrome 64 / iOS 12 起，生成 legacy 产物）？'),
    };
  } finally {
    prompter.close();
  }
};

const resolveLayout = async ({
  values,
  interactive,
}: CliContext): Promise<'single' | 'monorepo'> => {
  if (values.monorepo !== undefined) return values.monorepo ? 'monorepo' : 'single';
  if (!interactive) return 'single';
  const prompter = createPrompter();
  try {
    const answer = await prompter.choose('项目结构', ['single', 'monorepo'] as const, 'single');
    return answer;
  } finally {
    prompter.close();
  }
};

const runCommand = async (argv: string[]): Promise<number> => {
  const { values, positionals } = parseCliArgs(argv);
  const context: CliContext = { values, interactive: process.stdin.isTTY && !values.yes };
  const [command, ...rest] = positionals;
  if (values.version) {
    console.log(CLI_VERSION);
    return 0;
  }
  if (values.help || command === undefined) {
    console.log(HELP);
    return command === undefined && !values.help ? 1 : 0;
  }
  const cwd = process.cwd();
  switch (command) {
    case 'create': {
      const [dir] = rest;
      if (!dir) throw new Error('请指定目录：vue-devkit create <目录>');
      const layout = await resolveLayout(context);
      const features = await resolveAppFeatures(context);
      const { repoRoot } = await createProject({
        dir,
        layout,
        features,
        ...(values.app && { appName: values.app }),
        ...(values.scope && { scope: values.scope }),
        ...(values['local-packages'] && {
          localPackages: findLocalPackages(values['local-packages']),
        }),
        ...(values['skip-git'] && { skipGit: true }),
      });
      console.log(
        `已创建 ${repoRoot}\n\n下一步：\n  cd ${dir}\n  pnpm install\n  ${layout === 'monorepo' ? `pnpm --filter ${values.app ?? 'web'} dev` : 'pnpm dev'}`,
      );
      return 0;
    }
    case 'add': {
      const [kind, name] = rest;
      if ((kind !== 'app' && kind !== 'package') || !name) {
        throw new Error('用法：vue-devkit add app <名称> 或 vue-devkit add package <名称>');
      }
      const features: AppFeatures | LibraryFeatures =
        kind === 'app'
          ? await resolveAppFeatures(context)
          : { vue: values.vue ?? false, unitTest: values['unit-test'] ?? true };
      console.log(await addProject({ cwd, kind, name, features }));
      return 0;
    }
    case 'check': {
      const report = await runCheck(cwd);
      printReport(report);
      return report.ok ? 0 : 1;
    }
    case 'upgrade': {
      const dryRun = values['dry-run'] ?? false;
      const changes = await upgradeProject({ cwd, dryRun, force: values.force ?? false });
      if (changes.length === 0) {
        console.log('已是最新，没有需要修改的地方');
      } else {
        console.log(`${dryRun ? '将要' : '已经'}做的修改：\n  ${changes.join('\n  ')}`);
        if (!dryRun) console.log('\n下一步：pnpm install && pnpm check，审查差异后提交');
      }
      return 0;
    }
    default:
      throw new Error(`未知命令 ${command}，执行 vue-devkit --help 查看用法`);
  }
};

/**
 * 执行一次命令行调用，返回退出码。错误在这里统一输出为一行提示，不抛出。
 * @param argv 不含 node 与脚本路径的参数，如 ['create', 'my-app', '--yes']
 */
export const runCli = async (argv: string[]): Promise<number> => {
  try {
    return await runCommand(argv);
  } catch (error) {
    console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
};
