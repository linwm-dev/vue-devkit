import { defineConfig, devices } from '@playwright/test';

import type { Project } from '@playwright/test';

export interface PlaywrightOptions {
  /** 预览服务端口：与开发服务器的 VITE_PORT 及其他项目错开。 */
  port: number;
  /** 与 env/.env 的 VITE_BASE_URL 一致的部署基路径，如 /admin/。 */
  basePath: string;
  /** 用于 E2E 的构建脚本，默认 'build:dev'。 */
  buildScript?: string;
  /** vite preview 使用的 mode，默认 'dev'。 */
  mode?: string;
  /** 测试设备，默认桌面 Chrome（desktopProject()）；App 内嵌页面用 mobileProject()。 */
  project?: Project;
  /** 浏览器语言，默认 'zh-CN'。 */
  locale?: string;
  /** 浏览器时区（IANA 名称），默认 'UTC'。 */
  timezoneId?: string;
}

/**
 * 使用本机安装的 Google Chrome（channel: 'chrome'），不需要下载 Playwright 自带的浏览器；
 * 没有安装 Chrome 时先执行 `pnpm exec playwright install chromium`，并设置环境变量 E2E_BROWSER=chromium。
 */
const browserChannel = () => (process.env.E2E_BROWSER === 'chromium' ? {} : { channel: 'chrome' });

/** 桌面 Chrome。 */
export const desktopProject = (): Project => ({
  name: 'desktop',
  use: { ...devices['Desktop Chrome'], ...browserChannel() },
});

/**
 * 模拟 App 内嵌 WebView 的移动端设备：Pixel 7 的触摸与设备像素比。
 * @param viewport 按设计稿调整的视口；不传时使用 Pixel 7 的默认视口
 */
export const mobileProject = (viewport?: { width: number; height: number }): Project => ({
  name: 'mobile',
  use: { ...devices['Pixel 7'], ...browserChannel(), ...(viewport && { viewport }) },
});

/**
 * E2E 测试配置：
 * - 先构建，再用 `vite preview` 测试打包后的页面（比开发服务器按需编译快，也更接近线上产物）；
 *   预览服务只监听 127.0.0.1，测试期间不暴露到局域网。
 * - 默认不复用已在运行的服务（复用会跳过构建，测到旧产物）；确认已是最新产物时设 E2E_REUSE_SERVER=1。
 * - 多个 Chrome 同时加载产物会争用资源，默认 2 个并发（E2E_WORKERS 调整）；不自动重试，偶发失败直接暴露。
 * - 测试文件放在 e2e/；需要隔离后端时在 e2e/support 中用 page.route 统一拦截接口与外部资源（预设不内置拦截，
 *   serviceWorkers: 'block' 只阻止 Service Worker，不拦截普通请求）；
 *   失败时保留 trace 与截图，报告输出到 playwright-report/。
 */
export const createPlaywrightConfig = ({
  port,
  basePath,
  buildScript = 'build:dev',
  mode = 'dev',
  project = desktopProject(),
  locale = 'zh-CN',
  timezoneId = 'UTC',
}: PlaywrightOptions) => {
  const baseURL = `http://127.0.0.1:${port}${basePath}`;
  return defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    workers: Number(process.env.E2E_WORKERS) || 2,
    forbidOnly: !!process.env.CI,
    retries: 0,
    reporter: [['list'], ['html', { open: 'never' }]],
    expect: { timeout: 10_000 },
    use: {
      baseURL,
      locale,
      timezoneId,
      serviceWorkers: 'block',
      trace: 'retain-on-failure',
      screenshot: 'only-on-failure',
    },
    projects: [project],
    webServer: {
      command: `pnpm ${buildScript} && pnpm exec vite preview --mode ${mode} --host 127.0.0.1 --port ${String(port)} --strictPort`,
      url: baseURL,
      reuseExistingServer: process.env.E2E_REUSE_SERVER === '1',
      // 包含一次完整构建
      timeout: 240_000,
    },
  });
};
