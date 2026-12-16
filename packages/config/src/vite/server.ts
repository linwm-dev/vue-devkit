import type { ServerOptions } from 'vite';

export interface DevServerOptions {
  /** 端口；未配置时使用 Vite 默认端口。 */
  port: number | undefined;
  /** 启动后自动打开浏览器。 */
  open: boolean;
  /** 端口被占用时直接报错，而不是换用下一个端口。 */
  strictPort?: boolean;
  /** 启动后预先转换的文件，缩短首次打开页面的等待。 */
  warmupFiles?: string[];
}

/**
 * 开发服务器：允许通过局域网 IP 访问（真机调试、同事联调）。
 * 接口请求由前端直接发往环境变量中的接口地址，不经过本地代理，因此不配置 proxy；确需代理的项目在 vite.config.ts 中追加。
 * vite preview 未单独配置 host 时沿用这里的 host，同样可以通过局域网访问。
 */
export const createServerOptions = ({
  port,
  open,
  strictPort,
  warmupFiles = ['./src/main.ts', './src/App.vue'],
}: DevServerOptions): ServerOptions => ({
  host: true,
  port,
  ...(strictPort !== undefined && { strictPort }),
  open,
  warmup: { clientFiles: warmupFiles },
});
