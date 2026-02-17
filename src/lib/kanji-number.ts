/**
 * 漢数字変換ユーティリティ
 *
 * 法要案内ハガキの縦書き表示で使用。
 * 年号は位取りなし（二〇二六）、月・日は位取りあり（十五）が慣例。
 */

const KANJI_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/**
 * アラビア数字の各桁を漢数字に変換（位取りなし方式）
 * 例: 2026 → 二〇二六
 */
export function toKanjiDigits(n: number): string {
  return String(n)
    .split('')
    .map((ch) => KANJI_DIGITS[parseInt(ch, 10)] ?? ch)
    .join('');
}

/**
 * 位取りあり漢数字変換（1〜99 の範囲）
 * 例: 1→一, 10→十, 15→十五, 20→二十, 31→三十一
 */
export function toKanjiWithPlace(n: number): string {
  if (n < 1 || n > 99) return toKanjiDigits(n);
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  let result = '';
  if (tens === 1) result += '十';
  else if (tens > 1) result += KANJI_DIGITS[tens] + '十';
  if (ones > 0) result += KANJI_DIGITS[ones];
  return result;
}

/**
 * 日付文字列を縦書き用漢数字フォーマットに変換
 * 例: "2026-03-15" → "二〇二六年三月十五日"
 */
export function formatDateKanji(dateStr: string): string {
  const d = new Date(dateStr);
  const year = toKanjiDigits(d.getFullYear());
  const month = toKanjiWithPlace(d.getMonth() + 1);
  const day = toKanjiWithPlace(d.getDate());
  return `${year}年${month}月${day}日`;
}

/**
 * 日時を縦書き用漢数字フォーマットに変換（時刻あり）
 * 例: ("2026-03-15", "14:30") → "二〇二六年三月十五日　十四時三十分"
 * 例: ("2026-03-15", "10:00") → "二〇二六年三月十五日　十時"
 * 例: ("2026-03-15", null)    → "二〇二六年三月十五日"
 */
export function formatDateTimeKanji(dateStr: string, time?: string | null): string {
  const dateKanji = formatDateKanji(dateStr);
  if (!time) return dateKanji;
  const [h, m] = time.split(':').map(Number);
  const hourKanji = toKanjiWithPlace(h);
  const minuteKanji = m === 0 ? '' : toKanjiWithPlace(m) + '分';
  return `${dateKanji}　${hourKanji}時${minuteKanji}`;
}

/**
 * 年回ラベルの数字を漢数字に変換
 * 例: "3回忌" → "三回忌", "33回忌" → "三十三回忌"
 */
export function toKanjiNenkaLabel(label: string): string {
  return label.replace(/\d+/g, (match) => toKanjiWithPlace(parseInt(match, 10)));
}
