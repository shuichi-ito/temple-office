/**
 * 会計年度を計算する（PRD 8.2.1）
 *
 * fiscalYearStartMonth=4（4月始まり）の場合:
 *   - 4月〜12月 → その年が会計年度
 *   - 1月〜3月  → 前年が会計年度
 *
 * @param date 対象日（JST）
 * @param fiscalYearStartMonth 会計年度の開始月（1〜12）
 * @returns 会計年度（西暦）
 */
export function getFiscalYear(date: Date, fiscalYearStartMonth: number): number {
  const year = date.getFullYear();
  const month = date.getMonth() + 1; // 0-based → 1-based

  // 開始月が1月なら暦年と同じ
  if (fiscalYearStartMonth === 1) {
    return year;
  }

  // 対象月が開始月より前 → 前年度
  if (month < fiscalYearStartMonth) {
    return year - 1;
  }

  return year;
}
