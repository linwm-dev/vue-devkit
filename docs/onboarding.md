# 存量项目接入

已有项目不需要重新生成，按下面的步骤逐步接入，每一步都可以单独提交、单独回退。

## 1. 生成参照项目

用与现有项目相同的能力选项生成一个参照项目，作为对照：

```sh
pnpm dlx @vue-devkit/cli create ../reference --yes --ui element-plus --i18n
# monorepo
pnpm dlx @vue-devkit/cli create ../reference --yes --monorepo --scope @acme
```

## 2. 写入清单与依赖

1. 从参照项目复制 `vue-devkit.json`，按现有项目调整 `projects` 的路径与 `features`；
2. 安装 `@vue-devkit/config` 与 `@vue-devkit/cli`（monorepo 写在根目录的 `catalog` 中）；
3. 执行 `pnpm exec vue-devkit check`，按提示把 `engines`、`packageManager`、`.nvmrc` 与基线依赖版本对齐。
   暂时无法对齐的依赖先登记 `version:` 例外。

## 3. 替换配置文件

逐个用预设替换现有配置，对照参照项目的写法：

| 文件                     | 改为                                                                   |
| ------------------------ | ---------------------------------------------------------------------- |
| `eslint.config.js`       | `defineEslintConfig({ root, ui, ... }, ...项目自己的追加配置)`         |
| `stylelint.config.js`    | `defineStylelintConfig({ ... })`                                       |
| Prettier 配置            | `package.json` 中 `"prettier": "@vue-devkit/config/prettier"`，删除 .prettierrc |
| `tsconfig.*.json`        | 继承 `@vue-devkit/config/tsconfig/*`，只保留 include / types / paths |
| `vite.config.ts`         | 用 `@vue-devkit/config/vite` 的各个函数组装，项目差异作为参数传入   |
| `vitest.config.ts`、`playwright.config.ts` | `createVitestConfig`、`createPlaywrightConfig`         |

原配置中比预设宽松的地方，执行 lint 与类型检查后会暴露出来：能修的修代码，暂时不能修的登记例外并写明复查条件。
原配置中比预设更严格的规则作为项目追加配置保留。

## 4. 交给 upgrade 收尾

工作区提交干净后执行 `pnpm dlx @vue-devkit/cli@<目标版本> upgrade`：托管文件（tsconfig.json、tsconfig.node.json、.editorconfig 等）与
`package.json` 的工具链脚本会写成标准形态。审查差异：项目原有的额外检查步骤移到 `lint:extra` 脚本，确需保留的托管文件改动登记到 `ownedFiles`。

最后执行 `pnpm check` 与构建，确认通过后提交。
