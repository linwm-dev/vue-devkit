import type { Config } from 'prettier';

/**
 * Vue 3 项目的 Prettier 共享配置。项目在 package.json 中写 `"prettier": "@vue-devkit/config/prettier"`
 * （vue-devkit check 会核对），不单独维护 .prettierrc，格式在所有项目中保持一致。
 * 不需要格式化的文件写进 .prettierignore。
 */
const config: Config = {
  printWidth: 100,
  singleQuote: true,
  arrowParens: 'avoid',
};

export default config;
