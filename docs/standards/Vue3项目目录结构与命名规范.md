# Vue 3 项目目录结构与命名规范

**版本：V1.8.0（迁入 vue-devkit 并通用化：去除具体项目示例，“本项目约定”统一为“本规范约定”）**  
**适用技术栈：Vue 3 + Vite + TypeScript + Vue Router + Pinia + CSS / Sass（SCSS）/ Less 等样式方案**  
**适用项目：中大型 Web 应用（如后台管理系统、平台型应用），多人协作或 AI 深度参与开发的长期维护项目；小型应用可按需裁剪，标为“按需”的目录不要求创建**

> 编制说明：由 GLM 5.3、Kimi K3、DeepSeek、GPT 6 Sol 初步讨论，最终由 Opus 5.5 和 GPT 6.1 Sol 共同修正、优化并定稿。

> 这不是 Vue 官方规定的唯一目录树，而是一套建立在 Vue/Vite/Pinia/Vue Router 官方机制之上、结合中大型项目维护经验形成的工程约定。文档会明确区分“官方/生态约定”与“本规范约定”：“三级作用域”“应用级共享组件默认一组件一目录”“单布局使用 `layout/`”“`stores/modules/`”“独立 `env/`”“`AppXxx` = 应用壳层”等均属于**本规范的工程约定**，不应误写成 Vue/Pinia/Vite 官方唯一标准。最重要的不是机械复制某个模板，而是在官方机制允许范围内，把项目自己的约定写清楚并持续一致执行。

---

## 0. 总则

### 0.1 目标

让开发者和 AI 在面对任意文件时，都能快速回答：文件放在哪里、目录为什么存在、能力属于页面/业务域/整个应用、目录用单数还是复数、文件用 `camelCase` / `kebab-case` / `PascalCase` 中的哪一种、什么时候需要 `index.ts`、各类代码与资源如何随复用范围提升或下沉，以及如何避免 `utils/`、`components/`、`assets/`、`index.ts` 演变成“大杂烩”。

### 0.2 规则来源

1. **官方/生态明确规则或明确推荐**：例如 Vue 组件多词命名、Composable 使用 `useXxx`、Vite 的 `envDir`，以及 Vue Router 对路由组件动态导入的官方推荐等。
2. **基于官方机制形成的本规范约定**：例如三级作用域、应用级共享组件默认一组件一目录、`stores/modules/`、独立 `env/`、`AppXxx` 表示应用壳层等。
3. **项目业务专属约定**：例如业务中的“应用”统一写作 `ApplicationXxx`，以及项目内部长期稳定使用的领域缩写。

这三类的顺序不代表“官方一定比项目约定更适合当前项目”，只用于说明规则来源和适用边界。

### 0.3 规则级别与编号

- **[MUST] 必须 / 禁止**：原则上不得违反；如果存在更高优先级的项目局部规范，应以更具体规则为准并保持该局部范围一致；因任务要求偏离时必须按 0.4 记录原因。
- **[SHOULD] 默认 / 应 / 推荐**：没有明确理由时应遵循；存在真实业务、历史兼容或技术约束时可以偏离，但应能说明原因。
- **[MAY] 可选 / 按需**：根据项目实际需要决定，不要求为了形式统一而创建。

正文不机械地给每一句加标签；没有显式 `[MUST] / [SHOULD] / [MAY]` 时，以“必须、禁止、默认、推荐、按需、可以”等措辞判断强度。附录 A 的决策记录只说明取舍背景，不自动成为强制规则，以正文规则为准。

每条规则使用稳定编号 `D-<分类>-<序号>`（`D` 表示本目录规范，避免与《Vue3单文件组件规范》的 `R-*` 编号混淆）。引用规则时使用编号，不使用章节号；旧版章节号与编号的对照见附录 D。

### 0.4 规则优先级

**[MUST] 当不同规范发生冲突时，按以下优先级处理：**

1. 当前任务中的明确要求；
2. 当前模块、目录或业务域内更具体的项目规范；
3. 本文档的全局工程规范；
4. 框架、社区或通用工程默认实践。

越具体的项目规则优先于越通用的项目规则。但语言语法、类型系统、构建工具和框架本身的硬性技术约束，不属于可以被项目风格约定随意覆盖的规则。

**[MUST] 因任务要求偏离 MUST 规则时，必须在偏离处就近写明原因和适用范围**（代码注释、所在模块的 README 或相关文档），写法与 ESLint disable 注释在 `--` 后写原因相同。未写明原因的偏离视为违规，而不是“任务要求优先”的合法例外。同类偏离反复出现时，应修改本规范或在更具体的局部规范中明确，而不是逐处破例。

```ts
// 偏离 D-INDEX-002：第三方插件只接受单一入口文件，此处临时汇总 utils；插件替换后删除。
```

### 0.5 核心原则

1. **全局按职责组织，局部按业务内聚。** 应用级代码先按 `api / components / router / stores / views / styles` 等职责划分；进入某个业务域或页面后，让与该业务强相关的组件、类型、资源、composable 就近存放。
2. **三级作用域。** 页面级 → 多个同域页面复用时提升到业务域级 → 跨多个业务域复用时提升到应用级（D-SCOPE-001）。
3. **放到能覆盖所有使用方的最近公共作用域。** 不是“只要复用两次就扔进 `src/components`”，而是先判断复用发生在哪个边界。
4. **目录层级必须提供真实语义。** `views/login/` 合理，因为 `login` 本身就是独立页面；只有登录页时 `views/auth/login/` 的 `auth/` 不提供额外价值，不建；`views/system/user/` 合理，因为 `system/` 下确实存在多个系统管理页面并可能共享代码。
5. **不提前创建空职责目录。** 统一的是“结构规则”，不是“每个页面都必须同时存在 `components / composables / types / assets / constants`”；只有实际产生对应职责时才建立目录。
6. **语义一致优先于字符串形式完全一致。** `smart-scene/`（文件系统/路径世界）、`smartScene.ts`（TypeScript 模块世界）、`SmartSceneView.vue`（Vue 组件世界）属于有意义的语义区分，而不是命名混乱。

### 0.6 新增代码时的放置判定流程

新增一个文件时，**先按职责和领域确定它属于哪个子系统或目录类别，再在该类别内按消费者范围确定放到哪一级作用域**。顺序不能颠倒：例如一个只被某个页面调用的业务接口，职责上属于 API 子系统，应放进 `api/modules/<业务域>.ts`，而不是因为“只服务一个页面”就放进页面目录。

**第一步：确定职责归属（命中即停）**

1. **它是否属于已有明确子系统？** 请求相关 → `api/`；路由相关 → `router/`；Pinia → `stores/`；国际化 → `i18n/`；应用主布局 → `layout/`（第 5、9 章）。子系统内部再按各自结构放置（如 `api/modules/` 按业务域拆分）。
2. **它是否是不依赖 Vue 的业务领域逻辑**（协议解析、编解码、业务规则、领域模型）**，且被多个页面、Store 或模块使用？** 是 → 领域层 `src/<领域名>/`（D-DOMAIN-001）。只被一个页面使用的少量业务计算不进领域层，转第二步按作用域放置。
3. **它是否是自研 Vue directive？** 是 → `directives/`；统一 `app.directive()` 注册也留在 `directives/`。第三方库或应用级 Vue integration 才进入 `plugins/`（D-INFRA-001）。
4. **它是否是有状态的全局 infrastructure（事件总线、连接实例、长生命周期单例）？** 是 → 不要放 `utils/`；优先寻找真实领域归属。若确实形成应用级事件基础设施，可按需使用 `events/`；其他能力建立与职责匹配的语义明确目录。
5. **它是否是无领域归属、框架无关、相对独立的 SDK/library 抽象？** 是 → 才考虑 `lib/`（D-INFRA-002）。
6. **以上都不是**：它属于组件、composable、类型、常量、资源，或无业务归属、无长生命周期状态的通用工具/轻量 Web API 适配（`utils/`，D-INFRA-003）→ 进入第二步。

**第二步：按消费者范围确定作用域（D-SCOPE-001）**

7. **只服务一个页面/组件？** → 放在该页面/组件目录附近对应的 `components/composables/types/constants/assets/utils/`。
8. **被同一业务域多个页面使用？** → 提升到业务域父目录的对应目录。
9. **跨业务域共享？** → 再提升到 `src/components / src/composables / src/types / src/constants / src/assets / src/utils / ...`。

**最后检查**：目录是否只是为了“看起来统一”而存在？是 → 不创建。

### 0.7 核心决策速查

| 项目 | 最终约定 | 规则 |
| --- | --- | --- |
| 作用域 | 页面 → 业务域 → 应用，按真实消费者就近放置，可升可降 | D-SCOPE-001、D-SCOPE-003 |
| 目录命名 | 多词业务目录 `kebab-case`，组件单元目录 `PascalCase`，固定职责目录小写 | D-DIR-001 |
| 单复数 | 集合用复数；系统/能力/固定类别用单数或生态固定名 | D-DIR-002 |
| 文件命名 | 路径/资源 kebab，TS 模块 camel，Vue 组件 Pascal，外部标准照标准 | D-FILE-001 |
| 标识符 | 常量只用于模块级固定值；缩写按单词处理（`userId`、`HttpError`） | D-CODE-001～002 |
| `index.ts` | 只做实体入口或 Public API；不建大型 barrel；默认不建 `api/index.ts` | D-INDEX-001～003 |
| `modules/` | 只表示当前子系统的业务/领域模块集合 | D-MOD-001 |
| API 层 | 简单时单个 `client.ts`；通用核心与项目装配分离时分为 `core/` + 项目实例 | D-API-001 |
| 领域层 | 与 Vue 无关、跨页面使用的业务领域逻辑放 `src/<领域名>/`，只经公开入口导入 | D-DOMAIN-001～002 |
| Route View | 直接动态 import 具体页面文件 | D-ROUTER-002 |
| Store / 路由 / i18n / 环境变量命名 | `useXxxStore`；路由 `name` camelCase、`path` kebab；i18n key camelCase；`VITE_` + `UPPER_SNAKE_CASE` | D-STORE-003、D-ROUTER-003、D-I18N-003、D-ENV-006 |
| 应用级共享组件 | 默认一组件一目录；局部简单组件允许平铺 | D-COMP-001 |
| 复杂页面 | View 做编排；纵向通信允许，兄弟模块不横向穿透；深层嵌套是重构信号 | D-COMP-002～008 |
| 布局 | 单布局使用 `layout/AppLayout.vue` | D-LAYOUT-001 |
| 环境变量 | 独立 `env/` + `envDir: 'env'` | D-ENV-001 |
| 资源 | 和代码一样按作用域就近存放，局部统一叫 `assets/` | D-ASSET-001～002 |
| import | 模块内相对路径，跨模块 `@`，禁止深层相对路径跨模块 | D-IMPORT-001 |

---

## 1. 项目骨架

### D-ROOT-001 代表性项目骨架

下面是适合中大型 Vue 3 后台项目的**代表性通用骨架**。它重点展示稳定结构和常见职责，不穷举所有按需文件；标记“按需”的目录不要求项目初始化时全部创建。`src/` 各子目录的内部结构在对应章节中给出，本树只列一级。

```text
project-name/
├─ .claude/                              # AI/Claude 项目配置（按需）
├─ .github/                              # GitHub 配置（按需）
├─ .vscode/                              # VS Code 团队配置（按需）
├─ docs/                                 # 项目文档
├─ env/                                  # 本规范约定：集中管理 Vite 环境文件（D-ENV-001）
│  ├─ .env                               # 所有 mode 公共变量
│  ├─ .env.development                   # 开发环境
│  ├─ .env.test                          # 测试环境
│  └─ .env.production                    # 生产环境
├─ e2e/                                  # E2E 测试（按需），如 login.spec.ts、user-management.spec.ts
├─ patches/                              # pnpm patch / patch-package 补丁（按需）
├─ public/                               # 不经过 Vite 构建图处理的原样静态资源，如 favicon.ico（D-ASSET-003）
├─ scripts/                              # 独立 CLI / Node 工程脚本，如 check-i18n.mjs、generate-icons.mjs、test-tenant-switch.mjs
├─ vite/                                 # Vite 专属配置拆分（配置复杂时建立，D-BUILD-001）
│  ├─ build.ts
│  ├─ env.ts
│  ├─ plugins.ts
│  ├─ proxy.ts                           # 需要开发代理时
│  └─ server.ts
│
├─ src/
│  ├─ api/                               # HTTP 基础设施 + 业务 API（D-API-001）
│  ├─ assets/                            # 应用级共享构建资源：fonts/、icons/、images/（D-ASSET-001）
│  ├─ components/                        # 应用级共享组件；默认一组件一目录（D-COMP-001）
│  ├─ composables/                       # 应用级共享 Vue 组合式逻辑，如 useDictionary.ts、usePagination.ts、useTable.ts、useTheme.ts
│  ├─ constants/                         # 应用级共享常量，如 config.ts、injectionKeys.ts、storage.ts
│  ├─ <领域名>/                          # 与 Vue 无关的业务领域层，如 device/（按需，D-DOMAIN-001）
│  ├─ directives/                        # 应用级 Vue 自定义指令（按需，D-INFRA-001）
│  ├─ i18n/                              # 国际化子系统（D-I18N-001）
│  ├─ layout/                            # 当前应用唯一布局子系统（D-LAYOUT-001）
│  ├─ plugins/                           # Vue App 级安装/初始化能力（按需，D-INFRA-001）
│  ├─ router/                            # 单个 Router 子系统（D-ROUTER-001）
│  ├─ stores/                            # 多个 Pinia store 的集合（D-STORE-001）
│  ├─ styles/                            # 应用级全局样式（D-STYLE-001）
│  ├─ types/                             # 应用级共享类型和声明，如 global.d.ts、window.d.ts、vendor.d.ts、pagination.ts
│  ├─ utils/                             # 应用级无业务归属、无长生命周期状态的通用工具（D-INFRA-003）
│  ├─ views/                             # 路由页面（D-VIEW-001）
│  ├─ App.vue
│  ├─ main.ts
│  └─ vite-env.d.ts                      # Vite 环境变量类型声明
│
├─ .editorconfig
├─ .gitattributes                        # 统一换行符（与 .editorconfig 一致）
├─ .gitignore
├─ .npmrc                                # 仅私有仓库地址与认证（按需）
├─ .nvmrc                                # Node 版本（与 package.json 的 engines 一致）
├─ .prettierignore
├─ .prettierrc
├─ eslint.config.js
├─ eslint-suppressions.json              # ESLint 存量违规批量抑制（仅接入时存在存量，清零后删除）
├─ index.html
├─ package.json
├─ pnpm-lock.yaml
├─ pnpm-workspace.yaml                   # pnpm 项目级设置（非 monorepo 同样使用）
├─ README.md
├─ stylelint.config.js
├─ stylelint-suppressions.json           # Stylelint 存量违规批量抑制（仅接入时存在存量，清零后删除）
├─ tsconfig.json
├─ tsconfig.app.json
├─ tsconfig.node.json
├─ vite.config.ts
├─ vitest.config.ts                      # 使用 Vitest 时
└─ playwright.config.ts                  # 使用 Playwright 时
```

### D-ROOT-002 根目录配置文件约定

- **pnpm 设置**：`engineStrict`、`allowBuilds`、`peerDependencyRules` 等项目级设置写在 `pnpm-workspace.yaml`（非 monorepo 项目同样适用）；`.npmrc` 只保留私有仓库地址与认证信息，没有这类需求时不创建。可用的设置以 `packageManager` 锁定的 pnpm 版本为准，引入较新的设置时在旁注明最低版本：pnpm 11 起 `.npmrc` 只读取仓库与认证设置，其余设置必须写在 `pnpm-workspace.yaml`；`allowBuilds` 自 pnpm 10.26 起可用，更早的版本使用 `onlyBuiltDependencies` / `ignoredBuiltDependencies`。
- **批量抑制文件**：ESLint 与 Stylelint 的批量抑制文件默认位于项目根目录，由工具生成和收缩，不手动编辑；存量清零后删除。**[MUST] 批量抑制只用于接入新工具或新规则时一次性记录已有存量，此后只减不增；禁止用 `--suppress-all` / `--suppress-rule` 等方式吸收新违规。** 新代码中的合理例外使用就近的 disable 注释，并在 `--` 后写明原因。
- **不属于根目录的内容**：构建产物、打包分析报告、工具缓存等生成物放在 `dist/` 或 `node_modules/.cache/` 下并由 `.gitignore` 忽略，不在根目录生成。

---

## 2. 目录命名

### D-DIR-001 目录按语义分类命名

目录命名不是“一律一种 case”，按目录的语义分类：

| 对象              | 命名方式        | 示例                                    |
| ----------------- | --------------- | --------------------------------------- |
| 项目目录          | `kebab-case`    | `admin-console/`                    |
| 固定职责目录      | lowercase       | `components/`, `router/`, `styles/`     |
| 多词业务/页面目录 | `kebab-case`    | `smart-scene/`, `weather-config/`       |
| 领域层目录        | 领域名称，`kebab-case` | `device/`, `smart-scene/`         |
| 组件单元目录      | `PascalCase`    | `ProTable/`, `UserResetPasswordDialog/` |
| Locale 目录       | 标准 locale tag | `zh-CN/`, `en-US/`                      |
| 外部工具固定目录  | 遵循工具约定    | `.github/`, `.vscode/`                  |

**业务目录用 `kebab-case` 的原因**：业务目录本质是文件系统路径，并经常与 URL/Route Path 对应（`/smart-scene` ↔ `views/smart-scene/`）；全部小写还可以减少跨 Windows/macOS/Linux 的大小写路径问题。

**组件目录用 `PascalCase` 的原因**：组件目录代表“一个组件单元”，而不是普通路径分类。`ProTable/ProTable.vue` 让目录名、主组件文件名和代码中的 `ProTable` 符号保持一致。这条规则不限于 `src/components/`：只要某个目录代表一个独立组件单元，无论位于应用级、业务域级、页面级还是 Layout 内部（如 `views/system/user/components/UserResetPasswordDialog/`），均使用 `PascalCase`。普通业务目录仍然使用 `kebab-case`，不要因为它位于 `components/` 附近就混淆两类语义。

### D-DIR-002 集合型目录用复数，系统/能力/类别用单数或固定名

> **集合型目录用复数；系统、能力、工具链、缩写或类别名使用单数/固定名。**

不要简单理解成“目录里有多个文件就加 s”。正式锁定的目录名：

| 目录                            | 形式        | 原因                                       |
| ------------------------------- | ----------- | ------------------------------------------ |
| `api/`                          | 单数/固定名 | API 层/系统，不写 `apis/`                  |
| `core/`                         | 固定名      | 分层后的通用核心（如 `api/core/`）         |
| 领域层目录（如 `device/`）      | 单数        | 一个领域系统，而不是集合                   |
| `fixtures/`                     | 复数        | 测试样本集合                               |
| `assets/`                       | 复数        | 静态资源集合                               |
| `components/`                   | 复数        | 组件集合                                   |
| `composables/`                  | 复数        | composable 集合                            |
| `constants/`                    | 复数        | 常量集合                                   |
| `directives/`                   | 复数        | Vue 指令集合                               |
| `events/`                       | 复数        | 应用级事件基础设施集合（按需，不默认创建） |
| `i18n/`                         | 固定名      | 国际化系统                                 |
| `layout/`                       | 单数        | 当前应用唯一布局子系统                     |
| `lib/`                          | 固定类别名  | 可选的 library/SDK 抽象层，不用 `libs/`    |
| `plugins/`                      | 复数        | 插件/应用安装能力集合                      |
| `router/`                       | 单数        | 单个 Router 子系统/实例                    |
| `stores/`                       | 复数        | 多个 Pinia Store 的集合                    |
| `styles/`                       | 复数        | 样式集合                                   |
| `types/`                        | 复数        | 类型集合                                   |
| `utils/`                        | 复数        | 工具模块集合                               |
| `views/`                        | 复数        | 路由页面集合                               |
| `locales/`                      | 复数        | 多个 locale                                |
| `modules/`                      | 复数        | 多个业务模块                               |
| `guards/`                       | 复数        | 多个 Router guard                          |
| `images/` / `icons/` / `fonts/` | 复数        | 对应资源集合                               |
| `scripts/`                      | 复数        | 工程脚本集合                               |
| `docs/`                         | 复数        | 文档集合                                   |
| `patches/`                      | 复数        | 补丁集合                                   |
| `env/`                          | 单数/类别名 | 环境配置类别，不写 `envs/`                 |
| `vite/`                         | 固定名      | Vite 配置子系统                            |
| `public/`                       | 固定名      | Vite/Web 生态约定                          |
| `e2e/`                          | 固定缩写    | E2E 测试类别                               |

---

## 3. 文件与标识符命名

### D-FILE-001 文件命名总表

> **路径/资源用 kebab，TypeScript 代码模块用 camel，Vue 组件用 Pascal，外部标准已有固定格式时遵循外部标准。**

| 对象              | 命名规则                              | 示例                                        |
| ----------------- | ------------------------------------- | ------------------------------------------- |
| Vue SFC           | `PascalCase`                          | `UserTable.vue`                             |
| Route 页面        | `PascalCase` + `View`                 | `UserListView.vue`                          |
| 普通 TS/JS 模块   | `camelCase`                           | `dynamicRoute.ts`                           |
| API 模块          | `camelCase`                           | `smartScene.ts`                             |
| Router 模块       | `camelCase`                           | `smartScene.ts`                             |
| Pinia store 文件  | `camelCase`                           | `keepAlive.ts`                              |
| Composable        | `useXxx.ts`                           | `useUserList.ts`                            |
| Plugin 文件       | `camelCase`                           | `elementPlus.ts`                            |
| 类型模块文件      | `camelCase`                           | `userProfile.ts`                            |
| TS 类型/接口/类名 | `PascalCase`                          | `UserProfile`                               |
| 函数/变量         | `camelCase`                           | `getUserList`                               |
| 常量              | `UPPER_SNAKE_CASE`（范围见 D-CODE-001） | `DEFAULT_PAGE_SIZE`                       |
| 类型声明文件      | 见 D-FILE-005                         | `global.d.ts`, `ali-oss.d.ts`               |
| 脚本              | `kebab-case`                          | `check-i18n.mjs`                            |
| 普通文档          | `kebab-case`（团队规范文档本身除外）  | `development-guide.md`                      |
| 图片/SVG/字体     | `kebab-case`                          | `default-avatar.png`                        |
| 样式文件          | `kebab-case`                          | `element-plus-dark.scss`, `theme-vars.less` |
| Sass partial      | `_` + `kebab-case`                    | `_theme-variables.scss`                     |
| 测试文件          | 跟随被测文件                          | `UserTable.spec.ts`, `useUserList.spec.ts`  |
| E2E 测试          | `kebab-case` + `.spec.ts`             | `user-management.spec.ts`                   |
| 配置文件          | 工具官方约定                          | `vite.config.ts`                            |
| Locale            | 标准 tag                              | `zh-CN`, `en-US`                            |
| 固定入口名        | lowercase                             | `index.ts`                                  |
| 根元文档          | 生态惯例                              | `README.md`, `CHANGELOG.md`, `LICENSE`      |
| 缩写              | 完整单词优先；仅保留公认缩写/正式术语；大小写见 D-CODE-002 | `DeleteButton` ✅ / `DeleteBtn` ❌ |

### D-FILE-002 普通 TS 模块用 `camelCase`，独立脚本用 `kebab-case`

本规范没有采用“除 Vue/composable 外所有 TS 都 kebab-case”的方案：Vue、Vite 等 TypeScript 生态自身大量使用 `apiWatch.ts`、`componentOptions.ts`、`baseEnvironment.ts` 这类 camelCase 文件名。因此 TS module 视为“代码模块世界”（`smartScene.ts`、`routeTitle.ts`、`keepAlive.ts`、`elementPlus.ts`），而目录仍可使用 `smart-scene/`，这种差异是语义区分（原则 6）。

独立 CLI / Node 工程脚本使用 `kebab-case`（`scripts/check-i18n.mjs`），因为它们更接近命令和文件系统路径，而不是应用内部代码模块。

### D-FILE-003 测试文件镜像命名并优先 colocate

测试 basename 与源文件一致（`UserTable.vue` → `UserTable.spec.ts`、`useUserList.ts` → `useUserList.spec.ts`、`format.ts` → `format.spec.ts`），并优先和被测对象放在同一作用域。组件形成独立组件目录时，测试文件与主组件平级：

```text
UserTable/
├─ UserTable.vue
├─ UserTable.spec.ts
├─ types/
└─ index.ts
```

普通 TS 模块同理（`utils/format.ts` 与 `utils/format.spec.ts` 并列）。跨页面、跨模块的端到端流程测试统一放在根目录 `e2e/`。

测试用的样本数据（如协议抓包、接口响应样本）放在使用它的最近作用域下的 `fixtures/` 目录（如 `src/device/fixtures/`），文件名按资源规则使用 `kebab-case`；样本加载与注入的辅助代码按 TS 模块规则命名。

### D-FILE-004 完整单词优先，缩写必须有公共语义

组件、目录和代码符号优先使用完整单词，避免为了少敲字符制造项目私有缩写：`DeleteBtn` ❌ → `DeleteButton` ✅，`UsrInfo` ❌ → `UserInfo` ✅，`ProdConfig` ❌ → `ProductConfig` ✅。

允许保留三类缩写：

- 行业公认缩写：`API`、`HTTP`、`URL`、`ID`、`UUID`、`SDK`、`SSO`、`OAuth` 等；
- 官方产品/技术名称：如 `ECharts`；
- 项目长期稳定、正式定义的领域术语：例如项目若正式以 `DP` 表示某个业务概念，则可继续使用。

原则是：**完整单词优先；缩写必须有明确公共语义，不能只是开发者临时偷懒。**

### D-FILE-005 类型声明文件（`.d.ts`）按来源命名

| 来源 | 命名 | 示例 |
| --- | --- | --- |
| 工具约定、由项目手写维护的声明 | 保留工具约定的文件名，按需补充内容 | `vite-env.d.ts` |
| 工具自动生成的声明 | 保留生成的文件名，不手工修改 | `components.d.ts` |
| 为第三方包补充或修正类型 | 与 npm 包名一致 | `ali-oss.d.ts`, `some-plugin.d.ts` |
| 项目自写的全局声明、全局对象增强 | 按 TS 模块规则 `camelCase` | `global.d.ts`, `window.d.ts`, `vueRouter.d.ts` |

应用级声明文件放在 `src/types/`（`vite-env.d.ts` 按 Vite 约定放在 `src/` 根）。

### D-CODE-001 `UPPER_SNAKE_CASE` 只用于模块级固定值

不能因为使用了 `const` 就全部大写。`UPPER_SNAKE_CASE` 只用于**模块顶层、运行期间不变、表达配置或固定取值的值**，包括由固定数据确定性生成的查询表；其他 `const` 绑定照常使用 `camelCase`。

```ts
export const DEFAULT_PAGE_SIZE = 20; // ✅ 固定配置
export const MAX_UPLOAD_SIZE = 10 * 1024 * 1024; // ✅ 固定配置（字面量运算也属于固定值）
export const STORAGE_KEYS = { token: 'token', locale: 'locale' } as const; // ✅ 固定取值表（内部键按普通属性命名）
export const META_BY_CODE = new Map(STATE_CODES.map(item => [item.code, item])); // ✅ 由固定数据生成、之后不再变化的查询表

const userStore = useUserStore(); // ✅ 普通局部变量：camelCase
const handleSubmit = () => {}; // ✅ 函数变量：camelCase
const columns = computed(() => []); // ✅ 响应式数据：camelCase
export const routes: RouteRecordRaw[] = []; // ✅ 会被修改或组装的结构：camelCase
```

判断依据是“值是否只取决于固定数据、运行期间是否保持不变”，而不是是否经过函数调用：取决于运行环境或运行时状态的值（Store、composable 返回值、响应式数据、请求结果、DOM 或环境信息），以及会被修改、组装的结构，即使是模块顶层的 `const`，也使用 `camelCase`。

### D-CODE-002 标识符中的缩写按单词处理

在 `camelCase` / `PascalCase` 标识符中，缩写只大写首字母，与普通单词一致；`UPPER_SNAKE_CASE` 中照常全大写。

```ts
userId, apiUrl, parseUrl, mqttClient // ✅
userID, apiURL, parseURL, MQTTClient // ❌

class HttpError {} // ✅（不写 HTTPError）
const API_BASE_URL = '...'; // ✅ 常量全大写
```

例外：

- 与第三方 API、Web API 的字段或方法同名或直接对应时，沿用其原有写法（如 axios 的 `baseURL`、`canvas.toDataURL()`）；
- 官方产品/技术名称保持官方大小写（如 `ECharts`、`OAuth`），在 `camelCase` 开头位置整体小写（如 `echartsOption`）。

这条规则同样适用于 i18n key、路由 `name`、Store id 等字符串标识（D-I18N-003、D-ROUTER-003、D-STORE-003）。`.vue` 文件内部的事件、Props、布尔变量等命名见《Vue3单文件组件规范》第 2 章。

---

## 4. `index.ts` 与 Barrel

### D-INDEX-001 先区分三种 `index.ts`

**A. 实体入口型（合理且推荐）**：自身承担创建、初始化或装配职责，不只是 re-export，如 `router/index.ts` → `createRouter()`、`stores/index.ts` → `createPinia()` / Pinia plugins、`i18n/index.ts` → `createI18n()`。

**B. Public API 型（复杂、包化组件推荐；非常简单的组件可以省略）**：明确一个封装单元允许外部访问的能力。

```ts
// ProTable/index.ts
export { default as ProTable } from './ProTable.vue';
export type { ProTableProps } from './types';
```

**C. 大型 Barrel 型（应避免）**：仅为了缩短 import 路径，把大量彼此独立的模块全部 re-export（如 `src/utils/index.ts` 中 `export * from './format'`、`'./download'`、`'./storage'`……）。这类 barrel 会隐藏真实依赖来源，并可能增加 Vite 开发态模块抓取/转换成本和循环依赖风险。

### D-INDEX-002 逐目录规则

| 位置                             | 建议         | 说明                                                                                    |
| -------------------------------- | ------------ | --------------------------------------------------------------------------------------- |
| `router/index.ts`                | 保留         | Router 实体入口                                                                         |
| `stores/index.ts`                | 本规范保留   | Pinia 官方可省略；本规范面向中大型项目，作为 Pinia bootstrap boundary，不汇总所有 store |
| `i18n/index.ts`                  | 保留         | i18n 实体入口                                                                           |
| `api/index.ts`                   | 默认不建     | 只有出现 `setupApi()` 等真实实体入口职责时才创建；不要仅为 re-export 客户端而建立       |
| `api/core/index.ts`              | 分层时保留   | 通用核心的 Public API，只供项目实例使用（D-API-001）                                    |
| 领域层 `index.ts` 与子入口       | 保留         | 领域层的 Public API，显式具名导出（D-DOMAIN-002）                                       |
| `plugins/index.ts`               | 按需         | 有统一 `setupPlugins()` 时                                                              |
| `directives/index.ts`            | 按需         | 有统一注册函数时                                                                        |
| `types/index.ts`                 | 按作用域     | 模块级共享类型使用；仅单文件私有类型优先就地声明，不采用“超过 N 个类型”之类魔法阈值     |
| 页面 `types/index.ts`            | 按作用域     | 页面模块内多个文件共享类型时创建；单个文件私有类型无需建立目录                          |
| 页面 `constants/index.ts`        | 按作用域     | 模块级共享常量可建立；仅当前文件使用的常量就地声明                                      |
| 单组件 `index.ts`                | 复杂组件推荐 | 定义组件 Public API                                                                     |
| `router/modules/index.ts`        | 按需         | 只有确实需要聚合 Route Records 时                                                       |
| `i18n/locales/<locale>/index.ts` | 允许/推荐    | 聚合当前 locale 下的 message namespaces，属于小范围单一职责聚合                         |
| `i18n/locales/index.ts`          | 按需         | 作为 locale registry / lazy-loading 映射时合理；启用懒加载时不得静态 import 全部 locale |
| `api/modules/index.ts`           | 默认不要     | 业务 API 直接从具体模块导入                                                             |
| `stores/modules/index.ts`        | 默认不要     | 具体 store 直接文件导入                                                                 |
| `src/utils/index.ts`             | 不推荐       | 容易形成大型 barrel                                                                     |
| `src/composables/index.ts`       | 不推荐       | 直接导入具体 composable                                                                 |
| `src/components/index.ts`        | 不推荐       | 应用并非组件库，不做全量组件 barrel                                                     |
| `src/views/index.ts`             | 不推荐       | 路由应直接动态 import 具体 View                                                         |

### D-INDEX-003 Barrel 硬规则

1. `index.ts` 必须表达真实入口或 Public API，而不是装饰文件。
2. 纯 re-export barrel 必须无副作用，不在其中执行请求、注册、写全局变量等行为。
3. 模块内部优先直接引用源文件，不绕自己的 barrel。
4. 外部消费者在存在明确 Public API 时从 Public API 导入。
5. 公共 API 优先显式具名导出；避免无控制的 `export *`。
6. 不做“barrel 套 barrel 套 barrel”的全局汇总链。
7. Router View 必须直接动态 import 具体页面文件，不把 `views/index.ts` 当懒加载入口。
8. `export *` 只在小范围、单一职责且导出集合天然属于同一 Public API 时使用；公共边界较大或存在多个组件时优先显式具名导出。

---

## 5. 子系统与领域层

### D-MOD-001 `modules/` 只表示当前子系统的业务/领域模块集合

本规范保留 `modules/`，但限制其含义：**`modules/` = 当前子系统中的业务/领域模块集合**（`api/modules/`、`router/modules/`、`stores/modules/`）。i18n 的语言资源不使用 `modules/`（D-I18N-001），领域层内部（D-DOMAIN-001）与页面内部（D-COMP-008）也不重新赋予 `modules/` 其他含义。

### D-API-001 API 子系统结构：简单时单文件，职责分化后分层

**简单项目**：一个 `client.ts` 承担 HTTP client、拦截器、错误转换等基础设施。

```text
api/
├─ client.ts              # HTTP client、拦截器、错误转换等基础设施
│  # 默认不建 api/index.ts；只有出现 setupApi() 等真实实体入口职责时再创建
├─ modules/               # 业务 API 模块集合
│  ├─ authentication.ts
│  ├─ product.ts
│  ├─ smartScene.ts
│  ├─ system.ts
│  └─ user.ts
├─ constants/             # API 层共享常量（有内容才建）
│  └─ index.ts
├─ types/                 # API 层共享类型（有内容才建）
│  └─ index.ts            # 类型增多后按业务域拆为 user.ts、product.ts 等，index.ts 汇总（D-VIEW-003）
└─ utils/                 # 仅服务 API 层的工具
   └─ status.ts
```

**分层**：当 HTTP 能力同时包含“与项目无关的通用核心”（请求封装、响应解包、错误类型、重试与取消等）和“项目装配”（基础地址、令牌、失败提示、登录失效跳转等）两类职责，且通用核心值得独立测试或复用时，把 `client.ts` 拆为两层：

```text
api/
├─ core/                  # 通用 HTTP 核心：只依赖 HTTP 库（如 axios），不读取 Store、Router、UI
│  ├─ client.ts
│  ├─ errors.ts
│  ├─ client.spec.ts
│  └─ index.ts            # core 的 Public API
├─ http.ts                # 项目实例：用 core 创建客户端并注入项目配置；唯一接触 Store、Router、UI 的地方
├─ modules/
└─ types/
```

- **[MUST]** `core/` 不得依赖项目实例、Store、Router、UI 或业务模块，依赖方向只能是 `modules → 项目实例 → core`。
- 业务 API 模块与应用代码只从项目实例导入；需要 core 中的错误类型、结果类型等时，由项目实例转出，不直接导入 `core/`。
- 一个文件就能讲清时不分层，不为形式提前拆分。项目实例的文件名按职责命名（如 `http.ts`），不使用 `index.ts`。

两种结构都不得把 `client / request / helper / utils / types` 混进 `modules/`。仅用 `api/index.ts` re-export 客户端会让它退化成没有真实职责的 barrel，因此默认不创建。

### D-API-002 业务代码直接从具体 API 模块导入

```ts
import { getUserList } from '@/api/modules/user'; // ✅
import { getUserList } from '@/api'; // ❌ 不建议
```

### D-DOMAIN-001 与 Vue 无关的业务领域逻辑放入领域层

协议解析、参数编解码、业务规则计算、领域模型、领域数据查询这类代码：有明确业务归属、不依赖 Vue，并且同时被多个页面、Store 或其他模块使用。它们不是无业务归属的 `utils/`（D-INFRA-003），也不是第三方 SDK 封装的 `lib/`（D-INFRA-002），应按需在 `src/` 下建立以领域命名的领域层目录：

```text
src/device/                   # 领域层：设备领域
├─ index.ts                   # 领域公开入口（D-DOMAIN-002）
├─ catalog/                   # 按职责划分子目录，不使用 modules/
├─ parameters/
│  ├─ index.ts                # 明确的子入口（按需）
│  ├─ linkedSoilSensors.ts
│  └─ linkedSoilSensors.spec.ts   # 测试与被测文件同目录
├─ protocol/
├─ state/
└─ fixtures/                  # 真实样本（D-FILE-003）
```

- 只在出现上述代码且跨页面或跨 Store 使用时创建；只被一个页面使用的少量业务计算仍按作用域留在页面内（D-SCOPE-001）。
- 目录名使用领域名称本身（`kebab-case`，通常为单数名词），直接放在 `src/` 下，不预建统一的 `domain/` 父目录。
- 内部按职责划分子目录，子目录与文件遵循本规范的普通命名规则。

### D-DOMAIN-002 领域层的依赖边界与公开入口

- **[MUST] 领域层不导入 Vue、Store、Router、组件或界面库。** 运行时需要的数据由调用方（如 Store）注入或作为参数传入。依赖 Vue 响应式或界面的逻辑属于 composable 或 Store，不进入领域层。
- 对外通过根 `index.ts` 以及少量明确的子入口（如 `@/device/parameters`）暴露 Public API，显式具名导出（D-INDEX-003）；外部只从公开入口导入，不深入内部文件。
- 领域层内部各子目录之间可以直接相对路径引用（D-IMPORT-001）。

### D-ROUTER-001 Router 子系统结构

```text
router/
├─ index.ts               # createRouter() 实体入口
├─ modules/               # 按业务域拆分的 Route Records
│  ├─ application.ts
│  ├─ chart.ts
│  ├─ smartScene.ts
│  ├─ system.ts
│  └─ user.ts
├─ guards/
│  ├─ authentication.ts
│  ├─ permission.ts
│  └─ progress.ts
├─ types/
│  └─ index.ts
└─ utils/
   ├─ dynamicRoute.ts
   └─ routeTitle.ts
```

### D-ROUTER-002 Route View 直接动态导入具体页面

Vue Router 官方将路由组件动态导入作为推荐实践；**本规范进一步收紧为 [MUST]：Route View 直接动态导入具体页面**，不通过 `views/index.ts` 汇总页面。

```ts
component: () => import('@/views/system/user/UserListView.vue');
```

### D-ROUTER-003 路由 `path` 用 `kebab-case`，`name` 用 `camelCase`

- `path` 属于 URL 世界，多词使用 `kebab-case`，并与页面目录对应（`/smart-scene` ↔ `views/smart-scene/`，D-DIR-001）。
- `name` 是代码中引用路由的标识，使用 `camelCase` 且全局唯一（如 `userList`、`notFound`）。

### D-STORE-001 Store 子系统结构

```text
stores/
├─ index.ts               # createPinia() / Pinia plugins / 跨 store 初始化编排（按需）
├─ modules/               # store definitions
│  ├─ authentication.ts
│  ├─ dictionary.ts
│  ├─ keepAlive.ts
│  ├─ tabs.ts
│  └─ user.ts
├─ plugins/
│  └─ persist.ts
└─ types/
   └─ index.ts
```

这是**本规范约定，不是 Pinia 官方默认目录结构**。Pinia 官方示例更常见的是将各 store 文件直接放在 `stores/` 下；本规范面向中大型项目，希望将 Store definitions 与 Pinia 本身的初始化、插件和类型基础设施明确分开，因此保留 `modules/` 层。

### D-STORE-002 Store 文件独立，消费侧直接导入

消费侧直接导入具体 store 模块（如 `stores/modules/user.ts`）；`stores/index.ts` 负责 Pinia 实例和插件安装，不 re-export 所有 store。Pinia 官方并不强制该入口存在；本规范面向中大型项目，因此固定保留这个 Store bootstrap boundary。

`stores/index.ts` 也可以承担**跨多个 store 的初始化与重置编排**（如登录后按依赖顺序加载多个 store 的数据，退出登录时统一清空），因为这类协调不属于任何单个 store；单个 store 自己的数据加载与状态逻辑仍放在该 store 内。

### D-STORE-003 Store 命名：文件名、id、导出名三者对应

一个文件只定义一个 store。导出名使用 Pinia 官方约定的 `useXxxStore`，`defineStore` 的 id 与文件名一致（`camelCase`）：

```ts
// stores/modules/deviceStatus.ts
export const useDeviceStatusStore = defineStore('deviceStatus', () => {
  // ...
});
```

Store id 同时用作持久化存储键等外部标识时，修改前需评估历史数据兼容性。

### D-I18N-001 i18n 子系统结构，语言资源用 `locales/`

```text
i18n/
├─ index.ts               # createI18n / locale 加载逻辑
├─ locales/               # 语言资源，明确不用 modules/
│  ├─ zh-CN/
│  │  ├─ common.ts
│  │  ├─ login.ts
│  │  ├─ product.ts
│  │  ├─ system.ts
│  │  └─ index.ts
│  ├─ en-US/
│  │  └─ ...              # 与 zh-CN 相同的 namespace 文件
│  └─ index.ts            # locale 注册/聚合
├─ types/
│  └─ index.ts
└─ utils/
   ├─ menuAlias.ts
   └─ translate.ts
```

`i18n` 表示完整国际化系统，`locales` 表示语言资源；`modules` 在本规范中已经明确表示业务模块，不能在 i18n 中再次表示“语言文件集合”。

### D-I18N-002 Locale 聚合与懒加载

单个 locale 内部可以使用自己的 `index.ts` 静态聚合 namespace（`common / product / system` 等），因为加载该 locale 时这些内容本来就属于同一语言包。

**[MUST] 如果项目启用了语言包懒加载，`i18n/locales/index.ts` 不得静态 import 所有 locale。** 否则所有语言包会提前进入静态依赖图，失去按需加载意义。推荐让顶层 registry 保存 metadata 或 dynamic import loader：

```ts
export const localeLoaders = {
  'zh-CN': () => import('./zh-CN'),
  'en-US': () => import('./en-US'),
};
```

### D-I18N-003 i18n namespace 与 key 命名

- namespace 即 locale 目录下的文件名，按页面或业务域划分（`common.ts`、`login.ts`、`device.ts`），各 locale 的文件与 key 保持一致。
- key 使用 `camelCase`，表达含义而不是复制文案（`paramWriteFailed` ✅ / `cannotWriteParamPleaseRetry` ❌）；嵌套层级只在确有分组意义时使用。
- 跨页面通用的文案放 `common`，不在多个 namespace 中重复定义同义 key。
- 缩写按 D-CODE-002 处理（`deviceId` ✅ / `deviceID` ❌）。

---

## 6. 作用域与 `views/`

### D-SCOPE-001 三级作用域：按真实消费者放到最近公共作用域

- **页面级**：只被一个页面使用 → 放在该页面目录内（`views/system/user/components/`、`composables/`、`assets/`、`types/` 等）。
- **业务域级**：被同一业务域多个页面使用 → 提升到业务域父目录。例如 `UserStatusTag` 同时被 user/role/menu 使用，应提升到 `views/system/components/UserStatusTag.vue`，而不是立即提升到 `src/components/`。
- **应用级**：只有跨多个业务域长期复用时才提升到 `src/components/`、`src/composables/`、`src/types/`、`src/assets/` 等。

同一原则在页面内部继续递归：应用级 → 业务域级 → 页面级 → 组件模块级（D-COMP-003）→ 局部子组件。代码、状态、类型、资源和逻辑始终放在能够覆盖所有真实消费者的最近公共作用域；判断依据是**真实消费者范围**，而不是文件数量、目录数量或内部实现复杂度。

### D-SCOPE-002 提升作用域不等于去业务化

例如 `UserSelector` 即使跨多个模块使用，仍然叫 `UserSelector`，不需要为了“全局组件”强行改成 `BaseSelector`。只有真正抽象成无业务含义的纯 UI 才使用 `BaseXxx`（D-NAME-001）。

### D-SCOPE-003 作用域允许反向收缩

三级作用域不是只能“向上晋升”。如果共享范围缩小、业务耦合增强，也应允许代码从应用级下沉到业务域级或页面级，避免 `src/components`、`src/utils` 等目录只进不出。例如某个 `WeatherSourceSelector` 曾被多个业务域使用，后来只剩 `weather` 域使用，可以从 `src/components/WeatherSourceSelector/` 下沉到 `views/weather/components/WeatherSourceSelector.vue`。

**[SHOULD] 目录位置应反映当前真实使用边界，而不是历史上的最大复用范围。**

### D-VIEW-001 `views/` 结构：独立页面直接一级，形成业务域才加父目录

`views/` 不要求所有页面都套“业务域 → 页面”两层。独立页面直接作为一级目录；只有真正形成业务域时才增加业务域父目录。例如当前只有登录页时，`views/login/LoginView.vue` 优于 `views/auth/login/LoginView.vue`；只有以后出现 `register / forgot-password / sso-callback` 等多个认证页面，`auth/` 才形成真实业务域。

```text
views/
├─ login/                                # 单一独立页面，不机械套 auth/
│  ├─ LoginView.vue
│  ├─ components/
│  │  └─ LoginForm.vue
│  ├─ assets/
│  │  ├─ hero-background.webp
│  │  └─ login-illustration.svg
│  └─ types/
│     └─ index.ts
│
├─ home/                                 # 单一独立页面
│  ├─ HomeView.vue
│  ├─ components/
│  └─ composables/
│
├─ error/                                # 同类错误页形成一个明确集合
│  ├─ ForbiddenView.vue
│  ├─ NotFoundView.vue
│  ├─ InternalServerErrorView.vue
│  └─ assets/
│     ├─ 403.png
│     ├─ 404.png
│     └─ 500.png
│
├─ system/                               # 业务域：存在多个相关页面
│  ├─ components/                        # system 域共享组件
│  │  └─ SystemStatusTag.vue
│  ├─ composables/                       # system 域共享逻辑
│  │  └─ useSystemPermission.ts
│  ├─ assets/                            # system 域共享资源（按需）
│  ├─ types/
│  │  └─ index.ts
│  │
│  ├─ user/
│  │  ├─ UserListView.vue
│  │  ├─ UserDetailView.vue
│  │  ├─ components/
│  │  │  ├─ UserSearchForm.vue           # 简单局部组件平铺（D-COMP-001）
│  │  │  ├─ UserTable.vue
│  │  │  └─ UserResetPasswordDialog/     # 复杂局部组件目录同样 PascalCase
│  │  │     ├─ UserResetPasswordDialog.vue
│  │  │     ├─ UserResetPasswordDialog.spec.ts
│  │  │     ├─ types/
│  │  │     │  └─ index.ts
│  │  │     └─ index.ts
│  │  ├─ composables/
│  │  │  ├─ useUserForm.ts
│  │  │  └─ useUserList.ts
│  │  ├─ constants/
│  │  │  └─ index.ts
│  │  ├─ assets/
│  │  │  └─ user-import-example.webp
│  │  └─ types/
│  │     └─ index.ts
│  │
│  ├─ role/
│  │  ├─ RoleView.vue
│  │  ├─ components/
│  │  ├─ composables/
│  │  └─ types/
│  │     └─ index.ts
│  │
│  └─ menu/
│     ├─ MenuView.vue
│     ├─ components/
│     └─ types/
│        └─ index.ts
│
└─ chart/                                # 第二个业务域示例
   ├─ components/                        # Chart 域多个页面共享
   │  ├─ ChartCard.vue
   │  └─ ChartDistribution.vue
   ├─ composables/
   │  ├─ useChartRequest.ts
   │  └─ usePeriodFilter.ts
   ├─ types/
   │  └─ index.ts
   ├─ device-statistics/
   │  ├─ DeviceStatisticsView.vue
   │  ├─ components/
   │  └─ types/
   │     └─ index.ts
   └─ user-count/
      ├─ UserCountView.vue
      ├─ components/
      └─ types/
         └─ index.ts
```

### D-VIEW-002 页面目录按职责逐步增长，不存在的职责不建目录

标准页面可按需要逐步增长出 `XxxView.vue`（可多个）、`components/`、`composables/`、`constants/`、`assets/`、`types/`。**不存在的职责不建目录。**

### D-VIEW-003 `types/`、`constants/` 按作用域创建，不按数量

本规范不使用“超过 10 个/15 个类型才建目录”之类数量阈值，而使用**作用域**作为判断依据：

- 只被单个 `.vue` / `.ts` 文件使用的类型或常量：优先就地声明（如只有 `UserTable.vue` 使用的 `type SortDirection = 'asc' | 'desc'`）。
- 被同一页面/组件模块内多个文件共享：建立模块级 `types/` 或 `constants/`（如 `UserView.vue`、`UserTable.vue`、`useUserList.ts` 都需要 `UserRow/UserQuery/UserForm` 时建立 `user/types/index.ts`）。
- 被业务域多个页面共享：提升到业务域父级对应目录。
- 跨业务域共享：再提升到 `src/types/`、`src/constants/`。

模块级 `types/index.ts` 未来继续扩展时可以自然演化为 `types/form.ts`、`types/table.ts`、`types/api.ts` + `types/index.ts`。

---

## 7. 组件结构与复杂页面

### D-COMP-001 应用级共享组件默认一组件一目录，局部简单组件允许平铺

**[SHOULD] 应用级共享组件**（`src/components/`）默认采用一组件一目录。该规则带来的价值：扩展路径稳定；AI/人类定位规则统一；组件私有类型、资源、composable 有天然归宿；删除组件时可以整体删除目录。

```text
components/
├─ BaseButton/
│  ├─ BaseButton.vue
│  ├─ types/
│  │  └─ index.ts
│  └─ index.ts                        # 简单组件可选；复杂/包化组件推荐（D-INDEX-001）
├─ ApplicationSelectCard/
│  ├─ ApplicationSelectCard.vue
│  ├─ assets/
│  │  └─ application-placeholder.svg
│  ├─ types/
│  │  └─ index.ts
│  └─ index.ts
├─ FileUpload/
│  ├─ FileUpload.vue
│  ├─ FileUploadDialog.vue
│  ├─ types/
│  │  └─ index.ts
│  └─ index.ts
└─ ProTable/
   ├─ ProTable.vue
   ├─ components/
   │  ├─ ProTableToolbar.vue
   │  └─ ProTableColumnSettings.vue
   ├─ composables/
   │  └─ useProTable.ts
   ├─ assets/                         # 组件私有资源（有内容才建）
   ├─ styles/
   │  └─ index.scss
   ├─ types/
   │  └─ index.ts
   └─ index.ts
```

页面级或业务域级的**简单局部组件允许直接平铺**，不为了形式统一机械套一层目录（见 D-VIEW-001 中 `user/components/` 的示例）。当局部组件逐渐形成独立组件单元，例如出现自己的子组件、资源、样式、测试、composable 等职责时，再目录化并使用 `PascalCase` 组件目录。

> **来源说明：**“应用级共享组件默认一组件一目录”是本规范为中大型长期维护和 AI 协作选择的工程约定，Vue 官方并没有要求每个组件都必须独立成目录。

**以下 D-COMP-002～008 是复杂页面的组织规则。** 当单个页面逐渐发展为包含大量业务区域、状态、请求、图表、表格、表单和交互逻辑的复杂页面时，不应继续把所有实现堆积在 `XxxView.vue` 或同一个扁平 `components/` 中。这些规则不是新的目录体系，而是“最近公共作用域”（D-SCOPE-001）和“组件单元目录化”（D-COMP-001）在页面内部的递归应用。

> **术语说明：**本文中的“组件模块”是工程组织术语，指以一个主 Vue 组件为入口，并可包含其私有 `components / composables / types / constants / assets / styles` 等职责的 `PascalCase` 组件目录单元；它不等同于 Vue 官方语义中的单个 Component 实例或单个 SFC 文件。

### D-COMP-002 View 作为页面编排层

**[SHOULD] `XxxView.vue` 主要承担路由页面装配、页面级状态协调和多个业务区域之间的编排，避免承载大量具体业务实现。** 具体区域的业务实现应下沉到对应组件模块。

```vue
<template>
  <DeviceOverview />
  <DeviceTelemetry />
  <DeviceCommandPanel />
  <DeviceEventLog />
</template>
```

### D-COMP-003 复杂业务区域形成独立组件模块，页面根级只保留共享能力

当页面内部存在多个相对独立且实现复杂的业务区域时，可以在页面 `components/` 下将每个区域组织成独立的 `PascalCase` 组件单元：

```text
views/device/device-detail/
├─ DeviceDetailView.vue
├─ components/
│  ├─ DeviceOverview/
│  │  ├─ DeviceOverview.vue
│  │  ├─ components/
│  │  │  ├─ OverviewInfoCard.vue
│  │  │  └─ OverviewStatusCard.vue
│  │  └─ composables/
│  │     └─ useDeviceOverview.ts
│  ├─ DeviceTelemetry/
│  │  ├─ DeviceTelemetry.vue
│  │  ├─ components/
│  │  │  ├─ TelemetryChart.vue
│  │  │  ├─ TelemetryFilter.vue
│  │  │  └─ TelemetryTable.vue
│  │  ├─ composables/              # 只服务 DeviceTelemetry 的逻辑留在模块内部
│  │  │  ├─ useTelemetryData.ts
│  │  │  └─ useTelemetryChart.ts
│  │  └─ types/
│  │     └─ index.ts
│  ├─ DeviceCommandPanel/
│  │  └─ DeviceCommandPanel.vue
│  └─ DeviceEventLog/
│     └─ DeviceEventLog.vue
├─ composables/                    # 同时被多个组件模块使用的能力才提升到页面根级
│  ├─ useDeviceDetail.ts
│  └─ useDeviceRealtime.ts
├─ types/
│  └─ index.ts
└─ constants/
   └─ index.ts
```

组件模块可以根据真实职责拥有自己的 `components/ composables/ types/ constants/ assets/ styles/`，仍然遵循“有职责才创建”。只服务某个组件模块的逻辑留在该模块内部；只有同时被页面多个组件模块使用的能力，才提升到页面根级。

### D-COMP-004 组件递归必须有刹车

组件模块内部允许继续存在局部子组件（如 `DeviceTelemetry/components/TelemetryChart.vue`），但不鼓励形成持续向下的深层模块树。当出现 `components/A/components/B/components/C/` 这类结构时，应视为明确的重构信号，依次重新判断：

1. 是否只是拆分过细，可以合并或扁平化；
2. 该子组件是否已经形成独立业务区域，应提升为页面级兄弟组件模块；
3. 是否已经被更大范围复用，应提升到更高公共作用域；
4. 是否已经具有独立导航意义，应进一步拆分为子页面（D-COMP-006）。

如果某个组件模块内部的子组件开始被同一页面的多个兄弟组件模块共同使用，应提升到页面级 `components/`，而不是让兄弟模块跨入彼此的内部目录。例如 `DeviceTelemetry/components/TelemetryChart.vue` 后来同时被 `DeviceOverview` 使用时，应提升为 `device-detail/components/TelemetryChart.vue` 或独立的 `TelemetryChart/` 组件单元。

**不使用固定的“最多 N 层”“超过 N 个目录”等数字阈值判断架构。** 深度本身是重构信号，不是机械判刑线。

### D-COMP-005 组件模块之间禁止横向穿透内部实现

**[MUST] 页面中的兄弟组件模块不得直接引用彼此的内部 `components / composables / types / constants / assets / styles` 等实现。**

```ts
// ❌ DeviceTelemetry/composables/ 属于 DeviceTelemetry 的内部实现边界
import { useTelemetryData } from '../DeviceTelemetry/composables/useTelemetryData';
```

跨区域共享能力应提升到能够覆盖所有消费者的最近公共作用域。页面局部共享状态通常由 View 或页面级 composable 管理，并通过以下方式在组件树中传递：

```text
父 → 子：props / provide
子 → 父：emits / callback
页面多个区域共享：View / 页面级 composable
跨页面或更长生命周期共享：业务域能力 / Pinia / 应用级能力
```

> **纵向通信允许，横向穿透禁止。** 默认不通过 Event Bus 建立兄弟组件模块之间的隐式通信。

### D-COMP-006 组件模块与子页面按语义区分

是否将一个复杂区域继续作为组件模块，或提升为子页面/嵌套路由，不使用组件数量、文件数量等数字阈值。重点观察以下信号，并**综合判断**（不采用“满足 N 项即可升级”的机械评分方式）：

- 是否具有相对独立的业务目标；
- 是否具有相对独立的状态生命周期；
- 是否具有相对独立的数据加载过程；
- 是否具有独立导航意义，例如独立 URL、刷新恢复、浏览器前进/后退、深链接、权限或独立懒加载价值。

如果一个区域虽然实现复杂，但仍只是当前页面的一部分且没有独立导航意义，通常继续作为复杂组件模块更合适。如果它已经自然成为用户可以独立访问和理解的页面单元（如 `/device/:id/telemetry`、`/device/:id/events`、`/device/:id/commands`、`/device/:id/settings`），则应考虑使用独立 View 和嵌套路由：

```text
device-detail/
├─ DeviceDetailView.vue
├─ overview/
│  └─ DeviceOverviewView.vue
├─ telemetry/
│  ├─ DeviceTelemetryView.vue
│  ├─ components/
│  └─ composables/
├─ events/
│  └─ DeviceEventsView.vue
└─ settings/
   └─ DeviceSettingsView.vue
```

UI 上表现为 Tab 并不意味着架构上必须是普通组件；是否成为子页面取决于业务和导航语义。

### D-COMP-007 子组件命名继续遵循最近父级语义

命名规则见 D-NAME-005：组件模块内部的局部子组件使用最近有意义的父级语义作为前缀（`DeviceTelemetry/components/TelemetryChart.vue`），不机械复制完整祖先名称（不推荐 `DeviceTelemetryChart.vue`）。

### D-COMP-008 不引入第二套页面组织词汇

复杂页面仍然沿用现有职责目录 `components/ composables/ types/ constants/ assets/ styles/`，默认不额外引入 `sections/`、`features/`、`widgets/`、`blocks/`、`modules/` 等同义或平行目录体系。尤其 `modules/` 已定义为当前子系统中的业务/领域模块集合（D-MOD-001），不在页面内部重新赋予其他含义。

---

## 8. 组件命名

### D-NAME-001 `BaseXxx`：基础、无具体业务的底层 UI 组件

如 `BaseButton`、`BasePagination`、`BaseDialog`。**[SHOULD] 不直接依赖具体业务 API、业务 Store 或领域规则**；可以依赖基础 UI 库、浏览器能力和其他 Base 组件。

### D-NAME-002 `AppXxx`：当前 Web 应用自身的 Shell / App 级 UI

如 `AppLogo`、`AppShell`、`AppErrorBoundary`。**这是团队语义约定，不是 Vue 官方对 `App` 前缀的专属定义。** 因此如果业务中存在“App/应用”概念，UI 命名优先写完整（`ApplicationSelectCard`、`ApplicationHomeView`、`ApplicationLanguageView`），避免和 `AppXxx` 壳层语义冲突。

### D-NAME-003 `ProXxx`：增强型、可复用、无具体业务领域绑定的高阶组件

如 `ProTable`、`ProDialog`、`ProForm`。可以拥有复杂内部状态、composable 和子组件，但不应直接绑定某个 User/Product/Device 业务 API 或 Store。

### D-NAME-004 领域/功能组件直接使用完整业务语义

如 `UserSelector`、`ProductSelectCard`、`FirmwareUpgrade`、`FilterForm`、`FileUpload`、`MonacoEditor`，不需要强行套 `Base/App/Pro` 前缀。

### D-NAME-005 强耦合局部子组件使用最近有意义的父级语义前缀

不机械复制完整祖先名称，父级目录已经表达的语义无需在所有子组件名中重复：

```text
layout/components/LayoutHeader/components/
├─ HeaderAvatar.vue          # ✅ 而不是 AppLayoutHeaderAvatar.vue
└─ HeaderSearch.vue

views/device/device-detail/components/DeviceTelemetry/components/
├─ TelemetryChart.vue        # ✅ 而不是 DeviceTelemetryChart.vue
├─ TelemetryFilter.vue
└─ TelemetryTable.vue
```

`HeaderAvatar`、`HeaderSearch` 如果只被 `LayoutHeader` 使用，就保持在 `LayoutHeader/components/` 下；如果未来跨出 `layout/` 子系统被其他应用级能力复用，再提升到 `src/components/` 或其他最近公共作用域。

需要同时注意：Vue Style Guide 更偏向通过组件名表达紧耦合关系，而不是无限增加深层目录。本规范为了大型工程中的 colocation 和作用域边界，允许有限的组件内嵌套，但**持续出现 `components/components/components/...` 应视为重构信号**（D-COMP-004），重新评估是否应提升作用域、拆分模块或调整命名。

---

## 9. 布局

### D-LAYOUT-001 单布局项目使用 `layout/`

本规范按当前项目实际使用习惯，默认只存在**一套应用主布局**，因此不为“未来也许会出现第二套布局”提前建立复数集合和额外 `DefaultLayout/` 层级。

```text
layout/
├─ AppLayout.vue                         # 应用主布局 / Shell
└─ components/
   ├─ LayoutHeader/
   │  ├─ LayoutHeader.vue
   │  └─ components/
   │     ├─ HeaderAvatar.vue
   │     ├─ HeaderBreadcrumb.vue
   │     ├─ HeaderSearch.vue
   │     └─ HeaderTenantSwitcher.vue
   ├─ LayoutAside/
   │  ├─ LayoutAside.vue
   │  └─ components/
   │     └─ AsideMenu.vue
   ├─ LayoutMain/
   │  ├─ LayoutMain.vue
   │  └─ components/
   │     └─ MainMaximizeButton.vue
   └─ LayoutTabs/
      ├─ LayoutTabs.vue
      └─ components/
         └─ TabsDropdown.vue
```

- `layout/` 表示当前应用唯一的布局子系统，因此使用单数；
- `AppLayout.vue` 表示当前 Web 应用的主 Shell，与 `AppXxx` = 应用壳层的语义一致（D-NAME-002）；
- `LayoutHeader / LayoutAside / LayoutMain / LayoutTabs` 保留 `Layout` 前缀，避免出现过于泛化的 `Header.vue / Main.vue`；
- 布局内部的强耦合子组件继续 colocate 在各自组件单元内。

无需应用主壳层的独立页面，例如 `login`、`403`、`404` 等，可以作为**不以 `AppLayout` 为父级的独立路由**存在。这不视为第二套 Layout，也不会触发 `layout/ → layouts/`。默认优先通过路由父子结构表达“是否使用 AppLayout”；只有存在特殊路由编排需求时，才考虑使用 route meta 等机制辅助控制。

**[MAY] 只有未来确实出现两套及以上长期并存、结构明显不同的独立布局时，才把该子系统升级为 `layouts/` 集合结构。** 不为尚未发生的需求预先增加目录层级。

---

## 10. 环境变量

### D-ENV-001 使用独立 `env/` 目录

Vite 默认会从项目根目录寻找 `.env*`，这是官方最原生方案。本规范选择独立 `env/` 作为工程约定，并通过 `envDir: 'env'` 显式配置。原因：根目录更干净；所有环境配置集中；AI/开发者知道环境问题只查一个目录；后续增加环境不会持续污染根目录。

```ts
export default defineConfig({
  envDir: 'env',
});
```

`env/` 与根目录的 `vite/` 并不冲突：`vite/` 是 **HOW**（Vite/构建工具如何工作，存放 plugin、proxy、server、build options 等 TypeScript 配置实现）；`env/` 是 **WHAT**（应用运行在哪套部署/运行环境，存放环境配置数据）。因此二者保持根目录并列，不把 `.env*` 塞进 `vite/`。

推荐文件：`.env`、`.env.development`、`.env.test`、`.env.production`，以及对应的本地覆盖 `.env.local`、`.env.development.local`、`.env.test.local`、`.env.production.local`。

### D-ENV-002 Vite 配置文件读取环境变量必须显式 `loadEnv()`

`envDir: 'env'` 决定 Vite 从哪里加载 `.env*`，但不要假设这些文件在 `vite.config.ts` 或 `vite/*.ts` 执行前已经自动注入 `process.env`。

**[MUST] 如果 `vite.config.ts` 或 `vite/*.ts` 自身需要根据当前 mode 读取 `.env*` 中的值，应显式使用 Vite 的 `loadEnv()`。**

```ts
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, 'env');

  return {
    envDir: 'env',
    server: {
      proxy: {
        '/api': env.VITE_API_BASE_URL,
      },
    },
  };
});
```

应用源码中的 `import.meta.env` 与 Vite 配置文件自身读取环境变量是两个不同阶段，不要混用。

### D-ENV-003 环境变量类型声明属于源码

环境变量类型放在 `src/vite-env.d.ts`，不放 `env/`。项目中若同时存在 `env/env.d.ts` 和 `src/vite-env.d.ts`，应合并为一套声明来源。

### D-ENV-004 Git 策略与敏感信息

- 若公共环境文件不包含秘密，可以提交 `env/.env`、`env/.env.development`、`env/.env.test`、`env/.env.production`；本地覆盖 `env/.env.local`、`env/.env.*.local` 忽略。
- `VITE_*` 会进入客户端代码，不能存服务端 Secret、私钥、数据库密码等真正敏感信息。
- `.env.example` 不作为本规范强制文件：公共 `.env*` 已安全提交到仓库时，它们本身就是最真实的变量清单，可不再维护 example；如果公共 `.env*` 不提交、主要由 CI/CD 或部署平台注入，则推荐提供 `env/.env.example` 作为变量索引。

### D-ENV-005 `.env.us` / `.env.zh` 这类文件按语义判定

不能只根据文件名判断错误与否：

- 如果表示 UI 语言：删除，交给 `i18n`。
- 如果表示完整的中国站/美国站部署模式：可以作为 Vite mode。
- 如果系统存在“环境 × 地区”两个独立维度，应避免 `test-us / test-zh / production-us / production-zh` 组合爆炸；更适合用 `mode` 表环境，用 `VITE_REGION` 表地区。

### D-ENV-006 环境变量命名

- 浏览器端可读的变量使用 `VITE_` 前缀 + `UPPER_SNAKE_CASE`（如 `VITE_API_URL`、`VITE_ROUTER_MODE`），并在 `src/vite-env.d.ts` 声明类型（D-ENV-003）；`.env*` 中的原始值都是字符串：开关类变量在类型中写成字面量联合 `'true' | 'false'`，可枚举的取值同样写成字面量联合（如 `'hash' | 'history'`）；数值（如端口）保持 `string`，在使用处显式转换为 `number`。
- 只在构建配置中使用的变量，如果不希望进入客户端代码，可以不加 `VITE_` 前缀，由 `loadEnv(mode, envDir, '')` 读取（D-ENV-002）；端口、是否自动打开浏览器这类无敏感性的构建变量沿用 `VITE_` 前缀也可以接受。
- 变量名表达用途而不是取值（`VITE_API_URL` ✅ / `VITE_PROD_SERVER` ❌）。

---

## 11. 静态资源

### D-ASSET-001 静态资源遵循与代码相同的作用域

组件/页面私有 → 业务域共享 → 应用级共享：

- **页面私有**：`views/login/assets/hero-background.webp`。页面删除时资源可以整体清理，避免全局 `src/assets/images` 产生大量孤儿文件。
- **业务域共享**：`views/weather/assets/weather-empty-state.svg`（供 `weather-config/`、`weather-debug/` 等页面共享）。
- **应用级共享**：`src/assets/fonts/`、`icons/`、`images/`。`src/assets/` 的定义不是“所有静态资源”，而是**应用级共享、参与 Vite 构建的静态资源**。

### D-ASSET-002 局部资源目录统一叫 `assets/`

不统一叫 `images/`，因为局部资源未来可能包含 png / webp / svg / font / video / 作为静态资源使用的 json 等。简单时直接平铺在 `assets/` 下；只有真正复杂时再增加 `assets/images/`、`icons/`、`fonts/` 等分类。

### D-ASSET-003 `public/` 只放必须绕过构建的资源

`public/` 只用于必须保留原文件名/固定 URL、或不适合进入 Vite 构建依赖图的少数资源（如 `favicon.ico`、`robots.txt`）。不要把 `public/` 当第二个 `assets/`。

### D-ASSET-004 通用 UI Icon 与业务私有 Icon 分开管理

- 搜索、关闭、删除、箭头等通用 UI Icon 应统一由图标系统/SVG/iconfont 管理。
- 品牌图标、设备图片、业务插画等业务专属视觉资源，可以按最近作用域就近存放。

---

## 12. 样式

### D-STYLE-001 样式目录职责统一，不绑定单一预处理器

项目可以使用原生 CSS、Sass/SCSS、Less 或其他 CSS 预处理方案；**目录职责保持一致，具体语法与模块机制遵循所选语言本身的规则。**

**[SHOULD] 同一项目应选择一种主要样式方案并保持一致。** 不因为个人偏好在同一职责层无必要混用 SCSS、Less 和其他预处理器；第三方样式、存量模块或特殊技术约束除外。

以 SCSS 为例（Less 或原生 CSS 只需替换扩展名和语言专属文件约定）：

```text
styles/
├─ _variables.scss       # 设计变量 / design tokens
├─ _mixins.scss          # 可复用样式片段（预处理器支持时）
├─ _functions.scss       # 样式函数（预处理器支持且确有需要时）
├─ reset.scss            # 浏览器默认样式归一化
├─ base.scss             # 应用基础样式
├─ transitions.scss      # 全局过渡/动画
├─ utilities.scss        # 少量通用 utility class
├─ themes/               # 主题
│  ├─ dark.scss
│  ├─ light.scss
│  └─ index.scss
├─ vendors/              # 第三方样式覆盖或适配
│  ├─ element-plus.scss
│  └─ element-plus-dark.scss
└─ index.scss            # 应用级样式入口
```

这些职责不是 Sass 专属。**[MUST] 样式文件名属于资源/路径世界，多词统一使用 `kebab-case`。**

### D-STYLE-002 Sass / SCSS 专属规则

Sass partial 的 `_` 前缀表示：**该文件只用于被其他 Sass 模块加载，不应作为独立 Sass 编译入口。** partial 本身可以包含会产生 CSS 的规则，不能用“是否包含/输出 CSS”来判断是否加 `_`（如 `_variables.scss`、`_mixins.scss`、`_button.scss`）。入口文件则不使用 `_`（如 `index.scss`、`light.scss`、`dark.scss`）。

**[SHOULD] 新的 Sass/SCSS 模块组织优先使用 `@use` / `@forward`，不要继续用旧式 Sass `@import` 作为新代码的模块体系。**

### D-STYLE-003 Less、原生 CSS 与其他预处理器

- **Less** 不套用 Sass 的 partial `_` 前缀约定，常见结构为 `variables.less`、`mixins.less`、`reset.less`、`base.less`、`transitions.less`、`utilities.less`、`themes/`、`vendors/`、`index.less`。Less 使用自身的变量、mixin 和 `@import` 机制组织样式；不要为了“和 Sass 看起来一致”强行增加 `_variables.less`、`@use`、`@forward` 等 Sass 专属约定。
- **原生 CSS** 沿用相同职责结构并使用 `.css`，如 `variables.css`、`base.css`、`utilities.css`、`index.css`。
- **其他预处理器**同理：保持本规范的职责边界、命名规则和作用域规则，语言特有的模块语法遵循该预处理器自己的官方机制。

---

## 13. 插件、指令与基础设施

### D-INFRA-001 `plugins/` 与 `directives/` 按能力语义区分

`plugins/` 表示第三方库或应用级 Vue integration，例如 `plugins/elementPlus.ts`、`plugins/sentry.ts`；有统一 `setupPlugins()` 时才建 `plugins/index.ts`。这类文件内部可以调用 `app.use(...)`、`app.provide(...)`、全局组件注册等 Vue Application API，但**目录归属优先看“这个能力本身是什么”，而不是看它调用了哪个 API。**

自研 Vue 指令统一归 `directives/`（如 `focus.ts`、`permission.ts`；仅存在统一注册函数时保留 `index.ts`）。

**[MUST] `app.directive()` 属于 `directives/` 体系。** 如果存在统一注册，可由 `directives/index.ts` 提供 `setupDirectives(app)`；不要因为内部调用了 `app.directive()` 就把自研指令迁入 `plugins/`。自研 directive 即使需要访问 Router、Pinia 或其他应用级能力，其语义仍然是 Directive，默认继续归 `directives/`。目录归属由能力本身的职责决定，而不是由依赖获取方式或是否调用某个 Vue Application API 决定；只有当该能力本质上已经不再是 Directive，而成为独立的应用集成能力时，才重新判断其归属。

### D-INFRA-002 `lib/` 不默认创建，有明确领域先按领域放

`lib/` 不是 Vue 官方标准目录，不作为默认一级目录预建。只有出现以下类型能力、且没有更明确领域归属时才创建：

- 与 Vue 无关；
- 不是普通无状态工具或轻量 Web API 适配；
- 是相对独立的第三方 library / SDK 配置、adapter 或有状态抽象；
- 未来可能被单独复用或抽取。

例如 `lib/mapSdk.ts`、`lib/webSocketClient.ts`。但如果能力有更明确的领域归属，应优先就近：Axios client → `api/`；Router progress → `router/guards/`；Chart wrapper → `components/EChartsRenderer/` 或 chart 业务域；与 Vue 无关的业务协议、编解码、业务规则 → 领域层（D-DOMAIN-001）。

**最终原则：有明确领域先按领域放；无领域再考虑 `plugins / utils / lib`。**

### D-INFRA-003 `utils/` 只放无业务归属、无长生命周期状态的工具

`utils/` 用于**无业务领域归属、无长生命周期内部状态**的通用工具或轻量适配函数（如 `clipboard.ts`、`color.ts`、`download.ts`、`format.ts`、`fullscreen.ts`、`storage.ts`、`validate.ts`）。不要求绝对纯函数：纯函数优先，但允许对 `localStorage`、Clipboard、Fullscreen、Download 等浏览器/Web API 做无状态封装。

不要把 mitt event bus、连接实例、长期缓存实例、全局 service 等有状态 infrastructure 伪装成“工具函数”。通用模板不预建 Event Bus；如果项目真正需要应用级事件系统，可按实际作用域建立更明确的 `events/`（如 `events/bus.ts`、`events/types.ts`），业务域私有事件则继续就近放置。

---

## 14. 构建配置目录

### D-BUILD-001 默认使用 `vite/`，广义构建系统才用 `build/`

如果拆分文件全部服务 `vite.config.ts`（`build.ts`、`env.ts`、`plugins.ts`、`proxy.ts`、`server.ts`），使用 `vite/`，这个名字比 `build/` 更精确。

如果目录已经不仅是 Vite 配置，而是广义构建系统（代码生成、bundle 分析、构建元数据、多构建工具、发布构建逻辑），可以改为 `build/`。

Vite 官方并没有规定必须存在 `build/` 或 `vite/`，二者属于工程约定。新模板使用 `vite/`；现有稳定项目无需为命名强迁移。

---

## 15. 路径别名与 import 边界

### D-IMPORT-001 模块内相对路径，跨模块 `@` alias

本规范统一约定 `@ → <projectRoot>/src`。Vite/构建器与 TypeScript/IDE 的 alias 解析必须保持一致；手工搭建项目时不要只配置一侧。

**[SHOULD] 同一模块/同一组件单元内部优先使用相对路径**，让局部依赖关系清晰：

```ts
import UserTable from './components/UserTable.vue';
import { useUserList } from './composables/useUserList';
```

**[SHOULD] 跨模块、跨业务域或引用应用级公共能力时优先使用 `@` alias**：

```ts
import { getUserList } from '@/api/modules/user';
import { useTheme } from '@/composables/useTheme';
```

**[MUST] 不使用 `../../../..` 这类深层相对路径跨越模块边界。** 如果依赖已经跨出当前模块，应使用 `@` alias 或重新评估作用域/模块边界。

如果目标模块定义了明确 Public API，则外部消费者从 Public API 导入；模块内部仍优先直接引用自己的源文件，不绕自身 barrel（D-INDEX-003）。

---

## 16. 规范检查清单

提交代码前可以快速检查。标有〔自动〕的项可以用括号中的工具完整检查；〔部分自动〕表示工具只能检查格式、依赖方向等可机械判断的部分，语义判断（如是否属于固定值、是否跨页面使用）仍需人工。工具是否已启用以项目的 lint 配置和校验脚本为准；未标注的项需要人工判断。

**命名**

- [ ] 多词业务目录是否使用 `kebab-case`？组件目录与 `.vue` 文件是否使用 `PascalCase`？复杂局部组件形成独立目录后是否仍使用 `PascalCase`？（D-DIR-001）〔自动：`eslint-plugin-check-file` 的 `folder-naming-convention` / `filename-naming-convention`〕
- [ ] 普通 TS/JS 是否使用 `camelCase`？Route 页面是否统一使用 `XxxView.vue`？Composable 是否为 `useXxx.ts`？`.d.ts` 是否按来源命名？（D-FILE-001、D-FILE-005）〔部分自动：`eslint-plugin-check-file` 检查文件名格式；`.d.ts` 的来源分类需人工〕
- [ ] 是否出现不必要的单词组件名，如 `Button.vue`、`Upload.vue`？（D-FILE-001）〔自动：`vue/multi-word-component-names`〕
- [ ] 是否存在 `DeleteBtn`、`UsrInfo` 这类自造缩写？公认缩写/正式领域术语除外。（D-FILE-004）
- [ ] `UPPER_SNAKE_CASE` 是否只用于模块级固定值？缩写是否按单词处理（`userId`，而非 `userID`）？（D-CODE-001、D-CODE-002）〔部分自动：`@typescript-eslint/naming-convention` 只检查格式，是否属于固定值需人工；第三方字段需配置例外〕
- [ ] Store 是否为 `useXxxStore`、id 与文件名一致、一个文件一个 store？（D-STORE-003）〔部分自动：`eslint-plugin-pinia` 检查 `useXxxStore` 命名和单文件单 store，文件名与 id 是否一致需人工〕
- [ ] 路由 `path` 是否 `kebab-case`、`name` 是否 `camelCase` 且唯一？i18n key 是否 `camelCase` 且各 locale 一致？环境变量是否 `VITE_` + `UPPER_SNAKE_CASE`？（D-ROUTER-003、D-I18N-003、D-ENV-006）〔部分自动：i18n 校验脚本可检查 key 格式与各 locale 一致性；缩写大小写需在脚本正则中单独约束〕
- [ ] 组件单元测试是否优先与主组件 colocate？测试样本是否放在最近作用域的 `fixtures/`？（D-FILE-003）

**职责归属与作用域**

- [ ] 是否先按职责确定子系统或目录类别，再按消费者范围确定作用域？（0.6）
- [ ] 页面私有代码是否错误提升到了 `src` 全局目录？同业务域共享代码是否优先放在业务域父级？（D-SCOPE-001）
- [ ] 应用级共享能力的实际复用范围缩小时，是否有必要下沉到更近作用域？（D-SCOPE-003）
- [ ] 与 Vue 无关、跨页面使用的业务领域逻辑是否放在领域层，而不是 `utils/` 或 `lib/`？领域层是否没有导入 Vue、Store、Router 或界面代码？外部是否只从公开入口导入？（D-DOMAIN-001、D-DOMAIN-002）〔部分自动：`import/no-restricted-paths` 或 `eslint-plugin-boundaries` 检查依赖方向；代码是否该进领域层需人工〕
- [ ] API 分层时，`core/` 是否不依赖项目实例、Store、Router、UI？应用代码是否只从项目实例导入？（D-API-001）〔自动：`import/no-restricted-paths` 或 `eslint-plugin-boundaries`〕
- [ ] 是否新建了无实际内容的空 `components/types/constants/...` 目录？（D-VIEW-002）
- [ ] 页面/业务域内的简单局部组件是否被机械地套成“一组件一目录”？（D-COMP-001）
- [ ] 是否使用了含义模糊的 `helper/`、`common/`、`misc/` 等目录？优先改成真实职责名称。
- [ ] `modules/` 中是否只包含当前子系统的业务模块？（D-MOD-001）

**`index.ts` 与 import**

- [ ] `index.ts` 是否真的承担入口/Public API 职责？是否为了 re-export 客户端而无意义创建了 `api/index.ts`？（D-INDEX-001、D-API-001）
- [ ] 是否出现 `src/utils/index.ts`、`src/components/index.ts` 等大型 barrel？（D-INDEX-002）
- [ ] Router View 是否按照本规范 MUST 规则直接动态 import 具体页面？（D-ROUTER-002）
- [ ] 启用 i18n lazy loading 时，`locales/index.ts` 是否避免静态 import 全部 locale？（D-I18N-002）
- [ ] `@` alias 是否稳定指向 `src/`，且构建器与 TypeScript/IDE 配置一致？（D-IMPORT-001）〔自动：类型检查与构建会暴露两侧不一致〕
- [ ] 模块内部是否优先相对路径、跨模块是否优先 `@`，是否出现 `../../../..` 跨模块依赖？（D-IMPORT-001）〔自动：`no-restricted-imports` 的 `patterns`〕

**复杂页面**

- [ ] 极复杂页面的 `XxxView.vue` 是否主要承担页面装配和协调，而不是堆积大量具体业务实现？（D-COMP-002）
- [ ] 同一页面多个组件模块共享的子组件，是否已经提升到页面级 `components/`，而不是继续归属于某个兄弟模块内部？（D-COMP-004）
- [ ] 页面内部是否出现持续的 `components/components/components/...` 深层嵌套而没有重新评估结构？（D-COMP-004）
- [ ] 页面兄弟组件模块之间是否直接引用了对方内部的 `components/composables/types/constants/assets/styles`？（D-COMP-005）〔自动：`import/no-restricted-paths` 或 `eslint-plugin-boundaries`〕
- [ ] 复杂区域是否应根据业务目标、状态生命周期、数据加载和导航意义升级为子页面，而不是继续扩大组件？（D-COMP-006）
- [ ] 复杂页面是否额外引入了 `sections/features/widgets/blocks/modules` 等平行组织词汇？（D-COMP-008）

**环境、资源、样式与基础设施**

- [ ] 环境变量类型是否统一维护在 `src/vite-env.d.ts`？（D-ENV-003）
- [ ] `VITE_*` 是否误存了真正 Secret？`env/.env.local`、`env/.env.*.local` 是否正确忽略？（D-ENV-004）
- [ ] `vite.config.ts` / `vite/*.ts` 若读取 `.env*`，是否通过 `loadEnv()` 显式加载？（D-ENV-002）
- [ ] 静态资源是否放在最近公共作用域？`public/` 是否只存真正需要绕过构建处理的资源？（D-ASSET-001、D-ASSET-003）
- [ ] Sass partial 是否只用于“不作为独立编译入口”的 Sass 模块？Less/其他预处理器是否误套了 Sass 的 `_`、`@use/@forward` 规则？（D-STYLE-002、D-STYLE-003）
- [ ] 自研 directive 与 `app.directive()` 是否统一放在 `directives/`，而不是误放 `plugins/`？（D-INFRA-001）
- [ ] `utils/` 中是否只包含无业务、无长生命周期状态的工具/轻量 Web API 适配？是否混入 event bus、连接实例、长期缓存等有状态单例？（D-INFRA-003）
- [ ] 批量抑制文件是否只减不增？新违规是否用就近 disable 注释并写明原因，而不是写进抑制文件？（D-ROOT-002）
- [ ] 偏离 MUST 规则的地方是否就近写明了原因和适用范围？（0.4）

---

## 附录 A. 关键决策记录

只记录真正存在分歧的取舍，避免未来重复争论。结论以对应正文规则为准。

| 议题 | 被否决的方案与理由 | 结论 |
| --- | --- | --- |
| `build/` vs `vite/` | `build/` 在国内中后台模板中长期常见，但不是 Vite 官方目录；目录仅包含 Vite 配置时 `vite/` 语义更精确 | D-BUILD-001 |
| 根目录 `.env*` vs 独立 `env/` | 根目录是 Vite 默认、配置最少；独立目录能让大型项目分类更整齐。选择 `env/`，不宣称为 Vite 官方目录 | D-ENV-001 |
| 普通 TS 用 `camelCase` 还是 `kebab-case` | kebab-case 可让文件系统更统一、与 URL 垂直对齐；camelCase 与 Vue/Vite/TypeScript 代码模块实践更一致 | D-FILE-002 |
| `index.ts` 是否全部统一 | 统一 barrel 路径美观、稳定，但 Vite 开发态和依赖图存在实际成本；禁止为了“少打一层路径”建立应用级大 barrel | D-INDEX-001～003 |
| `login` 是否套 `auth/` | 领域化结构通常会写 `auth/login`，但只有单一登录页时 `auth/` 是空语义层 | D-VIEW-001 |
| `layout/` vs `layouts/DefaultLayout/` | 早期方案为兼容多种布局设计为 `layouts/DefaultLayout/`，但项目长期只使用一套主布局，这一层集合和 `DefaultLayout/` 都没有新增真实语义 | D-LAYOUT-001 |
| `types.ts` 还是 `types/index.ts` | 有模型建议以“超过 10/15 个类型”作为目录化触发条件，但这会形成缺乏语义依据的魔法数字；改为按作用域判断 | D-VIEW-003 |
| 一组件一目录与深层 colocation | Vue Style Guide 更偏向通过组件名表达紧耦合关系，本规范更重视中大型工程的作用域和就近组织；保留有限 colocation，目录持续变深视为重构信号 | D-COMP-001、D-NAME-005 |
| 样式体系是否绑定 Sass | 早期文档以 Sass/SCSS 为默认样例，但真实项目也可能使用 Less、原生 CSS 或其他预处理器 | D-STYLE-001～003 |
| 模块内相对路径 vs `@` alias | 全部使用 `@` 会削弱局部依赖关系，全部使用相对路径又容易出现跨模块的 `../../../..` | D-IMPORT-001 |
| 极复杂页面如何继续拆分 | 部分方案建议引入 `sections/features/widgets/modules` 体系，或使用固定层数、文件数量、“四项满足 N 项”等数字阈值；最终改为把最近公共作用域和组件单元规则递归到页面内部，以语义综合判断 | D-COMP-002～008 |
| 放置判定先看范围还是先看职责（V1.7） | V1.5 先问“是否只服务一个页面”，后问“是否属于子系统”，同一个只被某页面调用的业务接口会得出两种答案；改为先按职责确定类别，再按消费者范围确定作用域 | 0.6 |
| 业务领域逻辑放哪里（V1.7） | 放 `utils/` 会违背“无业务归属”的定义；放 `lib/` 会与第三方 SDK 封装混在一起；强制建立 `domain/` 体系又过重。改为按需建立以领域命名的领域层，并约束依赖方向与公开入口 | D-DOMAIN-001～002 |
| API 层单文件还是分层（V1.7） | 一律单文件时，通用核心与项目装配（令牌、提示、跳转）混在一起，核心无法独立测试；一律分层又对简单项目过重。改为简单时单文件，职责分化后分为 `core/` + 项目实例 | D-API-001 |
| MUST 能否被任务要求覆盖（V1.7） | 完全禁止覆盖会让规范与真实需求冲突时无法推进；无条件覆盖又让 MUST 失去约束力且破例无从追溯。改为任务可以覆盖，但必须就近记录原因和适用范围 | 0.4 |

## 附录 B. 形成方式

本规范是在维护者持续提出真实项目约束和偏好的基础上，通过多轮方案比较、反例讨论和交叉审阅形成。初步讨论与最终定稿的参与模型统一以文首「编制说明」为准。

这些模型并非在同一实时会话中彼此直接通信，而是由维护者把不同模型的意见带入讨论，再进行归纳、核对和裁决。**最终是否采纳某条规则，以维护者确认后的决策为准，而不是以“多数模型同意”为准。**

## 附录 C. 官方/生态参考方向

本规范的“官方机制层”主要参考以下方向；具体目录树中的很多细节属于团队工程约定，而不是官方强制：

- Vue Style Guide：组件多词命名、SFC 文件命名、基础组件和紧耦合组件命名原则。
- Vue Composables：`useXxx` 命名约定。
- Vue Router：路由组件动态导入的官方推荐实践；本规范将其进一步收紧为 MUST。
- Pinia：Store 独立文件与 `stores/` 生态习惯。
- Vite：`vite.config.ts`、环境变量加载规则、`envDir`、静态资源处理、`public/` 行为以及避免大型 barrel 的性能建议。
- Vue I18n / Intlify：`locale`、`locales`、lazy-loading 语言资源的术语与实践。
- Sass：partial、`@use`、`@forward` 模块体系。
- Less：变量、mixin、`@import` 等语言机制。
- 原生 CSS / 其他预处理器：沿用本规范的职责与命名边界，语言专属模块语法遵循各自官方机制。

## 附录 D. V1.5 章节号与规则编号对照

其他文档引用旧章节号时按此表定位。

| V1.5 章节 | V1.6 位置 |
| --- | --- |
| 0 形成方式 / 0.1 来源 / 0.2 强度 / 0.3 优先级 | 附录 B / 0.2 / 0.3 / 0.4 |
| 1.1 目标 / 1.2 总体原则 | 0.1 / 0.5 |
| 2 通用骨架（含根目录约定） | D-ROOT-001、D-ROOT-002 |
| 2.1 `src/` 详细结构 | D-ROOT-001（一级）+ 各子系统规则中的子树 |
| 2.2 `views/` 结构 | D-VIEW-001 |
| 3.1～3.3 目录命名 | D-DIR-001 |
| 4 单复数 | D-DIR-002 |
| 5.1 文件命名总规则 | D-FILE-001 |
| 5.2 camelCase 理由 | D-FILE-002 |
| 5.3 测试文件 | D-FILE-003 |
| 5.4 完整单词与缩写 | D-FILE-004 |
| 6.1 / 6.2 / 6.3 `index.ts` 与 barrel | D-INDEX-001 / D-INDEX-002 / D-INDEX-003 |
| 7 `modules/` 语义 | D-MOD-001 |
| 7.1 `api/modules/` | D-API-001 |
| 7.2 `router/modules/` | D-ROUTER-001 |
| 7.3 `stores/modules/` | D-STORE-001 |
| 7.4 / 7.5 i18n | D-I18N-001 / D-I18N-002 |
| 8.1～8.3 三级作用域 | D-SCOPE-001 |
| 8.4 提升不等于去业务化 | D-SCOPE-002 |
| 8.5 反向收缩 | D-SCOPE-003 |
| 9.1 页面目录 | D-VIEW-002 |
| 9.2 独立页面不套业务域 | D-VIEW-001 |
| 9.3 一组件一目录 | D-COMP-001 |
| 9.4 `types/`、`constants/` 创建条件 | D-VIEW-003 |
| 9.5 / 9.5.1 复杂页面、View 编排 | D-COMP-001 后的说明 / D-COMP-002 |
| 9.5.2 / 9.5.3 组件模块、页面根级共享 | D-COMP-003 |
| 9.5.4 递归刹车 | D-COMP-004 |
| 9.5.5 禁止横向穿透 | D-COMP-005 |
| 9.5.6 组件模块与子页面 | D-COMP-006 |
| 9.5.7 子组件命名 | D-COMP-007 → D-NAME-005 |
| 9.5.8 不引入第二套词汇 | D-COMP-008 |
| 9.5.9 递归遵循最近公共作用域 | D-SCOPE-001 |
| 10.1～10.4 组件命名 | D-NAME-001～004 |
| 10.5 强耦合局部子组件 | D-NAME-005 |
| 11 `layout/` | D-LAYOUT-001 |
| 12.1 / 12.2 `env/` 与推荐文件 | D-ENV-001 |
| 12.3 / 12.4 / 12.5 / 12.6 | D-ENV-002 / D-ENV-003 / D-ENV-004 / D-ENV-005 |
| 13.1～13.4 资源作用域 | D-ASSET-001 |
| 13.5 局部目录叫 `assets/` | D-ASSET-002 |
| 13.6 `public/` | D-ASSET-003 |
| 13.7 Icon | D-ASSET-004 |
| 14 / 14.1 样式职责 | D-STYLE-001 |
| 14.2 Sass | D-STYLE-002 |
| 14.3 / 14.4 Less、原生 CSS | D-STYLE-003 |
| 15.1 `plugins/` 与 `directives/` | D-INFRA-001 |
| 15.2 `lib/`（含 `utils/`、`events/`） | D-INFRA-002、D-INFRA-003 |
| 16 `vite/` 与 `build/` | D-BUILD-001 |
| 17.0 路径别名 | D-IMPORT-001 |
| 17.1 / 17.2 / 17.3 | D-ROUTER-002 / D-STORE-002 / D-API-002 |
| 18 裁定记录 | 附录 A（只保留有分歧的议题，其余结论已在正文） |
| 19 放置判定流程 | 0.6 |
| 20 检查清单 | 16 |
| 21 口诀 | 0.5 核心原则、0.7 核心决策速查 |
| 22 参考方向 | 附录 C |

## 附录 E. 修订记录

| 版本 | 说明 |
| --- | --- |
| V1.5 | 多模型交叉评审定稿。 |
| V1.6 | 结构精简：规则编号化（`D-*`）；目录树每棵只保留一处；合并重复说明；裁定记录只保留有分歧的议题；口诀并入核心原则与决策速查；形成过程与参考方向移入附录。规则语义与 V1.5 一致。 |
| V1.7 | 判定流程改为先职责后作用域（0.6）；偏离 MUST 须就近记录原因（0.4）；新增领域层（D-DOMAIN-001～002）、API 分层（D-API-001）、`.d.ts` 命名（D-FILE-005）、常量与缩写大小写（D-CODE-001～002）、Store / 路由 / i18n / 环境变量命名（D-STORE-003、D-ROUTER-003、D-I18N-003、D-ENV-006）与测试样本目录（D-FILE-003）；批量抑制文件禁止吸收新违规；pnpm 设置按锁定版本说明并注明 `allowBuilds` 最低版本；检查清单标注可自动检查的项。 |
| V1.7.1 | D-FILE-005 区分手写维护的工具约定声明（`vite-env.d.ts`）与自动生成声明；D-CODE-001 允许由固定数据确定性生成的查询表使用大写常量名；D-ENV-006 数值类变量保持 `string`；D-STORE-002 允许 `stores/index.ts` 承担跨 store 初始化编排；检查清单区分〔自动〕与〔部分自动〕。 |
| V1.8.0 | 迁入 vue-devkit 作为唯一维护来源并通用化：标题与适用范围去掉具体业务类型；示例项目名与业务域改为通用示例；“本项目约定”统一为“本规范约定”，形成方式中的“用户”改为“维护者”。规则编号与语义不变。 |
