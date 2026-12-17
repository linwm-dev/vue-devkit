// 本仓库自身（Node 端 TypeScript 与脚本）的代码检查。
// @vue-devkit/config/eslint 面向 Vue 应用（浏览器兼容、Vue 规则、目录命名），不适用于工具链源码，
// 这里沿用其中与语言相关的严格度：typescript-eslint strictTypeChecked、一律 error、豁免注释写明原因。
import js from '@eslint/js';
import prettierConfig from 'eslint-config-prettier/flat';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    '**/dist/**',
    '**/node_modules/**',
    'packages/cli/templates/**',
    '.verify/**',
    '*.timestamp-*.mjs',
    // 编辑器扩展在本地生成的运行时脚本（自带 .gitignore，不入库）；ESLint 不读取嵌套的 .gitignore
    '.github/modernize/**',
  ]),
  {
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
      reportUnusedInlineConfigs: 'error',
    },
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: {
          allowDefaultProject: ['*.js', 'vitest.config.ts', 'scripts/*.mjs'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    rules: {
      eqeqeq: ['error', 'smart'],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // 命令行脚本以控制台输出为本职功能；JS 脚本没有类型信息，关闭依赖类型的规则。
    files: ['**/*.{js,mjs}'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  prettierConfig,
);
