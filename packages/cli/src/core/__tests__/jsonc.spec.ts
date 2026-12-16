import { describe, expect, it } from 'vitest';

import { parseJsonc } from '../jsonc.ts';

describe('parseJsonc', () => {
  it('去掉注释与尾逗号，保留字符串中的注释符号', () => {
    const text = `// 行注释
{
  /* 块注释 */
  "url": "https://example.test/*path*/", // 尾部注释
  "list": [1, 2,],
}`;
    expect(parseJsonc(text)).toEqual({ url: 'https://example.test/*path*/', list: [1, 2] });
  });

  it('处理字符串中的转义引号', () => {
    expect(parseJsonc(String.raw`{ "a": "say \"hi\" // not comment" }`)).toEqual({
      a: 'say "hi" // not comment',
    });
  });
});

describe('parseJsonc 边界情况', () => {
  it('不改动字符串中的 ",]" ",}"', () => {
    expect(parseJsonc('{"x": "a,]b,}c", "y": [1, 2,],}')).toEqual({ x: 'a,]b,}c', y: [1, 2] });
  });

  it('未闭合的块注释与字符串直接报错', () => {
    expect(() => parseJsonc('{"a": 1 /* 未闭合')).toThrow('块注释');
    expect(() => parseJsonc('{"a": "未闭合')).toThrow('字符串');
  });
});
