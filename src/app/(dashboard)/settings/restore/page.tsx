'use client';

import { useState, useRef } from 'react';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';

type RestoreResult = {
  table: string;
  count: number;
  error?: string;
};

const tableLabels: Record<string, string> = {
  temples: '寺院',
  parishioners: '門徒',
  deceased: '故人',
  nenka_settings: '年回設定',
  schedule_templates: 'スケジュールテンプレート',
  schedules: 'スケジュール',
  offering_types: 'お布施種別',
  offerings: 'お布施',
  fiscal_year_closings: '年度締め',
  users: 'ユーザー',
};

// データ復元画面（PRD 4.9.2）
export default function RestorePage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [validatedTables, setValidatedTables] = useState<string[]>([]);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [step, setStep] = useState<'upload' | 'select' | 'confirm' | 'result'>('upload');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<RestoreResult[]>([]);
  const [resultMessage, setResultMessage] = useState('');

  // ZIPファイルをアップロードして検証
  const handleValidate = async () => {
    if (!file) return;
    setLoading(true);
    setError('');
    setValidationErrors([]);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('validate', 'true');

      const res = await fetch('/api/import/restore', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '検証に失敗しました');
      }

      const data = await res.json();

      if (data.errors && data.errors.length > 0) {
        setValidationErrors(data.errors);
      }

      if (data.tables && data.tables.length > 0) {
        setValidatedTables(data.tables);
        setSelectedTables(data.tables); // デフォルトで全選択
        setStep('select');
      } else {
        setError('有効なテーブルが見つかりませんでした');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  // テーブル選択トグル
  const toggleTable = (tableName: string) => {
    setSelectedTables((prev) =>
      prev.includes(tableName)
        ? prev.filter((t) => t !== tableName)
        : [...prev, tableName]
    );
  };

  // 全選択/全解除
  const toggleAll = () => {
    if (selectedTables.length === validatedTables.length) {
      setSelectedTables([]);
    } else {
      setSelectedTables([...validatedTables]);
    }
  };

  // 復元実行
  const handleRestore = async () => {
    if (!file || selectedTables.length === 0) return;
    setLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('tables', JSON.stringify(selectedTables));

      const res = await fetch('/api/import/restore', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (data.results) {
        setResults(data.results);
        setResultMessage(data.message || '復元が完了しました');
        setStep('result');
      } else if (data.error) {
        throw new Error(data.error);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  // リセット
  const handleReset = () => {
    setFile(null);
    setValidatedTables([]);
    setSelectedTables([]);
    setValidationErrors([]);
    setResults([]);
    setResultMessage('');
    setError('');
    setStep('upload');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/settings/restore')} />
      <h1 className="mt-2 text-2xl font-bold">データ復元</h1>
      <p className="mt-2 text-sm text-gray-600">
        バックアップZIPファイルからデータを復元します。選択したテーブルの現在のデータはすべて削除され、バックアップファイルの内容に置き換わります。
      </p>

      {error && (
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Step 1: ファイルアップロード */}
      {step === 'upload' && (
        <div className="mt-4 rounded-lg bg-white p-6 shadow-sm">
          <div className="max-w-lg space-y-4">
            <div className="rounded border-2 border-dashed border-gray-300 p-6">
              <label className="mb-2 block text-sm font-medium">
                バックアップZIPファイル
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".zip"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-sm"
              />
              {file && (
                <p className="mt-2 text-sm text-gray-600">
                  選択中: {file.name}（{(file.size / 1024).toFixed(1)} KB）
                </p>
              )}
            </div>

            <div className="rounded border border-yellow-300 bg-yellow-50 p-3 text-sm text-yellow-800">
              復元を実行する前に、現在のデータをバックアップすることを推奨します。
            </div>

            <button
              onClick={handleValidate}
              disabled={!file || loading}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? '検証中...' : 'ファイルを検証'}
            </button>
          </div>
        </div>
      )}

      {/* Step 2: テーブル選択 */}
      {step === 'select' && (
        <div className="mt-4 rounded-lg bg-white p-6 shadow-sm">
          <div className="max-w-lg space-y-4">
            {validationErrors.length > 0 && (
              <div className="rounded border border-yellow-300 bg-yellow-50 p-3 text-sm text-yellow-800">
                <p className="font-medium">警告:</p>
                <ul className="mt-1 list-inside list-disc">
                  {validationErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-lg font-semibold">復元対象テーブル</h2>
                <button
                  onClick={toggleAll}
                  className="text-sm text-blue-600 hover:underline"
                >
                  {selectedTables.length === validatedTables.length ? '全解除' : '全選択'}
                </button>
              </div>
              <div className="space-y-2 rounded border p-4">
                {validatedTables.map((table) => (
                  <label key={table} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedTables.includes(table)}
                      onChange={() => toggleTable(table)}
                    />
                    <span className="text-sm">
                      {tableLabels[table] || table}
                      <span className="ml-1 text-gray-400">({table})</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleReset}
                className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
              >
                戻る
              </button>
              <button
                onClick={() => setStep('confirm')}
                disabled={selectedTables.length === 0}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                次へ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: 確認 */}
      {step === 'confirm' && (
        <div className="mt-4 rounded-lg bg-white p-6 shadow-sm">
          <div className="max-w-lg space-y-4">
            <div className="rounded border border-red-300 bg-red-50 p-4 text-sm text-red-700">
              <p className="font-semibold">以下のテーブルのデータが上書きされます。</p>
              <ul className="mt-2 list-inside list-disc">
                {selectedTables.map((table) => (
                  <li key={table}>{tableLabels[table] || table}</li>
                ))}
              </ul>
              <p className="mt-3">この操作は取り消せません。本当に復元を実行しますか？</p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setStep('select')}
                className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
              >
                戻る
              </button>
              <button
                onClick={handleRestore}
                disabled={loading}
                className="rounded bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700 disabled:opacity-50"
              >
                {loading ? '復元中...' : '復元を実行'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 4: 結果 */}
      {step === 'result' && (
        <div className="mt-4 rounded-lg bg-white p-6 shadow-sm">
          <div className="max-w-lg space-y-4">
            <div
              className={`rounded border p-3 text-sm ${
                results.some((r) => r.error)
                  ? 'border-yellow-300 bg-yellow-50 text-yellow-800'
                  : 'border-green-300 bg-green-50 text-green-700'
              }`}
            >
              {resultMessage}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-gray-100">
                  <tr>
                    <th className="px-4 py-2 font-medium">テーブル</th>
                    <th className="px-4 py-2 font-medium">件数</th>
                    <th className="px-4 py-2 font-medium">状態</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.table} className="border-b">
                      <td className="px-4 py-2">{tableLabels[r.table] || r.table}</td>
                      <td className="px-4 py-2">{r.count}件</td>
                      <td className="px-4 py-2">
                        {r.error ? (
                          <span className="text-red-600" title={r.error}>
                            エラー
                          </span>
                        ) : (
                          <span className="text-green-600">完了</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              onClick={handleReset}
              className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
            >
              別のファイルを復元
            </button>
          </div>
        </div>
      )}

    </>
  );
}
