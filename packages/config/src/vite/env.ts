import { loadEnv } from 'vite';

/** 路由模式：hash 使用 createWebHashHistory，history 使用 createWebHistory。 */
export const ROUTER_MODES = ['hash', 'history'] as const;
export type RouterMode = (typeof ROUTER_MODES)[number];

/** 接口地址允许的协议（URL.protocol 的取值带冒号）。 */
const ORIGIN_PROTOCOLS = ['http:', 'https:'];

/**
 * 部署基路径：以 / 开头的绝对路径，如 / 或 /admin/。
 * 基路径同时传给 Vite 的 base 与 vue-router 的 history，因此不支持相对基路径（./）与完整 URL（CDN 地址）。
 * 路径段只允许字母、数字与 - _ . ~，排除空格、?、#、%、连续的 // 以及 . / .. 这类相对段。
 */
const BASE_URL_WITH_SLASH = /^\/(?:(?!\.\.?\/)[\w.~-]+\/)*$/;
/** 允许省略结尾 / 的写法（如 /console），用于部署方约定不带结尾 / 的项目。 */
const BASE_URL_OPTIONAL_SLASH = /^\/(?:(?!\.\.?\/)[\w.~-]+\/)*(?!\.\.?$)[\w.~-]*$/;

const formatChoices = (choices: readonly string[]): string => choices.join(' / ');

export interface EnvReaderOptions {
  /** 支持的环境名，与 env/.env.<mode> 一一对应，同时是构建输出目录名，如 ['dev', 'test', 'zh', 'us']。 */
  envs: readonly string[];
}

/**
 * 地址类的值可能被误写入账号、令牌等敏感信息，报错时只显示协议与主机，不回显原值（终端与 CI 日志会留存）。
 */
const describeUrlValue = (value: string): string => {
  const url = URL.parse(value);
  return url ? `${url.protocol}//${url.host}…（其余部分已隐藏）` : '（无法解析，原值已隐藏）';
};

/**
 * 环境变量读取器：读取 env/.env 与 env/.env.<mode> 合并后的原始值，按类型校验。
 * 配置有误时直接报错终止（含变量名、合法取值，非敏感的值同时显示当前值），避免带着错误配置启动或构建。
 * 校验的是浏览器端拿到的原始字符串，不做去空白等改写：首尾带空白直接报错。
 * @param mode Vite 的 mode（--mode 指定的环境名）
 * @param envDir 环境变量文件目录
 */
export const createEnvReader = (mode: string, envDir: string, { envs }: EnvReaderOptions) => {
  // loadEnv 会合并同名的 process.env 变量（如 build:analyze 在命令行传入的 VITE_REPORT），进程环境变量优先。
  const raw = loadEnv(mode, envDir);
  const fail = (message: string): never => {
    throw new Error(`[env] mode "${mode}"：${message}（见 env/.env 与 env/.env.${mode}）`);
  };

  /** 读取原始值，未设置或为空字符串时返回 undefined；首尾带空白报错。 */
  const readRaw = (name: string): string | undefined => {
    const value = raw[name];
    if (!value) return undefined;
    return value === value.trim()
      ? value
      : fail(`${name} 首尾不能有空白字符（浏览器端按原值读取）`);
  };

  const readString = (name: string): string =>
    readRaw(name) ?? fail(`缺少 ${name}，请用 --mode 指定 ${formatChoices(envs)}`);

  /** 只能取固定几个值之一（大小写敏感，与浏览器端按原始字符串比较一致）。 */
  const readChoice = <T extends string>(name: string, choices: readonly T[]): T => {
    const value = readString(name);
    const choice = choices.find(item => item === value);
    return choice ?? fail(`${name} 只能是 ${formatChoices(choices)}，当前为 "${value}"`);
  };

  const readBoolean = (name: string): boolean => {
    const value = readRaw(name);
    if (!value || value === 'false') return false;
    if (value === 'true') return true;
    return fail(`${name} 只能是 true 或 false，当前为 "${value}"`);
  };

  const readPort = (name: string): number | undefined => {
    const value = readRaw(name);
    if (!value) return undefined;
    // 只接受十进制整数：Number() 会把 1e3、0x50 等写法也当作数字
    const port = /^\d+$/.test(value) ? Number(value) : Number.NaN;
    return Number.isInteger(port) && port > 0 && port < 65536
      ? port
      : fail(`${name} 不是有效端口号（1 ~ 65535），当前为 "${value}"`);
  };

  const readPositiveNumber = (name: string): number => {
    const value = readString(name);
    const number = Number(value);
    return Number.isFinite(number) && number > 0
      ? number
      : fail(`${name} 必须是正数，当前为 "${value}"`);
  };

  /**
   * 部署基路径。
   * @param trailingSlash 'required'：必须以 / 结尾（默认）；'optional'：允许省略结尾的 /
   */
  const readBaseUrl = (
    name: string,
    trailingSlash: 'required' | 'optional' = 'required',
  ): string => {
    const value = readString(name);
    const pattern = trailingSlash === 'required' ? BASE_URL_WITH_SLASH : BASE_URL_OPTIONAL_SLASH;
    const shape = trailingSlash === 'required' ? '以 / 开头并以 / 结尾' : '以 / 开头';
    return pattern.test(value)
      ? value
      : fail(`${name} 必须是${shape}的绝对路径（如 / 或 /admin/），当前为 "${value}"`);
  };

  /**
   * http(s) 源地址：协议 + 域名 + 可选端口，末尾不带 /，不带路径、查询参数、片段与账号。
   * 逐项检查而不是与 url.origin 比较字符串：URL 解析会去掉默认端口并把域名转成小写，这些写法本身合法。
   * 查询参数与片段按原始字符串判断：只有 ? 或 # 而没有内容时 URL 的 search / hash 为空，会被漏掉。
   */
  const readOrigin = (name: string): string => {
    const value = readString(name);
    const url = URL.parse(value);
    if (!url) return fail(`${name} 不是有效 URL，当前为 ${describeUrlValue(value)}`);
    if (!ORIGIN_PROTOCOLS.includes(url.protocol)) {
      return fail(`${name} 只能使用 http 或 https 协议，当前为 ${describeUrlValue(value)}`);
    }
    const isOrigin =
      url.pathname === '/' &&
      !value.endsWith('/') &&
      !url.username &&
      !url.password &&
      !/[?#]/.test(value);
    return isOrigin
      ? value
      : fail(
          `${name} 只能是协议加域名（可带端口，如 https://api.example.com:1443），不能带路径、末尾的 /、查询参数、# 片段或账号，当前为 ${describeUrlValue(value)}`,
        );
  };

  return {
    /** Vite 的 mode。 */
    mode,
    fail,
    readRaw,
    readString,
    readChoice,
    readBoolean,
    readPort,
    readPositiveNumber,
    readBaseUrl,
    readOrigin,
  };
};

export type EnvReader = ReturnType<typeof createEnvReader>;

/** 各项目共有的环境变量（经转换与校验）。项目在此基础上追加自己的变量。 */
export interface CommonEnv {
  /** 环境名，同时是构建输出目录：dist/<VITE_ENV>。 */
  VITE_ENV: string;
  /** 部署基路径。 */
  VITE_BASE_URL: string;
  /** 路由模式；构建配置本身不使用，在这里校验是为了让非法值在启动或构建时失败。 */
  VITE_ROUTER_MODE: RouterMode;
  /** 开发服务器端口；未配置时使用 Vite 默认端口。 */
  VITE_PORT: number | undefined;
  /** 启动开发服务器后自动打开浏览器。 */
  VITE_OPEN: boolean;
  /** 开发服务器启用 Vue DevTools。 */
  VITE_DEVTOOLS: boolean;
  /** 构建时移除 console.log（console.warn / error 保留）。 */
  VITE_REMOVE_CONSOLE: boolean;
  /** 生成打包分析报告；只由 pnpm build:analyze 在命令行传入，不写进 .env 文件。 */
  VITE_REPORT: boolean;
}

/**
 * VITE_ENV 决定产物目录，--mode 决定读取哪个 .env 文件，二者必须一致：
 * 否则命令行或进程环境变量覆盖 VITE_ENV 后，会用一个环境的配置构建到另一个环境的目录。
 */
const readEnvName = (reader: EnvReader, envs: readonly string[]): string => {
  const env = reader.readChoice('VITE_ENV', envs);
  return env === reader.mode
    ? env
    : reader.fail(
        `VITE_ENV（${env}）与 --mode（${reader.mode}）不一致，检查 env/.env.${reader.mode} 或进程环境变量`,
      );
};

/**
 * 读取各项目共有的环境变量。
 * @param reader createEnvReader 的返回值
 * @param envs 支持的环境名
 * @param baseUrlTrailingSlash 基路径结尾 / 的要求，见 readBaseUrl
 */
export const readCommonEnv = (
  reader: EnvReader,
  envs: readonly string[],
  baseUrlTrailingSlash: 'required' | 'optional' = 'required',
): CommonEnv => ({
  VITE_ENV: readEnvName(reader, envs),
  VITE_BASE_URL: reader.readBaseUrl('VITE_BASE_URL', baseUrlTrailingSlash),
  VITE_ROUTER_MODE: reader.readChoice('VITE_ROUTER_MODE', ROUTER_MODES),
  VITE_PORT: reader.readPort('VITE_PORT'),
  VITE_OPEN: reader.readBoolean('VITE_OPEN'),
  VITE_DEVTOOLS: reader.readBoolean('VITE_DEVTOOLS'),
  VITE_REMOVE_CONSOLE: reader.readBoolean('VITE_REMOVE_CONSOLE'),
  VITE_REPORT: reader.readBoolean('VITE_REPORT'),
});
