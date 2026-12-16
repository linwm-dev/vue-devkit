/** 单项检查的结果。 */
export interface CheckResult {
  /** 检查项名称，如「依赖版本」。 */
  name: string;
  /** 必须修复的问题：存在时 check 退出码为 1。 */
  errors: string[];
  /** 提示信息（如已登记的例外），不影响退出码。 */
  notes: string[];
}

export const createResult = (name: string): CheckResult => ({ name, errors: [], notes: [] });
