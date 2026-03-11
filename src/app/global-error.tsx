'use client';

/**
 * ルートレイアウト自体のエラーをキャッチする最終防衛線。
 * layout.tsx の外側で描画されるため、独自に <html>/<body> を含む必要がある。
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ja">
      <body className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
        <div className="w-full max-w-md rounded-lg bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold text-gray-900">
            システムエラーが発生しました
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
            {/* global-error はルートレイアウト外で描画されるため next/link が使えない */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
            >
              トップページへ
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
