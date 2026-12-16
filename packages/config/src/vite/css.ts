import type { CSSOptions } from 'vite';

export interface ViewportOptions {
  /** 设计稿宽度（px），如 375。 */
  designWidth: number;
  /** 不做 px → vw 转换的标记类名，默认 'ignore-vw'（加在组件根元素上，样式写成 `.block.ignore-vw { ... }`）。 */
  ignoreSelector?: string;
}

export interface CssPresetOptions {
  /** 注入到每个 SCSS 文件开头的内容，如 '@use "@/styles/_variables.scss" as *;'。 */
  sassAdditionalData?: string;
  /** 移动端页面按设计稿宽度把 px 转为 vw（需安装 postcss-px-to-viewport），第三方库样式保持原样。 */
  viewport?: ViewportOptions;
}

/** px → vw 换算选项，同时供 Vitest 等需要相同换算的场景使用。 */
export const createViewportOptions = (designWidth: number, ignoreSelector = 'ignore-vw') => ({
  unitToConvert: 'px',
  viewportWidth: designWidth,
  unitPrecision: 5,
  propList: ['*'],
  viewportUnit: 'vw',
  fontViewportUnit: 'vw',
  selectorBlackList: [ignoreSelector],
  minPixelValue: 1,
  mediaQuery: false,
  exclude: [/node_modules/],
});

/** 样式配置：Sass 注入与（移动端）px → vw 转换。 */
export const createCssOptions = async ({
  sassAdditionalData,
  viewport,
}: CssPresetOptions = {}): Promise<CSSOptions> => {
  const postcssPlugins = [];
  if (viewport) {
    const { default: pxToViewport } = await import('postcss-px-to-viewport');
    postcssPlugins.push(
      pxToViewport({
        ...createViewportOptions(viewport.designWidth, viewport.ignoreSelector),
        replace: true,
        landscape: false,
      }),
    );
  }
  return {
    ...(postcssPlugins.length > 0 && { postcss: { plugins: postcssPlugins } }),
    ...(sassAdditionalData && {
      preprocessorOptions: { scss: { additionalData: sassAdditionalData } },
    }),
  };
};
