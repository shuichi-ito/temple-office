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
