'use client';

import { useState } from 'react';
import Link from 'next/link';

// バックアップ管理画面（PRD 4.9.1, 6.2）
export default function BackupPage() {
  const [sending, setSending] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSendBackup() {
    setSending(true);
    setMessage('');
    setError('');

    try {
      const res = await fetch('/api/export/backup', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '送信に失敗しました');
      setMessage(`バックアップを送信しました（送信先: ${data.sentTo.join(', ')}）`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラー');
    } finally {
      setSending(false);
    }
  }

  function handleDownload() {
    setDownloading(true);
    setMessage('');
    setError('');
    window.location.href = '/api/export/backup';
    // ダウンロード開始後に状態をリセット
    setTimeout(() => setDownloading(false), 3000);
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">バックアップ</h1>
        <Link
          href="/settings"
          className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
        >
          設定に戻る
        </Link>
      </div>

      <div className="mt-6 space-y-6">
        {/* 自動バックアップ情報 */}
        <div className="rounded-lg border bg-white p-6">
          <h2 className="text-lg font-semibold">自動バックアップ</h2>
          <p className="mt-2 text-sm text-gray-600">
            毎月1日 朝6:00（JST）に、全テーブルのデータをCSV形式でエクスポートし、
            オーナーのメールアドレスにZIPファイルとして自動送信されます。
          </p>
        </div>

        {/* 手動バックアップ */}
        <div className="rounded-lg border bg-white p-6">
          <h2 className="text-lg font-semibold">手動バックアップ</h2>
          <p className="mt-2 text-sm text-gray-600">
            今すぐバックアップを実行できます。
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={handleSendBackup}
              disabled={sending}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {sending ? '送信中...' : 'メールで送信'}
            </button>
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="rounded border px-4 py-2 text-sm hover:bg-gray-100 disabled:opacity-50"
            >
              {downloading ? 'ダウンロード中...' : 'ZIPダウンロード'}
            </button>
          </div>

          {message && (
            <div className="mt-3 rounded border border-green-300 bg-green-50 p-3 text-sm text-green-700">
              {message}
            </div>
          )}
          {error && (
            <div className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}
        </div>

        {/* エクスポート内容 */}
        <div className="rounded-lg border bg-white p-6">
          <h2 className="text-lg font-semibold">エクスポート内容</h2>
          <ul className="mt-2 list-inside list-disc text-sm text-gray-600 space-y-1">
            <li>寺院情報</li>
            <li>門徒一覧</li>
            <li>故人一覧</li>
            <li>年回設定</li>
            <li>スケジュールテンプレート</li>
            <li>スケジュール</li>
            <li>徴収種別マスタ</li>
            <li>徴収記録</li>
            <li>年度締め</li>
            <li>ユーザー（パスワードを除く）</li>
          </ul>
          <p className="mt-2 text-xs text-gray-400">
            ファイル形式: CSV（BOM付きUTF-8）、ZIP圧縮（パスワードなし）
          </p>
        </div>
      </div>
    </>
  );
}
