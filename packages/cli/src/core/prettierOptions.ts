import type { Config } from 'prettier';

/**
 * 格式化生成文件时使用的 Prettier 选项，与 @vue-devkit/config/prettier 保持一致（单元测试核对）。
 *
 * 不直接导入配置包：CLI 只为这几个选项依赖 @vue-devkit/config，会让 pnpm create vue-devkit /
 * pnpm dlx 连带安装 ESLint、Vite 插件、core-js 等整套依赖，创建项目变慢，
 * 还会因依赖的安装脚本被 pnpm 拦截而失败。
 */
export const PRETTIER_OPTIONS: Config = {
  printWidth: 100,
  singleQuote: true,
  arrowParens: 'avoid',
};
