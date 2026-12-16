# 升级工程配置

用目标版本的 CLI 临时执行升级，不需要先改项目依赖（先改依赖会让工作区不干净，升级会被拒绝）：

```sh
pnpm dlx @vue-devkit/cli@<目标版本> upgrade --dry-run  # 预览将要做的修改
pnpm dlx @vue-devkit/cli@<目标版本> upgrade
pnpm install && pnpm check
```

`upgrade` 会把项目中的 `@vue-devkit/*` 一并改为目标版本（monorepo 改 `pnpm-workspace.yaml` 的 catalog），
之后 `pnpm install` 安装新版本。审查差异后作为一次独立的提交。

## 执行方式

- **先算后写**：先在内存中算出全部修改，所有文件都读取、校验通过后才一次写入；中途发现 package.json、
  pnpm-workspace.yaml 不合法或缺失时直接报错，仓库保持原样。
- **预演与执行一致**：`--dry-run` 与实际执行使用同一份变更计划；升级成功后再次执行，没有任何修改。
- **工作区必须干净**：有未提交的改动、不是 Git 仓库或 Git 无法执行时拒绝升级，确认后可加 `--force`。
- **仓库锁**：执行期间在仓库根目录创建 `.vue-devkit.lock`，防止 `add` / `upgrade` 同时修改仓库；
  进程被强制结束后若残留，确认没有命令在运行后删除即可。
- **只写仓库内的文件**：清单中的路径必须是仓库内的相对路径，经过符号链接指向仓库外的写入会被拒绝。

## 升级做了什么

1. 执行版本区间内的迁移脚本（工具链的破坏性变更由迁移脚本自动改写项目，拿不准的会列出来请人工处理）；
2. 覆盖托管文件（跳过 `ownedFiles`），给 `.gitignore` 补齐缺少的规则；
3. 写入 `package.json` 的工具链字段：`engines.node`（保留项目声明的其他引擎）、`packageManager`、`prettier`
   与 `lint` / `type-check` / `test` / `check` 等脚本；
4. 把受基线管理的依赖改为基线版本，`@vue-devkit/*` 改为当前版本；`version:` 例外按作用域跳过（见 manifest.md）；
5. 更新 `pnpm-workspace.yaml` 的默认 catalog、命名 catalog 与 `overrides`（只有全局 `version:` 例外跳过）；
6. 更新清单的 `version`。

种子文件（`vite.config.ts`、`eslint.config.js`、`src/` 等）不会被改动；`features` 的变化也不会由 upgrade 自动完成
（见 manifest.md）。版本说明（CHANGELOG）中会写明需要手动调整的地方。

## 升级后检查不通过

- **新规则报错**：优先修代码；确需保留的写法用就近的 `eslint-disable` 注释并写明原因；整条规则不适用时登记 `eslint:` 例外；
- **依赖暂时不能升级**：登记 `version:<包名>` 例外并写明复查条件，再次执行 `upgrade` 会跳过该包；
- **托管文件被项目改过**：`upgrade` 会覆盖，审查差异后把项目需要的改动改用预设参数实现，或登记到 `ownedFiles`。
