/**
 * 构建时间常量 __APP_BUILD_TIME__（YYYY-MM-DD HH:mm:ss）：构建时固化进产物，开发模式为本次开发服务器启动时间。
 * 用于确认浏览器或 WebView 加载的是哪一次构建。项目的 src/vite-env.d.ts 需要声明 `declare const __APP_BUILD_TIME__: string`。
 * @param options.timeZone 显示时间所用的时区（IANA 名称），默认 'UTC'
 * @param options.now 构建时刻，默认当前时间（测试时传入固定值）
 */
export const createBuildTimeDefine = ({
  timeZone = 'UTC',
  now = Date.now(),
}: { timeZone?: string; now?: number } = {}) => {
  // sv-SE 的日期格式恰好是 YYYY-MM-DD HH:mm:ss，避免手工拼接各个字段
  const formatted = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  return { __APP_BUILD_TIME__: JSON.stringify(formatted) };
};

/**
 * vue-i18n 编译开关（官方建议显式声明以便 tree-shaking，值必须是布尔字面量）：
 * 不使用 <i18n-t> 等组件与 v-t 指令时关闭完整安装；Composition API 模式关闭 Legacy API；
 * 词条为普通对象、运行时编译，保留消息编译器。
 */
export const createVueI18nDefine = () => ({
  __VUE_I18N_FULL_INSTALL__: false,
  __VUE_I18N_LEGACY_API__: false,
  __INTLIFY_PROD_DEVTOOLS__: false,
  __INTLIFY_DROP_MESSAGE_COMPILER__: false,
});
