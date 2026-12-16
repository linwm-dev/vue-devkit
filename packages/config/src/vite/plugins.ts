import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { styleText } from 'node:util';
import legacy from '@vitejs/plugin-legacy';
import vue from '@vitejs/plugin-vue';
import browserslist from 'browserslist';
import { visualizer } from 'rollup-plugin-visualizer';
import vueDevTools from 'vite-plugin-vue-devtools';

import type { ConfigEnv, Plugin, PluginOption } from 'vite';
import type { UiLibrary } from '../eslint/index.ts';

/**
 * 读取项目 package.json 的 browserslist，作为兼容目标的唯一来源。
 * @param root 项目根目录
 */
export const loadBrowserTargets = (root: string): string[] => {
  const targets = browserslist.loadConfig({ path: root });
  if (!targets) throw new Error('package.json 中缺少 browserslist 配置，无法确定构建目标');
  return targets;
};

/**
 * 支持原生 ES 模块的浏览器。生成 legacy 产物时，现代产物按它降级语法、补齐 polyfill。
 * 显式写出而不是依赖插件默认值：Vite 8 的 build.target 默认已提高到 Baseline（Chrome 111 / Safari 16.4）。
 */
const ES_MODULE_TARGETS = [
  'edge>=79',
  'firefox>=67',
  'chrome>=64',
  'safari>=12',
  'chromeAndroid>=64',
  'iOS>=12',
];

export interface ElementPlusOptions {
  /**
   * 组件样式：'css' 按需引入预编译 CSS（推荐，只打包用到的组件样式）；
   * false 不自动引入，由项目在入口导入全量样式（已有大量主题覆盖、担心层叠顺序变化时使用）。
   */
  style: 'css' | false;
  /**
   * 组件类型声明文件，如 'src/types/components.d.ts'；只在开发服务器中生成（构建不改写源码目录）。
   * false 不生成，此时模板中组件的类型由 element-plus/global 提供。
   */
  dts: string | false;
}

export interface PluginPresetOptions {
  /** 项目根目录，读取 browserslist。 */
  root: string;
  /** Vite 的 command（defineConfig 回调参数），区分开发服务器与构建。 */
  command: ConfigEnv['command'];
  /** 环境名，打包分析报告写到 dist/<env>/stats.html。 */
  env: string;
  ui?: UiLibrary;
  /** 源码包含 TSX，启用 @vitejs/plugin-vue-jsx（需安装）。 */
  tsx?: boolean;
  /** 开发服务器启用 Vue DevTools。 */
  devtools?: boolean;
  /** 生成打包分析报告（只由 pnpm build:analyze 开启）。 */
  report?: boolean;
  /**
   * 生成 legacy 产物（SystemJS + 完整 polyfill）：按 package.json 的 browserslist 兼容更旧的浏览器
   * （模板的 legacy 目标为 Chrome 64 / iOS 12 起），现代产物仍按 ES_MODULE_TARGETS 构建。
   * 默认 false：目标浏览器均原生支持现代产物，只按用法补 polyfill。
   * 开启时 ESLint 预设应同时传 legacy: true，拦截这些浏览器缺少、构建也补不了的能力。
   */
  legacyChunks?: boolean;
  /**
   * Element Plus 按需引入（ui 为 element-plus 时生效）。默认 { style: 'css', dts: false }：
   * 模板中组件的类型由 tsconfig.app.json 的 types 中的 element-plus/global 提供，不需要生成声明文件。
   */
  elementPlus?: ElementPlusOptions;
  /**
   * 开发服务器连到这些接口域名时在终端醒目提示（正式环境），避免调试期间误执行有业务副作用的操作。
   */
  productionApi?: { url: string; hosts: string[] };
  /** 项目自己的插件，排在预设插件之后。 */
  plugins?: PluginOption[];
}

/**
 * 浏览器兼容：以 package.json 的 browserslist 为唯一来源，源码尽量使用新语法与新 API，由这里负责兼容。
 * - 不生成 legacy 产物时，browserslist 即现代产物的目标（同时决定 build.target 与 polyfill 判断依据）；
 * - modernPolyfills: true 按最终产物（含第三方依赖）实际用到的 ES 特性，从 core-js 按需生成 polyfill，
 *   作为独立脚本在应用代码之前加载；只覆盖 ES 内置 API，补不了的由 ESLint 的 es-x 规则拦截。
 * - 生成 legacy 产物时，browserslist 是 legacy 产物的目标，现代产物按 ES_MODULE_TARGETS。
 */
const createLegacy = (root: string, legacyChunks: boolean): PluginOption => {
  const targets = loadBrowserTargets(root);
  return legacyChunks
    ? legacy({ targets, modernTargets: ES_MODULE_TARGETS, modernPolyfills: true, polyfills: true })
    : legacy({ modernTargets: targets, modernPolyfills: true, renderLegacyChunks: false });
};

/**
 * Element Plus 按需引入（官方推荐方式）：
 * - unplugin-vue-components 解析模板中的 El* 组件与 v-loading 等指令；dirs 置空，项目自身组件保持显式导入；
 * - unplugin-element-plus 为脚本中显式导入的 API（ElMessage 等）补充样式导入（style 为 'css' 时）；
 * - 开发服务器预构建全部组件样式，避免打开新页面时「发现新依赖 → 重新预构建 → 整页刷新」。
 */
const createElementPlus = async (
  command: ConfigEnv['command'],
  { style, dts }: ElementPlusOptions,
): Promise<PluginOption[]> => {
  const [{ default: Components }, { ElementPlusResolver }] = await Promise.all([
    import('unplugin-vue-components/vite'),
    import('unplugin-vue-components/resolvers'),
  ]);
  const plugins: PluginOption[] = [
    Components({
      dirs: [],
      resolvers: [ElementPlusResolver({ importStyle: style })],
      // 构建不应改写源码目录，否则构建会产生未提交的改动；开发服务器默认只追加、不删除条目。
      dts: command === 'serve' ? dts : false,
    }),
    elementPlusPrebundle(),
  ];
  if (style === 'css') {
    const { default: ElementPlus } = await import('unplugin-element-plus/vite');
    plugins.push(ElementPlus({}));
  }
  return plugins;
};

/**
 * 开发服务器预构建 Element Plus 及其全部组件样式。optimizeDeps.include 的通配写法在这里无效
 * （展开结果带 .mjs 后缀，与按需引入实际使用的 style/css 对不上），因此直接读取组件目录逐个列出。
 */
const elementPlusPrebundle = (): Plugin => ({
  name: 'vue-devkit:element-plus-prebundle',
  apply: 'serve',
  config(config) {
    const require = createRequire(join(config.root ?? process.cwd(), 'package.json'));
    const componentsDir = join(
      dirname(require.resolve('element-plus/package.json')),
      'es/components',
    );
    const styleIds = readdirSync(componentsDir)
      .filter(component => existsSync(join(componentsDir, component, 'style/css.mjs')))
      .map(component => `element-plus/es/components/${component}/style/css`);
    return { optimizeDeps: { include: ['element-plus/es', ...styleIds] } };
  },
});

/** 开发服务器连接正式环境时在终端醒目提示。 */
const productionApiWarning = ({ url, hosts }: { url: string; hosts: string[] }): Plugin => ({
  name: 'vue-devkit:production-api-warning',
  apply: 'serve',
  configureServer(server) {
    if (!hosts.includes(new URL(url).hostname)) return;
    const message = [
      '',
      '⚠ 当前开发服务器正在连接正式环境',
      `  mode: ${server.config.mode}`,
      // 只显示源地址：避免把误写在地址中的账号或参数输出到终端
      `  API:  ${new URL(url).origin}`,
      '  请谨慎执行删除、保存等有业务副作用的操作。',
      '',
    ].join('\n');
    server.config.logger.warn(styleText('yellow', message));
  },
});

/**
 * Vue 单页应用的插件组合：Vue、TSX（可选）、组件库按需引入、浏览器兼容、DevTools、打包分析与项目插件。
 * 组件库插件按需动态加载，未使用 Element Plus / TSX 的项目不需要安装对应依赖。
 */
export const createPlugins = async ({
  root,
  command,
  env,
  ui = 'none',
  tsx = false,
  devtools = false,
  report = false,
  legacyChunks = false,
  elementPlus = { style: 'css', dts: false },
  productionApi,
  plugins = [],
}: PluginPresetOptions): Promise<PluginOption[]> => {
  const vueJsx = tsx ? (await import('@vitejs/plugin-vue-jsx')).default : undefined;
  return [
    vue(),
    vueJsx?.(),
    ...(ui === 'element-plus' ? await createElementPlus(command, elementPlus) : []),
    createLegacy(root, legacyChunks),
    productionApi && productionApiWarning(productionApi),
    // Vue DevTools 只在开发服务器中生效（插件自身限定 apply: 'serve'）。
    devtools && vueDevTools(),
    // 打包分析报告写到对应环境的产物目录下，不污染项目根目录；构建完成后自动打开（该命令只在本地手动执行）。
    report &&
      visualizer({
        filename: `dist/${env}/stats.html`,
        gzipSize: true,
        brotliSize: true,
        open: true,
      }),
    ...plugins,
  ];
};
