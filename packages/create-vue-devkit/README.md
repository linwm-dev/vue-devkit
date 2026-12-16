# create-vue-devkit

用 [vue-devkit](../../README.md) 创建 Vue 3 项目：

```sh
pnpm create vue-devkit my-app                                # 单项目，交互式选择能力
pnpm create vue-devkit my-repo --monorepo --scope @acme      # pnpm monorepo
```

等价于 `pnpm dlx @vue-devkit/cli create <目录> [选项]`，选项见 `@vue-devkit/cli` 的 `--help`。
