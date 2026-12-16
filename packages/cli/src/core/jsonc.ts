/**
 * 解析 JSONC（tsconfig 等带注释、允许尾逗号的 JSON）。只用于读取，不保留注释。
 * 逐字符扫描：原样保留字符串，去掉行注释、块注释，以及对象 / 数组末尾的逗号。
 * 尾逗号也在扫描中识别，不会误删字符串里的 ",]" ",}"。
 */
export const parseJsonc = (text: string): unknown => {
  let output = '';
  /** output 中最后一个逗号的位置，且其后只有空白；遇到 } 或 ] 时删除它。 */
  let pendingComma = -1;
  let index = 0;
  while (index < text.length) {
    const char = text.charAt(index);
    const next = text.charAt(index + 1);
    if (char === '"') {
      // 原样复制字符串，处理转义
      let end = index + 1;
      while (end < text.length && text.charAt(end) !== '"') {
        end += text.charAt(end) === '\\' ? 2 : 1;
      }
      if (end >= text.length) throw new SyntaxError('JSONC 中有未闭合的字符串');
      output += text.slice(index, end + 1);
      pendingComma = -1;
      index = end + 1;
    } else if (char === '/' && next === '/') {
      while (index < text.length && text.charAt(index) !== '\n') index += 1;
    } else if (char === '/' && next === '*') {
      const end = text.indexOf('*/', index + 2);
      if (end === -1) throw new SyntaxError('JSONC 中有未闭合的块注释');
      index = end + 2;
    } else {
      if ((char === '}' || char === ']') && pendingComma !== -1) {
        output = output.slice(0, pendingComma) + output.slice(pendingComma + 1);
      }
      if (char === ',') pendingComma = output.length;
      else if (!/\s/.test(char)) pendingComma = -1;
      output += char;
      index += 1;
    }
  }
  return JSON.parse(output);
};
