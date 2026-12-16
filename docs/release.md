# 版本基线与发布

## 版本基线

`pnpm-workspace.yaml` 的 `catalogs.baseline` 是基线的唯一来源：接入项目必须使用的依赖版本。
`scripts/sync-baseline.mjs` 把它与 Node.js、pnpm 版本一起写入 config 与 cli 包的 `baseline.json`：

- `vue-devkit create / upgrade` 按 CLI 自带的基线写入版本；
- `vue-devkit check` 按项目**已安装的** `@vue-devkit/config` 自带的基线核对，即「项目当前使用的配置所要求的版本」。

调整基线：

1. 修改 `catalogs.baseline`，执行 `pnpm install && pnpm sync:baseline`；
2. 执行 `pnpm check && pnpm verify:templates`，确认生成的项目在新版本下全部通过；
3. 执行 `pnpm changeset` 写明变更。

只把「多个项目共用、版本不一致会出问题」的包放进基线；项目自己的业务依赖不进入基线。

## 版本号

三个包（`@vue-devkit/config`、`@vue-devkit/cli`、`create-vue-devkit`）固定同版本发布（changesets 的 `fixed`），版本号即工程配置的版本：

| 级别  | 什么时候                                                                         |
| ----- | -------------------------------------------------------------------------------- |
| patch | 修复缺陷、放宽规则、升级补丁版本的依赖                                           |
| minor | 新增规则、预设能力或模板能力；升级次版本依赖；项目执行 upgrade 后可能需要修代码  |
| major | 删除或改名预设参数、清单字段；目录约定变化；需要迁移脚本的变更                   |

需要改写项目的变更同时在 `packages/cli/src/migrations` 登记迁移脚本。

## 发布

```sh
pnpm version-packages  # changeset version：更新版本号与 CHANGELOG，并同步基线
                      # 不要用 pnpm version：那是 pnpm 内置的版本命令，不会执行本仓库的脚本
pnpm release     # 完整检查后发布到 npm 仓库
```

发布前确认 `pnpm verify:templates` 已在本次改动后通过。三个包以 `public` 权限发布到 npm；
首次发布前需要在 npm 上创建 `vue-devkit` 组织（对应 `@vue-devkit` scope）。fork 后发布到组织私有仓库时，
修改各包的 `publishConfig` 与 `.changeset/config.json` 的 `access`。
