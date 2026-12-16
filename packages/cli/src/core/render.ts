import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CLI_ROOT } from './baseline.ts';

import type { Baseline } from './baseline.ts';

/**
 * 文件归属：
 * - managed：工具链托管，升级时覆盖，check 时内容必须与模板一致（项目要改就登记到 ownedFiles 接管）；
 * - merged：两边都会改，升级时只合并工具链负责的部分（如 .gitignore 补齐缺少的行）；
 * - seed：只在创建时生成，之后完全归项目所有。
 */
export type FileOwnership = 'managed' | 'merged' | 'seed';

export interface RenderedFile {
  content: string;
  ownership: FileOwnership;
}

/** 模板中可用的条件与变量。 */
export type TemplateContext = Record<string, string | boolean>;

/** package.json 片段中依赖版本写 "baseline"，渲染时替换为基线版本（单项目）或 catalog:（monorepo）。 */
export const BASELINE_PLACEHOLDER = 'baseline';

export const TEMPLATES_DIR = fileURLToPath(new URL('templates/', CLI_ROOT));

interface LayerMeta {
  managed?: string[];
  merged?: string[];
}

/**
 * 模板文件名到目标文件名：以单个下划线开头的路径段换成点（_gitignore → .gitignore），
 * 避免点文件在发布 npm 包时被忽略或改名；.tmpl 后缀去掉。
 */
const toTargetPath = (templatePath: string): string =>
  templatePath
    .split('/')
    .map(segment => (/^_[^_]/.test(segment) ? `.${segment.slice(1)}` : segment))
    .join('/')
    .replace(/\.tmpl$/, '');

const TERM = /^(!\s*)?([A-Za-z][\w-]*)(?:=([\w.@/-]+))?$/;

/** 单个条件：flag、key=value，前面加 ! 取反。格式不合法时抛出，避免拼写错误被当作 false 静默忽略。 */
const evaluateTerm = (term: string, context: TemplateContext): boolean => {
  const match = TERM.exec(term);
  if (!match) throw new Error(`无法识别的条件 "${term}"`);
  const [, negate, key = '', value] = match;
  const result = value === undefined ? context[key] === true : context[key] === value;
  return negate ? !result : result;
};

/** 条件表达式：单个条件用 && 或 || 连接（不支持括号，&& 优先）。 */
export const evaluateCondition = (expression: string, context: TemplateContext): boolean =>
  expression
    .split('||')
    .some(part => part.split('&&').every(term => evaluateTerm(term.trim(), context)));

/**
 * 条件标记行：注释符号后紧跟 @if / @elseif / @else / @endif，整行只有标记。
 * 普通注释中提到 @if 不会被当作标记。
 */
const CONDITION_LINE =
  /^\s*(?:\/\/|<!--|#|\/\*)\s*@(if|elseif|else|endif)(?:\s+(.*?))?\s*(?:-->|\*\/)?\s*$/;

/**
 * 处理模板中的条件块与变量。条件标记独占一行，写在该文件语法的注释里，渲染后整行删除：
 *   // @if router            <!-- @if ui=element-plus -->        # @if monorepo
 *   // @else                 <!-- @endif -->                     # @endif
 *   // @endif
 * 变量写作 <%= name %>（不用 {{ }}，避免与 Vue 模板插值冲突），未定义的变量直接报错，避免生成带占位符的文件。
 */
export const renderTemplateText = (text: string, context: TemplateContext, source = ''): string => {
  const output: string[] = [];
  // 每层记录：当前分支是否输出、本层是否已有分支命中、外层是否输出、是否已出现 @else
  const stack: { active: boolean; matched: boolean; parentActive: boolean; elseSeen: boolean }[] =
    [];
  const isActive = () => stack.every(frame => frame.active);
  const lines = text.split('\n');
  lines.forEach((line, index) => {
    const marker = CONDITION_LINE.exec(line);
    if (!marker) {
      if (isActive()) output.push(line);
      return;
    }
    const where = `${source}:${String(index + 1)}`;
    const [, keyword, expression = ''] = marker;
    const needsExpression = keyword === 'if' || keyword === 'elseif';
    if (needsExpression === (expression === '')) {
      throw new Error(
        `${where}：@${keyword ?? ''} ${needsExpression ? '缺少条件' : '后不能写条件'}`,
      );
    }
    const evaluate = () => {
      try {
        return evaluateCondition(expression, context);
      } catch (error) {
        throw new Error(`${where}：${error instanceof Error ? error.message : String(error)}`, {
          cause: error,
        });
      }
    };
    if (keyword === 'if') {
      const parentActive = isActive();
      const active = parentActive && evaluate();
      stack.push({ active, matched: active, parentActive, elseSeen: false });
      return;
    }
    const frame = stack.at(-1);
    if (!frame) throw new Error(`${where}：多余的 @${keyword ?? ''}`);
    if (keyword === 'endif') {
      stack.pop();
      return;
    }
    if (frame.elseSeen) throw new Error(`${where}：@else 之后不能再有 @${keyword ?? ''}`);
    if (keyword === 'else') frame.elseSeen = true;
    const take = frame.parentActive && !frame.matched && (keyword === 'else' || evaluate());
    frame.active = take;
    frame.matched ||= take;
  });
  if (stack.length > 0) throw new Error(`${source}：@if 没有对应的 @endif`);
  return output.join('\n').replace(/<%=\s*([\w.-]+)\s*%>/g, (_match, name: string) => {
    const value = context[name];
    if (typeof value !== 'string') throw new Error(`${source}：模板变量 <%= ${name} %> 未定义`);
    return value;
  });
};

const listFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 深合并 package.json 片段：对象逐层合并，其余值后者覆盖前者。 */
export const deepMerge = (target: JsonObject, source: JsonObject): JsonObject => {
  const result: JsonObject = { ...target };
  for (const [key, value] of Object.entries(source)) {
    const current = result[key];
    result[key] = isObject(current) && isObject(value) ? deepMerge(current, value) : value;
  }
  return result;
};

/**
 * 按顺序渲染多个模板层，输出 目标路径 → 文件。
 * 同一路径后面的层覆盖前面的层；package.json 片段则深合并。
 * @param layers 模板层目录名（templates/ 下），如 ['repo', 'app', 'ui-element-plus']
 * @param context 条件与变量
 */
export const renderLayers = (
  layers: string[],
  context: TemplateContext,
): Map<string, RenderedFile> => {
  const files = new Map<string, RenderedFile>();
  const packageJson: { value: JsonObject | undefined } = { value: undefined };
  for (const layer of layers) {
    const dir = join(TEMPLATES_DIR, layer);
    if (!existsSync(dir)) throw new Error(`模板层不存在：${layer}`);
    const metaFile = join(dir, 'layer.json');
    const meta: LayerMeta = existsSync(metaFile)
      ? (JSON.parse(readFileSync(metaFile, 'utf8')) as LayerMeta)
      : {};
    for (const full of listFiles(dir)) {
      const templatePath = relative(dir, full).split(sep).join('/');
      if (templatePath === 'layer.json') continue;
      const target = toTargetPath(templatePath);
      const raw = readFileSync(full, 'utf8');
      if (target === 'package.json') {
        const fragment = JSON.parse(
          renderTemplateText(raw, context, `${layer}/${templatePath}`),
        ) as JsonObject;
        packageJson.value = deepMerge(packageJson.value ?? {}, fragment);
        continue;
      }
      const content = templatePath.endsWith('.tmpl')
        ? renderTemplateText(raw, context, `${layer}/${templatePath}`)
        : raw;
      const ownership: FileOwnership = meta.managed?.includes(target)
        ? 'managed'
        : meta.merged?.includes(target)
          ? 'merged'
          : 'seed';
      files.set(target, { content, ownership });
    }
  }
  if (packageJson.value) {
    files.set('package.json', {
      content: `${JSON.stringify(packageJson.value, null, 2)}\n`,
      ownership: 'merged',
    });
  }
  return files;
};

/**
 * 把 package.json 中值为 "baseline" 的依赖替换为具体版本或 catalog:，返回用到的基线包名。
 * @param mode 'exact' 写精确版本（单项目）；'catalog' 写 catalog:，版本集中在 pnpm-workspace.yaml（monorepo）
 */
export const resolveBaselineVersions = (
  pkg: JsonObject,
  baseline: Baseline,
  mode: 'exact' | 'catalog',
): string[] => {
  const used: string[] = [];
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
    const deps = pkg[field];
    if (!isObject(deps)) continue;
    for (const [name, spec] of Object.entries(deps)) {
      if (spec !== BASELINE_PLACEHOLDER) continue;
      const version = baseline.packages[name];
      if (!version) throw new Error(`模板引用了基线中没有的包：${name}`);
      used.push(name);
      deps[name] =
        field === 'peerDependencies' ? `^${version}` : mode === 'exact' ? version : 'catalog:';
    }
    pkg[field] = Object.fromEntries(Object.entries(deps).sort(([a], [b]) => a.localeCompare(b)));
  }
  return used;
};
