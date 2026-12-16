/**
 * 极简 glob 匹配，语义与 ESLint flat config 的 files / ignores 一致的常用子集：
 * `**` 跨目录、`*` 与 `?` 不跨目录、`{a,b}` 多选一；路径使用 / 分隔、相对配置根目录。
 * 只服务于本预设内部（导入边界与例外核对），不引入额外依赖。
 */
const cache = new Map<string, RegExp>();

const escape = (char: string) => (/[\\^$.|+()[\]{}]/.test(char) ? `\\${char}` : char);

const toRegExp = (pattern: string): RegExp => {
  const cached = cache.get(pattern);
  if (cached) return cached;
  let source = '';
  let braceDepth = 0;
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern.charAt(index);
    if (char === '*' && pattern.charAt(index + 1) === '*') {
      // "**/" 匹配零个或多个目录；末尾的 "**" 匹配任意剩余部分
      const slash = pattern.charAt(index + 2) === '/';
      source += slash ? '(?:.*/)?' : '.*';
      index += slash ? 2 : 1;
    } else if (char === '*') {
      source += '[^/]*';
    } else if (char === '?') {
      source += '[^/]';
    } else if (char === '{') {
      braceDepth += 1;
      source += '(?:';
    } else if (char === '}' && braceDepth > 0) {
      braceDepth -= 1;
      source += ')';
    } else if (char === ',' && braceDepth > 0) {
      source += '|';
    } else {
      source += escape(char);
    }
  }
  const regExp = new RegExp(`^${source}$`);
  cache.set(pattern, regExp);
  return regExp;
};

/** 路径是否匹配 glob（不以 / 开头的相对路径）。 */
export const matchesGlob = (path: string, pattern: string): boolean =>
  toRegExp(pattern.replace(/^\.\//, '')).test(path);

export const matchesAny = (path: string, patterns: readonly string[]): boolean =>
  patterns.some(pattern => matchesGlob(path, pattern));
