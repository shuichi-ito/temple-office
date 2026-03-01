'use client';

import { useState, useEffect, useCallback } from 'react';
import { formatDate as formatDateJST } from '@/lib/date-utils';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';

type ClosingItem = {
  fiscalYear: number;
  isClosed: boolean;
  closedAt: string | null;
  closedBy: string | null;
  totalAmount: number | null;
  offeringCount: number | null;
};

// sessionStorage キー生成（一時解除用）
function unlockKey(fiscalYear: number): string {
  return `fiscalYearUnlocked_${fiscalYear}`;
}

function formatAmount(amount: number | null) {
  if (amount === null) return '—';
  return `${amount.toLocaleString('ja-JP')}円`;
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return '—';
  return formatDateJST(dateStr);
}

// 年度締め管理画面（PRD 4.7, 5.2.11）— 管理者専用
export default function FiscalYearPage() {
  const [closings, setClosings] = useState<ClosingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unlockedYears, setUnlockedYears] = useState<Set<number>>(new Set());

  // 確認ダイアログ
  const [confirmTarget, setConfirmTarget] = useState<ClosingItem | null>(null);
  const [confirmType, setConfirmType] = useState<'close' | 'unlock' | null>(null);
  const [processing, setProcessing] = useState(false);

  const fetchClosings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/fiscal-year');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || '取得に失敗しました');
      }
      const data = await res.json();
      setClosings(data.closings);
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラー');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClosings();
  }, [fetchClosings]);

  // sessionStorage から一時解除状態を復元
  useEffect(() => {
    const unlocked = new Set<number>();
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key?.startsWith('fiscalYearUnlocked_')) {
        const year = parseInt(key.replace('fiscalYearUnlocked_', ''), 10);
        if (!isNaN(year)) unlocked.add(year);
      }
    }
    setUnlockedYears(unlocked);
  }, []);

  // 年度締め実行
  async function handleClose() {
    if (!confirmTarget) return;
    setProcessing(true);
    try {
      const res = await fetch('/api/fiscal-year/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fiscalYear: confirmTarget.fiscalYear }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? '締め処理に失敗しました');
      }
      await fetchClosings();
      setConfirmTarget(null);
      setConfirmType(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラー');
    } finally {
      setProcessing(false);
    }
  }

  // 一時解除（sessionStorage に保存）
  function handleUnlock() {
    if (!confirmTarget) return;
    const year = confirmTarget.fiscalYear;
    sessionStorage.setItem(unlockKey(year), 'true');
    setUnlockedYears((prev) => new Set([...prev, year]));
    setConfirmTarget(null);
    setConfirmType(null);
  }

  function getStatus(item: ClosingItem) {
    if (!item.isClosed) return '未締め';
    if (unlockedYears.has(item.fiscalYear)) return '閲覧解除中';
    return '締め済み';
  }

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/fiscal-year')} />
      <h1 className="mt-2 text-2xl font-bold">年度締め管理</h1>
      <p className="mt-1 text-sm text-gray-500">管理者専用</p>

      {error && (
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mt-4 overflow-hidden rounded-lg bg-white shadow-sm">
        {loading ? (
          <div className="p-4">
            <p className="text-gray-500">読み込み中...</p>
          </div>
        ) : error ? null : closings.length === 0 ? (
          <div className="p-4">
            <p className="text-gray-500">お布施記録がまだありません</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-100">
                <tr>
                  <th className="px-4 py-3 font-medium">年度</th>
                  <th className="px-4 py-3 font-medium">状態</th>
                  <th className="px-4 py-3 font-medium text-right">合計金額</th>
                  <th className="hidden px-4 py-3 font-medium text-right md:table-cell">件数</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">締め日時</th>
                  <th className="px-4 py-3 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {closings.map((item) => {
                  const status = getStatus(item);
                  return (
                    <tr key={item.fiscalYear} className="border-b hover:bg-blue-50">
                      <td className="px-4 py-3 font-medium">{item.fiscalYear}年度</td>
                      <td className="px-4 py-3">
                        {status === '未締め' && (
                          <span className="rounded bg-yellow-100 px-2 py-0.5 text-xs text-yellow-700">未締め</span>
                        )}
                        {status === '締め済み' && (
                          <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">締め済み</span>
                        )}
                        {status === '閲覧解除中' && (
                          <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">閲覧解除中</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">{formatAmount(item.totalAmount)}</td>
                      <td className="hidden px-4 py-3 text-right md:table-cell">
                        {item.offeringCount !== null ? `${item.offeringCount}件` : '—'}
                      </td>
                      <td className="hidden px-4 py-3 md:table-cell">{formatDate(item.closedAt)}</td>
                      <td className="px-4 py-3">
                        {!item.isClosed ? (
                          <button
                            onClick={() => { setConfirmTarget(item); setConfirmType('close'); }}
                            className="rounded bg-red-600 px-3 py-1 text-xs text-white hover:bg-red-700"
                          >
                            締める
                          </button>
                        ) : !unlockedYears.has(item.fiscalYear) ? (
                          <button
                            onClick={() => { setConfirmTarget(item); setConfirmType('unlock'); }}
                            className="rounded border px-3 py-1 text-xs hover:bg-gray-100"
                          >
                            一時解除
                          </button>
                        ) : (
                          <span className="text-xs text-blue-600">
                            閲覧解除中（タブを閉じると再ロック）
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 確認ダイアログ */}
      {confirmTarget && confirmType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded bg-white p-6 shadow-lg">
            {confirmType === 'close' ? (
              <>
                <h2 className="text-lg font-bold">年度締めの確認</h2>
                <p className="mt-3 text-sm text-gray-700">
                  {confirmTarget.fiscalYear}年度を締めます。<br />
                  締めた後は編集できなくなります。
                </p>
                <div className="mt-3 rounded bg-gray-50 p-3 text-sm">
                  <p>合計金額: {formatAmount(confirmTarget.totalAmount)}</p>
                  <p>件数: {confirmTarget.offeringCount !== null ? `${confirmTarget.offeringCount}件` : '—'}</p>
                </div>
                <p className="mt-3 text-sm font-medium text-red-600">本当によろしいですか？</p>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    onClick={() => { setConfirmTarget(null); setConfirmType(null); }}
                    className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
                    disabled={processing}
                  >
                    キャンセル
                  </button>
                  <button
                    onClick={handleClose}
                    disabled={processing}
                    className="rounded bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {processing ? '処理中...' : '締める'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-lg font-bold">年度締め解除の確認（閲覧用）</h2>
                <p className="mt-3 text-sm text-gray-700">
                  {confirmTarget.fiscalYear}年度のデータを、このタブを閉じるまで閲覧できるようにします。<br />
                  編集はできません。
                </p>
                <p className="mt-3 text-sm text-gray-600">よろしいですか？</p>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    onClick={() => { setConfirmTarget(null); setConfirmType(null); }}
                    className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
                  >
                    キャンセル
                  </button>
                  <button
                    onClick={handleUnlock}
                    className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
                  >
                    解除する
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
