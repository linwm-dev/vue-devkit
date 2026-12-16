import { describe, expect, it } from 'vitest';

import { evaluateCondition, renderTemplateText, resolveBaselineVersions } from '../render.ts';

import type { Baseline } from '../baseline.ts';

describe('evaluateCondition', () => {
  const context = { router: true, pinia: false, ui: 'vant' };

  it('支持 flag、取反与 key=value', () => {
    expect(evaluateCondition('router', context)).toBe(true);
    expect(evaluateCondition('!pinia', context)).toBe(true);
    expect(evaluateCondition('ui=vant', context)).toBe(true);
    expect(evaluateCondition('!ui=vant', context)).toBe(false);
  });

  it('&& 优先于 ||', () => {
    expect(evaluateCondition('pinia && router || ui=vant', context)).toBe(true);
    expect(evaluateCondition('pinia || router && ui=none', context)).toBe(false);
  });

  it('未定义的 flag 视为 false', () => {
    expect(evaluateCondition('unknown', context)).toBe(false);
  });
});

describe('renderTemplateText', () => {
  it('处理 if / elseif / else，并删除标记行', () => {
    const template = [
      'start',
      '// @if ui=element-plus',
      'element',
      '// @elseif ui=vant',
      'vant',
      '// @else',
      'none',
      '// @endif',
      'end',
    ].join('\n');
    expect(renderTemplateText(template, { ui: 'vant' })).toBe('start\nvant\nend');
    expect(renderTemplateText(template, { ui: 'none' })).toBe('start\nnone\nend');
  });

  it('外层不输出时，内层分支一律不输出', () => {
    const template = ['# @if a', '# @if b', 'ab', '# @else', 'a', '# @endif', '# @endif', 'x'].join(
      '\n',
    );
    expect(renderTemplateText(template, { a: false, b: false })).toBe('x');
    expect(renderTemplateText(template, { a: true, b: false })).toBe('a\nx');
  });

  it('支持 HTML 注释形式的标记', () => {
    const template = ['<!-- @if router -->', '<RouterView />', '<!-- @endif -->'].join('\n');
    expect(renderTemplateText(template, { router: true })).toBe('<RouterView />');
  });

  it('替换变量，且不影响 Vue 插值', () => {
    expect(renderTemplateText('<%= title %> {{ count }}', { title: 'App' })).toBe(
      'App {{ count }}',
    );
  });

  it('变量未定义、条件块不配对时报错', () => {
    expect(() => renderTemplateText('<%= missing %>', {}, 'a.tmpl')).toThrow('a.tmpl');
    expect(() => renderTemplateText('// @if a\nx', { a: true })).toThrow('@endif');
    expect(() => renderTemplateText('// @endif', {})).toThrow('多余');
  });
});

describe('resolveBaselineVersions', () => {
  const baseline: Baseline = {
    toolchain: { node: '>=22', nvmrc: '22', packageManager: 'pnpm@12.0.0' },
    packages: { vue: '3.5.0', vite: '8.0.0' },
    overrides: {},
  };

  it('单项目写精确版本，monorepo 写 catalog:，peer 写 ^ 范围', () => {
    const exact: Record<string, unknown> = {
      dependencies: { vue: 'baseline', other: '^1.0.0' },
      peerDependencies: { vue: 'baseline' },
    };
    expect(resolveBaselineVersions(exact, baseline, 'exact')).toEqual(['vue', 'vue']);
    expect(exact).toEqual({
      dependencies: { other: '^1.0.0', vue: '3.5.0' },
      peerDependencies: { vue: '^3.5.0' },
    });

    const catalog: Record<string, unknown> = { devDependencies: { vite: 'baseline' } };
    resolveBaselineVersions(catalog, baseline, 'catalog');
    expect(catalog).toEqual({ devDependencies: { vite: 'catalog:' } });
  });

  it('引用基线之外的包时报错', () => {
    expect(() =>
      resolveBaselineVersions({ dependencies: { lodash: 'baseline' } }, baseline, 'exact'),
    ).toThrow('lodash');
  });
});

describe('条件标记的语法检查', () => {
  it('@else 之后不能再有 @else / @elseif', () => {
    expect(() =>
      renderTemplateText('// @if a\nx\n// @else\ny\n// @else\nz\n// @endif', { a: true }, 't'),
    ).toThrow('t:5');
  });

  it('无法识别的条件报错并给出行号', () => {
    expect(() => renderTemplateText('// @if a==b\nx\n// @endif', {}, 't')).toThrow('t:1');
  });

  it('普通注释中提到 @if 不当作标记', () => {
    expect(renderTemplateText('// 模板用 @if 写条件\nx', {}, 't')).toBe('// 模板用 @if 写条件\nx');
  });
});
