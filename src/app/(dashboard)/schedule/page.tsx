'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { ScheduleCalendar } from '@/components/ScheduleCalendar';
import type { View } from 'react-big-calendar';
import { formatDateWithOptions } from '@/lib/date-utils';

type ScheduleItem = {
  id: string;
  scheduledDate: string;
  scheduledTime: string | null;
  label: string;
  scheduleType: string;
  isActive: boolean;
  isCompleted: boolean;
  isModified: boolean;
  parishioner: { id: string; familyName: string; givenName: string | null } | null;
  deceased: { id: string; secularName: string; buddhistName: string } | null;
};

type ParishionerOption = {
  id: string;
  familyName: string;
  givenName: string | null;
};

const scheduleTypeLabels: Record<string, string> = {
  monthly: '月参り',
  nenka: '年回法要',
  sevendays: '七日法要',
  hyakkaichi: '百箇日',
  custom: 'その他',
};

function formatDate(dateStr: string) {
  return formatDateWithOptions(dateStr, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/** Date を yyyy-MM-dd 文字列に変換（ローカル時刻基準。toISOString はUTC変換で日付がずれるため使わない） */
function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 指定月の初日を yyyy-MM-dd で返す */
function getMonthStart(date: Date): string {
  return toDateString(new Date(date.getFullYear(), date.getMonth(), 1));
}

/** 指定月の末日を yyyy-MM-dd で返す */
function getMonthEnd(date: Date): string {
  return toDateString(new Date(date.getFullYear(), date.getMonth() + 1, 0));
}

/** 来月の末日を yyyy-MM-dd で返す */
function getNextMonthEnd(date: Date): string {
  return toDateString(new Date(date.getFullYear(), date.getMonth() + 2, 0));
}

/** 10年後の年末（12月31日）を yyyy-MM-dd で返す */
function getTenYearsEnd(date: Date): string {
  return toDateString(new Date(date.getFullYear() + 10, 11, 31));
}

// スケジュール一覧の実装（useSearchParams を使うため Suspense で囲む必要がある）
function ScheduleListContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // URLパラメータから初期値を決定
  const initialParishionerId = searchParams.get('parishionerId') ?? '';
  const now = new Date();

  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 表示モード: リスト / カレンダー（URLから復元）
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>(() => {
    const param = searchParams.get('viewMode');
    return param === 'calendar' ? 'calendar' : 'list';
  });
  const [calendarView, setCalendarView] = useState<View>(() => {
    const param = searchParams.get('calendarView');
    return (param === 'week' || param === 'day' || param === 'agenda') ? param : 'month';
  });

  // カレンダー用の月（カレンダー表示時のナビゲーションに使用）
  const [currentDate, setCurrentDate] = useState(() => {
    const param = searchParams.get('currentDate');
    if (param && /^\d{4}-\d{2}-\d{2}$/.test(param)) return new Date(param + 'T00:00:00');
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // 期間フィルタ（URLから復元。デフォルト: 門徒指定あり: 今日〜10年後年末 / なし: 今日〜来月末）
  const [fromDate, setFromDate] = useState(() =>
    searchParams.get('from') ?? toDateString(now)
  );
  const [toDate, setToDate] = useState(() =>
    searchParams.get('to') ?? (initialParishionerId ? getTenYearsEnd(now) : getNextMonthEnd(now))
  );

  // 門徒フィルタ
  const [parishionerId, setParishionerId] = useState(initialParishionerId);
  const [parishioners, setParishioners] = useState<ParishionerOption[]>([]);

  // その他フィルタ（URLから復元）
  const [scheduleType, setScheduleType] = useState(() =>
    searchParams.get('scheduleType') ?? ''
  );
  const [showCompleted, setShowCompleted] = useState(() =>
    searchParams.get('showCompleted') !== 'false'
  );
  const [showCancelled, setShowCancelled] = useState(() =>
    searchParams.get('showCancelled') === 'true'
  );

  // 門徒一覧を取得（セレクトボックス用）
  useEffect(() => {
    fetch('/api/parishioner')
      .then((res) => (res.ok ? res.json() : { parishioners: [] }))
      .then((data) => setParishioners(data.parishioners ?? []));
  }, []);

  const fetchSchedules = useCallback(async () => {
    setLoading(true);
    setError('');

    const params = new URLSearchParams({
      from: fromDate,
      to: toDate,
    });
    if (scheduleType) params.set('scheduleType', scheduleType);
    if (!showCompleted) params.set('isCompleted', 'false');
    if (!showCancelled) params.set('isActive', 'true');
    if (parishionerId) params.set('parishionerId', parishionerId);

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
  }, [fromDate, toDate, scheduleType, showCompleted, showCancelled, parishionerId]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  // フィルタ状態をURLに同期（ブラウザバック時の復元用）
  useEffect(() => {
    const params = new URLSearchParams();
    if (fromDate) params.set('from', fromDate);
    if (toDate) params.set('to', toDate);
    if (parishionerId) params.set('parishionerId', parishionerId);
    if (scheduleType) params.set('scheduleType', scheduleType);
    if (!showCompleted) params.set('showCompleted', 'false');
    if (showCancelled) params.set('showCancelled', 'true');
    if (viewMode === 'calendar') {
      params.set('viewMode', 'calendar');
      params.set('calendarView', calendarView);
      params.set('currentDate', toDateString(currentDate));
    }
    const search = params.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (search ? '?' + search : ''));
  }, [fromDate, toDate, parishionerId, scheduleType, showCompleted, showCancelled, viewMode, calendarView, currentDate]);

  // カレンダーのナビゲーション連動（カレンダー操作時は期間も当月に合わせる）
  const handleCalendarNavigate = useCallback((date: Date) => {
    const newDate = new Date(date.getFullYear(), date.getMonth(), 1);
    setCurrentDate(newDate);
    setFromDate(getMonthStart(newDate));
    setToDate(getMonthEnd(newDate));
  }, []);

  const handleSelectEvent = useCallback(
    (id: string) => {
      router.push(`/schedule/${id}`);
    },
    [router]
  );

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/schedule')} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">スケジュール</h1>
        {!error && (
          <div className="flex gap-2">
            <Link
              href={`/schedule/print?from=${fromDate}&to=${toDate}`}
              className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
            >
              ハガキ印刷
            </Link>
            <button
              onClick={() => setViewMode(viewMode === 'list' ? 'calendar' : 'list')}
              className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
            >
              {viewMode === 'list' ? 'カレンダー表示に切替' : 'リスト表示に切替'}
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 overflow-hidden rounded-lg bg-white shadow-sm">
        {/* 期間指定（リスト表示時のみ表示。カレンダーは内蔵ナビを使用） */}
        <div className="border-b p-4">
          {viewMode === 'list' && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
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
          )}

          {/* フィルタ */}
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {/* 門徒絞り込み */}
            <select
              value={parishionerId}
              onChange={(e) => setParishionerId(e.target.value)}
              className="w-36 rounded border px-2 py-1"
            >
              <option value="">すべての門徒</option>
              {parishioners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.familyName}{p.givenName ? ` ${p.givenName}` : ''}
                </option>
              ))}
            </select>

            {/* 種別 */}
            <select
              value={scheduleType}
              onChange={(e) => setScheduleType(e.target.value)}
              className="rounded border px-2 py-1"
            >
              <option value="">すべての種別</option>
              <option value="monthly">月参り</option>
              <option value="nenka">年回法要</option>
              <option value="sevendays">七日法要</option>
              <option value="hyakkaichi">百箇日</option>
              <option value="custom">その他</option>
            </select>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={showCompleted}
                  onChange={(e) => setShowCompleted(e.target.checked)}
                />
                完了済みも表示
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={showCancelled}
                  onChange={(e) => setShowCancelled(e.target.checked)}
                />
                キャンセル済みも表示
              </label>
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

        {/* カレンダー表示 */}
        {viewMode === 'calendar' && (
          <div className="p-4">
            {loading ? (
              <p className="text-gray-500">読み込み中...</p>
            ) : error ? null : (
              <ScheduleCalendar
                schedules={schedules}
                currentDate={currentDate}
                onNavigate={handleCalendarNavigate}
                onSelectEvent={handleSelectEvent}
                view={calendarView}
                onViewChange={setCalendarView}
              />
            )}
          </div>
        )}

        {/* リスト表示 */}
        {viewMode === 'list' && (
          <>
            {loading ? (
              <div className="p-4">
                <p className="text-gray-500">読み込み中...</p>
              </div>
            ) : error ? null : schedules.length === 0 ? (
              <div className="p-4">
                <p className="text-gray-500">指定期間のスケジュールはありません</p>
              </div>
            ) : (
              <div>
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-gray-100">
                    <tr>
                      <th className="px-4 py-3 font-medium">日付</th>
                      <th className="px-4 py-3 font-medium">種別</th>
                      <th className="hidden px-4 py-3 font-medium md:table-cell">ラベル</th>
                      <th className="px-4 py-3 font-medium">門徒</th>
                      <th className="hidden px-4 py-3 font-medium md:table-cell">故人</th>
                      <th className="px-4 py-3 font-medium">状態</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedules.map((s) => (
                      <tr key={s.id} className="border-b hover:bg-blue-50">
                        <td className="px-4 py-3">
                          <Link href={`/schedule/${s.id}`} className="text-blue-600 hover:underline">
                            {formatDate(s.scheduledDate)}
                            <span className="ml-2 text-gray-500">{s.scheduledTime || '--:--'}</span>
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {scheduleTypeLabels[s.scheduleType] || s.scheduleType}
                        </td>
                        <td className="hidden px-4 py-3 md:table-cell">{s.label}</td>
                        <td className="px-4 py-3">
                          {s.parishioner ? (
                            <Link
                              href={`/parishioner/${s.parishioner.id}`}
                              className="text-blue-600 hover:underline"
                            >
                              {s.parishioner.familyName}
                              {s.parishioner.givenName ? ` ${s.parishioner.givenName}` : ''}
                            </Link>
                          ) : '—'}
                        </td>
                        <td className="hidden px-4 py-3 md:table-cell">
                          {s.deceased && s.parishioner ? (
                            <Link
                              href={`/parishioner/${s.parishioner.id}/deceased/${s.deceased.id}`}
                              className="text-blue-600 hover:underline"
                            >
                              {s.deceased.secularName}
                            </Link>
                          ) : s.deceased ? (
                            s.deceased.secularName
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          {!s.isActive ? (
                            <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-500">キャンセル</span>
                          ) : s.isCompleted ? (
                            <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">完了</span>
                          ) : (
                            <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">予定</span>
                          )}
                          {s.isModified && (
                            <span className="ml-1 rounded bg-yellow-100 px-2 py-0.5 text-xs text-yellow-700">変更</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

// スケジュール一覧画面（PRD 4.5.1, 5.2.7）
// useSearchParams を使うため Suspense でラップ（CLAUDE.md: Vercelビルド時の注意）
export default function ScheduleListPage() {
  return (
    <Suspense fallback={<p className="mt-6 text-gray-500">読み込み中...</p>}>
      <ScheduleListContent />
    </Suspense>
  );
}
