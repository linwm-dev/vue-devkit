import pluginEsX from 'eslint-plugin-es-x';

/**
 * ECMAScript 新特性兼容性（es-x）。
 *
 * 约定：源码尽量使用新语法与新 API，兼容由构建负责，目标以项目 package.json 的 browserslist 为唯一来源：
 * - 语法：现代产物由 Oxc 降级，legacy 产物（开启时）由 Babel 降级；
 * - ES 内置 API：由 plugin-legacy 的 modernPolyfills / polyfills 按产物实际用法从 core-js 自动补齐；
 * - Web API：不在 polyfill 范围内，由 eslint-plugin-compat 按 browserslist 检查。
 *
 * 因此这里不按版本拦截新特性，只拦截「构建也兜不住」的部分（注释中为首个原生支持的版本）：
 * - 无法降级的语法：Oxc 只给警告、构建照常成功，产物在旧浏览器上直接报错；
 * - core-js 补不了的正则语法与运行时能力；
 * - Intl API：core-js 不提供 Intl polyfill，按 intlUnsupportedSince 拦截目标浏览器缺少的版本。
 */
export const ES_X_UNSUPPORTED_RULES = [
  'no-top-level-await', // Chrome 89 / Firefox 89 / Safari 15
  'no-arbitrary-module-namespace-names', // ES2022 字符串导入 / 导出名：Oxc 只警告，产物仍保留不兼容语法
  'no-regexp-lookbehind-assertions', // Safari 16.4
  // 各版本新增的 Unicode 属性名，引擎支持跟随 Unicode 版本、难以逐一核对，保守拦截
  'no-regexp-unicode-property-escapes-2019',
  'no-regexp-unicode-property-escapes-2020',
  'no-regexp-unicode-property-escapes-2021',
  'no-regexp-unicode-property-escapes-2022',
  'no-regexp-unicode-property-escapes-2023',
  'no-regexp-d-flag', // Chrome 90 / Firefox 88 / Safari 15
  'no-regexp-v-flag', // Chrome 112 / Firefox 116 / Safari 17
  'no-regexp-duplicate-named-capturing-groups', // ES2025
  'no-regexp-modifiers', // ES2025
  'no-weakrefs', // WeakRef / FinalizationRegistry：Firefox 79 / Safari 14.1
  'no-atomics-waitasync', // ES2024
  'no-atomics-pause', // ES2027
  'no-resizable-and-growable-arraybuffers', // ES2024
  'no-float16array', // ES2025
] as const;

/** Intl API 规则的 category 形如 'ES2018-Intl-API'。 */
const INTL_RULE_CATEGORY = /^ES(\d{4})-Intl-API$/;

export interface BrowserCompatOptions {
  /**
   * 从该年份起的 Intl API 规则全部启用。默认 2021，对应现代目标（Chrome 87 / Safari 14）；
   * legacy 目标（Chrome 64 / iOS 12）为 2018，见 LEGACY_BROWSER_COMPAT。
   */
  intlUnsupportedSince?: number;
  /** 追加拦截的 es-x 规则名（不带 es-x/ 前缀），如目标浏览器不支持、构建也补不了的 no-bigint。 */
  extraSyntaxRules?: string[];
  /** 禁止动态 import()：目标环境不支持且构建不降级时开启。 */
  forbidDynamicImport?: boolean;
  /**
   * eslint-plugin-compat 视为已补齐的 API。默认 ['es:all']：ES 内置 API 由构建补齐，只检查 Web API；
   * 生成 legacy 产物（core-js 的 web 模块同样按用法补齐）时可追加 'URL'、'URLSearchParams'、'queueMicrotask'。
   */
  polyfills?: string[];
}

/**
 * legacy 目标（模板 browserslist：Chrome 64 / iOS 12 起）的兼容检查默认值，与 Vite 预设的 legacyChunks 配套：
 * - Intl：PluralRules（ES2018）起 iOS 12 不支持，core-js 也不提供 Intl polyfill；
 * - BigInt：Chrome 67 / Safari 14 起才支持，无法 polyfill。
 * 目标浏览器变化时同步调整这里与模板的 browserslist。
 */
export const LEGACY_BROWSER_COMPAT: BrowserCompatOptions = {
  intlUnsupportedSince: 2018,
  extraSyntaxRules: ['no-bigint'],
};

/** 按选项生成 es-x 规则表；规则名不存在（插件升级后改名或删除）时直接报错，避免名单悄悄失效。 */
export const createEsXRules = ({
  intlUnsupportedSince = 2021,
  extraSyntaxRules = [],
}: BrowserCompatOptions): Record<string, 'error'> => {
  const syntaxRules: string[] = [...ES_X_UNSUPPORTED_RULES, ...extraSyntaxRules];
  const missing = syntaxRules.filter(name => !(name in pluginEsX.rules));
  if (missing.length > 0) {
    throw new Error(`eslint-plugin-es-x 中不存在这些规则：${missing.join('、')}`);
  }
  return Object.fromEntries(
    Object.entries(pluginEsX.rules)
      .filter(([name, rule]) => {
        if (syntaxRules.includes(name)) return true;
        // category 是 es-x 规则的扩展元数据，不在 ESLint 的标准类型中。
        const docs = rule.meta?.docs as { category?: string } | undefined;
        const intlYear = INTL_RULE_CATEGORY.exec(docs?.category ?? '')?.[1];
        return intlYear !== undefined && Number(intlYear) >= intlUnsupportedSince;
      })
      .map(([name]) => [`es-x/${name}`, 'error' as const]),
  );
};
