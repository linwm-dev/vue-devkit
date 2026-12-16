import { createI18n } from 'vue-i18n';

import { enUS } from './locales/enUS';
import { zhCN } from './locales/zhCN';

/** 词条结构以中文词条为准，其他语言必须提供相同的键。 */
type MessageSchema = typeof zhCN;

export const i18n = createI18n<[MessageSchema], 'zh-CN' | 'en-US', false>({
  // Composition API 模式，与 vite.config.ts 中关闭 Legacy API 的编译开关一致。
  // vue-i18n 11 已将该选项标记为废弃（12 移除 Legacy API 后删除本行）；在此之前显式声明，测试环境未注入编译开关时同样生效。
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 升级到 vue-i18n 12 前需要显式关闭 Legacy 模式
  legacy: false,
  locale: 'zh-CN',
  fallbackLocale: 'zh-CN',
  messages: { 'zh-CN': zhCN, 'en-US': enUS },
});
