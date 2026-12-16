import { fileURLToPath } from 'node:url';

import type { Config } from 'stylelint';

/** 继承的预设在本包的依赖中，按本包位置解析成绝对路径，项目不需要自己安装这些预设。 */
const resolvePreset = (specifier: string): string => fileURLToPath(import.meta.resolve(specifier));

export interface StylelintOptions {
  /**
   * 自定义属性（CSS 变量）命名。默认 kebab-case；
   * 需要兼容外部约定的 snake_case 变量（如宿主 App 下发的 --font_size_2）时可放宽为 `^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$`。
   */
  customPropertyPattern?: string;
  /** 允许直接写颜色值的文件（设计变量与第三方覆盖的定义处），默认 src/styles 下的 SCSS 与 index.html。 */
  colorDefinitionFiles?: string[];
  /** 追加忽略的文件。 */
  ignoreFiles?: string[];
}

/**
 * Vue 3 项目的 Stylelint 共享配置。项目的 stylelint.config.js：
 * ```js
 * import { defineStylelintConfig } from '@vue-devkit/config/stylelint';
 * export default defineStylelintConfig();
 * ```
 */
export const defineStylelintConfig = ({
  customPropertyPattern,
  colorDefinitionFiles = ['src/styles/**/*.scss', 'index.html'],
  ignoreFiles = [],
}: StylelintOptions = {}): Config => ({
  extends: [
    // 标准 CSS + SCSS 规则（已包含 stylelint-config-standard 与 recommended-scss）
    resolvePreset('stylelint-config-standard-scss'),
    // 解析 .vue 中的 <style>，并识别 :deep()、:global()、v-bind() 等 Vue 语法
    resolvePreset('stylelint-config-recommended-vue/scss'),
    // 解析 index.html 中的 <style>（recommended-vue 只覆盖 .vue 文件）
    resolvePreset('stylelint-config-html/html'),
    // 属性书写顺序：定位 → 盒模型 → 排版 → 视觉 → 其他
    resolvePreset('stylelint-config-recess-order'),
  ],
  // 豁免注释必须写明原因（`-- 原因`），且不允许失效或作用范围无效的豁免。
  reportDescriptionlessDisables: true,
  reportInvalidScopeDisables: true,
  reportNeedlessDisables: true,
  rules: {
    // 类名采用 BEM：block、block__element、block--modifier，各段均为 kebab-case。
    // 状态类（is-active）与组件库覆盖（el-button--primary、van-button--primary）同样满足该格式。
    'selector-class-pattern': [
      '^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?(?:--[a-z0-9]+(?:-[a-z0-9]+)*)?$',
      {
        resolveNestedSelectors: true,
        message: (selector: string) =>
          `类名 "${selector}" 应符合 BEM 命名：block__element--modifier（各段 kebab-case）`,
      },
    ],
    // Vue 的 v-bind() 需要保留原始大小写，否则会绑定到不存在的变量；
    // 字体族名称（如 Consolas）不是 CSS 关键字，存放字体族的 Sass 变量保留原始大小写。
    'value-keyword-case': [
      'lower',
      {
        camelCaseSvgKeywords: true,
        ignoreFunctions: ['v-bind'],
        ignoreProperties: [String.raw`/^\$font-family/`],
      },
    ],
    ...(customPropertyPattern && {
      'custom-property-pattern': [
        customPropertyPattern,
        { message: (name: string) => `自定义属性 "${name}" 不符合项目约定的命名` },
      ],
    }),

    // ---- 组件样式约定 ----
    // 优先 class 选择器，避免依赖易变 DOM 层级的长选择器。
    'selector-max-id': 0,
    'selector-max-compound-selectors': 4,
    // SCSS 嵌套不超过 3 层（伪类与无块 at-rule 不计入）。
    'max-nesting-depth': [3, { ignore: ['blockless-at-rules', 'pseudo-classes'] }],
    // 谨慎使用 !important；确需使用时就地豁免并写明原因。
    'declaration-no-important': true,
    // 统一使用 :deep()，禁止 >>>、/deep/、::v-deep 等历史写法。
    'selector-combinator-disallowed-list': ['>>>', '/deep/'],
    'selector-pseudo-element-disallowed-list': ['v-deep', 'v-global', 'v-slotted'],

    // ---- 设计变量 ----
    // 颜色只在设计变量中给出具体取值；样式声明一律引用变量（CSS 变量或 Sass 变量），
    // 避免同一颜色散落各处、主题切换时漏改。
    'color-named': 'never',
    'declaration-property-value-disallowed-list': [
      {
        // 属性名不以 $ 开头，即排除 Sass 变量声明
        [String.raw`/^(?!\$)/`]: [
          String.raw`/#[0-9a-fA-F]{3,8}\b/`,
          String.raw`/\b(?:rgba?|hsla?)\(/`,
        ],
      },
      {
        message: (property: string) =>
          `"${property}" 的取值中不要直接写颜色：在文件顶部声明局部 Sass 变量，或使用 src/styles 中的设计变量`,
      },
    ],
    // 未引入 CSS 兼容性检查插件：现有方案（doiuse）不支持 SCSS，且只能以 warning 使用，
    // 与「全部为 error」的门禁冲突。厂商前缀由生产构建的 Lightning CSS 按 browserslist 自动补齐。
  },
  overrides: [
    {
      // 设计变量与第三方覆盖的定义处可以写颜色；index.html 的加载动画在样式加载前运行，用不了变量
      files: colorDefinitionFiles,
      rules: { 'declaration-property-value-disallowed-list': null },
    },
  ],
  // Stylelint 不读取 .gitignore，产物目录需显式忽略（覆盖率与 Playwright 报告都是带样式的 html）。
  ignoreFiles: [
    'dist/**',
    'public/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    ...ignoreFiles,
  ],
});
