// postcss-px-to-viewport 没有官方类型声明，这里只声明 vite/css.ts 用到的入口。
declare module 'postcss-px-to-viewport' {
  import type { Plugin } from 'postcss';

  interface PxToViewportOptions {
    unitToConvert?: string;
    viewportWidth?: number;
    unitPrecision?: number;
    propList?: string[];
    viewportUnit?: string;
    fontViewportUnit?: string;
    selectorBlackList?: (string | RegExp)[];
    minPixelValue?: number;
    mediaQuery?: boolean;
    replace?: boolean;
    exclude?: RegExp | RegExp[];
    landscape?: boolean;
  }

  const pxToViewport: (options?: PxToViewportOptions) => Plugin;
  export default pxToViewport;
}
