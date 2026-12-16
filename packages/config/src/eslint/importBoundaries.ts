import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

import { matchesAny, matchesGlob } from './glob.ts';

import type { Rule } from 'eslint';

/**
 * 导入边界：限定某些文件不能导入哪些模块。
 * 与 no-restricted-imports 不同，多个边界作用于同一文件时会全部生效，不会后者覆盖前者。
 */
export interface ImportBoundary {
  /** 边界名，出现在报错信息中，如 'http-core'。 */
  name: string;
  /** 适用的文件（相对项目根目录的 glob）。测试文件（__tests__、test-utils）始终不受项目边界约束。 */
  files: string[];
  ignores?: string[];
  /** 精确的模块名；写了 importNames 时只限制这些具名导入。 */
  paths?: { name: string; importNames?: string[]; message: string }[];
  /**
   * 模块路径模式（glob），匹配模块路径本身或它的上级路径（'lodash' 同时限制 'lodash/fp'）。
   * 以 ! 开头的模式表示排除，按顺序生效。
   */
  patterns?: { group: string[]; message: string }[];
}

export interface ImportBoundaryRuleOptions {
  /** 项目根目录（eslint.config.js 所在目录）。 */
  root: string;
  boundaries: ImportBoundary[];
  /** 不受项目边界约束的测试文件。 */
  testFiles: string[];
  /**
   * monorepo：相对路径不能离开当前项目目录（跨入其他应用或公共包的源码），
   * 工作区内部包不能绕过 package.json#exports 直接导入 src。
   */
  workspace?: { scope: string };
}

const toPosix = (path: string) => path.split(sep).join('/');

const isInside = (root: string, target: string) => {
  const rel = relative(root, target);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
};

/** 模块路径及其各级上级路径：'a/b/c' → ['a/b/c', 'a/b', 'a']。 */
const pathAndParents = (source: string): string[] => {
  const segments = source.split('/');
  return segments.map((_, index) => segments.slice(0, segments.length - index).join('/'));
};

/** gitignore 风格：按顺序处理，! 开头的模式取消前面的匹配。 */
const matchesGroup = (source: string, group: string[]): boolean => {
  const candidates = pathAndParents(source);
  let matched = false;
  for (const pattern of group) {
    const negate = pattern.startsWith('!');
    const glob = negate ? pattern.slice(1) : pattern;
    if (candidates.some(candidate => matchesGlob(candidate, glob))) matched = !negate;
  }
  return matched;
};

type ImportedNames = string[] | 'all';

export const importBoundariesRule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: '导入边界：项目边界与 monorepo 工作区边界' },
    schema: [{ type: 'object', additionalProperties: true }],
  },
  create(context) {
    const options = context.options[0] as ImportBoundaryRuleOptions;
    const file = context.filename;
    const relativeFile = toPosix(relative(options.root, file));
    const isTest = matchesAny(relativeFile, options.testFiles);
    const active = isTest
      ? []
      : options.boundaries.filter(
          boundary =>
            matchesAny(relativeFile, boundary.files) &&
            !matchesAny(relativeFile, boundary.ignores ?? []),
        );
    const workspace = options.workspace;

    const check = (node: Rule.Node, source: string, names: ImportedNames) => {
      const report = (message: string) => {
        context.report({ node, message });
      };
      if (workspace) {
        if (source.startsWith('.') && !isInside(options.root, resolve(dirname(file), source))) {
          report('不要用相对路径跨出当前项目；公共代码通过工作区包的导出入口使用');
        }
        if (
          matchesGlob(source, `${workspace.scope}/*/src`) ||
          matchesGlob(source, `${workspace.scope}/*/src/**`)
        ) {
          report('公共包只能从 package.json#exports 导出的入口导入');
        }
      }
      for (const boundary of active) {
        for (const path of boundary.paths ?? []) {
          if (path.name !== source) continue;
          const restricted =
            path.importNames === undefined ||
            names === 'all' ||
            names.some(name => path.importNames?.includes(name));
          if (restricted) report(`[${boundary.name}] ${path.message}`);
        }
        for (const pattern of boundary.patterns ?? []) {
          if (matchesGroup(source, pattern.group)) report(`[${boundary.name}] ${pattern.message}`);
        }
      }
    };

    const literalSource = (node: unknown): string | undefined => {
      if (typeof node !== 'object' || node === null) return undefined;
      const value = node as {
        type: string;
        value?: unknown;
        expressions?: unknown[];
        quasis?: { value: { cooked: string | null } }[];
      };
      if (value.type === 'Literal' && typeof value.value === 'string') return value.value;
      // 没有插值的模板字符串：import(`./a`)
      if (value.type === 'TemplateLiteral' && value.expressions?.length === 0) {
        return value.quasis?.[0]?.value.cooked ?? undefined;
      }
      return undefined;
    };

    return {
      ImportDeclaration(node) {
        const names = node.specifiers.map(specifier =>
          specifier.type === 'ImportSpecifier'
            ? specifier.imported.type === 'Identifier'
              ? specifier.imported.name
              : String(specifier.imported.value)
            : specifier.type === 'ImportDefaultSpecifier'
              ? 'default'
              : '*',
        );
        check(node, String(node.source.value), names.includes('*') ? 'all' : names);
      },
      ExportNamedDeclaration(node) {
        if (!node.source) return;
        const names = node.specifiers.map(specifier =>
          specifier.local.type === 'Identifier'
            ? specifier.local.name
            : String(specifier.local.value),
        );
        check(node, String(node.source.value), names);
      },
      ExportAllDeclaration(node) {
        check(node, String(node.source.value), 'all');
      },
      ImportExpression(node) {
        const source = literalSource(node.source);
        if (source !== undefined) check(node, source, 'all');
      },
    };
  },
};
