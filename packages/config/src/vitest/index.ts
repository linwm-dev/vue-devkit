import { resolve } from 'node:path';
import vue from '@vitejs/plugin-vue';
import { mergeConfig } from 'vitest/config';

import type { ViteUserConfig } from 'vitest/config';

export interface VitestOptions {
  /** 项目根目录（vitest.config.ts 所在目录，传 import.meta.dirname），用于 @ 别名。 */
  root: string;
  /**
   * DOM 测试的页面地址，与部署基路径一致，依赖地址计算的逻辑在测试中才与运行时相同。
   * 域名使用 .test 保留域名，不会解析到真实主机，如 'https://app.example.test/admin/'。
   */
  pageUrl: string;
  /**
   * 测试进程固定的时区（IANA 名称），保证日期计算在任何机器上结果一致，默认 'UTC'。
   * 业务按某个时区展示日期时，设为该时区。
   */
  timezone?: string;
}

/** 统计覆盖率（istanbul 插桩）时转换明显变慢，需要放宽超时并减少并发。 */
const isCoverageRun = process.argv.some(arg => arg.startsWith('--coverage'));

/**
 * 单元与组件测试配置。项目用第二个参数补充自己的环境变量、覆盖率门槛等，按 Vite 的 mergeConfig 合并。
 * 不复用 vite.config.ts：那里的环境变量校验、plugin-legacy 等构建期能力与单元测试无关，复用只会拖慢启动。
 *
 * - 测试文件放在被测文件同级的 `__tests__/` 目录，命名为 `<被测文件名>.spec.ts`（TSX 组件可用 .spec.tsx，
 *   此时在第二个参数中加入 @vitejs/plugin-vue-jsx）；
 *   构建配置与脚本的测试放在 `vite/__tests__/`、`scripts/__tests__/`。
 * - 默认在 node 环境运行；依赖 DOM 的测试在文件顶部写 `@vitest-environment happy-dom` 单独指定。
 * - 覆盖率只在 `pnpm test --coverage` 时统计，报告输出到 coverage/。
 */
export const createVitestConfig = (
  { root, pageUrl, timezone = 'UTC' }: VitestOptions,
  overrides: ViteUserConfig = {},
): ViteUserConfig => {
  // 必须在主进程设置：线程池中的 worker 共享进程时区，在 worker 内或 test.env 中改 TZ 不生效
  process.env.TZ = timezone;
  const base: ViteUserConfig = {
    plugins: [vue()],
    resolve: { alias: { '@': resolve(root, 'src') } },
    // 构建时间由 vite.config.ts 注入，测试固定为一个可识别的假值
    define: { __APP_BUILD_TIME__: JSON.stringify('2000-01-01 00:00:00') },
    test: {
      include: [
        'src/**/__tests__/**/*.spec.{ts,tsx}',
        'vite/**/__tests__/**/*.spec.ts',
        'scripts/**/__tests__/**/*.spec.ts',
      ],
      setupFiles: ['src/test-utils/setup.ts'],
      environment: 'node',
      // 组件测试首次导入页面与组件库时需要现场转换，留足余量避免偶发超时
      testTimeout: isCoverageRun ? 60_000 : 30_000,
      // 线程池比默认的子进程池快一倍以上（Windows 实测）；仍保持每个文件隔离，vi.mock 不会在文件之间串用
      pool: 'threads',
      ...(isCoverageRun && { maxWorkers: 4 }),
      // 每个用例前还原间谍、清空桩的调用记录，结束后还原 stubEnv / stubGlobal，不依赖用例自己清理
      restoreMocks: true,
      clearMocks: true,
      unstubEnvs: true,
      unstubGlobals: true,
      environmentOptions: {
        happyDOM: {
          url: pageUrl,
          settings: {
            // 测试不访问网络：iframe、外部脚本都不加载；被禁用的加载按成功处理，不在控制台输出加载错误
            navigation: { disableChildFrameNavigation: true },
            disableJavaScriptFileLoading: true,
            handleDisabledFileLoadingAsSuccess: true,
          },
        },
      },
      // 样式文件替换为空模块，组件的 <style> 不参与编译
      css: { include: [] },
      coverage: {
        // istanbul 会插桩所有匹配的文件，未被测试加载的文件也按真实行数计入，避免只统计已执行文件而掩盖缺口
        provider: 'istanbul',
        include: ['src/**/*.{ts,tsx,vue}'],
        exclude: [
          'src/**/__tests__/**',
          'src/test-utils/**',
          'src/**/*.d.ts',
          'src/**/types/**',
          // 应用入口由 E2E 覆盖
          'src/main.ts',
        ],
        reporter: ['text-summary', 'html', 'json-summary'],
        reportsDirectory: 'coverage',
      },
    },
  };
  return mergeConfig(base, overrides);
};
