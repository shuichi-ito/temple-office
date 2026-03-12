'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { formatDate as formatDateJST } from '@/lib/date-utils';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';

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

type ParishionerOption = {
  id: string;
  familyName: string;
  givenName: string | null;
};

function formatDate(dateStr: string) {
  return formatDateJST(dateStr);
}

function formatAmount(amount: number | null) {
  if (amount === null) return '—';
  return `${amount.toLocaleString('ja-JP')}円`;
}

// ソートアイコン（日付ヘッダー用）
function SortIcon({ sortOrder }: { sortOrder: 'asc' | 'desc' }) {
  return (
    <span className="ml-1 inline-flex flex-col text-[10px] leading-none">
      <span className={sortOrder === 'asc' ? 'text-blue-600' : 'text-gray-300'}>▲</span>
      <span className={sortOrder === 'desc' ? 'text-blue-600' : 'text-gray-300'}>▼</span>
    </span>
  );
}

// お布施記録一覧の実装（useSearchParams を使うため Suspense で囲む必要がある）
function OfferingListContent() {
  const searchParams = useSearchParams();

  const [offerings, setOfferings] = useState<OfferingItem[]>([]);
  const [offeringTypes, setOfferingTypes] = useState<OfferingType[]>([]);
  const [parishioners, setParishioners] = useState<ParishionerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // フィルタ（URLから復元）
  const [from, setFrom] = useState(() => searchParams.get('from') ?? '');
  const [to, setTo] = useState(() => searchParams.get('to') ?? '');
  const [typeFilter, setTypeFilter] = useState(() => searchParams.get('offeringTypeId') ?? '');
  const [collectedFilter, setCollectedFilter] = useState(() => searchParams.get('isCollected') ?? '');
  const [parishionerId, setParishionerId] = useState(() => searchParams.get('parishionerId') ?? '');
  const [dateSortOrder, setDateSortOrder] = useState<'asc' | 'desc'>(() => {
    const param = searchParams.get('dateSort');
    return param === 'asc' ? 'asc' : 'desc';
  });
  const [fromInitialized, setFromInitialized] = useState(() => !!searchParams.get('from'));

  // 寺院の年度開始月から開始日をデフォルト設定
  useEffect(() => {
    if (fromInitialized) return;
    fetch('/api/temple/me')
      .then((res) => res.json())
      .then((data) => {
        const startMonth = data.temple?.fiscalYearStartMonth ?? 4;
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1;
        // 現在月が年度開始月より前なら前年度
        const fiscalYear = month < startMonth ? year - 1 : year;
        const mm = String(startMonth).padStart(2, '0');
        setFrom(`${fiscalYear}-${mm}-01`);
        setFromInitialized(true);
      })
      .catch(() => {
        setFromInitialized(true);
      });
  }, [fromInitialized]);

  const fetchOfferings = useCallback(async () => {
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (typeFilter) params.set('offeringTypeId', typeFilter);
    if (collectedFilter) params.set('isCollected', collectedFilter);
    if (parishionerId) params.set('parishionerId', parishionerId);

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
  }, [from, to, typeFilter, collectedFilter, parishionerId]);

  useEffect(() => {
    if (!fromInitialized) return;
    fetchOfferings();
  }, [fetchOfferings, fromInitialized]);

  // フィルタ状態をURLに同期（ブラウザバック時の復元用）
  useEffect(() => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (typeFilter) params.set('offeringTypeId', typeFilter);
    if (collectedFilter) params.set('isCollected', collectedFilter);
    if (parishionerId) params.set('parishionerId', parishionerId);
    if (dateSortOrder === 'asc') params.set('dateSort', 'asc');
    const search = params.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (search ? '?' + search : ''));
  }, [from, to, typeFilter, collectedFilter, parishionerId, dateSortOrder]);

  useEffect(() => {
    fetch('/api/offering-type')
      .then((res) => res.json())
      .then((data) => setOfferingTypes(data.offeringTypes ?? []))
      .catch(() => {});
  }, []);

  // 門徒一覧を取得（セレクトボックス用）
  useEffect(() => {
    fetch('/api/parishioner')
      .then((res) => (res.ok ? res.json() : { parishioners: [] }))
      .then((data) => setParishioners(data.parishioners ?? []));
  }, []);

  // ソートトグル: desc ↔ asc
  const toggleDateSort = () => {
    setDateSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
  };

  // APIはdesc固定で返すので、ascの場合のみクライアントで並び替え
  const sortedOfferings = dateSortOrder === 'asc'
    ? [...offerings].sort((a, b) => a.offeringDate.localeCompare(b.offeringDate))
    : offerings;

  const totalAmount = sortedOfferings
    .filter((o) => o.isCollected && o.amount !== null)
    .reduce((sum, o) => sum + (o.amount ?? 0), 0);
  const uncollectedCount = sortedOfferings.filter((o) => !o.isCollected).length;

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/offering')} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">お布施記録</h1>
        {!error && (
          <div className="flex gap-2">
            <Link
              href="/offering/stats"
              className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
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

      <div className="mt-4 overflow-hidden rounded-lg bg-white shadow-sm">
        {/* フィルタ */}
        <div className="p-4">
          <div className="flex flex-wrap items-end gap-3 text-sm">
            <div>
              <label className="mb-1 block text-xs text-gray-500">門徒</label>
              <select
                value={parishionerId}
                onChange={(e) => setParishionerId(e.target.value)}
                className="w-36 rounded border px-2 py-1"
              >
                <option value="">すべて</option>
                {parishioners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.familyName}{p.givenName ? ` ${p.givenName}` : ''}
                  </option>
                ))}
              </select>
            </div>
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
                className="w-36 rounded border px-2 py-1"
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
        </div>

        {error && (
          <div className="p-4">
            <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          </div>
        )}

        {/* 集計 */}
        {!loading && sortedOfferings.length > 0 && (
          <div className="border-b px-4 py-3">
            <div className="flex gap-4 text-sm">
              <span className="text-gray-600">合計: <strong>{formatAmount(totalAmount)}</strong></span>
              <span className="text-gray-600">件数: <strong>{sortedOfferings.length}件</strong></span>
              {uncollectedCount > 0 && (
                <span className="text-orange-600">未受領: <strong>{uncollectedCount}件</strong></span>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-4">
            <p className="text-gray-500">読み込み中...</p>
          </div>
        ) : error ? null : sortedOfferings.length === 0 ? (
          <div className="p-4">
            <p className="text-gray-500">お布施記録がありません</p>
          </div>
        ) : (
          <div>
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-100">
                <tr>
                  <th
                    className="cursor-pointer select-none px-4 py-3 font-medium"
                    onClick={toggleDateSort}
                  >
                    日付
                    <SortIcon sortOrder={dateSortOrder} />
                  </th>
                  <th className="px-4 py-3 font-medium">門徒</th>
                  <th className="px-4 py-3 font-medium">種別</th>
                  <th className="px-4 py-3 font-medium">金額</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">状態</th>
                </tr>
              </thead>
              <tbody>
                {sortedOfferings.map((o) => (
                  <tr key={o.id} className="border-b hover:bg-blue-50">
                    <td className="px-4 py-3">
                      <Link href={`/offering/${o.id}`} className="text-blue-600 hover:underline">
                        {formatDate(o.offeringDate)}
                      </Link>
                    </td>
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
                    <td className="hidden px-4 py-3 md:table-cell">
                      {o.isCollected ? (
                        <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">受領済み</span>
                      ) : (
                        <span className="rounded bg-orange-100 px-2 py-0.5 text-xs text-orange-700">未受領</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

// お布施記録一覧画面（PRD 4.6.2, 5.2.9）
// useSearchParams を使うため Suspense でラップ（CLAUDE.md: Vercelビルド時の注意）
export default function OfferingListPage() {
  return (
    <Suspense fallback={<p className="mt-6 text-gray-500">読み込み中...</p>}>
      <OfferingListContent />
    </Suspense>
  );
}
