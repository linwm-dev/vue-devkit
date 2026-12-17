# 协作规范

> `AGENTS.md` 与 `CLAUDE.md` 是同一份文件的硬链接，修改任一文件都会同步反映到另一文件。

## 仓库说明

- 通用的 Vue 3 工程工具链，面向任意 Vue 3 项目，命名、文案与默认值不得包含特定公司或业务的信息。
- `@vue-devkit/config`：配置预设；`@vue-devkit/cli`：命令行与模板；`create-vue-devkit`：`pnpm create` 入口。三个包固定同版本发布。
- 设计说明见 README.md 与 docs/。

## 约定

- 依赖版本基线只在 `pnpm-workspace.yaml` 的 `catalogs.baseline` 中修改，之后执行 `pnpm sync:baseline`。
- 模板文件：点文件以 `_` 开头存放（`_gitignore` → `.gitignore`）；需要条件或变量的文件以 `.tmpl` 结尾，
  条件写作独占一行的 `// @if 条件`、`<!-- @if 条件 -->` 或 `# @if 条件`，变量写作 `<%= 名称 %>`。
- 托管文件只能依赖清单中的 `features` 与版本基线，不能使用项目名、端口等变量，否则 `check` 无法重新渲染比对。
- 托管文件或工具链脚本的变化，如果会让已有项目的 `check` 失败，需要在 CHANGELOG 中写明，必要时添加迁移脚本。
- 新增或修改模板后执行 `pnpm verify:templates`，生成的项目必须通过自身的 `pnpm check` 与构建。
- Vue 3 项目规范以 `docs/standards/` 为唯一维护来源。修改规则时同步更新规范的版本号与修订记录，并核对
  `docs/standards/README.md` 的自动检查对照表；预设或模板的行为与规范不一致时，在同一次提交里一起修正。
- 代码注释、文档与命令行输出使用简体中文。
- 提交信息使用简体中文、Conventional Commits 风格。

## 检查

- 改动源码：`pnpm check`（基线同步检查、构建、lint、类型检查、单元测试）。
- 改动模板或预设：另外执行 `pnpm verify:templates`。
