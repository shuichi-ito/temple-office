/**
 * 日付フォーマットユーティリティ
 * すべての日時表示を JST (Asia/Tokyo) で統一する。
 * Vercel 等 UTC 環境のサーバーサイドレンダリングでもタイムゾーンずれを防止。
 */

const JST = 'Asia/Tokyo';
const JST_OFFSET_MS = 9 * 60 * 60 * 1000; // UTC+9

/**
 * JST 基準で「今日の 00:00:00」を UTC の Date として返す。
 * Vercel 等 UTC 環境でも JST の日付境界でクエリできる。
 */
export function getJSTTodayStart(now: Date = new Date()): Date {
  const jstTime = now.getTime() + JST_OFFSET_MS;
  const jstMidnight = new Date(jstTime);
  jstMidnight.setUTCHours(0, 0, 0, 0);
  return new Date(jstMidnight.getTime() - JST_OFFSET_MS);
}

/**
 * JST 基準で「今月1日の 00:00:00」を UTC の Date として返す。
 */
export function getJSTMonthStart(now: Date = new Date()): Date {
  const jstTime = now.getTime() + JST_OFFSET_MS;
  const jstDate = new Date(jstTime);
  jstDate.setUTCDate(1);
  jstDate.setUTCHours(0, 0, 0, 0);
  return new Date(jstDate.getTime() - JST_OFFSET_MS);
}

/**
 * JST 基準で「今月末日の 23:59:59」を UTC の Date として返す。
 */
export function getJSTMonthEnd(now: Date = new Date()): Date {
  const jstTime = now.getTime() + JST_OFFSET_MS;
  const jstDate = new Date(jstTime);
  // 翌月1日の 00:00:00 から1ms引くことで月末 23:59:59.999 を得る
  jstDate.setUTCMonth(jstDate.getUTCMonth() + 1, 1);
  jstDate.setUTCHours(0, 0, 0, 0);
  return new Date(jstDate.getTime() - JST_OFFSET_MS - 1);
}

/** 日付のみ表示（例: "2025/3/15"） */
export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('ja-JP', { timeZone: JST });
}

/** 日時表示（例: "2025/3/15 10:30:45"） */
export function formatDateTime(date: Date | string): string {
  return new Date(date).toLocaleString('ja-JP', { timeZone: JST });
}

/** オプション付き日付表示（timeZone: JST を自動付与） */
export function formatDateWithOptions(
  date: Date | string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Date(date).toLocaleDateString('ja-JP', { ...options, timeZone: JST });
}

/**
 * HTML date input 用の yyyy-MM-dd 文字列を JST 基準で返す。
 * toISOString() は UTC 変換で JST と最大9時間ずれるため使用禁止。
 * 日付入力の初期値・API の from/to パラメータに使用する。
 */
export function toDateInputString(date: Date = new Date()): string {
  return date.toLocaleDateString('ja-JP', {
    timeZone: JST,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).replace(/\//g, '-');
}
