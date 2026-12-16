/** 构建时间（YYYY-MM-DD HH:mm:ss），由 vite.config.ts 注入，用于确认加载的是哪一次构建。 */
declare const __APP_BUILD_TIME__: string;

/** env/ 目录中声明、浏览器端代码会用到的环境变量。 */
interface ImportMetaEnv {
  readonly VITE_ENV: 'dev' | 'test' | 'prod';
  readonly VITE_ROUTER_MODE: 'hash' | 'history';
}
