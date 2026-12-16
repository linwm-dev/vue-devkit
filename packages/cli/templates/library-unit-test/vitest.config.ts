import { createVitestConfig } from '@vue-devkit/config/vitest';
import { defineConfig } from 'vitest/config';

/** 测试文件放在被测文件同级的 __tests__/ 目录，命名为 <被测文件名>.spec.ts。 */
export default defineConfig(
  createVitestConfig({ root: import.meta.dirname, pageUrl: 'https://app.example.test/' }),
);
