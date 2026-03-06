'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { formatDateWithOptions, toDateInputString } from '@/lib/date-utils';

type ScheduleItem = {
  id: string;
  scheduledDate: string;
  scheduledTime: string | null;
  label: string;
  scheduleType: string;
  isActive: boolean;
  isCompleted: boolean;
  parishioner: { id: string; familyName: string; givenName: string | null } | null;
  deceased: { id: string; secularName: string; buddhistName: string } | null;
};

function formatDate(dateStr: string) {
  return formatDateWithOptions(dateStr, {
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

// 法要案内ハガキ印刷ページ（PRD 4.8）
function SchedulePrintContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 日付範囲フィルタ（遷移元のfrom/toパラメータを優先、なければ今日〜4ヶ月先）
  const [fromDate, setFromDate] = useState(() => {
    const param = searchParams.get('from');
    if (param && /^\d{4}-\d{2}-\d{2}$/.test(param)) return param;
    return toDateInputString(new Date());
  });
  const [toDate, setToDate] = useState(() => {
    const param = searchParams.get('to');
    if (param && /^\d{4}-\d{2}-\d{2}$/.test(param)) return param;
    const now = new Date();
    const fourMonthsLater = new Date(now.getFullYear(), now.getMonth() + 4, now.getDate());
    return toDateInputString(fourMonthsLater);
  });

  // 選択状態（URLから復元）
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    const param = searchParams.get('selected');
    return param ? new Set(param.split(',').filter(Boolean)) : new Set();
  });
  const isInitialMount = useRef(true);

  const fetchSchedules = useCallback(async () => {
    if (!fromDate || !toDate) return;
    setLoading(true);
    setError('');

    const params = new URLSearchParams({
      from: fromDate,
      to: toDate,
      scheduleType: 'nenka',
      isActive: 'true',
    });

    try {
      const res = await fetch(`/api/schedule?${params}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || '取得に失敗しました');
      }
      const data = await res.json();
      setSchedules(data.schedules);
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラー');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    fetchSchedules();
    // 初回マウント時はURLから復元したselectedIdsを維持
    if (isInitialMount.current) {
      isInitialMount.current = false;
    } else {
      setSelectedIds(new Set());
    }
  }, [fetchSchedules]);

  // フィルタ・選択状態をURLに同期（ブラウザバック時の復元用）
  useEffect(() => {
    const params = new URLSearchParams();
    if (fromDate) params.set('from', fromDate);
    if (toDate) params.set('to', toDate);
    if (selectedIds.size > 0) params.set('selected', Array.from(selectedIds).join(','));
    const search = params.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (search ? '?' + search : ''));
  }, [fromDate, toDate, selectedIds]);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selectedIds.size === schedules.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(schedules.map((s) => s.id)));
    }
  }

  // プレビューページへ遷移
  function handlePreview() {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds).join(',');
    router.push(`/schedule/print/preview?ids=${ids}`);
  }

  // 選択モード
  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/schedule/print')} />
      <h1 className="mt-2 text-2xl font-bold">ハガキ印刷</h1>
      <p className="mt-1 text-sm text-gray-500">年回法要のスケジュールを選択して、法要案内ハガキを印刷します</p>

      <div className="mt-4 overflow-hidden rounded-lg bg-white shadow-sm">
        {/* 期間フィルタ */}
        <div className="border-b p-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium text-gray-600">期間:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded border px-2 py-1"
            />
            <span className="text-gray-500">〜</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded border px-2 py-1"
            />
          </div>
        </div>

        {error && (
          <div className="mx-4 my-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <p className="p-4 text-gray-500">読み込み中...</p>
        ) : error ? null : schedules.length === 0 ? (
          <p className="p-4 text-gray-500">この期間の年回法要スケジュールはありません</p>
        ) : (
          <>
            <div>
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-gray-100">
                  <tr>
                    <th className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.size === schedules.length && schedules.length > 0}
                        onChange={toggleAll}
                      />
                    </th>
                    <th className="px-4 py-3 font-medium">日付</th>
                    <th className="px-4 py-3 font-medium">年回</th>
                    <th className="px-4 py-3 font-medium">門徒</th>
                    <th className="px-4 py-3 font-medium">故人</th>
                    <th className="px-4 py-3 font-medium">状態</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((s) => (
                    <tr key={s.id} className="border-b hover:bg-blue-50">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(s.id)}
                          onChange={() => toggleSelect(s.id)}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/schedule/${s.id}`} className="text-blue-600 hover:underline">
                          {formatDate(s.scheduledDate)}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{s.label}</td>
                      <td className="px-4 py-3">
                        {s.parishioner ? (
                          <Link href={`/parishioner/${s.parishioner.id}`} className="text-blue-600 hover:underline">
                            {s.parishioner.familyName}{s.parishioner.givenName ? ` ${s.parishioner.givenName}` : ''}
                          </Link>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {s.deceased && s.parishioner ? (
                          <Link href={`/parishioner/${s.parishioner.id}/deceased/${s.deceased.id}`} className="text-blue-600 hover:underline">
                            {s.deceased.secularName}
                          </Link>
                        ) : s.deceased ? s.deceased.secularName : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {s.isCompleted ? (
                          <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">完了</span>
                        ) : (
                          <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">予定</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center gap-3 p-4">
              <button
                onClick={handlePreview}
                disabled={selectedIds.size === 0}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                印刷プレビュー（{selectedIds.size}件）
              </button>
              <span className="text-sm text-gray-500">
                {selectedIds.size}件選択中
              </span>
            </div>
          </>
        )}
      </div>
    </>
  );
}

// useSearchParams() は Suspense 境界が必要
export default function SchedulePrintPage() {
  return (
    <Suspense fallback={<p className="mt-4 text-gray-500">読み込み中...</p>}>
      <SchedulePrintContent />
    </Suspense>
  );
}
