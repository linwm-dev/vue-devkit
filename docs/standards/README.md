# Vue 3 项目规范

vue-devkit 的预设与模板执行的就是这里的规范。规范和执行它的规则放在同一个仓库，修改规则时文档、ESLint / Stylelint 配置和模板在同一次提交里一起改，不会出现文档与检查不一致。

| 文档 | 版本 | 范围 |
| --- | --- | --- |
| [Vue3单文件组件规范.md](Vue3单文件组件规范.md) | V2.1.2 | `.vue` 文件本身：结构、命名、`<script setup>` 组织、组件契约、响应式、模板、样式、TypeScript 与质量（`R-*` 规则） |
| [Vue3项目目录结构与命名规范.md](Vue3项目目录结构与命名规范.md) | V1.8.0 | 项目骨架、目录与文件命名、`index.ts`、子系统、作用域、复杂页面、环境变量、资源、样式与 import 边界（`D-*` 规则） |

两份规范各自维护版本号与修订记录（见文末「修订记录」）；规则编号一经发布不复用，废弃的规则保留编号并标注。

## 维护方式

- 这里是唯一维护来源。原独立仓库已停止维护，其提交历史已通过 `git subtree` 并入本仓库。
- 修改规则时同步检查下方对照表：规则改动影响自动检查的，在同一次提交里更新预设、模板与测试。
- 单文件组件规范另有 AI 编码助手使用的 skill 版本（`vue3-sfc-standard`），由该 skill 的同步脚本从本目录的 `Vue3单文件组件规范.md` 生成，不在这里维护副本。
- 规范只描述约定，不规定格式化细节；格式由 Prettier 统一，不在规范中重复。

## 规则与自动检查对照

使用 `@vue-devkit/config` 的 ESLint / Stylelint 预设后，下列规则由工具检查；未列出的规则需要人工审查（代码评审或 AI 助手自检）。“模板”表示由 `create-vue-devkit` 生成的初始结构满足该规则，之后的修改仍需人工保持。

### 单文件组件规范

| 规则 | 检查方式 |
| --- | --- |
| R-SFC-001 script setup + TS | `vue/component-api-style`、`vue/block-lang` |
| R-SFC-002 块顺序 | `vue/block-order` |
| R-NAME-001 文件名 PascalCase | `check-file/filename-naming-convention` |
| R-NAME-002 多单词组件名 | `vue/multi-word-component-names` |
| R-NAME-005 模板中组件 PascalCase | `vue/component-name-in-template-casing` |
| R-NAME-006 Props 模板传参 kebab-case | `vue/attribute-hyphenation` |
| R-NAME-007 事件声明 camelCase | `vue/custom-event-name-casing` |
| R-SCRIPT-002 import 顺序与 `import type` | `perfectionist/sort-imports`、`@typescript-eslint/consistent-type-imports` |
| R-SCRIPT-003 宏顺序 | `vue/define-macros-order`、`vue/no-import-compiler-macros` |
| R-CONTRACT-001 Props 类型声明 | `vue/define-props-declaration` |
| R-CONTRACT-004 禁止修改 Props | `vue/no-mutating-props` |
| R-CONTRACT-005 声明全部事件 | `vue/require-explicit-emits`、`vue/define-emits-declaration`、`vue/no-unused-emit-declarations` |
| R-CONTRACT-007 插槽契约 | `vue/require-explicit-slots` |
| R-CONTRACT-009 多根节点 `$attrs` 落点 | `vue/no-duplicate-attr-inheritance` |
| R-REACTIVITY-002 解构丢失响应性 | `vue/no-ref-object-reactivity-loss` |
| R-REACTIVITY-003 computed 纯计算 | `vue/no-side-effects-in-computed-properties`、`vue/no-async-in-computed-properties` |
| R-WATCH-008 异步错误归属 | `@typescript-eslint/no-floating-promises`、`@typescript-eslint/no-misused-promises` |
| R-TEMPLATE-002 `v-if` 与 `v-for` 不同元素 | `vue/no-use-v-if-with-v-for` |
| R-TEMPLATE-003 `v-for` key | `vue/require-v-for-key`（是否稳定、是否用 index 需人工） |
| R-TEMPLATE-004 属性顺序 | `vue/attributes-order` |
| R-TEMPLATE-005 自闭合 | `vue/html-self-closing` |
| R-TEMPLATE-006 模板引用 | `vue/prefer-use-template-ref`、`vue/no-unused-refs` |
| R-TEMPLATE-007 / 008 / 009 语义化、label、alt | `eslint-plugin-vuejs-accessibility` 推荐规则 |
| R-TEMPLATE-010 禁止 `v-html` | `vue/no-v-html` |
| R-STYLE-001 样式隔离 | `vue/enforce-style-attribute`（仅允许 `scoped`） |
| R-STYLE-003 嵌套不超过 3 层 | Stylelint `max-nesting-depth` |
| R-STYLE-005 谨慎使用 `!important` | Stylelint `declaration-no-important` |
| R-STYLE-007 统一使用 `:deep()` | Stylelint `selector-combinator-disallowed-list`、`selector-pseudo-element-disallowed-list` |
| R-TS-002 禁止无理由 `any` | `@typescript-eslint/no-explicit-any` 与 `no-unsafe-*` 系列；豁免须写原因（`eslint-comments/require-description`） |
| R-QUALITY-003 `target="_blank"` | `vue/no-template-target-blank` |

### 目录结构与命名规范

| 规则 | 检查方式 |
| --- | --- |
| D-ROOT-001 项目骨架 | 模板 |
| D-DIR-001 目录命名 | `check-file/folder-naming-convention` 与源码目录规则（`components/` 下 PascalCase，其余 kebab-case） |
| D-FILE-001 / 002 文件命名 | `check-file/filename-naming-convention`（`.vue` PascalCase，`.ts` camelCase） |
| D-FILE-003 测试文件位置 | 测试工具与样本只能在测试代码中导入（`no-restricted-imports`）；放置位置需人工 |
| D-ENV-001 独立 `env/` 目录 | 模板 |
| D-IMPORT-001 `@` 指向 `src/` | 模板（Vite 与 tsconfig 同步配置），类型检查与构建暴露不一致 |
| D-COMP-005 等依赖方向 | `vue-devkit/import-boundaries`，在 `eslint.config.js` 的 `boundaries` 中按项目配置；monorepo 下自动禁止跨项目相对路径与绕过 `exports` 导入 |

其余规则（作用域、`index.ts` 职责、领域层划分、复杂页面组织、资源与基础设施归属等）依赖语义判断，按规范文末的检查清单人工审查。
