import prettierConfig from '@vue-devkit/config/prettier';
import { describe, expect, it } from 'vitest';

import { PRETTIER_OPTIONS } from '../prettierOptions.ts';

describe('PRETTIER_OPTIONS', () => {
  it('与 @vue-devkit/config/prettier 一致：生成的文件无需再次格式化即可通过项目的 prettier --check', () => {
    expect(PRETTIER_OPTIONS).toEqual(prettierConfig);
  });
});
