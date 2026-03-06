'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';

type StatsByType = {
  offeringTypeId: string;
  name: string;
  count: number;
  totalAmount: number;
  averageAmount: number;
};

type StatsByMonth = {
  month: string;
  count: number;
  totalAmount: number;
  averageAmount: number;
};

type StatsByParishioner = {
  parishionerId: string;
  familyName: string;
  givenName: string | null;
  count: number;
  totalAmount: number;
  averageAmount: number;
};

type StatsData = {
  summary: { totalAmount: number; count: number; averageAmount: number };
  byType: StatsByType[];
  byMonth: StatsByMonth[];
  byParishioner: StatsByParishioner[];
};

type TabKey = 'byType' | 'byMonth' | 'byParishioner';

function formatAmount(amount: number) {
  return `${amount.toLocaleString('ja-JP')}円`;
}

/** "2025-04" → "2025年4月" */
function formatMonth(month: string) {
  const [y, m] = month.split('-');
  return `${y}年${Number(m)}月`;
}

// お布施集計の実装（useSearchParams を使うため Suspense で囲む必要がある）
function OfferingStatsContent() {
  const searchParams = useSearchParams();

  const [from, setFrom] = useState(() => searchParams.get('from') ?? '');
  const [to, setTo] = useState(() => searchParams.get('to') ?? '');
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    const param = searchParams.get('tab');
    return param === 'byMonth' || param === 'byParishioner' ? param : 'byType';
  });

  // URLにfrom/toがあれば初期表示時に自動集計
  useEffect(() => {
    if (from && to) handleSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // フィルタ状態をURLに同期（ブラウザバック時の復元用）
  useEffect(() => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (activeTab !== 'byType') params.set('tab', activeTab);
    const qs = params.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? '?' + qs : ''));
  }, [from, to, activeTab]);

  async function handleSearch() {
    if (!from || !to) {
      setError('開始日と終了日を入力してください');
      return;
    }

    setLoading(true);
    setError('');
    setStats(null);

    try {
      const params = new URLSearchParams({ from, to });
      const res = await fetch(`/api/offering/stats?${params}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? '取得に失敗しました');
      }
      const data: StatsData = await res.json();
      setStats(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラー');
    } finally {
      setLoading(false);
    }
  }

  function handleCsvDownload() {
    if (!from || !to) return;
    const params = new URLSearchParams({ from, to });
    window.location.href = `/api/offering/stats/csv?${params}`;
  }

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'byType', label: '種別別' },
    { key: 'byMonth', label: '月別' },
    { key: 'byParishioner', label: '門徒別' },
  ];

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/offering/stats')} />
      <h1 className="mt-2 text-2xl font-bold">お布施集計</h1>

      <div className="mt-4 overflow-hidden rounded-lg bg-white shadow-sm">
        {/* 期間選択 */}
        <div className="p-4">
          <div className="flex flex-wrap items-end gap-3 text-sm">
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
            <button
              onClick={handleSearch}
              disabled={loading}
              className="rounded bg-blue-600 px-4 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? '集計中...' : '集計実行'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-4 my-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {stats && (
          <>
            {/* 合計サマリー */}
            <div className="flex gap-6 p-4 text-sm">
              <span className="text-gray-600">
                合計金額: <strong className="text-lg">{formatAmount(stats.summary.totalAmount)}</strong>
              </span>
              <span className="text-gray-600">
                件数: <strong>{stats.summary.count}件</strong>
              </span>
              <span className="text-gray-600">
                平均: <strong>{formatAmount(stats.summary.averageAmount)}</strong>
              </span>
            </div>

            {/* タブ切替 */}
            <div className="flex border-b px-4">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2 text-sm font-medium ${
                    activeTab === tab.key
                      ? 'border-b-2 border-blue-600 text-blue-600'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* 種別別テーブル */}
            {activeTab === 'byType' && (
              <div>
                {stats.byType.length === 0 ? (
                  <p className="p-4 text-gray-500">該当期間のデータがありません</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-gray-100">
                      <tr>
                        <th className="px-4 py-3 font-medium">種別</th>
                        <th className="px-4 py-3 font-medium text-right">件数</th>
                        <th className="px-4 py-3 font-medium text-right">合計金額</th>
                        <th className="px-4 py-3 font-medium text-right">平均金額</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.byType.map((t) => (
                        <tr key={t.offeringTypeId} className="border-b hover:bg-blue-50">
                          <td className="px-4 py-3">{t.name}</td>
                          <td className="px-4 py-3 text-right">{t.count}件</td>
                          <td className="px-4 py-3 text-right">{formatAmount(t.totalAmount)}</td>
                          <td className="px-4 py-3 text-right">{formatAmount(t.averageAmount)}</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 bg-gray-100 font-semibold">
                        <td className="px-4 py-3">合計</td>
                        <td className="px-4 py-3 text-right">{stats.summary.count}件</td>
                        <td className="px-4 py-3 text-right">{formatAmount(stats.summary.totalAmount)}</td>
                        <td className="px-4 py-3 text-right">{formatAmount(stats.summary.averageAmount)}</td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* 月別テーブル */}
            {activeTab === 'byMonth' && (
              <div>
                {stats.byMonth.length === 0 ? (
                  <p className="p-4 text-gray-500">該当期間のデータがありません</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-gray-100">
                      <tr>
                        <th className="px-4 py-3 font-medium">月</th>
                        <th className="px-4 py-3 font-medium text-right">件数</th>
                        <th className="px-4 py-3 font-medium text-right">合計金額</th>
                        <th className="px-4 py-3 font-medium text-right">平均金額</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.byMonth.map((m) => (
                        <tr key={m.month} className="border-b hover:bg-blue-50">
                          <td className="px-4 py-3">{formatMonth(m.month)}</td>
                          <td className="px-4 py-3 text-right">{m.count}件</td>
                          <td className="px-4 py-3 text-right">{formatAmount(m.totalAmount)}</td>
                          <td className="px-4 py-3 text-right">{formatAmount(m.averageAmount)}</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 bg-gray-100 font-semibold">
                        <td className="px-4 py-3">合計</td>
                        <td className="px-4 py-3 text-right">{stats.summary.count}件</td>
                        <td className="px-4 py-3 text-right">{formatAmount(stats.summary.totalAmount)}</td>
                        <td className="px-4 py-3 text-right">{formatAmount(stats.summary.averageAmount)}</td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* 門徒別テーブル */}
            {activeTab === 'byParishioner' && (
              <div>
                {stats.byParishioner.length === 0 ? (
                  <p className="p-4 text-gray-500">該当期間のデータがありません</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-b bg-gray-100">
                      <tr>
                        <th className="px-4 py-3 font-medium">門徒名</th>
                        <th className="px-4 py-3 font-medium text-right">件数</th>
                        <th className="px-4 py-3 font-medium text-right">合計金額</th>
                        <th className="px-4 py-3 font-medium text-right">平均金額</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.byParishioner.map((p) => (
                        <tr key={p.parishionerId} className="border-b hover:bg-blue-50">
                          <td className="px-4 py-3">
                            <Link
                              href={`/parishioner/${p.parishionerId}`}
                              className="text-blue-600 hover:underline"
                            >
                              {p.familyName}{p.givenName ? ` ${p.givenName}` : ''}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-right">{p.count}件</td>
                          <td className="px-4 py-3 text-right">{formatAmount(p.totalAmount)}</td>
                          <td className="px-4 py-3 text-right">{formatAmount(p.averageAmount)}</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 bg-gray-100 font-semibold">
                        <td className="px-4 py-3">合計</td>
                        <td className="px-4 py-3 text-right">{stats.summary.count}件</td>
                        <td className="px-4 py-3 text-right">{formatAmount(stats.summary.totalAmount)}</td>
                        <td className="px-4 py-3 text-right">{formatAmount(stats.summary.averageAmount)}</td>
                      </tr>
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* CSV出力ボタン */}
            <div className="p-4">
              <button
                onClick={handleCsvDownload}
                className="rounded border border-gray-300 px-4 py-2 text-sm hover:bg-gray-100"
              >
                CSV出力
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}

// お布施集計画面（PRD 4.6.5, 5.2.10）
// useSearchParams を使うため Suspense でラップ（CLAUDE.md: Vercelビルド時の注意）
export default function OfferingStatsPage() {
  return (
    <Suspense fallback={<p className="mt-6 text-gray-500">読み込み中...</p>}>
      <OfferingStatsContent />
    </Suspense>
  );
}
