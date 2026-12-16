import { defineConfig } from 'vitest/config';

/** 两个包的单元测试：测试文件放在被测文件同级的 __tests__/ 目录。 */
export default defineConfig({
  test: {
    include: ['packages/*/src/**/__tests__/**/*.spec.ts'],
    environment: 'node',
    // 部分用例会加载完整的 ESLint 预设或在临时目录生成项目，首次导入较慢
    testTimeout: 60_000,
  },
});
