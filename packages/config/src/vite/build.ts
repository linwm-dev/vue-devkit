import type { BuildOptions, Rolldown } from 'vite';

import type { UiLibrary } from '../eslint/index.ts';

/** 模块所属的 npm 包名，取路径中最后一段 node_modules 之后的部分（兼容 pnpm 的嵌套目录）。 */
export const getPackageName = (moduleId: string): string | undefined =>
  /.*[\\/]node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)[\\/]/
    .exec(moduleId)?.[1]
    ?.replace('\\', '/');

/**
 * 生成「模块是否属于这些包」的判断函数。以 /* 结尾表示整个 scope，如 '@vue/*'。
 */
export const fromPackages =
  (...packages: string[]) =>
  (moduleId: string): boolean => {
    const name = getPackageName(moduleId);
    if (!name) return false;
    return packages.some(pkg =>
      pkg.endsWith('/*') ? name.startsWith(pkg.slice(0, -1)) : name === pkg,
    );
  };

/** 第三方库文件名：vendor-<包名>；scope 包去掉 @ 并把 / 换成 -，如 vendor-vueuse-core。 */
const toVendorName = (packageName: string) =>
  `vendor-${packageName.replace('@', '').replace('/', '-')}`;

const NODE_MODULES = /[\\/]node_modules[\\/]/;

/**
 * Oxc 转换时注入的编译辅助函数是 `\0@oxc-project+runtime@…` 形式的虚拟模块，路径不含 node_modules。
 * 业务代码与第三方库共用这些辅助函数，必须归入首屏 vendor，否则会被某个懒加载库分组收走，
 * 入口只能反过来静态导入该懒加载文件。
 */
const OXC_RUNTIME = /^\0@oxc-project\+runtime@/;

const isThirdParty = (moduleId: string) =>
  NODE_MODULES.test(moduleId) || OXC_RUNTIME.test(moduleId);

/** 组件库的包名，用于首屏 / 懒加载两个分组。 */
/** 只收首屏（从入口静态导入可达）模块的分组标记。 */
const INITIAL: '$initial'[] = ['$initial'];

const UI_PACKAGES: Record<Exclude<UiLibrary, 'none'>, string[]> = {
  'element-plus': ['element-plus', '@element-plus/*'],
  vant: ['vant', '@vant/*'],
};

export interface BuildPresetOptions {
  /** 环境名，产物输出到 dist/<env>。 */
  env: string;
  /** 组件库：拆出首屏与懒加载两个分组。 */
  ui?: UiLibrary;
  /** 构建时移除 console.log（console.warn / error 保留）。 */
  removeConsole?: boolean;
  /**
   * 项目自己的懒加载分组（如设备推送的 mqtt、地图页的 svg.js），优先级应在 1 ~ 19 之间：
   * 低于首屏分组（20 及以上），高于按包拆分的兜底分组（5）。
   */
  vendorGroups?: Rolldown.CodeSplittingGroup[];
  /**
   * 不参与「按包拆分」的包（交给构建器按动态导入边界拆分）。
   * 例如 monaco-editor 自带语言按需导入，按包强行合并会把所有语言拖进单个 4MB+ 文件。
   */
  keepDynamicSplit?: string[];
  /** 单文件体积告警阈值（KB），默认 500。调高时在项目里写明是哪个文件、为什么无法再拆。 */
  chunkSizeWarningLimit?: number;
}

/**
 * 第三方库分包。优先级高的组先匹配，已被匹配的模块不会再进入其他组；被匹配模块的依赖也会一并收入同一个文件。
 * 首屏组的优先级必须全部高于懒加载组，否则首屏也要用的依赖可能被懒加载组先收走，把懒加载内容拖进首屏。
 *
 * 首屏（$initial：从入口静态导入可达的模块）：
 * - vendor-vue：Vue 全家桶，更新频率最低，单独成包，便于长期缓存；
 * - vendor-<组件库>：只收首屏用到的组件；
 * - vendor：其余首屏库合为一个文件。
 * 懒加载：
 * - vendor-<组件库>-lazy：其余组件合为一个文件。不要按页面再拆：组件之间互相依赖，按页面拆出的文件
 *   会互相静态导入形成循环，模块按错误顺序执行（曾导致生产环境白屏）；
 * - 项目自己的分组（vendorGroups）；
 * - vendor-<包名>：其余懒加载库每个包一个文件，业务代码改动不会让它们的缓存失效；小于 20KB 的不单独成包。
 */
const createVendorGroups = ({
  ui = 'none',
  vendorGroups = [],
  keepDynamicSplit = [],
}: BuildPresetOptions): Rolldown.CodeSplittingGroup[] => {
  const isUi = ui === 'none' ? () => false : fromPackages(...UI_PACKAGES[ui]);
  const isDynamicSplit = fromPackages(...keepDynamicSplit);
  return [
    {
      name: 'vendor-vue',
      test: fromPackages('vue', 'vue-router', 'pinia', 'vue-i18n', '@vue/*', '@intlify/*'),
      priority: 40,
    },
    ...(ui === 'none' ? [] : [{ name: `vendor-${ui}`, test: isUi, priority: 30, tags: INITIAL }]),
    { name: 'vendor', test: isThirdParty, priority: 20, tags: INITIAL },
    ...(ui === 'none' ? [] : [{ name: `vendor-${ui}-lazy`, test: isUi, priority: 10 }]),
    ...vendorGroups,
    {
      // name 为函数时，debugName 用于在打包耗时报告中标识该分组，不影响文件名。
      debugName: 'vendor-<包名>',
      name: moduleId => {
        const packageName = getPackageName(moduleId);
        return packageName ? toVendorName(packageName) : null;
      },
      test: moduleId => NODE_MODULES.test(moduleId) && !isDynamicSplit(moduleId),
      priority: 5,
      minSize: 20 * 1024,
    },
  ];
};

/**
 * 默认分包单独产出的纯第三方库文件（未达到 minSize、未被分组收录）默认以模块文件名命名，
 * 这里改为 vendor-<包名>，与分组产出的第三方库保持一致。
 */
const formatChunkName = ({ name, moduleIds }: Rolldown.PreRenderedChunk): string => {
  const packageNames = new Set(moduleIds.map(getPackageName));
  const [packageName] = packageNames;
  return packageNames.size === 1 && packageName ? toVendorName(packageName) : name;
};

/**
 * 构建选项：产物目录、分包与文件命名。build.target 不在这里设置，由 plugin-legacy 按 browserslist 统一设置。
 * 产物按类型分为三个目录，目录内不再分层，文件名本身即可看出来源：
 *   assets/js/      入口、页面、第三方库（vendor-vue-[hash].js）
 *   assets/css/     样式，与对应的 JS 同名
 *   assets/static/  图片、字体等静态资源
 */
export const createBuildOptions = (options: BuildPresetOptions): BuildOptions => ({
  outDir: `dist/${options.env}`,
  sourcemap: false,
  // 跳过 gzip 体积统计，缩短构建时间（需要时用 pnpm build:analyze 查看）。
  reportCompressedSize: false,
  chunkSizeWarningLimit: options.chunkSizeWarningLimit ?? 500,
  rolldownOptions: {
    // 把 console.log 标记为无副作用，返回值未被使用的调用会在打包时移除（console.warn / error 保留）。
    treeshake: { manualPureFunctions: options.removeConsole ? ['console.log'] : [] },
    output: {
      codeSplitting: { groups: createVendorGroups(options) },
      entryFileNames: 'assets/js/[name]-[hash].js',
      chunkFileNames: chunk => `assets/js/${formatChunkName(chunk)}-[hash].js`,
      assetFileNames: ({ names }) => {
        const [fileName = ''] = names;
        return fileName.endsWith('.css')
          ? 'assets/css/[name]-[hash][extname]'
          : 'assets/static/[name]-[hash][extname]';
      },
    },
  },
});
