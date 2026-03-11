'use client';

import Link from 'next/link';

/**
 * ダッシュボード内のページエラーをキャッチする。
 * DashboardLayout（ヘッダー等）は維持され、コンテンツ部分のみエラー表示に切り替わる。
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mt-4 rounded-lg bg-white p-8 text-center shadow-sm">
      <h1 className="text-xl font-bold text-gray-900">
        エラーが発生しました
      </h1>
      <p className="mt-3 text-sm text-gray-600">
        予期しないエラーが発生しました。時間をおいて再度お試しください。
      </p>
      {error.digest && (
        <p className="mt-2 text-xs text-gray-400">
          エラーコード: {error.digest}
        </p>
      )}
      <div className="mt-6 flex justify-center gap-3">
        <button
          onClick={reset}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          再試行
        </button>
        <Link
          href="/"
          className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
        >
          ダッシュボードへ
        </Link>
      </div>
    </div>
  );
}
