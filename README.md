# vue-devkit

Vue 3 项目的工程工具链：把 ESLint、Stylelint、Prettier、TypeScript、Vite、Vitest、Playwright 的配置与依赖版本基线收拢到一处，
通过命令行创建项目、核对一致性、升级配置。支持单项目与 pnpm monorepo。

| 包                      | 作用                                                                     |
| ----------------------- | ------------------------------------------------------------------------ |
| `@vue-devkit/config` | 配置预设：项目的配置文件只写差异，规则与默认做法随版本升级               |
| `@vue-devkit/cli`    | 命令行 `vue-devkit`：`create` / `add` / `check` / `upgrade`，内含模板 |
| `create-vue-devkit`  | `pnpm create vue-devkit` 入口，等价于 `vue-devkit create`               |

## 快速开始

前提：Node.js 版本满足 `^22.23.0 || ^24.18.0 || >=26.4.0`，并已安装 pnpm（版本以本仓库 `package.json` 的 `packageManager` 为准）。

```sh
# 单项目（交互式选择组件库、路由、状态管理等能力）
pnpm create vue-devkit my-app
cd my-app
pnpm install
pnpm dev

# pnpm monorepo：apps/* 放应用，packages/* 放公共库；第一个应用默认为 apps/web
pnpm create vue-devkit my-repo --monorepo --scope @acme
cd my-repo
pnpm install                       # 安装仓库自己的 CLI，之后的 add 使用与仓库同版本的 CLI
pnpm exec vue-devkit add package shared --vue
pnpm exec vue-devkit add app admin --ui element-plus
pnpm install
pnpm --filter web dev
```

生成的项目执行 `pnpm check` 即可通过全部检查。

## 设计

工程配置分三层管理，项目差异各有去处：

1. **配置预设**（`@vue-devkit/config`）：规则与默认做法，项目以参数表达差异，如 `defineEslintConfig({ ui: 'vant' })`；
2. **版本基线**：工具链每个版本对应一组经过验证的依赖版本，`check` 核对、`upgrade` 写入；
3. **项目清单**（`vue-devkit.json`）：记录项目结构与能力选项，以及有意偏离预设的**例外**（必须写明原因）。

生成的文件按归属分为三类：

| 类别           | 例子                                                               | 升级时                            |
| -------------- | ------------------------------------------------------------------ | --------------------------------- |
| 托管（managed） | `tsconfig.json`、`tsconfig.node.json`、`.editorconfig`、`.nvmrc`  | 覆盖；`check` 要求内容一致        |
| 合并（merged）  | `package.json` 的工具链脚本与 engines、`.gitignore`                | 只改工具链负责的部分              |
| 种子（seed）    | `vite.config.ts`、`eslint.config.js`、`src/`                       | 不改动，完全归项目所有            |

详见：

- [Vue 3 项目规范](docs/standards/README.md)（单文件组件规范、目录结构与命名规范，及其自动检查对照）
- [项目清单 vue-devkit.json](docs/manifest.md)
- [项目差异与例外](docs/differences.md)
- [升级工程配置](docs/upgrade.md)
- [存量项目接入](docs/onboarding.md)
- [版本基线与发布](docs/release.md)

## 本仓库开发

```sh
pnpm install
pnpm check               # 基线同步检查、构建、lint、类型检查、单元测试
pnpm verify:templates    # 用打包产物生成多种组合的项目，安装后执行项目自己的 check 与 build
```

| 目录                      | 内容                                                                   |
| ------------------------- | ---------------------------------------------------------------------- |
| `packages/config/src`     | 各工具的配置预设（TypeScript 编写，发布编译后的 dist）                 |
| `packages/config/tsconfig` | tsconfig 预设                                                         |
| `packages/cli/src`        | 命令（commands）、检查项（checks）、清单与渲染（core）、迁移（migrations） |
| `packages/cli/templates`  | 模板层：`repo`、`workspace`、`app`、`library` 与各能力层                |
| `scripts`                 | 基线同步、模板验证等仓库脚本                                           |

## 许可证

[MIT](LICENSE)
