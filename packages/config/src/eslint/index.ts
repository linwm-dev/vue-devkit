import { vueTsConfigs, withVueTs } from '@vue/eslint-config-typescript';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import js from '@eslint/js';
import prettierConfig from 'eslint-config-prettier/flat';
import checkFile from 'eslint-plugin-check-file';
import pluginCompat from 'eslint-plugin-compat';
import pluginEsX from 'eslint-plugin-es-x';
import pluginPerfectionist from 'eslint-plugin-perfectionist';
import pluginVue from 'eslint-plugin-vue';
import pluginVueA11y from 'eslint-plugin-vuejs-accessibility';
import { globalIgnores } from 'eslint/config';
import globals from 'globals';

import { readExceptionIds } from '../exceptions.ts';
import { createEsXRules, LEGACY_BROWSER_COMPAT } from './browserCompat.ts';
import { matchesAny } from './glob.ts';
import { importBoundariesRule } from './importBoundaries.ts';
import { createSourceDirectoryRule } from './sourceDirectories.ts';

import type { defineConfigWithVueTs } from '@vue/eslint-config-typescript';
import type { BrowserCompatOptions } from './browserCompat.ts';
import type { ImportBoundary } from './importBoundaries.ts';

export type { BrowserCompatOptions } from './browserCompat.ts';
export { LEGACY_BROWSER_COMPAT } from './browserCompat.ts';
export type { ImportBoundary } from './importBoundaries.ts';

/** withVueTs 产出的单条扁平配置。 */
export type EslintConfig = Awaited<ReturnType<typeof withVueTs>>[number];
/** withVueTs 接受的配置输入（可嵌套数组，含 vueTsConfigs 等特殊项）。 */
type ConfigInput = Parameters<typeof defineConfigWithVueTs>[number];
type RuleEntry = NonNullable<EslintConfig['rules']>[string];

/** 项目使用的 Vue 组件库，决定导入排序中「Vue 生态」的范围。 */
export type UiLibrary = 'element-plus' | 'vant' | 'none';

export interface EslintOptions {
  /** 项目根目录，传 `import.meta.dirname`。类型感知规则、目录命名规则与例外清单都以它为准。 */
  root: string;
  /** 组件库，默认 'none'。 */
  ui?: UiLibrary;
  /** 源码包含 TSX（.tsx 文件按组件命名，参与浏览器兼容检查）。 */
  tsx?: boolean;
  /**
   * 生成 legacy 产物、兼容旧浏览器（与 Vite 预设的 legacyChunks、模板的 browserslist 对应）。
   * 开启后浏览器兼容检查使用 LEGACY_BROWSER_COMPAT 作为默认值，browserCompat 中的同名项优先。
   */
  legacy?: boolean;
  /** 浏览器兼容检查的差异项，默认适用于现代浏览器（见 BrowserCompatOptions）。 */
  browserCompat?: BrowserCompatOptions;
  /**
   * 项目自己的导入边界（如请求层核心不得依赖 UI 框架），由 vue-devkit/import-boundaries 规则统一检查：
   * 多个边界作用于同一文件时全部生效。不要在项目配置中直接写 no-restricted-imports（会覆盖预设的测试依赖限制）。
   */
  boundaries?: ImportBoundary[];
  /** 测试样本目录等只能在测试中导入的额外路径模式，如 '@/device/fixtures/*'。 */
  testOnlyImports?: string[];
  /** 追加的全局忽略（产物、自动生成的声明文件等）。 */
  ignores?: string[];
  /**
   * monorepo 工作区边界：应用之间不互相导入源码，公共包只通过 package.json#exports 导出的入口使用。
   * pnpm 与 exports 已能挡住大部分越界的包名导入，这里补上两种绕过方式：相对路径离开当前项目目录
   * （按文件实际位置解析，含 export from 与字面量的动态 import()），以及直接导入工作区包的 src。
   * scope 为工作区内部包的 npm scope，如 '@acme'。
   */
  workspace?: { scope: string };
}

/** 浏览器端代码之外不受浏览器构建目标限制的测试代码。 */
const TEST_FILES = ['src/**/__tests__/**', 'src/test-utils/**'];

const TEST_ONLY_PATHS = [
  { name: 'vitest', message: '测试依赖只能在测试代码中使用' },
  { name: '@vue/test-utils', message: '测试依赖只能在测试代码中使用' },
  { name: '@playwright/test', message: '测试依赖只能在测试代码中使用' },
];

/** 视为 Vue 生态（与 vue 同组、紧随其后）的包名，按组件库追加。 */
const VUE_ECOSYSTEM: Record<UiLibrary, string> = {
  'element-plus': '|element-plus(/.+)?|@element-plus/.+',
  vant: '|vant(/.+)?|@vant/.+',
  none: '',
};

/** 规则是否被关闭。warn 不算削弱：组装完成后所有 warn 都会提升为 error（见 promoteWarningsToErrors）。 */
const isOff = (entry: RuleEntry): boolean => {
  const severity = Array.isArray(entry) ? entry[0] : entry;
  return severity === 'off' || severity === 0;
};

/**
 * 本体系不使用 warning 级别：继承的预设中默认为 warn 的规则统一提升为 error，
 * 使「规则一律为 error」在有效配置中成立。只改严重级别、保留原有选项。
 */
const promoteWarningsToErrors = (config: EslintConfig): EslintConfig => {
  if (!config.rules) return config;
  const isWarn = (severity: unknown) => severity === 'warn' || severity === 1;
  const entries = Object.entries(config.rules).map(([name, value]: [string, unknown]) => {
    if (!Array.isArray(value)) return [name, isWarn(value) ? 'error' : value];
    const [severity, ...rest] = value as unknown[];
    return [name, isWarn(severity) ? ['error', ...rest] : value];
  });
  return { ...config, rules: Object.fromEntries(entries) as EslintConfig['rules'] };
};

/**
 * Vue 3 项目的 ESLint 共享配置。
 *
 * 项目在 eslint.config.js 中调用，第二个参数起追加项目自己的配置（排在预设之后、Prettier 兼容配置之前）：
 * ```js
 * export default defineEslintConfig({ root: import.meta.dirname, ui: 'element-plus' }, { rules: { ... } });
 * ```
 * 追加配置可以新增规则、收紧规则；把预设中为 error 的规则关闭或降为 warn 属于「例外」，
 * 必须在仓库根目录 vue-devkit.json 的 exceptions 中登记 `eslint:<规则名>` 并写明原因，否则加载配置时直接报错。
 * 单处代码的合理例外用就近的 eslint-disable 注释并在 -- 后写明原因，不需要登记。
 */
export const defineEslintConfig = async (
  options: EslintOptions,
  ...projectConfigs: EslintConfig[]
): Promise<EslintConfig[]> => {
  const {
    root,
    ui = 'none',
    tsx = false,
    legacy = false,
    boundaries = [],
    testOnlyImports = [],
    ignores = [],
  } = options;
  if (typeof root !== 'string' || root === '') {
    throw new Error(
      'defineEslintConfig 需要传入 root：在 eslint.config.js 中写 defineEslintConfig({ root: import.meta.dirname })',
    );
  }

  const browserCompat: BrowserCompatOptions = {
    ...(legacy && LEGACY_BROWSER_COMPAT),
    ...options.browserCompat,
  };
  const scriptExt = tsx ? 'ts,tsx' : 'ts';
  const sourceFiles = [`src/**/*.{${scriptExt},vue}`];
  const testOnlyPatterns = [
    {
      group: [
        '@/test-utils',
        '@/test-utils/*',
        '**/test-utils',
        '**/test-utils/**',
        '**/fixtures',
        '**/fixtures/**',
        ...testOnlyImports,
      ],
      message: '测试工具与测试样本只能在 __tests__ 中使用',
    },
  ];

  // 项目边界与工作区边界由同一条自定义规则检查：同一文件命中多个边界时全部生效，
  // 相对路径按文件实际位置解析，不依赖路径字符串中是否出现 apps / packages。
  const boundaryConfigs: ConfigInput[] =
    boundaries.length > 0 || options.workspace
      ? [
          {
            name: 'vue-devkit/import-boundaries',
            files: [`**/*.{js,cjs,mjs,${scriptExt},vue}`],
            plugins: { 'vue-devkit': { rules: { 'import-boundaries': importBoundariesRule } } },
            rules: {
              'vue-devkit/import-boundaries': [
                'error',
                {
                  root,
                  boundaries,
                  testFiles: TEST_FILES,
                  ...(options.workspace && { workspace: options.workspace }),
                },
              ],
            },
          },
        ]
      : [];

  const presetConfigs: ConfigInput[] = [
    // flat config 不读取 .gitignore，这里补齐产物；Vite 加载配置时会短暂生成 vite.config.ts.timestamp-*.mjs，
    // 扫描期间被删除会导致 ESLint 崩溃。
    globalIgnores([
      'dist/**',
      'public/**',
      '*.timestamp-*.mjs',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      ...ignores,
    ]),

    // ---- 目录与文件命名 ----
    {
      name: 'vue-devkit/source-directories',
      files: sourceFiles,
      plugins: { local: { rules: { 'source-directories': createSourceDirectoryRule(root) } } },
      rules: { 'local/source-directories': 'error' },
    },
    {
      name: 'vue-devkit/file-conventions',
      files: sourceFiles,
      // 类型声明与测试代码（含数据工厂、组件桩）不参与业务文件命名检查。
      ignores: ['src/**/*.d.ts', ...TEST_FILES],
      plugins: { 'check-file': checkFile },
      rules: {
        'check-file/filename-naming-convention': [
          'error',
          {
            [tsx ? 'src/**/*.{vue,tsx}' : 'src/**/*.vue']: 'PASCAL_CASE',
            'src/**/*.ts': 'CAMEL_CASE',
          },
        ],
        'check-file/folder-naming-convention': [
          'error',
          {
            'src/*/': 'KEBAB_CASE',
            // 固定前缀避免 ** 将业务祖先捕获为组件目录。
            'components/*/': 'PASCAL_CASE',
            'src/views/*/': 'KEBAB_CASE',
            'src/views/*/!(components)/': 'KEBAB_CASE',
          },
        ],
      },
    },

    {
      name: 'vue-devkit/linter-options',
      linterOptions: {
        // 失效的 eslint-disable 注释与多余的行内配置视为错误，避免豁免注释堆积。
        reportUnusedDisableDirectives: 'error',
        reportUnusedInlineConfigs: 'error',
      },
    },

    js.configs.recommended,
    pluginVue.configs['flat/recommended'],
    // typescript-eslint 最严格的缺陷检查预设（类型感知）。未启用 stylisticTypeChecked：它只统一写法、不发现缺陷，
    // 其中 prefer-nullish-coalescing 把 || 换成 ?? 会改变空字符串与 0 的处理，机械替换有引入缺陷的风险。
    vueTsConfigs.strictTypeChecked,
    {
      // 显式指定项目目录，不让 typescript-eslint 从调用栈推断：编辑器的 ESLint 服务在同一进程内加载多个项目时，
      // 推断出多个候选目录会报「multiple candidate TSConfigRootDirs are present」。
      name: 'vue-devkit/tsconfig-root-dir',
      languageOptions: { parserOptions: { tsconfigRootDir: root } },
    },
    // 可访问性：语义化控件、键盘可操作、图片 alt 等。
    pluginVueA11y.configs['flat/recommended'],
    // 豁免注释规范：禁止无范围的 eslint-disable，禁用与启用必须成对。
    comments.recommended,

    {
      name: 'vue-devkit/browser-globals',
      files: sourceFiles,
      languageOptions: { globals: globals.browser },
    },
    {
      name: 'vue-devkit/node-globals',
      files: ['*.{js,cjs,mjs,ts}', 'vite/**/*.ts', 'scripts/**/*.{mjs,ts}', 'e2e/**/*.ts'],
      languageOptions: { globals: globals.node },
    },

    {
      name: 'vue-devkit/rules',
      rules: {
        // ---------- JavaScript / TypeScript ----------
        eqeqeq: ['error', 'smart'],
        'no-console': ['error', { allow: ['warn', 'error'] }],
        '@typescript-eslint/consistent-type-imports': [
          'error',
          { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
        ],
        '@typescript-eslint/consistent-type-exports': 'error',
        // 配合 verbatimModuleSyntax：避免 `import { type A }` 残留无意义的副作用导入。
        '@typescript-eslint/no-import-type-side-effects': 'error',
        '@typescript-eslint/switch-exhaustiveness-check': 'error',
        // strict 预设禁止在模板字符串与 + 拼接中使用数字（如 `${count}台`），这是安全写法，只放开数字；
        // 仍禁止 null / undefined / any / boolean，避免页面上出现 "undefined"、"[object Object]"。
        '@typescript-eslint/restrict-template-expressions': [
          'error',
          {
            allowNumber: true,
            allowAny: false,
            allowBoolean: false,
            allowNever: false,
            allowNullish: false,
            allowRegExp: false,
          },
        ],
        '@typescript-eslint/restrict-plus-operands': [
          'error',
          {
            allowNumberAndString: true,
            allowAny: false,
            allowBoolean: false,
            allowNullish: false,
            allowRegExp: false,
          },
        ],
        '@typescript-eslint/no-unused-vars': [
          'error',
          {
            argsIgnorePattern: '^_',
            varsIgnorePattern: '^_',
            caughtErrorsIgnorePattern: '^_',
            ignoreRestSiblings: true,
          },
        ],
        // 豁免注释必须写明原因（`-- 原因`），eslint-enable 除外。
        '@eslint-community/eslint-comments/require-description': [
          'error',
          { ignore: ['eslint-enable'] },
        ],

        // ---------- Vue 单文件组件约定 ----------
        // <script setup lang="ts">；样式默认 scoped + SCSS
        'vue/component-api-style': ['error', ['script-setup']],
        'vue/block-lang': ['error', { script: { lang: 'ts' }, style: { lang: 'scss' } }],
        'vue/enforce-style-attribute': ['error', { allow: ['scoped'] }],
        'vue/no-empty-component-block': 'error',
        // 顶层块顺序 script → template → style
        'vue/block-order': ['error', { order: ['script', 'template', 'style'] }],
        // 宏顺序，defineExpose 放在末尾
        'vue/define-macros-order': [
          'error',
          {
            order: ['defineOptions', 'defineModel', 'defineProps', 'defineEmits', 'defineSlots'],
            defineExposeLast: true,
          },
        ],
        'vue/no-import-compiler-macros': 'error',
        // Props 类型声明、Emits 具名元组、Slots 显式声明
        'vue/define-props-declaration': ['error', 'type-based'],
        'vue/define-emits-declaration': ['error', 'type-literal'],
        'vue/require-explicit-slots': 'error',
        'vue/prefer-define-options': 'error',
        'vue/require-macro-variable-name': 'error',
        'vue/no-required-prop-with-default': 'error',
        'vue/no-unused-properties': 'error',
        'vue/no-unused-emit-declarations': 'error',
        // Vue 3.5 用响应式 Props 解构声明默认值，可选 prop 不必提供 default
        'vue/require-default-prop': 'off',
        // 多根节点 / inheritAttrs: false 时显式处理 $attrs 落点
        'vue/no-duplicate-attr-inheritance': 'error',
        // 解构 ref / reactive 导致响应性丢失
        'vue/no-ref-object-reactivity-loss': 'error',
        // 模板中组件 PascalCase、props kebab-case，事件声明 camelCase
        'vue/component-name-in-template-casing': [
          'error',
          'PascalCase',
          { registeredComponentsOnly: false },
        ],
        // <slot> 的属性名不会被 Vue 规范化，使用方按原名解构，因此插槽属性保持 camelCase。
        'vue/attribute-hyphenation': ['error', 'always', { ignoreTags: ['slot'] }],
        'vue/custom-event-name-casing': ['error', 'camelCase'],
        // 属性按官方顺序排列
        'vue/attributes-order': 'error',
        // 模板引用优先 useTemplateRef()
        'vue/prefer-use-template-ref': 'error',
        // <button> 显式声明 type
        'vue/html-button-has-type': 'error',
        // 默认禁止 v-html；确需使用时就地豁免并写明内容来源与安全处理
        'vue/no-v-html': 'error',
        // target="_blank" 必须带 rel="noopener noreferrer"
        'vue/no-template-target-blank': 'error',
        'vue/no-unused-refs': 'error',
        'vue/no-useless-v-bind': 'error',
        'vue/no-useless-mustaches': 'error',
        'vue/prefer-true-attribute-shorthand': 'error',
        'vue/prefer-separate-static-class': 'error',
      },
    },

    {
      // ESLint 10 的该核心规则未计入模板读取，会把模板中使用的变量误报为无效赋值；
      // 未使用项继续由 @typescript-eslint/no-unused-vars 与 vue/no-unused-vars 检查。
      name: 'vue-devkit/vue-scope-compat',
      files: ['**/*.vue'],
      rules: { 'no-useless-assignment': 'off' },
    },

    ...boundaryConfigs,
    {
      // 测试工具、测试样本与测试框架只供测试使用，业务代码导入会把它们打进生产包。
      // 测试文件放在被测文件同级的 __tests__/ 目录。
      name: 'vue-devkit/test-utils-boundary',
      files: sourceFiles,
      ignores: TEST_FILES,
      rules: {
        'no-restricted-imports': ['error', { paths: TEST_ONLY_PATHS, patterns: testOnlyPatterns }],
      },
    },
    {
      // 命令行脚本以控制台输出为本职功能。
      name: 'vue-devkit/cli-scripts',
      files: ['scripts/**/*.{mjs,ts}'],
      rules: { 'no-console': 'off' },
    },

    {
      name: 'vue-devkit/browser-compat/es-x',
      files: sourceFiles,
      ignores: TEST_FILES,
      plugins: { 'es-x': pluginEsX },
      // aggressive：对象类型为 any / 未知时也报告；类型已知且不是内置对象时不报告。
      settings: { 'es-x': { aggressive: true } },
      rules: {
        ...createEsXRules(browserCompat),
        ...(browserCompat.forbidDynamicImport && { 'es-x/no-dynamic-import': 'error' }),
      },
    },
    {
      // Web API 兼容性（如 structuredClone、ResizeObserver），目标浏览器读取 package.json 的 browserslist。
      ...pluginCompat.configs['flat/recommended'],
      name: 'vue-devkit/browser-compat/web-api',
      files: sourceFiles,
      ignores: TEST_FILES,
      // 'es:all'：ES 内置 API 由构建自动补齐（补不了的由 es-x 拦截），这里只检查 Web API。
      settings: { polyfills: browserCompat.polyfills ?? ['es:all'] },
    },

    {
      // import 顺序：副作用导入 → Vue → Vue 生态 → 第三方 →
      // @ 别名 → 相对路径 → 纯类型。组内按字母序，Vue / Vue 生态 / 第三方之间不空行，其余分组之间空一行。
      // src/main.ts 的导入顺序决定全局样式层叠与初始化时序，不参与排序。
      name: 'vue-devkit/import-order',
      files: [`**/*.{js,cjs,mjs,${scriptExt},vue}`],
      ignores: ['src/main.ts'],
      plugins: { perfectionist: pluginPerfectionist },
      rules: {
        'perfectionist/sort-imports': [
          'error',
          {
            type: 'alphabetical',
            order: 'asc',
            ignoreCase: true,
            internalPattern: ['^@/.+'],
            // 块注释作为分区边界留在原位；行注释仍跟随它说明的 import 移动。
            partitionByComment: { block: true, line: false },
            newlinesBetween: 1,
            customGroups: [
              {
                groupName: 'vue',
                selector: 'import',
                modifiers: ['value'],
                elementNamePattern: '^vue$',
              },
              {
                groupName: 'vue-ecosystem',
                selector: 'import',
                modifiers: ['value'],
                elementNamePattern: `^(vue-.+|@vue/.+|pinia(-.+)?|@vueuse/.+${VUE_ECOSYSTEM[ui]})$`,
              },
            ],
            groups: [
              ['side-effect', 'side-effect-style'],
              'vue',
              { newlinesBetween: 0 },
              'vue-ecosystem',
              { newlinesBetween: 0 },
              // Node 内置模块（只出现在工具链代码）排在 npm 依赖之前
              'value-builtin',
              { newlinesBetween: 0 },
              'value-external',
              'value-internal',
              ['value-parent', 'value-sibling', 'value-index'],
              'type-builtin',
              { newlinesBetween: 0 },
              'type-external',
              { newlinesBetween: 0 },
              'type-internal',
              { newlinesBetween: 0 },
              ['type-parent', 'type-sibling', 'type-index'],
              'unknown',
            ],
          },
        ],
      },
    },
  ];

  // 项目配置统一加上 project: 前缀的名称，组装完成后据此区分「预设」与「项目」两部分。
  const namedProjectConfigs = projectConfigs.map((config, index): EslintConfig => ({
    ...config,
    name: `${PROJECT_CONFIG_PREFIX}${config.name ?? String(index + 1)}`,
  }));

  const configs = await withVueTs(
    // .vue 文件的类型感知配置按 rootDir 下扫描到的 .vue 路径生成匹配，默认取进程工作目录；
    // 编辑器的 ESLint 服务以工作区根目录为工作目录，不显式指定时 .vue 文件拿不到类型信息。
    { rootDir: root },
    ...presetConfigs,
    ...namedProjectConfigs,
    // 必须放在最后：关闭所有与 Prettier 冲突的格式类规则，格式统一由 Prettier 负责。
    prettierConfig,
    {
      // 无内容的组件自闭合。eslint-config-prettier 会关闭该规则，
      // 这里的选项（void 元素 always、普通元素 any）与 Prettier 输出兼容，因此重新启用。
      name: 'vue-devkit/prettier-compatible-rules',
      rules: {
        'vue/html-self-closing': [
          'error',
          {
            html: { void: 'always', normal: 'any', component: 'always' },
            svg: 'always',
            math: 'always',
          },
        ],
      },
    },
  );
  assertExceptionsRegistered(root, configs);
  return configs.map(promoteWarningsToErrors);
};

/** 项目追加配置的名称前缀。 */
const PROJECT_CONFIG_PREFIX = 'project:';

/**
 * 判断规则是否生效时使用的代表性文件（相对项目根目录），覆盖源码、组件、TSX、测试、脚本与配置文件。
 * 项目配置的 files 不匹配其中任何一个时，退回保守判断：预设任意位置启用过该规则就算。
 */
const REPRESENTATIVE_FILES = [
  'src/main.ts',
  'src/App.vue',
  'src/views/home/HomePage.vue',
  'src/components/BaseCard/BaseCard.vue',
  'src/components/BaseCard/index.ts',
  'src/components/BaseChart/BaseChart.tsx',
  'src/stores/counter.ts',
  'src/utils/clamp.ts',
  'src/vite-env.d.ts',
  'src/utils/__tests__/clamp.spec.ts',
  'src/test-utils/setup.ts',
  'scripts/build.ts',
  'scripts/build.mjs',
  'e2e/home.spec.ts',
  'vite.config.ts',
  'vitest.config.ts',
  'playwright.config.ts',
  'eslint.config.js',
];

const patternsOf = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.flat(Infinity).filter((item): item is string => typeof item === 'string')
    : [];

/** 配置是否作用于该文件。files 全是具体路径（withVueTs 按扫描到的 .vue 文件生成）时按扩展名近似判断。 */
const appliesTo = (config: EslintConfig, file: string): boolean => {
  const files = patternsOf(config.files);
  const ignores = patternsOf(config.ignores);
  if (files.length > 0) {
    const literal = files.every(pattern => !/[*?{]/.test(pattern));
    const matched = literal
      ? files.some(pattern => pattern.split('.').at(-1) === file.split('.').at(-1))
      : matchesAny(file, files);
    if (!matched) return false;
  }
  return !matchesAny(file, ignores);
};

/**
 * 项目追加的配置如果关闭了预设中对相应文件生效的规则（含继承的 recommended / strict 预设），
 * 必须在 vue-devkit.json 中登记 `eslint:<规则名>`。只核对规则名，不核对选项：收紧规则或调整选项都不算例外。
 *
 * 按代表性文件计算预设的实际取值：项目配置作用到的文件上，预设（排在该项目配置之前的非项目配置）最终启用了该规则，
 * 且之后没有预设配置再次设置它（如 Prettier 兼容配置），才算削弱。预设本来就关闭的规则再次关闭不需要登记。
 */
const assertExceptionsRegistered = (root: string, configs: EslintConfig[]): void => {
  const isProject = (config: EslintConfig) =>
    config.name?.startsWith(PROJECT_CONFIG_PREFIX) === true;
  if (!configs.some(isProject)) return;
  const registered = readExceptionIds(root);

  /** 预设在 [from, to) 范围内对该文件设置的最后取值。 */
  const presetSetting = (rule: string, file: string, from: number, to: number) => {
    let setting: RuleEntry | undefined;
    for (const config of configs.slice(from, to)) {
      if (isProject(config) || !appliesTo(config, file)) continue;
      const entry = config.rules?.[rule];
      if (entry !== undefined) setting = entry;
    }
    return setting;
  };
  const enabledAnywhere = (rule: string, before: number) =>
    configs.slice(0, before).some(config => {
      const entry = isProject(config) ? undefined : config.rules?.[rule];
      return entry !== undefined && !isOff(entry);
    });

  const unregistered = new Set<string>();
  configs.forEach((config, index) => {
    if (!isProject(config)) return;
    const candidates = REPRESENTATIVE_FILES.filter(file => appliesTo(config, file));
    for (const [rule, entry] of Object.entries(config.rules ?? {})) {
      if (entry === undefined || !isOff(entry) || registered.has(`eslint:${rule}`)) continue;
      const weakens =
        candidates.length === 0
          ? enabledAnywhere(rule, index)
          : candidates.some(file => {
              const before = presetSetting(rule, file, 0, index);
              // 之后的预设配置再次设置了该规则：项目的关闭不生效，不算削弱
              const after = presetSetting(rule, file, index + 1, configs.length);
              return before !== undefined && !isOff(before) && after === undefined;
            });
      if (weakens) unregistered.add(rule);
    }
  });
  if (unregistered.size > 0) {
    throw new Error(
      [
        `eslint.config.js 关闭了预设规则：${[...unregistered].join('、')}。`,
        '这属于工程外壳的例外：请在 vue-devkit.json 的 exceptions 中登记',
        '{ "id": "eslint:<规则名>", "reason": "原因", "review": "何时复查或恢复" }，',
        '或改用就近的 eslint-disable 注释处理单处代码。',
      ].join('\n'),
    );
  }
};
