# Vue 单文件组件（`.vue`）代码规范

> 版本：V2.1.2（Vue 3 通用版，修订日期：2026-10-14）  
> 修订：补充现代 API 与语法的选用原则；保留 85 条规则编号、级别及版本适用边界。  
> 适用范围：Vue 3 SFC；JavaScript / TypeScript、Composition API / Options API 与样式方案按项目实际选择  
> 默认示例：现代 Composition API + TypeScript；样式示例采用 scoped CSS / SCSS，不要求项目新增预处理器  
> 上游 Vue 官方文档核验日期：2026-09-24（沿用原规范记录，不代表本次新增内容在该日期核验）  
> 规范边界：仅约束 `.vue` 单文件组件本身，不包含项目级格式化、静态检查、CI、依赖版本与工具链配置  

> 编制说明：由 GLM 5.3、Kimi K3、DeepSeek、GPT 6 Sol 初步讨论，最终由 Opus 5.5 和 GPT 6.1 Sol 共同修正、优化并定稿。

## 0. 总则

### 0.1 目标

本规范用于统一 Vue 3 项目中 `.vue` 单文件组件（Single-File Component，SFC）的代码组织、组件契约、响应式状态、模板、样式、类型、安全、可访问性和组件质量要求。

目标按优先级排序：

1. **正确性优先**：优先避免响应式失效、状态污染、隐式副作用、事件/属性透传错误等真实 Bug。
2. **遵循官方优先**：Vue 官方 API、Guide、Style Guide 有明确结论时，优先采用官方结论。
3. **可维护性优先于形式统一**：不为了“格式漂亮”牺牲组件职责、可读性或类型安全。
4. **组件边界优先**：规范只约束当前 `.vue` 能直接表达或判断的组件行为，不替项目级工具链和目录规范做决定。
5. **避免过度规范**：官方没有规定、工程收益很低、只属于个人审美的内容，不轻易升级为强制规则。
6. **一条规则只定义一次**：跨章节出现时引用规则编号，避免重复定义导致规范漂移。

### 0.2 适用范围

本规范适用于 Vue 3 的 `.vue` 单文件组件，不以 Vue 3.5 作为整个规范的最低版本。

- **组件范式**：新组件默认推荐 Composition API；Vue 3.2+ 的新 Composition API 组件使用 `<script setup>`，Vue 3.0 / 3.1 使用普通 `<script>` 中的 `setup()`。既有或明确采用 Options API 的项目保持该范式，不为形式统一强制迁移。
- **脚本语言**：JavaScript 与 TypeScript 均可。类型声明、类型导入、泛型、TS 编译宏写法只适用于 TypeScript；JavaScript 仍需清晰的运行时契约，必要时使用 JSDoc。
- **样式**：按项目既有 CSS、SCSS、Less 或其他方案选择，不为遵守本规范安装预处理器。普通组件默认使用 scoped 或项目明确采用的 CSS Modules；全局样式例外见 R-STYLE-001。
- **工具链**：使用能处理 Vue SFC 的构建环境，不限定为 Vite。
- **适用判断**：通用质量规则适用于全部 Vue 3 SFC；`<script setup>`、TypeScript、SCSS 专属规则只约束对应代码。未使用该范式或能力时，该条专属写法不适用。

本规范不覆盖 Vue 2，也不约束不使用 SFC 的 in-DOM template。Options API 组件仍遵守组件契约、响应式正确性、模板、安全、样式隔离与异步清理规则；第 3 章的局部 composable 和编译宏布局不用于机械重排 `data / computed / methods`。

本规范只约束 `.vue` SFC 本身：组件契约、`<script setup>` 组织、响应式逻辑、模板、样式，以及直接写在 `.vue` 中的局部 composable。外部 composable、类型文件可以被 `.vue` 导入，但其目录布局、共享层级和项目组织方式不由本规范规定。

本规范也**不按 API 清单穷举 Vue 的全部能力**。测试、i18n，以及 `Teleport` / `Transition` / `KeepAlive` / `defineAsyncComponent` 等专项能力，若项目大量使用，应由对应专项规范补充；没有形成跨项目稳定工程约束的内容直接遵循 Vue 官方文档。这样避免为了“覆盖率”让 SFC 主规范无限膨胀。

> **排版说明：** 文档中的换行与缩进主要用于表达结构，具体排版以项目既有格式化约定为准；本规范不规定项目级格式化配置。

### 0.3 规则来源

规范依据按“问题所属领域”选择权威来源，而不是简单地用一条固定优先级链覆盖所有问题。

| 领域 | 首选依据 |
| --- | --- |
| Vue API 行为 | Vue API Reference / Vue Guide |
| Vue 编码风格 | Vue Official Style Guide |
| SFC 语法 | Vue SFC Spec / `<script setup>` 文档 |
| TypeScript | TypeScript 官方能力 + Vue TypeScript Guide |
| HTML 语义 | HTML 标准 / MDN / Vue Template 约束 |
| Accessibility | W3C / WCAG / Vue Accessibility Guide |
| 安全 | Vue Security Guide / Web 安全最佳实践 |
| 官方未覆盖部分 | 成熟工程实践 + 项目统一约定 |

### 0.4 规则级别

项目执行级别只保留三档：

- **MUST / MUST NOT**：必须 / 禁止。违反通常会带来真实错误、明显维护成本或破坏项目一致性。
- **SHOULD / SHOULD NOT**：推荐 / 不推荐。允许有充分理由的例外。
- **MAY**：可选。按具体场景决定。

Vue Style Guide 的官方等级单独记录：

- A：Essential
- B：Strongly Recommended
- C：Recommended
- D：Use with Caution
- `—`：该规则不来自 Vue Style Guide，因此没有 A/B/C/D 等级

### 0.5 核心决策速查

以下约定是本规范经过多轮官方文档核验和工程权衡后确定的默认方案：

| 项目 | 最终约定 |
| --- | --- |
| SFC 组件文件名 | `PascalCase.vue` |
| SFC Template 自定义组件 | `<PascalCase />` |
| Props / Emits / Model 在 TS 中 | `camelCase` |
| Props / Events / 命名 v-model 在 Template 中 | `kebab-case` |
| 组件内部事件处理函数 | `handleXxx` |
| 默认组件范式 | Composition API；Vue 3.2+ 新组件使用 `<script setup>`，旧版本用普通 `setup()`；语言按项目选择 |
| 代码组织 | 优先按 logical concern（逻辑关注点）内聚 |
| `.vue` 内局部 Composable | `useXxx` + `function` declaration |
| `useXxx` 抽取条件 | 仅在形成明确逻辑关注点、存在内聚价值时使用；简单局部逻辑保持内联 |
| 普通组件函数 / Handler | 默认 `const xxx = () => {}` |
| Composable 是否外置 | 以职责边界和阅读成本决定；具体目录不在本规范范围内 |
| Props / Emits / Slots 等类型 | 可内联，也可从外部类型文件导入；不规定外部目录布局 |
| Props 默认值 | Vue 3.5+ 可用响应式解构；较早版本用 `props.xxx` + `withDefaults` 或 runtime defaults |
| Template Ref | Vue 3.5+ 新 script setup 使用 `useTemplateRef()`；旧版本及既有范式按 R-TEMPLATE-006 使用等价方案 |
| 样式 | 默认隔离样式；CSS / SCSS / Less 与 CSS Modules 按项目策略选择 |

> 这些约定的目标不是追求形式统一，而是让组件边界、依赖方向和阅读入口尽可能清晰。

### 0.6 规则条目模板

正式规则尽量使用下面的表达方式：

```md
### R-XXX-001 规则名称

- 来源：Vue Guide / Vue Style Guide / 项目约定 ｜ Style Guide：A / B / C / D / — ｜ 项目级别：MUST / SHOULD / MAY
- 自动检查：可检查该规则的 lint 规则名（没有则省略本行）

规则：一句话说明必须做什么或禁止做什么。

✅ 推荐
...

❌ 不推荐
...

原因：...

例外：...
```

简单规则不强制写满所有字段，避免文档臃肿。

“自动检查”列出的是 ESLint（eslint-plugin-vue、typescript-eslint 等）与 Stylelint 中能检查该规则的规则名，只说明“可以自动化”，不规定项目必须启用哪些工具。标注“（部分）”的只能检查可机械判断的部分，其余（语义、安全、可访问性是否恰当等）仍需人工判断；未列出“自动检查”的规则需要人工判断。

### 0.7 版本与能力适用表

**现代 API 与语法（SHOULD）**：在项目版本、组件范式及工具链支持的前提下，新代码优先采用稳定、官方推荐且有实际收益的 Vue API 与 SFC 语法。已有 MUST 要求仍须执行；既有代码按修改范围和收益迁移，不为追新擅自升级依赖或引入实验性能力。

先确认项目实际版本、脚本语言与组件范式，再选择写法。**能力不可用时采用官方等价方案仍符合规范，不属于违规或需要豁免的例外，不要求升级依赖。** 同一组件不重复维护两套实现。

能力可用且适用于所选范式时，新写代码按对应规则的级别执行；MUST 不能仅因存在旧写法而降为推荐。等价写法用于能力不可用、维护既有范式，或明确的项目约定及技术限制；后两类不能由智能体临时自行选择来规避要求，必要的偏离应就近说明原因和范围。自动检查只覆盖可静态判断的部分，是否为新组件、既有范式或合理例外仍需人工审查。

| 能力 | 稳定支持版本 | 较早版本或其他范式的写法 |
| --- | --- | --- |
| `<script setup>`、样式 `v-bind()` | Vue 3.2+ | 普通 `setup()`；动态 class / `:style` / 显式 CSS 变量 |
| `defineOptions()` | Vue 3.3+ | 普通 `<script>` 的组件选项；Options API 直接声明选项 |
| `defineSlots()`、具名元组 emits、SFC `generic`、Props 宏导入类型 | Vue 3.3+（对应 TS 能力） | `useSlots()` / setup slots；调用签名 emits；局部接口或 runtime props；具体组件契约 |
| `toValue()`、`MaybeRefOrGetter` | Vue 3.3+ | 接受显式 getter，或按参数契约使用 `unref()` / `isRef()` |
| `defineModel()` | Vue 3.4+ | `modelValue` prop + `update:modelValue` emit；命名 model 同理 |
| Props 解构默认具有响应性 | Vue 3.5+ | 保持 `props.xxx` 或使用 `toRefs(props)`；类型默认值使用 `withDefaults` |
| `useTemplateRef()` | Vue 3.5+ | 与模板 ref 同名的 `ref()`；动态列表可用函数 ref 按 identity 管理 |
| `onWatcherCleanup()`、数字深度 watch | Vue 3.5+ | watcher 回调的 `onCleanup`；监听具体 getter / 字段 |
| `useId()` | Vue 3.5+ | 显式 id prop 或适合部署模式的稳定 ID 方案；SSR 需保证服务端与客户端一致 |

除单独注明兼容版本的示例外，完整示例主要使用 Vue 3.5+ 的现代写法；它们不把 Vue 3.5 设为规范门槛。复制到较早版本时按本表选择等价方案。示例包含新 API 时遵循表中的最低版本。实验功能不作为旧版本默认依赖；框架、编译器与语言工具的 patch 边界仍应按项目实际版本核对。JavaScript 不照抄 TS 类型语法，Options API 不照抄 `<script setup>` 宏；规则关注的契约和行为保持一致。

# 1. SFC 整体结构

## R-SFC-001 按项目版本与语言选择 SFC 脚本形式

- 来源：Vue `<script setup>` 官方文档 ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查（部分）：`vue/component-api-style`、`vue/prefer-define-options`、`vue/block-lang`；语言与组件范式按项目策略配置，新旧组件的适用范围需人工判断。

**适用条件**：全部 Vue 3 SFC；具体语法按 0.7 的版本与语言条件选择。

Vue 3.2+ 的新 Composition API 组件必须使用 `<script setup>`；TypeScript 项目加 `lang="ts"`，JavaScript 项目省略。下面是现代 TS + SCSS 示例，语言和样式不是强制前提。**组件只携带它实际需要的复杂度**：

```vue
<script setup lang="ts">
interface Props {
  title: string
}

const props = defineProps<Props>()
</script>

<template>
  <div class="example-component">
    {{ props.title }}
  </div>
</template>

<style scoped lang="scss">
.example-component {
  // styles
}
</style>
```

Vue 3.0 / 3.1 的组合式逻辑放在普通 `<script>` 的 `setup()` 中。仅展示 Props 时直接使用组件选项，最小组件例如：

```vue
<script>
export default {
  props: {
    title: { type: String, required: true },
  },
}
</script>

<template>
  <div class="example-component">{{ title }}</div>
</template>

<style scoped>
.example-component {
  display: block;
}
</style>
```

既有或明确选择 Options API 的组件同样合法；组件职责与公共契约仍遵守本规范。不得仅为采用新 API 擅自迁移组件范式、升级 Vue 或新增 TypeScript / Sass。

### 例外

允许普通 `<script>` 与 `<script setup>` 共存，但仅限以下场景：

- 模块级、仅执行一次的逻辑；
- named export；
- 某些确实无法由 `<script setup>` / `defineOptions()` 表达的框架或插件要求。

Vue 3.3+ 能用 `defineOptions()` 表达的 `name`、`inheritAttrs` 等配置，不额外增加普通 `<script>`。Vue 3.2 可通过普通 `<script>` 声明这些选项；普通 `setup()` / Options API 直接使用组件选项，均为合法方案。

当确实需要显式稳定组件名时，Vue 3.3+ 的 `<script setup>` 使用下列写法；较早版本在普通 `<script>` 的组件选项中声明 `name`：

```ts
defineOptions({
  name: 'UserDetailPage',
})
```

SFC 在大多数场景可由文件名推导组件名，不要无意义重复声明 `name`。

## R-SFC-002 顶层 Block 顺序固定为 script → template → style

- 来源：Vue Style Guide ｜ Style Guide：C ｜ 项目级别：**MUST**
- 自动检查：`vue/block-order`

```vue
<script setup lang="ts">
// ...
</script>

<template>
  <!-- ... -->
</template>

<style scoped lang="scss">
/* ... */
</style>
```

Vue 官方允许两种一致性顺序；本规范默认采用前者，项目若明确采用另一种，应保持项目内一致。

## R-SFC-003 一个组件一个 `.vue` 文件

- 来源：Vue Style Guide ｜ Style Guide：B ｜ 项目级别：**MUST**

组件应独立成文件。不要在一个 `.vue` 文件里人为承载多个彼此独立的组件职责。

对于极小型、只服务当前组件且无需独立模板的渲染逻辑，也不建议为了“组件化”强行拆分。

## R-SFC-004 不以文件行数作为硬性拆分标准

- 来源：项目工程约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

文件 300 行、500 行只能作为认知复杂度信号，**不是强制阈值**。拆分信号与拆分方向统一在 `R-QUALITY-005` 定义；`.vue` 内部按逻辑关注点组织见 `R-SCRIPT-005`。

# 2. 命名规范

## R-NAME-001 SFC 文件名使用 PascalCase

- 来源：Vue Style Guide ｜ Style Guide：B ｜ 项目级别：**MUST**

```text
✅ UserProfile.vue
✅ OrderDetailPanel.vue
❌ userProfile.vue
❌ user-profile.vue   // Vue 官方允许；采用本规范默认命名时统一 PascalCase
❌ profile.vue
```

PascalCase 与 JS/TS 导入名及 SFC 模板中的组件名保持一致，也更利于 IDE 自动补全。

### `index.vue` 入口文件例外

当既有项目或框架明确把 `index.vue` 作为模块 / 路由入口文件时，该入口 SFC **MAY** 使用 `index.vue`。

该例外只适用于明确的入口文件；普通页面和可复用组件仍 MUST 使用 PascalCase 文件名。

需要注意：SFC 会从文件名推导组件名，因此 `index.vue` 默认会得到 `Index` 这一单词名。若组件名会影响 DevTools、递归引用、`KeepAlive include/exclude` 或多单词组件名要求（`R-NAME-002`），应优先：

```ts
defineOptions({
  name: 'UserDetailPage',
})
```

或者直接使用 `UserDetailPage.vue` 等具名文件。不要为了保留 `index.vue` 而牺牲组件名的可读性和可识别性。

## R-NAME-002 组件名使用多单词

- 来源：Vue Style Guide ｜ Style Guide：A ｜ 项目级别：**MUST**
- 自动检查：`vue/multi-word-component-names`

```text
✅ UserCard.vue
✅ SearchInput.vue
❌ User.vue
❌ Item.vue
```

根组件 `App.vue`、Vue 内置组件等官方例外除外。

## R-NAME-003 基础组件统一使用 `Base` 前缀

- 来源：Vue Style Guide + 项目约定 ｜ Style Guide：B ｜ 项目级别：**SHOULD**

```text
BaseButton.vue
BaseInput.vue
BaseDialog.vue
BaseIcon.vue
```

基础组件原则上不依赖具体业务状态，不直接耦合 Pinia 业务 Store。

## R-NAME-004 强耦合子组件携带父组件语义

- 来源：Vue Style Guide ｜ Style Guide：B ｜ 项目级别：**SHOULD**

```text
TodoList.vue
TodoListItem.vue
TodoListItemButton.vue
```

优于：

```text
TodoList.vue
Item.vue
Button.vue
```

子组件已放在父组件的组件模块目录中（如 `TodoList/components/`）时，目录已经表达了父级语义，可以使用最近有意义的父级语义作为前缀（如 `ListItem.vue`），不机械复制完整祖先名称；具体目录组织由项目结构规范决定。

## R-NAME-005 SFC 模板中的组件使用 PascalCase

- 来源：Vue Style Guide / Vue Guide ｜ Style Guide：B ｜ 项目级别：**MUST**
- 自动检查：`vue/component-name-in-template-casing`

```vue
<UserProfile />
<BaseButton />
```

不要写：

```vue
<user-profile />
<base-button />
```

> 本规则只针对 SFC / string template；in-DOM template 受 HTML 解析限制，需要 kebab-case，但不属于本规范目标场景。

## R-NAME-006 Props 声明使用 camelCase，模板传参使用 kebab-case

- 来源：Vue Guide / Vue Style Guide ｜ Style Guide：B ｜ 项目级别：**MUST**
- 自动检查：`vue/prop-name-casing`、`vue/attribute-hyphenation`

```ts
interface Props {
  userName: string
  isDisabled?: boolean
}
```

```vue
<UserCard
  :user-name="userName"
  :is-disabled="disabled"
/>
```

不要在同一项目中混用：

```vue
<UserCard :userName="userName" />
<UserCard :user-name="userName" />
```

## R-NAME-007 事件定义使用 camelCase，模板监听使用 kebab-case

- 来源：Vue Guide ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：`vue/custom-event-name-casing`、`vue/v-on-event-hyphenation`

```ts
const emit = defineEmits<{
  submitSuccess: [id: string]
}>()

emit('submitSuccess', id)
```

```vue
<MyForm @submit-success="handleSubmitSuccess" />
```

Vue 3 会处理自定义事件名的大小写转换。本规范默认采用：

```text
JS / TS 声明与 emit()：camelCase
SFC Template 监听：kebab-case
```

## R-NAME-008 自定义事件 SHOULD NOT 与原生 DOM 事件无意同名

- 来源：Vue Component Events Guide / Fallthrough Attributes Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD NOT**
- 自动检查：`vue/no-shadow-native-events`

普通业务组件避免定义：

```ts
const emit = defineEmits<{
  click: []
  input: [value: string]
  change: [value: string]
}>()
```

原因：当组件把某个事件声明在 `emits` 中后，对应监听器会被该组件“消费”，不再作为 fallthrough listener 自动传递给根 DOM。以 `click` 为例，父组件的 `@click` 将只监听组件显式 `emit('click')` 的事件，而不再自动监听根元素的原生 click。

应优先使用具有业务语义的事件名：

```ts
submitSuccess
selectionChange
itemRemove
valueConfirm
```

### 允许的例外

基础封装组件可以有意保持 DOM 语义：

```vue
<BaseButton @click="handleClick" />
<BaseInput @input="handleInput" />
```

此时必须明确这是组件公共 API 的设计，而不是无意撞名。

## R-NAME-009 事件处理函数统一使用 `handleXxx`

- 来源：项目约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

```ts
const handleSubmit = () => {}
const handleInput = () => {}
const handleDialogClose = () => {}
```

`onXxx` 更适合作为“外部回调 / 参数 / 注册项”的命名；组件内部事件处理器优先 `handleXxx`。

## R-NAME-010 布尔变量和布尔 Props 使用可读前缀

- 来源：项目约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

推荐：

```ts
isLoading
isVisible
hasPermission
canSubmit
shouldRefresh
```

避免语义模糊：

```ts
loadingFlag
visibleStatus
checkPermission
```

## 2.1 命名速查表

| 对象 | JS / TS 声明 | SFC Template 使用 |
| --- | --- | --- |
| 组件文件 | `UserCard.vue` | — |
| 组件标识符 | `UserCard` | `<UserCard />` |
| Prop | `userId` | `:user-id="userId"` |
| 自定义事件 | `submitSuccess` | `@submit-success="handleSubmitSuccess"` |
| 命名 `v-model` | `defineModel('firstName')` | `v-model:first-name="firstName"` |
| 内部事件处理函数 | `handleSubmitSuccess` | `@submit-success="handleSubmitSuccess"` |

> 原则：**JavaScript / TypeScript 遵循 camelCase / PascalCase；HTML attribute / event listener 位置遵循 kebab-case。**

# 3. `<script setup>` 内部组织与 Composable 设计

## R-SCRIPT-001 固定头部与尾部，组件主体不按 API 类型机械切碎

- 来源：Vue Composition API FAQ / Vue Composables Guide / 项目约定 ｜ Style Guide：— ｜ 项目级别：**MUST**

**适用条件**：`<script setup>` 的头尾与宏布局仅用于该范式；普通 `setup()` 按逻辑关注点组织函数体，Options API 保持其选项结构。

固定骨架：

```text
1. imports
2. type / interface 声明
3. compiler macros
4. 组件运行时逻辑（按逻辑关注点组织）
5. defineExpose
```

必须满足：

- imports / type declarations 在普通运行时代码之前；
- compiler macros 在普通运行时代码之前；
- `defineExpose()` 若存在，放在组件逻辑末尾；
- 运行时主体**不强制**采用“所有 state 放一起、所有 computed 放一起、所有 watch 放一起”的全局排序。

Composition API 的核心价值之一，是让**同一逻辑关注点的状态、派生状态、行为和副作用靠近彼此**，而不是重新复制 Options API 的 `data / computed / methods / watch` 分区。

## R-SCRIPT-002 Import 顺序保持稳定

- 来源：项目约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD**
- 自动检查：`perfectionist/sort-imports` 等 import 排序规则；纯类型导入可由 `@typescript-eslint/consistent-type-imports` 或 TypeScript `verbatimModuleSyntax` 检查

**适用条件**：TS 专用类型导入仅用于 TypeScript；JavaScript 沿用相同依赖分组，不引入 `import type`。

推荐：

```ts
// 1. Vue
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'

// 2. Vue 生态
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'

// 3. 第三方依赖
import { debounce } from 'lodash-es'

// 4. 项目绝对路径 / alias
import { getUserDetail } from '@/api/modules/user'

// 5. 相对路径资源 / 子组件 / 当前 feature composables
import UserAvatar from './UserAvatar.vue'
import { useUserForm } from './composables/useUserForm'

// 6. 纯类型
import type { UserDetail } from '@/types/user'
```

纯类型必须优先使用：

```ts
import type { User } from '@/types/user'
```

## R-SCRIPT-003 Compiler Macros 必须位于运行时代码之前

- 来源：Vue `<script setup>` 编译宏语义 / 项目约定 ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：`vue/define-macros-order`

**适用条件**：仅用于 `<script setup>` 中实际可用的宏；不要求旧版本声明不存在的宏。普通 `setup()` / Options API 无编译宏布局要求。

项目统一宏顺序：

```ts
defineOptions()
defineModel()
defineProps()
defineEmits()
defineSlots()
```

`defineExpose()` 固定放在组件逻辑末尾。

> **注意：宏之间的具体顺序属于本规范的项目约定，不是 Vue 语法本身的唯一合法顺序。**

### 推荐

```ts
interface Props {
  title: string
}

defineOptions({ inheritAttrs: false })

const model = defineModel<string>()
const props = defineProps<Props>()
const emit = defineEmits<{
  valueConfirm: [value: string]
}>()

defineSlots<{
  default(props: { value: string }): unknown
}>()

const loading = ref(false)
```

### 禁止

```ts
const loading = ref(false)

const props = defineProps<Props>()
```

## R-SCRIPT-004 Pinia Store 的 state / getter 解构使用 `storeToRefs()`

- 来源：Pinia 官方文档 ｜ Style Guide：— ｜ 项目级别：**MUST**（项目使用 Pinia 时）

Pinia store 本身是 reactive 对象，直接解构 state / getter 会丢失响应性：

```ts
const userStore = useUserStore()

// ❌
const { user, isAdmin } = userStore
```

需要解构 state / getter 时：

```ts
const userStore = useUserStore()
const { user, isAdmin } = storeToRefs(userStore)
```

Action 可以直接解构，因为 Pinia action 已绑定 store：

```ts
const { loadUser, logout } = userStore
```

如果只使用少量字段，也可以直接保持 `userStore.user` / `userStore.isAdmin`，不要求为了形式统一强制 `storeToRefs()`。

## R-SCRIPT-005 按“逻辑关注点”决定组织方式，不按文件行数判断

- 来源：Vue Composition API FAQ / Vue Composables Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

### 单一逻辑关注点

当组件本质上只有一个逻辑关注点时，可以自然按：

```text
state → computed → handlers → effects → lifecycle
```

组织，无需为了“使用 composable”额外拆文件。

### 多个独立逻辑关注点

当一个组件中已经出现两个或更多**能够独立命名、独立理解的逻辑关注点**，例如：

```text
搜索
分页
编辑表单
权限
选择状态
上传
```

SHOULD 优先：

1. 让同一关注点的 state / computed / watch / action 靠近；
2. 当关注点具有明确边界时，可在当前 `.vue` 内形成 local composable，或按阅读成本决定是否外置；
3. `.vue` 保留组件契约、UI 组合和少量跨关注点 glue logic。

### 不推荐：按 API 类型全局切碎

```ts
// state
const keyword = ref('')
const page = ref(1)
const editingUser = ref<User | null>(null)

// computed
const filteredList = computed(/* 搜索 */)
const hasNextPage = computed(/* 分页 */)
const canSubmit = computed(/* 编辑 */)

// methods
const search = () => {}
const nextPage = () => {}
const submitUser = () => {}

// watch
watch(keyword, /* 搜索 */)
watch(page, /* 分页 */)
watch(editingUser, /* 编辑 */)
```

这会让三个业务关注点再次被拆散，削弱 Composition API 的优势。

## R-SCRIPT-006 只有形成明确逻辑关注点时才使用 `useXxx`

- 来源：Vue Composables Guide / Vue Glossary / 项目工程规范 ｜ Style Guide：— ｜ 项目级别：**SHOULD / SHOULD NOT**

`useXxx` 应代表一个**可以独立命名、独立理解、内部高内聚**的有状态逻辑关注点，而不是为了统一形式给普通局部代码再套一层函数。

适合抽取：

```text
useUserSearch       → keyword / debounce / request / loading / error
usePagination       → page / pageSize / total / changePage
useUserForm         → form / validation / submit / reset
useUserPermissions  → permission state / derived capabilities
useFileUpload       → file state / progress / upload / cancel
useDragSelection    → drag state / pointer handlers / selection
```

如果逻辑本身很小、天然只属于当前组件、没有独立输入输出或生命周期边界，**SHOULD NOT** 为了“看起来更 Composition API”而强行包装成 `useXxx`：

```ts
const visible = ref(false)

const open = () => {
  visible.value = true
}

const close = () => {
  visible.value = false
}
```

不推荐为了形式改成：

```ts
const { visible, open, close } = useVisible()

function useVisible() {
  const visible = ref(false)

  const open = () => {
    visible.value = true
  }

  const close = () => {
    visible.value = false
  }

  return { visible, open, close }
}
```

这种抽取没有形成新的职责边界，只增加了一层命名和跳转成本。**Composable 的数量不是质量指标；没有内聚必要时，直接保留局部代码往往更清晰。**

好的 composable 名称应表达具体能力（如上面“适合抽取”中的名称），谨慎或避免：

```text
useCommon
useUtils
useAllLogic
usePageLogic
useUserPage
```

`useXxx` 不是“把代码移到另一个文件”的命名技巧。如果一个 `useUserPage()` 同时管理搜索、分页、编辑、权限、上传和弹窗，它只是把“上帝组件”搬成了“上帝 composable”。

判断是否应抽取时，优先问：

> 这组代码是否已经形成一个可以独立命名、独立理解、拥有清晰输入输出和生命周期的逻辑关注点，抽取后能降低组件认知负担并强化职责边界？

而不是：

> 这段代码能不能塞进一个 `useXxx()`？

## R-SCRIPT-007 `.vue` 内 local Composable 的输入依赖 SHOULD 显式

- 来源：Vue Composables Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

**适用条件**：`MaybeRefOrGetter` / `toValue()` 需 Vue 3.3+；旧版本可直接接受 getter（TS 项目写成 `source: () => T`），并在 watch source / effect 中读取。

当前 `.vue` 内定义的 local composable 如果依赖 Props、Ref、Getter 或其他外部状态，优先通过参数表达依赖，而不是在函数内部隐式读取大量外层变量：

```ts
import {
  toValue,
  watchEffect,
  type MaybeRefOrGetter,
} from 'vue'

const { detail } = useUserDetail(() => userId)

function useUserDetail(source: MaybeRefOrGetter<string>) {
  const detailState = ref<User | null>(null)

  watchEffect(() => {
    const id = toValue(source)
    // 使用 id...
  })

  return {
    detail: detailState,
  }
}
```

当 local composable 接受普通值 / ref / getter 时，可以使用 `MaybeRefOrGetter<T>` + `toValue()` 统一处理。

需要跟随 getter / ref 的变化重新执行时，`toValue()` **必须**在 `watch()` 的 source 或 `watchEffect()` 内部调用，依赖才会被收集；在 composable 顶层直接调用 `toValue()` 只会读到调用那一刻的值，之后的变化不会触发更新。

如果某个依赖天然就是当前组件中该关注点的一部分，直接闭包读取并非错误；关键是避免让 `useXxx` 暗中依赖大量与其职责无关的状态，导致边界难以理解。

外部导入 composable 的内部设计不属于本规范范围；当前 `.vue` 只需要按其公开 API 正确调用。

## R-SCRIPT-008 local Composable 返回多个响应式绑定时，优先返回普通对象 + refs / functions

- 来源：Vue Composables Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

推荐：

```ts
function useUserSearch() {
  const keyword = ref('')
  const results = ref<User[]>([])
  const loading = ref(false)

  const search = async () => {
    // ...
  }

  return {
    keyword,
    results,
    loading,
    search,
  }
}
```

调用方可以安全解构：

```ts
const { keyword, results, loading, search } = useUserSearch()
```

不推荐在“预期调用方会解构”的 API 中直接返回 `reactive()` 对象：

```ts
// ❌ 解构后普通属性会失去 reactive 对象属性访问带来的响应性连接
return reactive({
  keyword,
  results,
})
```

### 例外

- composable 只有一个逻辑返回值时，直接返回 `ref` / `computed` 完全合理；
- 若 API 明确要求调用方**整体持有对象而不解构**，可以有意识地返回 reactive object；
- 内部使用 `reactive()` 没问题，需要解构安全时可 `return toRefs(state)`。

因此，本规则是 local composable 的接口设计约定，不是对 `reactive()` 的禁止。

## R-SCRIPT-009 `.vue` 内 local Composable 创建的副作用由其自己负责清理

- 来源：Vue Composables Guide / Reactivity Advanced API ｜ Style Guide：— ｜ 项目级别：**MUST**

如果 composable 创建：

- DOM event listener；
- timer；
- Observer；
- subscription；
- 网络请求；
- watcher；

则它必须同时明确其生命周期和 cleanup 责任。

对于会影响首屏渲染结果的 DOM-only 状态，SSR 项目不能只用 `typeof window !== 'undefined'` 防止服务端报错；如果服务端与客户端首次 render 得到不同值，仍可能产生 hydration mismatch。应把首次 DOM 读取放到客户端生命周期中：

```ts
import { onMounted, onScopeDispose, readonly, ref } from 'vue'

function useWindowResize() {
  const width = ref<number | null>(null)

  const handleResize = () => {
    width.value = window.innerWidth
  }

  onMounted(() => {
    handleResize()
    window.addEventListener('resize', handleResize)
  })

  onScopeDispose(() => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', handleResize)
    }
  })

  return {
    width: readonly(width),
  }
}
```

不要让 `useXxx()` 创建副作用，却要求 `.vue` 文件知道其内部细节并手动清理一半。

`typeof window !== 'undefined'` 只解决“当前环境是否存在浏览器 API”的问题，**不自动保证 SSR / CSR 首次渲染一致**。涉及渲染状态时，应同时考虑 hydration 时机。

对于当前 `.vue` 内的 local composable，`onScopeDispose()` 可以让资源清理跟随当前组件 setup 所在的 effect scope。

## R-SCRIPT-010 Composable 在有效的组件 setup 上下文中调用

- 来源：Vue Composables Guide ｜ Style Guide：— ｜ 项目级别：**MUST**

当前 `.vue` 中需要组件实例上下文的 composable 默认在：

```text
<script setup> 顶层
setup() 的同步执行阶段
```

调用。

不要在普通异步回调、定时器或事件处理函数里临时创建组件级 composable：

```ts
setTimeout(() => {
  // ❌ 不应在这里动态调用依赖组件实例上下文的 useXxx()
  useFeature()
})
```

Vue 官方允许少数 lifecycle hook 场景调用 composable；另外 `<script setup>` 是一个特殊例外：编译器能够在顶层 `await` 后恢复 active component instance，因此可以在 `<script setup>` 中 `await` 后继续调用 composable。

不要把这个例外扩展到普通 `async function`。

### 顶层 `await` 的边界

顶层 `await` 会把组件编译为 `async setup()`。Vue 官方当前要求 `async setup()` 与 `<Suspense>` 配合使用，而 `<Suspense>` 仍属于实验性能力。

因此：

- 不要把顶层 `await` 当作普通数据请求的默认写法；
- 使用顶层 `await` 时 **MUST** 明确其 `<Suspense>` 边界、fallback/loading 状态与错误处理；
- 常规业务数据加载通常仍优先通过 composable + lifecycle / watcher / 路由数据层等更显式的方案完成。

## R-SCRIPT-011 需要强制通过 Action 修改的 local Composable 状态 SHOULD 只读暴露

- 来源：Vue Reactivity API + 封装原则 / 项目约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

如果调用方不应该直接修改内部状态：

```ts
function useCounter() {
  const count = ref(0)

  const increment = () => {
    count.value++
  }

  return {
    count: readonly(count),
    increment,
  }
}
```

这样写把“读取”和“修改能力”分开，降低调用方与内部实现的耦合。

如果状态本身就是 composable 公共契约的一部分，允许调用方双向修改，则无需强行 `readonly()`。

> 本条只约束当前 `.vue` 中定义的 local composable；外部 Store / composable 的内部状态契约不由本规范规定。

## R-SCRIPT-012 局部 Composable 是否外置，以职责边界和阅读成本决定

- 来源：Vue Composables Guide / 项目约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

当某个 `useXxx` 只服务当前组件、与当前组件上下文强相关，而且内联后更容易理解时，可以保留为 local composable。

当某个逻辑关注点已经形成稳定、独立的输入输出和生命周期边界，继续留在 `.vue` 中会显著增加阅读负担时，可以外置为独立 composable。

本规范**不规定**外置文件应放在哪个目录，也不规定多少消费者才允许共享；这些属于项目结构规范。

## R-SCRIPT-013 local `useXxx` 使用 function declaration，普通组件函数默认使用箭头函数

- 来源：JavaScript 语言语义 + Vue Composable 约定 + 项目工程约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

当前 `.vue` 内定义的 local composable 使用 `function` declaration：

```ts
const { keyword, results } = useSearch()

function useSearch() {
  const searchKeyword = ref('')
  const searchResults = ref<User[]>([])

  const executeSearch = async () => {
    // ...
  }

  return {
    keyword: searchKeyword,
    results: searchResults,
    search: executeSearch,
  }
}
```

这样可以利用 function declaration 的声明提升，让**业务组合入口在前、实现细节在后**。阅读组件时优先看到“组件由哪些逻辑关注点组成”，而不是先穿过大段实现。

示例中 local composable 内部使用 `searchKeyword`、`executeSearch` 等语义更具体的名字，再在返回对象中映射为公开名称（`search: executeSearch`）：因为 local composable 与组件顶层处在同一个 `<script setup>` 作用域链中，内部若直接复用 `keyword`、`search` 等名字，会遮蔽外层解构出的同名变量，阅读时难以分辨当前指向哪一个。参数命名同理，例如用 `source` 而不是与外层 prop 同名的 `userId`（见 `R-SCRIPT-007`）。

普通组件函数、事件处理器和 composable 内部普通函数默认使用 `const + arrow function`：

```ts
const handleSubmit = async () => {
  // ...
}

const validateForm = () => {
  // ...
}
```

推荐形成稳定语义：

```text
function useXxx() {}         → composable / 逻辑关注点边界
const handleXxx = () => {}  → UI / 组件事件处理
const xxx = () => {}        → 普通内部行为
```

### 边界

- 不得为了利用 hoisting 而制造跨数百行的随意前置调用；hoisting 主要用于提升“组合在前、实现靠后”的结构表达。
- 递归、generator 或存在明确 JavaScript 语义需求时 MAY 使用普通 `function`。
- 外部导入 composable 的实现风格不由本规范约束；当前 `.vue` 只约束其调用方式。
- 这属于默认工程风格，不宣称为 Vue 官方唯一写法。Options API 的 methods / hooks 需要动态 `this` 时使用普通方法或函数，不能机械替换成箭头函数。

# 4. 组件契约：Props / Emits / Model / Slots / Expose / Attrs

## R-CONTRACT-001 Props 优先使用类型声明

- 来源：Vue TypeScript Guide ｜ Style Guide：A（详细 Props 定义原则） ｜ 项目级别：**SHOULD**
- 自动检查：`vue/define-props-declaration`

对于 TypeScript SFC，优先：

```ts
interface Props {
  userId: string
  disabled?: boolean
}

const props = defineProps<Props>()
```

若需要运行时 validator，则 MAY 使用 runtime declaration：

```ts
const props = defineProps({
  status: {
    type: String as PropType<'draft' | 'published'>,
    required: true,
    validator: (value: string) => ['draft', 'published'].includes(value),
  },
})
```

## R-CONTRACT-002 组件契约类型可内联，也可从外部类型文件导入

- 来源：Vue TypeScript Guide / 项目约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

**适用条件**：Vue 3.3+ 的类型 Props 宏支持导入类型；Vue 3.2 保持本地接口 / 类型字面量或 runtime props。JavaScript 使用 runtime props，不能照抄 TS 宏类型参数。

Props、Emits、Slots、Model 等契约类型**不强制全部写在 `.vue` 内，也不强制全部外置**。

类型简单、仅当前组件使用时，可以直接内联：

```ts
interface Props {
  title: string
  disabled?: boolean
}

const props = defineProps<Props>()
```

类型较多、被当前组件的多个逻辑块共同使用，或已经由外部模块定义时，可以直接导入：

```ts
import type { Props } from './types'

const props = defineProps<Props>()
```

本规范只要求：

- 类型归属清晰；
- 纯类型使用 `import type`；
- Props 默认值等运行时行为仍在 `.vue` 中表达；
- 不为了“统一形式”强制内联或外置。

外部类型文件具体放在哪个目录，属于项目结构规范，不在本规范范围内。

### `defineProps<T>()` 的 AST 类型转换边界

Vue 支持导入类型和有限的复杂类型，但 type-to-runtime 转换仍基于 AST。

可以：

```ts
interface Props {
  value: SomeConditionalType<string>
}
```

但不要让整个 Props 根类型依赖需要完整 TypeScript 类型分析的条件类型、复杂映射类型等能力。复杂契约应以实际 SFC 编译行为为准。

## R-CONTRACT-003 Vue 3.5+ 默认值优先使用响应式 Props 解构

- 来源：Vue 3.5 Reactive Props Destructure ｜ Style Guide：— ｜ 项目级别：**SHOULD**

```ts
interface Props {
  title?: string
}

const {
  title = '',
} = defineProps<Props>()
```

Vue 3.5+ 中，这类由 `defineProps()` 解构出的变量仍具有响应式编译转换。

### 何时保留 `props`

当需要：

- 大量 props；
- 需要把整个 props 对象传递；
- 代码中使用 `props.xxx` 更清楚；
- 需要避免过度解构；

则使用：

```ts
const props = defineProps<Props>()
```

### 注意

Reactive Props Destructure 是编译器对 `defineProps()` 的特殊处理，**不代表普通 `reactive()` 可以安全解构**。

当解构后的 prop 作为 `watch()` source 或传给需要响应式 source 的 composable 时，必须传 getter / ref 语义，而不是传当前普通值：

```ts
const { userId } = defineProps<Props>()

// ✅
watch(() => userId, handleUserIdChange)
useFeature(() => userId)

// ❌ 传入的是当前值，而不是响应式 source
watch(userId, handleUserIdChange)
```

`withDefaults` 仍是合法方案。Vue 3.2～3.4 的类型声明默认值使用它，并保持 `props.xxx` 的响应性：

```ts
interface Props {
  title?: string
  labels?: string[]
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  labels: () => [],
})
```

数组 / 对象默认值用工厂函数，避免实例共享。JavaScript 的 `<script setup>` 或普通组件选项使用 runtime props 的 `default`。Vue 3.5+ 的响应式解构默认值不需要数组 / 对象工厂；较早版本不要直接解构 Props 后期待自动响应。

## R-CONTRACT-004 禁止修改 Props

- 来源：Vue 单向数据流原则 ｜ Style Guide：— ｜ 项目级别：**MUST NOT**
- 自动检查：`vue/no-mutating-props`

```ts
// ❌
props.title = 'new title'
```

对于对象 / 数组 Props，虽然 JS 技术上允许修改嵌套内容，但默认也 SHOULD NOT 修改，因为这会破坏父子组件单向数据流。

需要修改时：

- emit 给父组件；
- 使用 `defineModel()`；
- 创建局部副本；
- 将共享状态提升到 Store / 父组件。

## R-CONTRACT-005 所有组件事件都必须声明

- 来源：Vue Guide ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：`vue/require-explicit-emits`、`vue/define-emits-declaration`

```ts
const emit = defineEmits<{
  saveRequest: [payload: FormPayload]
  editCancel: []
}>()
```

优先使用 Vue 3.3+ named tuple：

```ts
const emit = defineEmits<{
  selectionChange: [id: number]
  valueUpdate: [value: string]
}>()
```

这样既是类型契约，也可以让 Vue 正确识别已声明事件，避免监听器错误地作为 fallthrough attribute 继续向 DOM 透传。

## R-CONTRACT-006 双向绑定按版本定义明确的 model 契约

- 来源：Vue Component v-model Guide ｜ Style Guide：— ｜ 项目级别：**MUST**

Vue 3.4+ 的新 `<script setup>` 双向绑定契约必须使用 `defineModel()`；维护既有手写契约或存在明确技术限制时可保留等价方案并说明原因：

```ts
const modelValue = defineModel<string>()
```

命名 model：

```ts
const title = defineModel<string>('title')
```

Vue 3.3 及以下、普通 `setup()` / Options API，或维护既有手写契约、有明确项目约定及技术限制时，使用对应 prop 与 `update:*` 事件。以下 TS 调用签名也适用于 Vue 3.2：

```ts
const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
}>()

const modelValue = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})
```

JavaScript 使用 runtime props 与 `defineEmits(['update:modelValue'])`；普通组件使用 `props / emits` 选项与 setup context 的 `emit`。这些等价方案在上述适用范围内合规；不能据此在受支持的新 `<script setup>` 代码中任意放弃 `defineModel()`。该 API 选择目前需人工检查，自检通过不代表已覆盖此要求。

### 注意默认值

`defineModel({ default: ... })` 可能在父组件没有传值时造成父子初始状态不同步。对于真正的双向数据源，应明确谁拥有默认值。

## R-CONTRACT-007 TypeScript Slots 使用 `defineSlots()` 声明契约

- 来源：Vue API ｜ Style Guide：— ｜ 项目级别：**SHOULD**
- 自动检查：`vue/require-explicit-slots`

**适用条件**：`defineSlots()` 仅用于 Vue 3.3+ 的 TS `<script setup>`。较早版本或 JavaScript 使用 `useSlots()` / setup context 的 `slots`；可用类型工具或 JSDoc 表达插槽契约，不要求不受支持的宏。

```ts
defineSlots<{
  default(props: { item: User }): unknown
  footer(props: { count: number }): unknown
}>()
```

如果需要在脚本中调用 slot：

```ts
const slots = defineSlots<{
  default(props: { item: User }): unknown
}>()

const hasDefault = Boolean(slots.default)
```

通常不需要再额外调用 `useSlots()`。

版本、语言或组件范式不适合 `defineSlots()` 时，使用 `useSlots()` / setup context；Vue 3.3+ 的 TS SFC 仍可以因明确的运行时需求采用它们。

## R-CONTRACT-008 `defineExpose()` 保持最小公共 API

- 来源：Vue API / 组件 API 设计原则 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

`<script setup>` 组件默认是封闭的。只有父组件确实需要通过 template ref 命令式调用时才暴露：

```ts
const open = () => {}
const close = () => {}

defineExpose({
  open,
  close,
})
```

不要：

```ts
defineExpose({
  loading,
  formState,
  internalCache,
  request,
  resetInternalState,
  // ...几乎把内部全部暴露
})
```

**MUST NOT** 为了“以后可能会用”而批量暴露内部实现细节。只有存在真实外部消费者的命令式能力才应进入 public API。

如果父组件需要读取大量内部状态，通常意味着组件边界设计存在问题。

## R-CONTRACT-009 多根节点组件必须明确处理 `$attrs`

- 来源：Vue Fallthrough Attributes Guide ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：`vue/no-duplicate-attr-inheritance`（部分）

多根节点不会自动决定 attribute 应落在哪个元素：

```vue
<template>
  <header />
  <main v-bind="$attrs" />
  <footer />
</template>
```

若需要精确控制透传：

```ts
defineOptions({
  inheritAttrs: false,
})
```

```vue
<template>
  <div class="field-wrapper">
    <input v-bind="$attrs" />
  </div>
</template>
```

不要无意识地把外部 `class`、`style`、监听器透传到错误 DOM 节点。

## R-CONTRACT-010 对象类型 `defineModel()` 默认不要直接修改嵌套属性

- 来源：Vue Component v-model / Props 单向数据流 ｜ Style Guide：— ｜ 项目级别：**SHOULD NOT**

**适用条件**：全部对象 model 契约均应避免隐式父状态修改；`defineModel()` 示例仅适用于 Vue 3.4+，手写 prop / emit 同样适用该原则。

`defineModel()` 返回的 ref 会在对 `.value` **重新赋值**时触发 `update:*`。如果 model 是对象，直接修改嵌套属性：

```ts
const user = defineModel<User>({ required: true })

// ❌ 默认避免：直接修改了父组件传入对象的嵌套状态，
// 且不会经过 model ref 的 setter 发出一次新的 update:modelValue
user.value.name = 'Alice'
```

这本质上仍然共享同一个对象引用，容易形成隐式父状态修改。

优先替换整个值：

```ts
user.value = {
  ...user.value,
  name: 'Alice',
}
```

或把真正需要独立双向绑定的字段拆成更小的 model。

只有父子组件**明确设计为共享可变对象**且团队理解这一语义时，才 MAY 直接修改嵌套属性。

## R-CONTRACT-011 可选 Boolean Prop 要明确“未传”和 `false` 是否同义

- 来源：Vue Props Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

**适用条件**：响应式解构的 `= undefined` 仅适用于 Vue 3.5+；较早版本与 JavaScript 使用下文 runtime props 的 `default: undefined`，或 TS `withDefaults` 显式配置默认值。

Vue 对 `Boolean` prop 有特殊 casting：未传递的可选 Boolean prop 默认会得到 `false`，而不是普通可选 prop 的 `undefined`。

因此：

```ts
interface Props {
  disabled?: boolean
}
```

适用于“未传 = false”的常规布尔开关。

如果业务必须区分：

```text
未传
false
true
```

则不要依赖 Boolean casting 的默认行为。Vue 3.5+ 项目优先继续使用类型声明 + Reactive Props Destructure，并显式把默认值设为 `undefined`：

```ts
interface Props {
  disabled?: boolean
}

const { disabled = undefined } = defineProps<Props>()
```

Vue 3.5+ 会把响应式 Props 解构默认值编译为对应的 runtime default，因此该写法可以保留三态语义，同时不必为了这一点退回整对象 runtime props 声明。

这里的 `= undefined` 具有明确的组件 API 语义，不应被当作可删除的冗余代码。

如果项目确实需要 validator、运行时构造器组合等能力，也 MAY 使用等价的 runtime props 声明：

```ts
const props = defineProps({
  disabled: {
    type: Boolean,
    default: undefined,
  },
})
```

三态语义应当是有意识的组件 API 设计，而不是 Boolean casting 的偶然结果。

## R-CONTRACT-012 `defineModel()` modifiers / get / set 只用于明确的输入契约转换

- 来源：Vue Component v-model Guide / `<script setup>` API ｜ Style Guide：— ｜ 项目级别：**MAY**

**适用条件**：`defineModel()` 需 Vue 3.4+；较早版本按 v-model 的 prop、事件与 modifiers prop 契约显式转换，不新增不受支持的宏。

自定义组件确实需要支持 modifier 时，可以：

```ts
const [modelValue, modifiers] = defineModel<string, 'trim'>({
  set(value) {
    return modifiers.trim
      ? value.trim()
      : value
  },
})
```

不要把任意业务转换悄悄塞进 `get` / `set`，让父组件难以理解真实数据流。若转换属于领域逻辑，优先使用明确函数 / composable。

## R-CONTRACT-013 Props / Emits、Provide / Inject 与 Store 按作用域选择

- 来源：Vue Components / Dependency Injection Guide + 工程实践 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

默认选择：

```text
直接父子组件契约
→ Props / Emits / defineModel

同一组件子树中的上下文依赖，层级较深且逐层传递没有业务价值
→ provide / inject

跨页面、跨独立组件树或真正的应用级共享可变状态
→ Store
```

不要把 `provide / inject` 当成“隐形全局 Store”，也不要为了避免一个普通 prop 就引入依赖注入。

使用 provide / inject 时，类型参见 `R-TS-005`；共享状态的修改入口应尽量集中在 provider / action 一侧。

# 5. 响应式系统

## R-REACTIVITY-001 默认优先使用 `ref()`

- 来源：Vue Reactivity Fundamentals ｜ Style Guide：— ｜ 项目级别：**SHOULD**

Vue 官方明确指出，由于 `reactive()` 不能处理 primitive、整体替换和解构不友好等限制，推荐 `ref()` 作为声明响应式状态的主要 API。

```ts
const loading = ref(false)
const count = ref(0)
const user = ref<User | null>(null)
```

### 适合 `reactive()` 的场景

明确需要一个稳定引用的聚合对象：

```ts
const form = reactive({
  username: '',
  password: '',
  remember: false,
})
```

不要把“对象就 reactive、基本类型就 ref”当作绝对规则。

## R-REACTIVITY-002 禁止直接解构 `reactive()` 的 primitive 属性继续作为响应式状态

- 来源：Vue Reactivity Fundamentals ｜ Style Guide：— ｜ 项目级别：**MUST NOT**
- 自动检查：`vue/no-ref-object-reactivity-loss`（部分）

```ts
const state = reactive({ count: 0 })

// ❌ count 与 state.count 的响应式连接断开
const { count } = state
```

需要解构时：

```ts
const { count } = toRefs(state)
```

或直接保持：

```ts
state.count
```

再次强调：`defineProps()` 的 Vue 3.5+ 响应式解构属于编译器特殊能力，不等价于普通 `reactive()` 解构。

## R-REACTIVITY-003 `computed()` 必须保持纯计算

- 来源：Vue Computed Guide ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：`vue/no-side-effects-in-computed-properties`

```ts
const fullName = computed(() => `${firstName.value} ${lastName.value}`)
```

禁止：

```ts
const result = computed(() => {
  loading.value = true // ❌ 修改其他状态
  fetchData()          // ❌ 请求
  element.focus()      // ❌ DOM 副作用
  return source.value
})
```

副作用应放到事件函数、watch 或 lifecycle 中。

## R-REACTIVITY-004 不修改 computed 返回的派生状态

- 来源：Vue Computed Guide ｜ Style Guide：— ｜ 项目级别：**MUST NOT**

派生状态应被视为只读快照。

如果确实需要双向派生，可使用 writable computed，但 MUST 有明确语义，不应为了绕过状态设计随意添加 setter。

## R-REACTIVITY-005 正确区分 shallow API 的“语义逃生口”与“性能优化”用途

- 来源：Vue Reactivity Advanced / Reactivity in Depth / Performance Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

`shallowRef()` / `markRaw()` 有两类完全不同的用途，不能混为一谈。

### A. 外部 / 不透明实例：优先保证语义正确

对于**内部状态由第三方库管理、依赖对象身份、或明确不应该被 Vue 深度代理**的对象，例如复杂第三方 class 实例、编辑器实例、图表实例、外部状态对象：

```ts
const editor = shallowRef<EditorInstance | null>(null)
```

或在需要嵌入其他 reactive state 时：

```ts
const editor = markRaw(createEditor())
```

这类使用是**响应式边界 / 正确性设计**，不是“性能优化”，不要求先提供 profiling 数据。

不要把“所有第三方对象”机械标记为 raw；判断依据是该值是否应由 Vue 深度代理、是否依赖原始 identity、以及内部状态是否由外部系统管理。

### B. 大型不可变数据：性能优化

对于非常大的不可变数据结构，只有在深层响应式成本成为真实问题时才考虑 `shallowRef()` / `shallowReactive()`。

不要因为“对象很大”就机械改成 shallow API。

原则：

> **先确定响应式语义，再测量性能；不要把 correctness escape hatch 和 performance optimization 混为一谈。**

# 6. Watch、异步与副作用

## R-WATCH-001 `watch` 与 `watchEffect` 按依赖语义选择

- 来源：Vue Watchers Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

优先 `watch`：

- 依赖源明确；
- 需要 `newValue` / `oldValue`；
- 需要精确控制触发；
- 不希望隐式依赖增加后改变行为。

适合 `watchEffect`：

- 副作用天然依赖函数体中读取的多个响应式值；
- 需要立即执行；
- 自动依赖收集能明显简化代码。

不要制定“任何情况下都优先 watch”或“任何情况下都优先 watchEffect”的绝对规则。

对于异步 `watchEffect(async () => { ... })`，自动依赖收集只发生在同步执行阶段；首次 `await` 之后访问到的响应式状态不会作为同一轮自动依赖收集的依据。因此依赖复杂或异步边界明显时，优先改成显式 `watch()`。

## R-WATCH-002 监听 reactive 属性必须通过 getter

- 来源：Vue Watchers Guide ｜ Style Guide：— ｜ 项目级别：**MUST**

```ts
const state = reactive({ count: 0 })

watch(
  () => state.count,
  (count) => {
    // ...
  },
)
```

不要：

```ts
watch(state.count, () => {})
```

## R-WATCH-003 谨慎使用 `deep: true`

- 来源：Vue Watchers Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD NOT**

深度 watch 会遍历嵌套结构，复杂数据上成本较高，也容易让依赖边界变得模糊。

优先：

- watch 具体字段；
- watch getter；
- 重新设计数据流；
- 必要时 Vue 3.5+ 可按场景使用数字深度能力，而不是无限深遍历。

## R-WATCH-004 异步 watcher 必须处理过期副作用

- 来源：Vue 3.5 `onWatcherCleanup()` ｜ Style Guide：— ｜ 项目级别：**MUST**（存在竞态风险时）

**适用条件**：全部 Vue 3 异步 watcher；下列 `onWatcherCleanup()` 写法需 Vue 3.5+，较早版本用本条的 `onCleanup` 等价方案。

```ts
watch(userId, async (id) => {
  const controller = new AbortController()

  // 在首个 await 之前注册：userId 变化或组件卸载时中止上一次请求
  onWatcherCleanup(() => {
    controller.abort()
  })

  try {
    const nextUser = await loadUser(id, controller.signal)
    // 不依赖 loadUser 完整遵守中止信号：写入前再确认请求未被中止
    if (controller.signal.aborted) return
    user.value = nextUser
  } catch (error) {
    // 被中止的旧请求不算失败；其余错误在这里明确归属（R-WATCH-008）
    if (!controller.signal.aborted) notifyLoadError(error)
  }
})
```

`onWatcherCleanup()` 必须在 watcher 回调 / effect 的**同步执行阶段**注册，不能放到 `await` 之后。

```ts
watch(userId, async (id) => {
  await something()

  // ❌ 太晚
  onWatcherCleanup(() => {})
})
```

Vue 3.0～3.4 使用 watcher 回调第三个参数的 `onCleanup`，同样负责取消与阻止过期写入：

```ts
watch(userId, async (id, _previousId, onCleanup) => {
  const controller = new AbortController()
  onCleanup(() => controller.abort())

  try {
    const nextUser = await loadUser(id, controller.signal)
    if (controller.signal.aborted) return
    user.value = nextUser
  } catch (error) {
    if (!controller.signal.aborted) notifyLoadError(error)
  }
})
```

`onCleanup` 也可用于新版本，不要求换成 `onWatcherCleanup()`。取消请求是资源清理手段，写入前的取消 / 请求代次检查是正确性保护。

## R-WATCH-005 不用 watch 代替 computed

- 来源：响应式设计原则 ｜ Style Guide：— ｜ 项目级别：**MUST NOT**

```ts
// ❌
const fullName = ref('')
watch([firstName, lastName], () => {
  fullName.value = `${firstName.value} ${lastName.value}`
})
```

应该：

```ts
const fullName = computed(() => `${firstName.value} ${lastName.value}`)
```

watch 用于副作用，不用于构造普通派生状态。

## R-WATCH-006 生命周期函数只承载“时机语义”

- 来源：项目工程约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

不推荐：

```ts
onMounted(async () => {
  // 80 行初始化逻辑
})
```

推荐：

```ts
const initPage = async () => {
  try {
    await loadDetail()
    initShortcuts()
  } catch (error) {
    notifyLoadError(error)
  }
}

onMounted(() => {
  // initPage 自己处理错误，这里有意不等待（R-WATCH-008）
  void initPage()
})
```

生命周期钩子应该让读者快速知道“什么时候做什么”，而不是成为业务逻辑垃圾桶。

## R-WATCH-007 只有确实依赖 DOM 更新时才调整 watcher flush 时机

- 来源：Vue Watchers Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

默认 watcher 时机满足绝大多数业务逻辑。

需要读取**组件更新后的 DOM**时，可使用：

```ts
watch(source, callback, {
  flush: 'post',
})
```

`flush: 'sync'` 会在 Vue 批处理之前同步触发，应视为特殊工具，SHOULD NOT 用于可能高频变化的数据源或普通业务监听。

## R-WATCH-008 异步事件处理必须明确错误归属

- 来源：JavaScript Promise 语义 + Vue 错误处理能力 + 工程实践 ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：`@typescript-eslint/no-floating-promises`、`@typescript-eslint/no-misused-promises`（部分：类型感知；默认 `ignoreVoid: true` 会放行 `void promise`，被调用函数是否处理了错误需人工判断）

Template event handler、生命周期调用或组件 glue logic 中触发异步任务时，不应留下未处理的 Promise rejection。

可以由当前层处理：

```ts
const handleSubmit = async () => {
  try {
    await submit()
  } catch (error) {
    notifySubmitError(error)
  }
}
```

也可以由 composable 统一维护 `error` 状态，但调用方必须清楚其错误契约。

还可以把 Promise **交给 Vue 统一处理**：模板事件处理函数、生命周期钩子和 watcher 回调返回的 Promise 被拒绝时，Vue 会把错误交给 `app.config.errorHandler`。项目已配置全局 `errorHandler` 统一提示或上报，且该错误确实适合统一处理时，可以直接返回 Promise（如 `onMounted(initPage)`、`@click="handleSubmit"` 绑定 async 函数），不必在每个处理函数内部 `try / catch`。

`void promise` 只表示“有意不等待”，**不等于处理了错误**，而且被丢弃的 Promise 不会再交给 Vue 的 `errorHandler`。只有被调用的异步函数自己已经捕获并处理错误（或 composable 已把错误写入 `error` 状态）时，才可以在调用处用 `void` 丢弃 Promise；否则必须 `await` 并处理、用 `.catch()` 明确归属，或把 Promise 返回给 Vue。

`onErrorCaptured()` 适合作为**组件子树错误边界**，不应替代每个异步业务动作自己的错误归属设计。

# 7. Template 规范

## R-TEMPLATE-001 模板表达式保持简单

- 来源：Vue Computed Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

推荐：

```vue
<span>{{ displayName }}</span>
```

```ts
const displayName = computed(() => {
  return user.value ? `${user.value.firstName} ${user.value.lastName}` : '—'
})
```

避免复杂模板表达式：

```vue
<span>
  {{ user && user.profile && user.profile.name
    ? `${user.profile.name}-${user.roles.filter(...).map(...).join(',')}`
    : '—' }}
</span>
```

模板允许简单属性读取、简单运算和轻量函数调用，但业务判断、复杂链式计算、重复计算 SHOULD 移到 computed / 函数中。

## R-TEMPLATE-002 `v-if` 与 `v-for` 不得放在同一元素

- 来源：Vue Style Guide ｜ Style Guide：A ｜ 项目级别：**MUST NOT**
- 自动检查：`vue/no-use-v-if-with-v-for`

错误：

```vue
<li
  v-for="user in users"
  v-if="user.active"
  :key="user.id"
>
  {{ user.name }}
</li>
```

推荐先过滤：

```ts
const activeUsers = computed(() => users.value.filter(user => user.active))
```

```vue
<li
  v-for="user in activeUsers"
  :key="user.id"
>
  {{ user.name }}
</li>
```

或者把条件放到外层 `<template>`。

## R-TEMPLATE-003 `v-for` 必须使用稳定 `key`

- 来源：Vue Style Guide ｜ Style Guide：A ｜ 项目级别：**MUST**
- 自动检查：`vue/require-v-for-key`（只检查是否有 key，不检查是否稳定）

```vue
<UserCard
  v-for="user in users"
  :key="user.id"
  :user="user"
/>
```

`key` 应是稳定的 primitive identity（通常为 string / number），不要使用对象本身作为 key。

默认禁止用数组 index：

```vue
<!-- ❌ 列表会排序、插入、删除时容易造成状态复用错误 -->
<UserCard
  v-for="(user, index) in users"
  :key="index"
/>
```

只有列表完全静态、永不排序/插入/删除且没有局部状态时才 MAY 使用 index，但通常仍建议寻找稳定标识。

## R-TEMPLATE-004 Attribute 顺序遵循 Vue 官方推荐顺序

- 来源：Vue Style Guide ｜ Style Guide：C ｜ 项目级别：**MUST**
- 自动检查：`vue/attributes-order`

大体逻辑：

```text
定义 → 列表 → 条件 → 渲染修饰 → 全局属性 → 唯一属性 → slot → v-model → 其他指令 → 普通属性 → 事件 → 内容覆盖
```

示例：

```vue
<UserCard
  v-for="user in activeUsers"
  :key="user.id"
  v-model="selectedUser"
  class="user-card"
  :user-name="user.name"
  @click="handleUserClick(user)"
/>
```

条件渲染需要时，应放在不与 `v-for` 冲突的位置，例如：

```vue
<UserCard
  v-if="visible"
  :user-name="user.name"
  @click="handleUserClick(user)"
/>
```

> 本示例刻意避免把 `v-if` 与 `v-for` 写在同一元素上，参见 `R-TEMPLATE-002`。

完整、精确的顺序以 Vue 官方 Style Guide 的“元素 attribute 顺序”条目为准。

## R-TEMPLATE-005 无内容 Vue 组件使用自闭合

- 来源：Vue Style Guide / Vue Guide ｜ Style Guide：B ｜ 项目级别：**MUST**
- 自动检查：`vue/html-self-closing`

```vue
<BaseIcon name="search" />
<UserAvatar :user="user" />
```

有内容或 slot 时正常闭合：

```vue
<BaseButton>
  保存
</BaseButton>
```

## R-TEMPLATE-006 模板引用按版本选择并正确处理生命周期

- 来源：Vue 3.5 API / Guide ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查（部分）：Vue 3.5+ 的 `<script setup>` 启用 `vue/prefer-use-template-ref`（error）；维护既有写法或明确技术限制时可局部禁用并注明原因，函数 ref 的适用性需人工判断。

**适用条件**：Vue 3.5+ 的新 `<script setup>` 模板引用必须使用 `useTemplateRef()`；较早版本使用与模板 ref 同名的 `ref()` / Options API 的 `$refs`。函数 ref 在需要明确管理 identity 时同样合法。

Vue 3.5+：

```ts
const inputRef = useTemplateRef('input')

onMounted(() => {
  inputRef.value?.focus()
})
```

```vue
<input ref="input" />
```

维护既有的同名 ref 写法，或存在明确技术限制时可以保留并说明原因；较早版本必须采用受支持的等价方案：

```ts
const inputRef = ref<HTMLInputElement | null>(null)
```

### 较早版本的同名 ref

```ts
const input = ref<HTMLInputElement | null>(null)

onMounted(() => {
  input.value?.focus()
})
```

模板使用 `ref="input"`；JavaScript 使用 `ref(null)`。挂载前或条件节点移除后可能为 null，DOM 操作需判空。普通 `setup()` 返回该 ref；Options API 在挂载后读取对应 `$refs`。动态列表按项目 patch 能力选择数组收集或函数 ref，不能假定所有 Vue 3 patch 的收集行为完全相同。

### `v-for`

Vue 3.5+ 官方支持：

```ts
const itemRefs = useTemplateRef('items')
```

```vue
<li
  v-for="item in list"
  ref="items"
  :key="item.id"
/>
```

但需要同时遵守两个边界：

1. **ref 数组顺序不保证与源数组顺序一致。** 不得依赖 `itemRefs.value[index]` 与 `list[index]` 一一对应来建立业务关联；
2. Vue 3.5 系列在部分动态增删、slot + `v-for` 等组合场景存在已知 edge case。若代码依赖 ref 数组的实时更新或复杂 slot 渲染，应结合当前 patch 版本进行验证。

需要按业务 key 稳定关联 DOM 时，优先使用函数 ref 显式建立映射：

```ts
const itemRefMap = new Map<string, HTMLElement>()

const setItemRef = (id: string, el: unknown) => {
  if (el instanceof HTMLElement) {
    itemRefMap.set(id, el)
  } else {
    itemRefMap.delete(id)
  }
}
```

```vue
<li
  v-for="item in list"
  :key="item.id"
  :ref="el => setItemRef(item.id, el)"
/>
```

遇到当前 Vue 版本的框架 edge case 时 MAY 使用函数 ref，或在经过验证后使用旧式同名 `ref()` 方案作为局部 workaround。不要因为少数 edge case 否定 `useTemplateRef()` 在普通场景中的默认推荐地位。

## R-TEMPLATE-007 优先语义化 HTML，不使用 `div` 模拟原生控件

- 来源：Accessibility / HTML 语义 ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：`vue/html-button-has-type`、eslint-plugin-vuejs-accessibility（部分）

```vue
<button
  type="button"
  @click="handleDelete"
>
  删除
</button>
```

不要：

```vue
<div @click="handleDelete">
  删除
</div>
```

如果由于组件库或特殊交互必须实现自定义控件，必须同时处理：

- 键盘操作；
- 焦点；
- ARIA 语义；
- disabled 状态；
- 屏幕阅读器行为。

## R-TEMPLATE-008 可访问性关联 ID 使用 `useId()`

- 来源：Vue API / Accessibility ｜ Style Guide：— ｜ 项目级别：**SHOULD**

**适用条件**：`useId()` 需 Vue 3.5+；较早版本用显式 id prop 或稳定 ID 方案。服务端渲染时保持两端一致，不能用独立随机值生成 label / input 关联。

```ts
const inputId = useId()
```

```vue
<label :for="inputId">用户名</label>
<input
  :id="inputId"
  type="text"
/>
```

`useId()` 生成应用内唯一、SSR 服务端与客户端稳定的 ID。

不要使用：

```ts
const id = Math.random().toString()
```

也不要在 `computed()` 内部调用 `useId()`。

## R-TEMPLATE-009 图片必须明确 `alt`

- 来源：Accessibility ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：`vuejs-accessibility/alt-text`（部分：只检查是否有 alt，描述是否恰当需人工）

有信息意义：

```vue
<img
  :src="user.avatar"
  :alt="`${user.name} 的头像`"
/>
```

纯装饰图片：

```vue
<img
  src="/decoration.svg"
  alt=""
/>
```

## R-TEMPLATE-010 默认禁止 `v-html`

- 来源：Vue Security Guide ｜ Style Guide：— ｜ 项目级别：**MUST NOT**
- 自动检查：`vue/no-v-html`

```vue
<!-- ❌ -->
<div v-html="userContent" />
```

必须展示富文本时：

1. 明确内容来源；
2. 服务端优先进行安全处理；
3. 前端必要时使用经过评估的 sanitizer；
4. Code Review 明确标注此处为什么允许；
5. 不允许把用户提供内容作为 Vue template 编译执行。

## R-TEMPLATE-011 `v-if` 与 `v-show` 按切换语义选择

- 来源：Vue Conditional Rendering Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

默认：

- 条件很少变化、初始可能不渲染、隐藏时需要销毁子组件 / listener → `v-if`
- 元素需要非常频繁地显示 / 隐藏，且保留 DOM 状态有价值 → `v-show`

`v-if` 的切换成本更高，但初始为 false 时是惰性的；`v-show` 始终渲染，只切换 CSS `display`。

不要把 `v-show` 当成“更快的 v-if”，也不要在大型昂贵子树上仅因为可能切换就机械使用 `v-show`。

# 8. Style / CSS 与预处理器规范

## R-STYLE-001 普通业务组件默认使用隔离样式

- 来源：Vue Style Guide + 项目约定 ｜ Style Guide：A（组件样式作用域思想） ｜ 项目级别：**MUST**
- 自动检查：`vue/enforce-style-attribute`、`vue/block-lang`

**适用条件**：全部 Vue 3 SFC；语言使用项目已有 CSS / SCSS / Less 等方案。下面的 SCSS 是示例，不是安装 Sass 的要求；CSS Modules 与 scoped 均可实现隔离。

```vue
<style scoped lang="scss">
.user-card {
  // ...
}
</style>
```

例外：

- App 级全局样式；
- reset / normalize；
- design tokens；
- CSS variables；
- 全局 utility；
- 组件库需要独立 class-based strategy 的场景。

全局样式应该集中在独立 style entry，而不是散落在业务组件的非 scoped `<style>` 中。

`<style module>`（CSS Modules）**MAY** 在确实需要从 script 或模板表达式中引用生成的 class 名时使用（如把 class 名作为 prop 传给子组件或第三方库）。同一项目应以 scoped 为主，同一组件内不混用 `scoped` 与 `module`。是否允许 CSS Modules 属于项目的样式策略：项目应明确约定（例如只允许 scoped），lint 配置反映该约定。

## R-STYLE-002 优先 class selector，避免复杂 DOM 结构选择器

- 来源：可维护性工程实践 ｜ Style Guide：— ｜ 项目级别：**SHOULD**
- 自动检查：Stylelint `selector-max-compound-selectors`、`selector-max-id`（部分：只限制选择器复杂度）

推荐：

```scss
.user-card__title {
  font-weight: 600;
}
```

避免：

```scss
.page .content div ul li span {
  // ...
}
```

不要依赖易变化的 DOM 层级作为主要样式契约。

## R-STYLE-003 SCSS 嵌套 SHOULD 不超过 3 层

- 来源：项目工程约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD NOT**
- 自动检查：Stylelint `max-nesting-depth`

**适用条件**：用于支持嵌套的样式方案；SCSS 示例不要求 CSS 或 Less 项目迁移为 SCSS。

推荐：

```scss
.user-card {
  &.is-active {
    .user-card__title {
      // 第 3 层以内
    }
  }
}
```

若频繁超过 3 层，优先考虑：

- class 是否过度依赖 DOM；
- 组件是否应该拆分；
- selector 是否可以扁平化。

第三方组件覆盖等场景允许合理例外。

## R-STYLE-004 `:deep()` 只用于明确跨越 scoped 边界

- 来源：Vue SFC CSS Features ｜ Style Guide：— ｜ 项目级别：**SHOULD**

```scss
.user-table {
  :deep(.el-table__cell) {
    padding: 8px 12px;
  }
}
```

不要把 `:deep()` 当成“样式不起作用就加一下”的通用补丁。

优先级：

1. 优先通过子组件公开 API / CSS variable / class prop 解决；
2. 确实需要跨 scoped 边界时再用 `:deep()`；
3. 深度覆盖第三方内部结构时要意识到升级脆弱性。

## R-STYLE-005 谨慎使用 `:global()` 与 `!important`

- 来源：项目工程约定 ｜ Style Guide：— ｜ 项目级别：**SHOULD NOT**
- 自动检查：Stylelint `declaration-no-important`（部分：`:global()` 的使用与豁免原因需人工）

`!important` 仅在以下场景考虑：

- 无法控制的第三方高优先级样式；
- utility class 明确采用 important 策略；
- 经过确认不存在更合理的 specificity 方案。

使用时 SHOULD 写清楚原因。

## R-STYLE-006 动态样式优先绑定 class 或 CSS Variable

- 来源：Vue Class / Style Guide + 工程实践 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

推荐：

```vue
<div
  class="progress"
  :style="{ '--progress': `${progress}%` }"
/>
```

```scss
.progress {
  width: var(--progress);
}
```

或者：

```vue
<div :class="{ 'is-active': active }" />
```

不要在 template 中堆叠大量动态 style 业务计算。

`<style>` 中的 `v-bind()` 在 Vue 3.2+ 是稳定能力，同样会编译为 CSS 变量，**MAY** 用于“一个响应式值只影响当前组件少量样式”的场景：

```scss
.progress {
  width: v-bind(progressWidth);
}
```

需要传给子组件、第三方组件或在多个元素间共享时，使用模板中显式设置的 CSS 变量（如上例 `--progress`），依赖关系更清楚。`v-bind()` 中只绑定简单的响应式值，计算逻辑放在 `computed` 中。Vue 3.0 / 3.1 默认使用动态 class、`:style` 或显式 CSS 变量，不要求启用实验性的样式 `v-bind()`。

## R-STYLE-007 新代码统一使用函数式 `:deep()` 语法

- 来源：Vue SFC CSS Features / 项目统一约定 ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：Stylelint `selector-pseudo-element-disallowed-list`、`selector-combinator-disallowed-list`

当前 Vue SFC 官方文档统一使用函数式：

```scss
.wrapper {
  :deep(.third-party__item) {
    // ...
  }
}
```

新代码不得继续引入历史深度选择器形式：

```scss
/* ❌ 项目不再新增 */
.wrapper >>> .third-party__item {}
.wrapper /deep/ .third-party__item {}
.wrapper ::v-deep .third-party__item {}
```

这里强调的是**项目统一语法**：即使某个编译器版本仍兼容历史形式，也应逐步迁移到当前官方文档使用的 `:deep()`，避免长期混用多套表达方式。

# 9. SFC 中的 TypeScript（TS 项目适用）

> 本章只约束 TypeScript 代码；JavaScript 项目不要求引入 TS，可用 runtime props、类型判断与 JSDoc 表达边界。Props / Emits / Slots 写法以第 4 章为准。

## R-TS-001 `.vue` 中的 TypeScript 代码应保持明确、可推断的类型语义

- 来源：Vue TypeScript Guide / TypeScript ｜ Style Guide：— ｜ 项目级别：**MUST**

`.vue` 中的 Props、Emits、Template Ref、DOM Event、Provide / Inject 等边界应具有明确类型，不依赖隐式 `any`、不安全断言或“先写了再说”的宽泛类型兜底。

具体 `tsconfig`、TypeScript 版本、类型检查命令属于项目级工具链，不由本规范规定。

## R-TS-002 禁止无理由使用 `any`

- 来源：TypeScript 工程规范 ｜ Style Guide：— ｜ 项目级别：**MUST NOT**
- 自动检查：`@typescript-eslint/no-explicit-any`

优先：

- 明确类型；
- 泛型；
- `unknown` + type guard；
- 库已有类型；
- `ComponentPublicInstance` 等 Vue 类型。

确实无法避免 `any` 时，需要局部使用，不能扩大污染范围。

## R-TS-003 优先类型推断，不写重复类型

- 来源：TypeScript 工程实践 ｜ Style Guide：— ｜ 项目级别：**SHOULD**
- 自动检查：`@typescript-eslint/no-inferrable-types`（部分）

推荐：

```ts
const loading = ref(false)
const total = computed(() => list.value.length)
```

不需要：

```ts
const loading = ref<boolean>(false)
const total = computed<number>(() => list.value.length)
```

只有推断不准确、需要限制联合类型、复杂公共边界时显式写类型。

## R-TS-004 DOM Event Handler 必须有正确事件类型

- 来源：Vue TypeScript Guide ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：TypeScript `noImplicitAny`

```ts
const handleInput = (event: Event) => {
  if (!(event.currentTarget instanceof HTMLInputElement)) return
  keyword.value = event.currentTarget.value
}
```

用 `currentTarget`（绑定监听器的元素）而不是 `target`（实际触发事件的元素，可能是子元素），并用 `instanceof` 收窄类型，不使用 `as` 断言（`R-TS-001`）。Vue 官方 TypeScript 指南中的 `event.target as HTMLInputElement` 写法只在确定 `target` 就是该元素时成立；原生输入优先直接使用 `v-model`。

禁止隐式 `any`：

```ts
const handleInput = (event) => {
  // ...
}
```

## R-TS-005 `provide` / `inject` 使用 `InjectionKey<T>`

- 来源：Vue TypeScript Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

**适用条件**：TypeScript 可使用 `InjectionKey<T>`；JavaScript 使用共享 Symbol / key 和明确的 provider 契约，不引入类型语法。

Key 放在独立文件：

```ts
import type { InjectionKey, Ref } from 'vue'

export const userContextKey = Symbol('userContext') as InjectionKey<Ref<User | null>>
```

这样 provider / consumer 可以共享同一类型契约。

## R-TS-006 Template Ref 优先依赖 Vue 3.5+ 自动类型推断

- 来源：Vue TypeScript Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

**适用条件**：自动推断依赖 Vue 3.5+ 与对应语言工具支持；较早版本 TS 项目显式声明 `ref<T | null>`，JavaScript 用 `ref(null)`，均符合规范。

```ts
const inputRef = useTemplateRef('input')
```

静态 SFC ref 通常可由 `@vue/language-tools` 自动推断。

只有无法推断时显式指定：

```ts
const inputRef = useTemplateRef<HTMLInputElement>('input')
```

动态组件实例：

```ts
type ChildInstance = InstanceType<typeof ChildComponent>
const childRef = useTemplateRef<ChildInstance>('child')
```

## R-TS-007 需要真正泛型契约时 MAY 使用 SFC `generic`

- 来源：Vue `<script setup>` / TypeScript ｜ Style Guide：— ｜ 项目级别：**MAY**

**适用条件**：SFC `generic` 需 Vue 3.3+ 及对应 TS 工具支持；较早版本或 JavaScript 使用具体契约、runtime 校验或 JSDoc，不要求泛型化。

当组件的 Props / Emits / Slots 之间存在真实的类型关联，普通联合类型无法准确表达时，可以使用 SFC 泛型：

```vue
<script setup lang="ts" generic="T extends { id: string }">
defineProps<{
  items: T[]
  selected?: T
}>()

const emit = defineEmits<{
  itemSelect: [item: T]
}>()
</script>
```

不要为了“类型更高级”把普通组件泛型化。泛型组件会增加调用方类型理解、IDE 推断和 Template Ref 类型处理成本。

如果需要获取泛型组件实例类型，不能机械使用 `InstanceType<typeof Component>`；按照 Vue 官方说明，需使用 `vue-component-type-helpers` 提供的 `ComponentExposed` 等辅助类型。

# 10. 质量、安全、性能与拆分

## R-QUALITY-001 不允许把不可信字符串作为 Vue Template

- 来源：Vue Security Guide ｜ Style Guide：— ｜ 项目级别：**MUST NOT**

任何用户输入、服务端富文本或外部字符串都不得拼接成组件 `template` 后交给 Vue 编译。

## R-QUALITY-002 用户可控 URL 必须有安全边界

- 来源：Vue Security Guide ｜ Style Guide：— ｜ 项目级别：**MUST**

```vue
<a :href="sanitizedUrl">查看</a>
```

用户提交 URL 的安全处理应优先在服务端完成。前端不能默认认为 `:href` 的自动 attribute escape 可以阻止 `javascript:` 等语义级风险。

## R-QUALITY-003 `target="_blank"` 必须明确处理 opener / referrer 边界

- 来源：Web 安全实践 ｜ Style Guide：— ｜ 项目级别：**MUST**
- 自动检查：`vue/no-template-target-blank`

默认：

```vue
<a
  href="https://example.com"
  target="_blank"
  rel="noopener noreferrer"
>
  打开外部页面
</a>
```

如果业务确实需要保留 Referrer，可经过明确安全评估后使用：

```vue
<a
  href="https://example.com"
  target="_blank"
  rel="noopener"
>
  打开外部页面
</a>
```

例外应限制在最小范围并写明原因。无论是否保留 Referrer，都不要移除 `noopener`。

## R-QUALITY-004 性能优化必须基于真实瓶颈

- 来源：Vue Performance Guide ｜ Style Guide：— ｜ 项目级别：**MUST**

以下能力不是日常“默认优化”：

- `shallowRef()` / `shallowReactive()`；
- `markRaw()`；
- `v-memo`；
- `v-once`；
- 手工缓存；
- 复杂 memoization。

使用前应能回答：

1. 当前瓶颈是什么？
2. profiling / 数据说明在哪里？
3. 优化是否显著增加维护复杂度？

### 不属于本条的情况

当 `shallowRef()` / `markRaw()` 用于**保持外部对象原始 identity、避免代理复杂第三方实例、与外部状态系统集成**时，这是响应式语义 / 正确性边界，参见 `R-REACTIVITY-005`，不要求性能 profiling。

## R-QUALITY-005 组件 SHOULD 按职责与逻辑关注点拆分，而不是按行数

- 来源：Vue Composition API FAQ / Vue Composables Guide / 工程实践 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

`.vue` 文件的理想职责通常是：

```text
组件公共契约
+ UI / Template
+ Feature 组合
+ 少量跨 Feature glue logic
```

优先按职责拆：

- 独立 UI 结构 → 子组件；
- 单一 stateful logical concern → composable；
- 全局 / 跨页面共享状态 → Store；
- 无状态纯逻辑 → utils；
- 数据访问 → API / service 层。

**MUST NOT** 把“超过 N 行”作为唯一或主要拆分依据（`R-SFC-004`）；同样，也不要为了让 `.vue` 看起来很短，就把全部逻辑搬进一个 `useUserPage()`。

可作为 SHOULD 拆分信号：

- 一个组件承担两个以上独立业务职责，或出现两个以上可独立命名的 logical concern；
- 某块 UI 可以独立理解、测试或复用；
- 一组 state / computed / side effects 拥有清晰输入输出和生命周期；
- 状态和副作用被分成多组几乎互不相关的逻辑；
- 需要频繁上下滚动才能理解一个业务流程；
- 修改某一关注点频繁误伤其他关注点（“改 A 容易误伤 B”）。

具体 Composable 组织规则见 `R-SCRIPT-005` ～ `R-SCRIPT-012`。

## R-QUALITY-006 注释解释“为什么”，不要翻译代码

- 来源：项目工程规范 ｜ Style Guide：— ｜ 项目级别：**SHOULD**

不推荐：

```ts
// 设置 loading 为 true
loading.value = true
```

推荐：

```ts
// 请求切换用户时保留旧数据，避免列表闪空；仅更新 loading 状态。
loading.value = true
```

对于复杂兼容逻辑、框架限制、临时 workaround，应注明原因和移除条件。

## R-QUALITY-007 高频列表 / 子组件边界 SHOULD 保持 Props 稳定

- 来源：Vue Performance Guide ｜ Style Guide：— ｜ 项目级别：**SHOULD**

Vue 子组件通常只在接收到的 props 发生变化时更新。对于大列表或高频更新区域，应尽量让传给每个子项的 props 保持稳定。

不理想：

```vue
<ListItem
  v-for="item in list"
  :id="item.id"
  :key="item.id"
  :active-id="activeId"
/>
```

`activeId` 每次变化都会让所有子项接收到变化的 prop。

更稳定：

```vue
<ListItem
  v-for="item in list"
  :id="item.id"
  :key="item.id"
  :active="item.id === activeId"
/>
```

这属于**正向的默认性能设计**，与 `v-memo` / 手工缓存等高级优化不同，不需要先引入复杂度再证明收益。

# 11. 通用 `.vue` 代码模板：单一关注点与多关注点

> 模板用于表达**组织原则**，不是要求所有组件拥有同样数量的状态、watch、生命周期或 composable。生产代码必须删除不需要的部分。

## 11.1 单一逻辑关注点组件模板

当一个组件只有一个明确职责时，不需要为了形式拆 composable。此时可以在 `.vue` 内保持紧凑的：

```text
state → computed → handlers → effects
```

例如：

```vue
<script setup lang="ts">
import { computed, ref, watch } from 'vue'

interface Props {
  initialKeyword?: string
  disabled?: boolean
  minLength?: number
}

const {
  initialKeyword = '',
  disabled = false,
  minLength = 0,
} = defineProps<Props>()

const emit = defineEmits<{
  search: [keyword: string]
}>()

const keyword = ref(initialKeyword)

const canSubmit = computed(() => {
  return !disabled && keyword.value.trim().length >= minLength
})

const handleSubmit = () => {
  if (!canSubmit.value) return
  emit('search', keyword.value.trim())
}

watch(
  () => initialKeyword,
  (value) => {
    keyword.value = value
  },
)
</script>

<template>
  <form
    class="search-form"
    @submit.prevent="handleSubmit"
  >
    <input
      v-model="keyword"
      class="search-form__input"
      type="search"
      :disabled="disabled"
    />

    <button
      class="search-form__submit"
      type="submit"
      :disabled="!canSubmit"
    >
      搜索
    </button>
  </form>
</template>

<style scoped lang="scss">
.search-form {
  display: flex;
  gap: 8px;

  &__input {
    flex: 1;
  }
}
</style>
```

这类组件只有“搜索输入”一个关注点，继续拆 `useSearchForm()` 通常只会增加跳转成本。

## 11.2 多逻辑关注点页面 / 业务组件模板

当一个组件同时包含多个可以独立命名的逻辑关注点时，`.vue` 应优先承担**组件契约 + feature composition + 少量跨关注点 glue logic + UI**。

外部 composable 和类型可以被正常导入，但它们放在哪个目录不属于本规范。若某个关注点（如数据加载）只服务当前组件，也可以写成 local composable，完整写法见 11.3 的“带异步加载与竞态控制的局部 Composable”。

```vue
<script setup lang="ts">
import { computed } from 'vue'

import BaseButton from '@/components/BaseButton/BaseButton.vue'

import UserEditor from './components/UserEditor.vue'
import UserSearchPanel from './components/UserSearchPanel.vue'
import { useUserDetail } from './composables/useUserDetail'
import { useUserForm } from './composables/useUserForm'
import { useUserSearch } from './composables/useUserSearch'

import type { Emits, Props } from './types'

const {
  userId,
  title = '用户详情',
  disabled = false,
} = defineProps<Props>()

const emit = defineEmits<Emits>()

// 关注点 1：用户详情
const {
  detail,
  loading: detailLoading,
  error: detailError,
} = useUserDetail(() => userId)

// 关注点 2：用户搜索
const {
  keyword,
  results,
  loading: searchLoading,
  search,
  reset: resetSearch,
} = useUserSearch()

// 关注点 3：编辑表单
const {
  form,
  dirty,
  submitting,
  submit,
  reset: resetForm,
} = useUserForm(detail)

// 跨关注点 glue logic：保留在组件层更清楚
const canSubmit = computed(() => {
  return (
    !disabled &&
    dirty.value &&
    !submitting.value &&
    detail.value !== null
  )
})

const handleSubmit = async () => {
  if (!canSubmit.value) return

  try {
    const user = await submit()
    emit('submitSuccess', user)
  } catch (error) {
    emit('submitError', error)
  }
}

const handleCancel = () => {
  resetForm()
  resetSearch()
  emit('editCancel')
}
</script>

<template>
  <section class="user-detail">
    <header class="user-detail__header">
      <h1 class="user-detail__title">
        {{ title }}
      </h1>
    </header>

    <UserSearchPanel
      v-model="keyword"
      :results="results"
      :loading="searchLoading"
      @search="search"
    />

    <p
      v-if="detailLoading"
      role="status"
    >
      加载中...
    </p>

    <p
      v-else-if="detailError"
      role="alert"
    >
      用户信息加载失败
    </p>

    <UserEditor
      v-else-if="detail"
      v-model="form"
      :disabled="disabled"
    />

    <footer class="user-detail__footer">
      <BaseButton
        type="button"
        :disabled="!canSubmit"
        @click="handleSubmit"
      >
        保存
      </BaseButton>

      <BaseButton
        type="button"
        variant="secondary"
        @click="handleCancel"
      >
        取消
      </BaseButton>
    </footer>
  </section>
</template>

<style scoped lang="scss">
.user-detail {
  display: flex;
  flex-direction: column;
  gap: 16px;

  &__header,
  &__footer {
    display: flex;
    align-items: center;
  }

  &__footer {
    gap: 8px;
    justify-content: flex-end;
  }
}
</style>
```

这里 `.vue` 本身主要负责：

```text
Props / Emits 契约
+ 多个逻辑关注点的组合
+ 少量跨关注点派生状态和协调逻辑
+ Template / Style
```

不要为了“都写在一个文件里”重新把多个关注点的全部 `ref / computed / watch / lifecycle` 混在同一个主体中；也不要为了形式统一把所有小逻辑都抽成外部 composable。

## 11.3 局部 Composable：组合在前，实现靠后

当逻辑已经形成独立关注点，但仍强依赖当前组件、暂时没有拆文件价值时，可以保留为 local composable。

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'

import type { User } from './types'

// 先展示组件由哪些 feature 组成
const { keyword, results, search } = useSearch()
const { selectedIds, toggleSelection } = useSelection()

const hasSelection = computed(() => selectedIds.value.size > 0)

const handleSearch = () => {
  // executeSearch 自己处理错误，这里有意不等待（R-WATCH-008）
  void search()
}

// 实现细节下沉；function declaration 允许上方先调用
function useSearch() {
  const searchKeyword = ref('')
  const searchResults = ref<User[]>([])

  const executeSearch = async () => {
    // 请求与错误处理：失败写入错误状态，不向外抛出
  }

  return {
    keyword: searchKeyword,
    results: searchResults,
    search: executeSearch,
  }
}

function useSelection() {
  const selection = ref(new Set<string>())

  const toggleSelectionById = (id: string) => {
    // ...
  }

  return {
    selectedIds: selection,
    toggleSelection: toggleSelectionById,
  }
}
</script>
```

如果 local composable 已形成稳定、独立边界，而且继续内联会增加阅读成本，可以外置；具体文件位置由项目结构规范决定。

### 带异步加载与竞态控制的局部 Composable

数据加载是最常见的独立关注点。下面把状态、加载、错误、source 监听、请求竞态控制和 Abort cleanup 全部内聚在一个 local composable 中，并以只读形式暴露（`R-SCRIPT-007` / `R-SCRIPT-009` / `R-SCRIPT-011` / `R-WATCH-004` / `R-WATCH-008`）：

```vue
<script setup lang="ts">
import { onWatcherCleanup, readonly, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'

import { getUserDetail } from '@/api/modules/user'

import type { UserDetail } from '@/types/user'

interface Props {
  userId: string
}

const { userId } = defineProps<Props>()

// 关注点：用户详情
const { detail, loading, error } = useUserDetail(() => userId)

function useUserDetail(source: MaybeRefOrGetter<string>) {
  const detailState = ref<UserDetail | null>(null)
  const loadingState = ref(false)
  const errorState = ref<Error | null>(null)

  // 只允许最后一次请求写入状态：旧请求即使更晚返回也会被丢弃
  let requestVersion = 0

  watch(
    () => toValue(source),
    async (id) => {
      const version = ++requestVersion
      const controller = new AbortController()

      // 必须在首个 await 之前注册：source 变化或组件卸载时中止上一次请求
      onWatcherCleanup(() => {
        controller.abort()
      })

      loadingState.value = true
      errorState.value = null

      try {
        const nextDetail = await getUserDetail(id, { signal: controller.signal })

        // 已过期或已中止（含组件卸载后迟到的响应）的结果不写入
        if (controller.signal.aborted || version !== requestVersion) return
        detailState.value = nextDetail
      } catch (cause) {
        // 被中止或已过期的请求不写入错误状态
        if (controller.signal.aborted || version !== requestVersion) return

        errorState.value = cause instanceof Error ? cause : new Error('Unknown request error')
      } finally {
        if (version === requestVersion) {
          loadingState.value = false
        }
      }
    },
    { immediate: true },
  )

  return {
    detail: readonly(detailState),
    loading: readonly(loadingState),
    error: readonly(errorState),
  }
}
</script>

<template>
  <section class="user-detail-card">
    <p
      v-if="loading"
      role="status"
    >
      加载中...
    </p>

    <p
      v-else-if="error"
      role="alert"
    >
      用户信息加载失败
    </p>

    <h2
      v-else-if="detail"
      class="user-detail-card__name"
    >
      {{ detail.name }}
    </h2>
  </section>
</template>

<style scoped lang="scss">
.user-detail-card {
  display: grid;
  gap: 8px;
}
</style>
```

这个 local composable 自己拥有：状态、加载、错误、source 监听、请求竞态控制和 Abort cleanup，因此是一个完整、高内聚的逻辑关注点；组件主体只需要消费它的只读结果。

# 12. 版本相关的 SFC 已知边界

> 本章不重复定义规则，只记录随 Vue patch / minor 变化的边界；版本与等价方案总表见 0.7。Vue 3.5 的已知问题只约束相关版本，不能据此排除其他 Vue 3 项目。

| 边界 | 当前结论 | 对应规则 |
| --- | --- | --- |
| `useTemplateRef()` + 普通 `v-for` | Vue 3.5+ 官方支持 | `R-TEMPLATE-006` |
| `useTemplateRef()` + 动态列表 / slot + `v-for` | Vue 3.5 系列存在已知 edge case，应验证当前 patch；必要时函数 ref / 局部 workaround | `R-TEMPLATE-006` |
| `v-for` Template Ref 数组顺序 | **不保证**与源数组顺序一致 | `R-TEMPLATE-006` |
| 顶层 `await` | 会生成 `async setup()`；当前需配合 `<Suspense>`，且 `<Suspense>` 仍为实验能力 | `R-SCRIPT-010` |
| 泛型组件 Template Ref | `InstanceType` 不适用于泛型 SFC，需要 `ComponentExposed` 等辅助类型 | `R-TS-007` |

这些条目属于 Vue 版本相关的 SFC 行为边界；升级 Vue 后应重新核对对应官方文档与当前版本行为。

相关 Vue Core 一手 issue：

- `useTemplateRef` + slot / `v-for` 数组收集边界：<https://github.com/vuejs/core/issues/12489>
- `useTemplateRef` 返回 `ShallowRef` 对部分 `v-for` 更新响应性的影响：<https://github.com/vuejs/core/issues/12731>
- 动态 `v-for` 中 `useTemplateRef` 数组更新问题（上述问题的相关/重复报告）：<https://github.com/vuejs/core/issues/13741>

# 13. `.vue` 文件提交前检查清单

提交前快速检查：

- [ ] 脚本形式是否符合项目版本、语言与组件范式，是否没有为规范强行升级或迁移？（R-SFC-001、0.7）
- [ ] Block 是否按 `script → template → style` 排列？（R-SFC-002）
- [ ] 组件文件是否 PascalCase + 多单词？（R-NAME-001、R-NAME-002）
- [ ] Props / Emits / Slots / Model 契约是否明确？（R-CONTRACT-001、005、006、007）
- [ ] 对象类型 `defineModel()` 是否避免无意直接修改父级共享对象的嵌套属性？（R-CONTRACT-010）
- [ ] 可选 Boolean Prop 是否明确“未传”和 `false` 是否同义？（R-CONTRACT-011）
- [ ] `defineModel()` modifiers / get / set 是否只承担清晰、可预测的契约转换？（R-CONTRACT-012）
- [ ] Props / Emits、Provide / Inject、Store 的状态通道是否与作用域匹配？（R-CONTRACT-013）
- [ ] Props / Emits 等类型是否按归属放置，而不是机械全部内联或全部外置？（R-CONTRACT-002）
- [ ] 自定义事件是否无意与原生 DOM 事件重名？（R-NAME-008）
- [ ] 是否存在修改 Props？（R-CONTRACT-004）
- [ ] 是否错误解构了 `reactive()`？（R-REACTIVITY-002）
- [ ] `computed` 是否保持纯函数？（R-REACTIVITY-003）
- [ ] 是否把派生状态错误写成 watch？（R-WATCH-005）
- [ ] 异步 watch 是否处理竞态 / cleanup？（R-WATCH-004）
- [ ] 异步事件处理是否有明确错误归属，避免无意的 unhandled rejection？（R-WATCH-008）
- [ ] Template 是否存在复杂业务表达式？（R-TEMPLATE-001）
- [ ] `v-for` 是否有稳定 key？（R-TEMPLATE-003）
- [ ] 是否出现 `v-if + v-for` 同元素？（R-TEMPLATE-002）
- [ ] Template Ref 是否选择了当前版本支持的方案？`v-for` ref 是否错误依赖数组顺序？（R-TEMPLATE-006）
- [ ] 多根节点 / wrapper 组件的 `$attrs` 是否落在正确位置？（R-CONTRACT-009）
- [ ] 是否存在未经审查的 `v-html` / 动态 URL？`target="_blank"` 是否正确设置 `rel`？（R-TEMPLATE-010、R-QUALITY-002、R-QUALITY-003）
- [ ] 可点击元素是否具有正确语义和键盘可访问性？（R-TEMPLATE-007）
- [ ] 图片是否有正确 `alt`？（R-TEMPLATE-009）
- [ ] 样式是否默认 scoped，是否滥用 `:deep()` / `!important`，是否混入旧式 `>>>` / `/deep/` / `::v-deep`？（R-STYLE-001、004、005、007）
- [ ] `v-if` / `v-show` 是否与实际切换频率和初始化成本匹配？（R-TEMPLATE-011）
- [ ] 高频列表 / 子组件边界的 Props 是否能保持稳定，避免无意义地让所有子项更新？（R-QUALITY-007）
- [ ] 是否存在没有真实瓶颈依据的“性能优化”？（R-QUALITY-004）
- [ ] 组件是否承担过多职责？（R-QUALITY-005）
- [ ] 多关注点组件是否按 logical concern 组织，而不是按 API 类型全局分组？（R-SCRIPT-001、R-SCRIPT-005）
- [ ] 使用 Composition API 时，local `useXxx` 与普通函数是否按语义组织？Options API 方法是否保持所需的 `this` 语义？（R-SCRIPT-013）
- [ ] `useXxx` 是否真的有清晰关注点、最小公开接口和完整 cleanup？（R-SCRIPT-006、R-SCRIPT-009）
- [ ] 若使用顶层 `await`，是否明确配置 `<Suspense>` 边界、fallback 与错误处理？（R-SCRIPT-010）

# 14. 官方依据

以下资料为本规范主要依据，后续升级规范时优先重新核验这些一手来源：

- Vue Style Guide  
  https://vuejs.org/style-guide/
- Vue `<script setup>`  
  https://vuejs.org/api/sfc-script-setup
- Vue Props  
  https://vuejs.org/guide/components/props
- Vue Component Events  
  https://vuejs.org/guide/components/events
- Vue Component `v-model`  
  https://vuejs.org/guide/components/v-model
- Vue Fallthrough Attributes  
  https://vuejs.org/guide/components/attrs
- Vue Reactivity Fundamentals  
  https://vuejs.org/guide/essentials/reactivity-fundamentals
- Vue Computed Properties  
  https://vuejs.org/guide/essentials/computed
- Vue Watchers  
  https://vuejs.org/guide/essentials/watchers
- Vue Template Refs  
  https://vuejs.org/guide/essentials/template-refs
- Vue Composition API Helpers (`useTemplateRef` / `useId`)  
  https://vuejs.org/api/composition-api-helpers
- Vue TypeScript with Composition API  
  https://vuejs.org/guide/typescript/composition-api
- Vue Composables Guide  
  https://vuejs.org/guide/reusability/composables
- Vue Composition API FAQ  
  https://vuejs.org/guide/extras/composition-api-faq
- Vue Glossary（Composable）  
  https://vuejs.org/glossary/#composable
- Vue Accessibility  
  https://vuejs.org/guide/best-practices/accessibility
- Vue Security  
  https://vuejs.org/guide/best-practices/security
- Vue Performance  
  https://vuejs.org/guide/best-practices/performance
- Vue Conditional Rendering  
  https://vuejs.org/guide/essentials/conditional
- Vue Provide / Inject  
  https://vuejs.org/guide/components/provide-inject
- Vue Reactivity Advanced API  
  https://vuejs.org/api/reactivity-advanced
- Vue SFC CSS Features  
  https://vuejs.org/api/sfc-css-features
