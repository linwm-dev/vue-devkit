import { createInterface } from 'node:readline/promises';

/** 交互式提问。非交互环境（CI、管道）不会调用这里，调用方先判断 process.stdin.isTTY。 */
export const createPrompter = () => {
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  const confirm = async (question: string, defaultValue: boolean): Promise<boolean> => {
    const hint = defaultValue ? 'Y/n' : 'y/N';
    const answer = (await rl.question(`${question} (${hint}) `)).trim().toLowerCase();
    if (answer === '') return defaultValue;
    return answer === 'y' || answer === 'yes';
  };

  const choose = async <T extends string>(
    question: string,
    choices: readonly T[],
    defaultValue: T,
  ): Promise<T> => {
    const list = choices.map((choice, index) => `  ${String(index + 1)}. ${choice}`).join('\n');
    for (;;) {
      const answer = (
        await rl.question(`${question}\n${list}\n请输入序号（默认 ${defaultValue}）：`)
      ).trim();
      if (answer === '') return defaultValue;
      const picked = choices[Number(answer) - 1];
      if (picked !== undefined) return picked;
    }
  };

  const input = async (question: string, defaultValue: string): Promise<string> => {
    const answer = (await rl.question(`${question}（默认 ${defaultValue}）：`)).trim();
    return answer === '' ? defaultValue : answer;
  };

  return {
    confirm,
    choose,
    input,
    close: () => {
      rl.close();
    },
  };
};
