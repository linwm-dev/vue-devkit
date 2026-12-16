# 项目清单 vue-devkit.json

清单位于仓库根目录（monorepo 为工作区根目录），由 `vue-devkit create` 生成，`add` / `upgrade` 维护。
结构由 `@vue-devkit/cli/schema/manifest.schema.json` 描述，编辑器会据此提示与校验。

```jsonc
{
  "$schema": "./node_modules/@vue-devkit/cli/schema/manifest.schema.json",
  // 最近一次 create / upgrade 使用的工具链版本（由 CLI 维护，不要手改）
  "version": "0.1.0",
  // single：单项目；monorepo：apps/* + packages/*
  "layout": "monorepo",
  // monorepo 内部包的 npm scope
  "scope": "@acme",
  // 项目路径 → 类型与能力选项。能力选项决定模板层与托管文件的内容
  "projects": {
    "apps/web": {
      "type": "app",
      "features": {
        "ui": "vant", // element-plus | vant | none
        "router": true,
        "pinia": true,
        "i18n": false,
        "tsx": false,
        "unitTest": true,
        "e2e": false,
        "legacy": false,
      },
    },
    "packages/shared": { "type": "library", "features": { "vue": true, "unitTest": true } },
  },
  // 项目接管的托管文件（只能登记托管文件）：upgrade 不覆盖，check 不比对内容
  "ownedFiles": [],
  // 有意偏离预设的地方，见 differences.md
  "exceptions": [],
}
```

## 字段说明

| 字段         | 说明                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------- |
| `features`   | 见下文「修改 features」 |
| `ownedFiles` | 路径相对仓库根目录，如 `apps/web/tsconfig.node.json`；只能登记托管文件。接管 `.nvmrc` 后不再核对 Node 版本 |
| `exceptions` | `id`、`reason` 必填，`project` 限定生效范围（见下文），`review` 写明复查或恢复的条件；同一作用域不能重复登记 |

清单在每次命令执行时都会严格校验：`version` 必须是 SemVer，项目路径必须是仓库内的 POSIX 相对路径（不能含 `..`、
反斜杠或只差大小写的重复路径），`features` 的每个字段都必须存在且取值合法，`exceptions[].project` 必须是清单中的项目。

## 例外的作用域

| 写法 | 作用范围 |
| --- | --- |
| 不写 `project` | 全局：全部项目；`version:` 例外同时允许共享的 `pnpm-workspace.yaml`（catalog、overrides）偏离基线 |
| `"project": "."` | 单项目：整个项目；monorepo：只作用于工作区根目录的 `package.json` |
| `"project": "apps/web"` | 只作用于该项目：`version:` 例外只放行它直接声明的依赖，不影响共享的 catalog |

monorepo 中某个应用暂时需要另一个版本时，在它的 package.json 写明确的版本号（或使用独立的命名 catalog），
再登记限定该项目的 `version:` 例外，不要改动其他项目共用的默认 catalog。

## 修改 features

`upgrade` 只负责把已启用的能力升级到新版本，不会替你开关能力。修改 `features` 后：

1. 执行 `vue-devkit upgrade`：托管文件（如 tsconfig.json 的 references、tsconfig.vitest.json）与工具链脚本随之更新；
2. 参考同样能力的新建项目，手动补齐依赖与种子文件（如开启 `unitTest` 需要 vitest 等依赖、`vitest.config.ts` 与测试初始化文件）；
3. 关闭能力时，自行删除不再需要的依赖与文件（工具链不会删除归项目所有的文件）。

`check` 会报告当前 `features` 需要、但 package.json 中缺少的依赖与入口配置文件，作为补齐的依据。

## 谁读取清单

- `vue-devkit check`：核对清单结构、工具链版本、版本基线（含 catalog 引用）、托管文件、能力所需依赖、tsconfig 偏离，并列出全部例外；
- `vue-devkit upgrade`：按 `features` 重新生成托管文件，跳过 `ownedFiles` 与相应作用域的 `version:` 例外；
- `vue-devkit add`：要求 CLI 与清单版本一致，新项目登记到 `projects`；
- `@vue-devkit/config/eslint`：加载配置时从项目目录向上查找清单，核对 `eslint:` 例外。
