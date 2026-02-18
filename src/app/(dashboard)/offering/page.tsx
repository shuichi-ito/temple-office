'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { formatDate as formatDateJST } from '@/lib/date-utils';

type OfferingItem = {
  id: string;
  offeringDate: string;
  amount: number | null;
  isCollected: boolean;
  fiscalYear: number;
  memo: string | null;
  parishioner: { id: string; familyName: string; givenName: string | null };
  offeringType: { id: string; name: string; code: string };
  deceased: { id: string; secularName: string } | null;
};

type OfferingType = { id: string; name: string; code: string };

function formatDate(dateStr: string) {
  return formatDateJST(dateStr);
}

function formatAmount(amount: number | null) {
  if (amount === null) return '—';
  return `${amount.toLocaleString('ja-JP')}円`;
}

// お布施記録一覧画面（PRD 4.6.2, 5.2.9）
export default function OfferingListPage() {
  const [offerings, setOfferings] = useState<OfferingItem[]>([]);
  const [offeringTypes, setOfferingTypes] = useState<OfferingType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // フィルタ
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [collectedFilter, setCollectedFilter] = useState('');

  const fetchOfferings = useCallback(async () => {
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (typeFilter) params.set('offeringTypeId', typeFilter);
    if (collectedFilter) params.set('isCollected', collectedFilter);

    try {
      const res = await fetch(`/api/offering?${params}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || '取得に失敗しました');
      }
      const data = await res.json();
      setOfferings(data.offerings);
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラー');
    } finally {
      setLoading(false);
    }
  }, [from, to, typeFilter, collectedFilter]);

  useEffect(() => {
    fetchOfferings();
  }, [fetchOfferings]);

  useEffect(() => {
    fetch('/api/offering-type')
      .then((res) => res.json())
      .then((data) => setOfferingTypes(data.offeringTypes ?? []))
      .catch(() => {});
  }, []);

  const totalAmount = offerings
    .filter((o) => o.isCollected && o.amount !== null)
    .reduce((sum, o) => sum + (o.amount ?? 0), 0);
  const uncollectedCount = offerings.filter((o) => !o.isCollected).length;

  return (
    <>
      <Link href="/" className="text-sm text-blue-600 hover:underline">
        ← ダッシュボードに戻る
      </Link>
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">お布施記録</h1>
        {!error && (
          <div className="flex gap-2">
            <Link
              href="/offering/stats"
              className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
            >
              集計
            </Link>
            <Link
              href="/offering/new"
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
            >
              手動登録
            </Link>
          </div>
        )}
      </div>

      {/* フィルタ */}
      <div className="mt-4 flex flex-wrap items-end gap-3 text-sm">
        <div>
          <label className="mb-1 block text-xs text-gray-500">開始日</label>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded border px-2 py-1"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-500">終了日</label>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded border px-2 py-1"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-500">種別</label>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded border px-2 py-1"
          >
            <option value="">すべて</option>
            {offeringTypes.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-gray-500">受領状態</label>
          <select
            value={collectedFilter}
            onChange={(e) => setCollectedFilter(e.target.value)}
            className="rounded border px-2 py-1"
          >
            <option value="">すべて</option>
            <option value="true">受領済み</option>
            <option value="false">未受領</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* 集計 */}
      {!loading && offerings.length > 0 && (
        <div className="mt-4 flex gap-4 text-sm">
          <span className="text-gray-600">合計: <strong>{formatAmount(totalAmount)}</strong></span>
          <span className="text-gray-600">件数: <strong>{offerings.length}件</strong></span>
          {uncollectedCount > 0 && (
            <span className="text-orange-600">未受領: <strong>{uncollectedCount}件</strong></span>
          )}
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-gray-500">読み込み中...</p>
      ) : error ? null : offerings.length === 0 ? (
        <p className="mt-6 text-gray-500">お布施記録がありません</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                <th className="px-4 py-3 font-medium">日付</th>
                <th className="px-4 py-3 font-medium">門徒</th>
                <th className="px-4 py-3 font-medium">種別</th>
                <th className="px-4 py-3 font-medium">金額</th>
                <th className="px-4 py-3 font-medium">状態</th>
                <th className="px-4 py-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {offerings.map((o) => (
                <tr key={o.id} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-3">{formatDate(o.offeringDate)}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/parishioner/${o.parishioner.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {o.parishioner.familyName}
                      {o.parishioner.givenName ? ` ${o.parishioner.givenName}` : ''}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{o.offeringType.name}</td>
                  <td className="px-4 py-3">{formatAmount(o.amount)}</td>
                  <td className="px-4 py-3">
                    {o.isCollected ? (
                      <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">受領済み</span>
                    ) : (
                      <span className="rounded bg-orange-100 px-2 py-0.5 text-xs text-orange-700">未受領</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/offering/${o.id}`}
                      className="rounded border px-3 py-1 text-xs hover:bg-gray-100"
                    >
                      詳細
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
