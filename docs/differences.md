# 项目差异与例外

项目之间总会有差异。工具链的原则是：**差异要有固定的去处，偏离要有记录**，而不是复制一份配置各自修改。

| 差异类型                       | 去处                                     | 例子                                                     |
| ------------------------------ | ---------------------------------------- | -------------------------------------------------------- |
| 能力不同                       | 清单的 `features` + 预设参数             | 组件库、是否使用路由 / 国际化 / E2E、是否生成 legacy 产物 |
| 环境不同                       | 项目自己的文件                           | `env/.env.*`、部署基路径、端口、接口地址                 |
| 项目特有的规则或插件           | 种子文件中追加（只加不减）               | `defineEslintConfig({ ... }, { rules: { ... } })`、Vite 插件 |
| 追加的检查步骤                 | `package.json` 的 `lint:extra` 脚本      | 自定义的文件名检查、接口契约校验                         |
| **削弱预设**                   | **清单的 `exceptions`（写明原因）**      | 关闭某条 ESLint 规则、覆盖 tsconfig 严格选项、依赖不同版本 |

## 例外

例外 id 的三种形式：

| id                         | 含义                                     | 由谁核对                         |
| -------------------------- | ---------------------------------------- | -------------------------------- |
| `eslint:<规则名>`          | 在 eslint.config.js 中关闭了预设启用的规则 | ESLint 预设加载时，未登记直接报错 |
| `tsconfig:<选项路径>`      | 覆盖了 tsconfig 预设中的选项，如 `tsconfig:vueCompilerOptions.strictVModel` | `vue-devkit check`            |
| `version:<包名>`           | 受基线管理的依赖使用了不同版本（作用域见 manifest.md） | `vue-devkit check`；`upgrade` 跳过该包 |

```json
{
  "id": "tsconfig:vueCompilerOptions.strictVModel",
  "project": "apps/admin",
  "reason": "Element Plus 部分组件的 v-model 类型与实际取值不符",
  "review": "Element Plus 修复 modelValue 类型后恢复"
}
```

- 单处代码的合理例外用就近的 `eslint-disable-next-line 规则名 -- 原因`，不需要登记；
- 规则在项目里整体关闭才需要登记；把 warn 写成 error、追加更严格的规则都不算例外；
- `check` 每次都会列出全部例外，评审时关注新增的例外与过期的 `review` 条件。

## 托管文件的接管

托管文件（如 `tsconfig.node.json`）确需修改时，把路径登记到 `ownedFiles`：之后 `upgrade` 不再覆盖，`check` 不再比对内容
（tsconfig 仍要求继承预设）。接管意味着之后要自己跟进工具链的变化，优先考虑能否通过预设参数或例外解决。
