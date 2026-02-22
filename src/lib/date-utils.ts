/**
 * 日付フォーマットユーティリティ
 * すべての日時表示を JST (Asia/Tokyo) で統一する。
 * Vercel 等 UTC 環境のサーバーサイドレンダリングでもタイムゾーンずれを防止。
 */

const JST = 'Asia/Tokyo';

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
