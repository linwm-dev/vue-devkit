import { relative, sep } from 'node:path';

import type { Rule } from 'eslint';

/**
 * 源码目录命名：逐段检查实际路径，避免 glob 的固定深度漏掉页面内部新增的目录。
 * - components 的直接子目录是组件单元，使用 PascalCase；
 * - 其他目录是业务域或固定职责，使用 kebab-case；
 * - locale tag 是外部标准，src/i18n/locales/ 下保留 zh-CN 等大小写；
 * - __tests__ 是 Vitest 约定的目录名，不参与检查。
 * 路径相对项目根目录计算，编辑器在上层目录运行 ESLint 时同样生效。
 * @param projectRoot 项目根目录（eslint.config.js 所在目录）
 */
export const createSourceDirectoryRule = (projectRoot: string): Rule.RuleModule => ({
  meta: {
    type: 'layout',
    schema: [],
    messages: {
      invalid: '目录 "{{directory}}" 应使用 {{convention}}。',
    },
  },
  create(context) {
    return {
      Program(node) {
        const parts = relative(projectRoot, context.physicalFilename).split(sep);
        if (parts[0] !== 'src') return;
        // 最后一段是文件名，不参与目录检查
        for (let index = 1; index < parts.length - 1; index += 1) {
          const directory = parts[index];
          if (directory === undefined || directory === '__tests__') continue;
          if (index === 3 && parts[1] === 'i18n' && parts[2] === 'locales') continue;
          const componentUnit = parts[index - 1] === 'components';
          const pattern = componentUnit ? /^[A-Z][A-Za-z0-9]*$/ : /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
          if (!pattern.test(directory)) {
            context.report({
              node,
              messageId: 'invalid',
              data: { directory, convention: componentUnit ? 'PascalCase' : 'kebab-case' },
            });
          }
        }
      },
    };
  },
});
