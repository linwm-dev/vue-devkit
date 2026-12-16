import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { parseJsonc } from '../core/jsonc.ts';
import { exceptionIds } from '../core/manifest.ts';
import { createResult } from './types.ts';

import type { Manifest } from '../core/manifest.ts';
import type TypeScriptModule from 'typescript';

import type { RenderedFile } from '../core/render.ts';
import type { CheckResult } from './types.ts';

type TypeScript = typeof TypeScriptModule;
type JsonObject = Record<string, unknown>;

/** 项目 tsconfig 与它应继承的预设。 */
const TSCONFIG_PRESETS: Record<string, string> = {
  'tsconfig.app.json': '@vue-devkit/config/tsconfig/app.json',
  'tsconfig.node.json': '@vue-devkit/config/tsconfig/node.json',
  'tsconfig.e2e.json': '@vue-devkit/config/tsconfig/e2e.json',
  'tsconfig.vitest.json': '@vue-devkit/config/tsconfig/app.json',
  'tsconfig.lib.json': '@vue-devkit/config/tsconfig/app.json',
};

/**
 * 属于项目自己的编译选项：源码范围、输出位置、环境类型等，与严格程度无关，不要求登记例外。
 */
const PROJECT_OWNED = new Set([
  'configFilePath',
  'pathsBasePath',
  'baseUrl',
  'paths',
  'rootDir',
  'rootDirs',
  'outDir',
  'outFile',
  'declarationDir',
  'tsBuildInfoFile',
  'types',
  'typeRoots',
  'lib',
  'composite',
  'incremental',
  'noEmit',
  'emitDeclarationOnly',
  'declaration',
  'declarationMap',
  'sourceMap',
  'inlineSourceMap',
]);

/** strict 隐含开启的子项：预设（或其上游）只写 strict: true，在项目里把子项设为 false 同样是削弱。 */
const IMPLIED_BY_STRICT = [
  'noImplicitAny',
  'noImplicitThis',
  'strictNullChecks',
  'strictFunctionTypes',
  'strictBindCallApply',
  'strictPropertyInitialization',
  'strictBuiltinIteratorReturn',
  'useUnknownInCatchVariables',
  'alwaysStrict',
];

/** strictTemplates 隐含开启的子项。 */
const IMPLIED_BY_STRICT_TEMPLATES = [
  'strictVModel',
  'checkUnknownProps',
  'checkUnknownEvents',
  'checkUnknownDirectives',
  'checkUnknownComponents',
];

/** 项目安装的 TypeScript：用它展开 extends 链，得到与 vue-tsc 一致的最终编译选项。 */
const loadTypeScript = (projectRoot: string): TypeScript | undefined => {
  try {
    return createRequire(join(projectRoot, 'package.json'))('typescript') as TypeScript;
  } catch {
    return undefined;
  }
};

const resolvePreset = (projectRoot: string, presetName: string): string | undefined => {
  try {
    return createRequire(join(projectRoot, 'package.json')).resolve(presetName);
  } catch {
    return undefined;
  }
};

/** 展开 extends 后的最终 compilerOptions。 */
const effectiveOptions = (ts: TypeScript, file: string): JsonObject => {
  const parsed = ts.getParsedCommandLineOfConfigFile(
    file,
    {},
    { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => undefined },
  );
  return parsed?.options ?? {};
};

/** 不同之处：预设设置了而项目取值不同，或项目关闭了预设 strict 隐含开启的子项。 */
const weakenedOptions = (own: JsonObject, base: JsonObject, implied: Record<string, string[]>) => {
  const keys = new Set([...Object.keys(own), ...Object.keys(base)]);
  return [...keys].filter(key => {
    if (PROJECT_OWNED.has(key)) return false;
    if (key in base) return JSON.stringify(own[key]) !== JSON.stringify(base[key]);
    return Object.entries(implied).some(
      ([parent, children]) => base[parent] === true && children.includes(key) && own[key] === false,
    );
  });
};

const display = (raw: JsonObject, parsed: JsonObject, key: string) =>
  JSON.stringify(key in raw ? raw[key] : (parsed[key] ?? '（未设置）'));

/**
 * tsconfig 偏离：
 * - 新建项目会生成的 tsconfig 必须存在，并继承对应的预设；
 * - 用项目安装的 TypeScript 展开 extends 链（含 @vue/tsconfig、@tsconfig/node22 等上游预设）后比较
 *   compilerOptions：与预设取值不同，或关闭了 strict 隐含的子项，必须登记 `tsconfig:compilerOptions.<选项>` 例外；
 * - vueCompilerOptions 与预设比较，关闭 strictTemplates 隐含的子项同样需要登记例外。
 * 源码范围、输出位置、types、paths 等项目自己的选项不检查。
 */
export const checkTsconfig = (
  repoRoot: string,
  manifest: Manifest,
  expected: Map<string, RenderedFile>,
): CheckResult => {
  const result = createResult('TypeScript 配置');
  for (const projectPath of Object.keys(manifest.projects)) {
    const projectRoot = join(repoRoot, projectPath);
    const registered = exceptionIds(manifest, 'tsconfig', projectPath);
    const prefix = projectPath === '.' ? '' : `${projectPath}/`;
    const ts = loadTypeScript(projectRoot);
    for (const [fileName, presetName] of Object.entries(TSCONFIG_PRESETS)) {
      const file = join(projectRoot, fileName);
      const rendered = expected.get(`${prefix}${fileName}`);
      if (!existsSync(file)) {
        // 托管文件的缺失由托管文件检查报告
        if (rendered && rendered.ownership !== 'managed') {
          result.errors.push(`${prefix}${fileName}：缺失（当前 features 需要它）`);
        }
        continue;
      }
      const config = parseJsonc(readFileSync(file, 'utf8')) as JsonObject;
      if (config.extends !== presetName) {
        result.errors.push(`${prefix}${fileName}：extends 应为 "${presetName}"`);
        continue;
      }
      const presetFile = resolvePreset(projectRoot, presetName);
      if (!presetFile || !ts) {
        result.notes.push(
          `${prefix}${fileName}：未安装 @vue-devkit/config 或 typescript，跳过选项比对（先执行 pnpm install）`,
        );
        continue;
      }
      const report = (id: string, value: string) => {
        if (registered.has(id)) {
          result.notes.push(`${prefix}${fileName}：${id} = ${value}（已登记例外）`);
        } else {
          result.errors.push(
            `${prefix}${fileName}：${id} = ${value} 偏离了预设，请在 vue-devkit.json 登记 "tsconfig:${id}" 例外并写明原因`,
          );
        }
      };

      const own = effectiveOptions(ts, file);
      const rawOwn = (config.compilerOptions ?? {}) as JsonObject;
      for (const key of weakenedOptions(own, effectiveOptions(ts, presetFile), {
        strict: IMPLIED_BY_STRICT,
      })) {
        report(`compilerOptions.${key}`, display(rawOwn, own, key));
      }

      const preset = parseJsonc(readFileSync(presetFile, 'utf8')) as JsonObject;
      const ownVue = (config.vueCompilerOptions ?? {}) as JsonObject;
      const baseVue = (preset.vueCompilerOptions ?? {}) as JsonObject;
      for (const key of weakenedOptions({ ...baseVue, ...ownVue }, baseVue, {
        strictTemplates: IMPLIED_BY_STRICT_TEMPLATES,
      })) {
        report(`vueCompilerOptions.${key}`, JSON.stringify(ownVue[key]));
      }
    }
  }
  return result;
};
