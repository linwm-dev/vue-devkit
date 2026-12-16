// Vite 配置的组装零件。项目的 vite.config.ts 负责组装，项目特有的部分（环境变量、别名、分包）留在项目里。
export { createBuildOptions, fromPackages, getPackageName } from './build.ts';
export type { BuildPresetOptions } from './build.ts';
export { createCssOptions, createViewportOptions } from './css.ts';
export type { CssPresetOptions, ViewportOptions } from './css.ts';
export { createBuildTimeDefine, createVueI18nDefine } from './define.ts';
export { createEnvReader, readCommonEnv, ROUTER_MODES } from './env.ts';
export type { CommonEnv, EnvReader, EnvReaderOptions, RouterMode } from './env.ts';
export { createPlugins, loadBrowserTargets } from './plugins.ts';
export type { ElementPlusOptions, PluginPresetOptions } from './plugins.ts';
export { createServerOptions } from './server.ts';
export type { DevServerOptions } from './server.ts';
