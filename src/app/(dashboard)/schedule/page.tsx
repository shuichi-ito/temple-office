'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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

// スケジュール一覧画面（PRD 4.5.1, 5.2.7）
export default function ScheduleListPage() {
  const router = useRouter();
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 表示モード: リスト / カレンダー
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [calendarView, setCalendarView] = useState<View>('month');

  // 月ナビゲーション
  const [currentDate, setCurrentDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // フィルタ
  const [scheduleType, setScheduleType] = useState('');
  const [showCompleted, setShowCompleted] = useState(true);
  const [showCancelled, setShowCancelled] = useState(false);

  const fetchSchedules = useCallback(async () => {
    setLoading(true);
    setError('');

    const from = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const to = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

    const params = new URLSearchParams({
      from: from.toISOString().split('T')[0],
      to: to.toISOString().split('T')[0],
    });
    if (scheduleType) params.set('scheduleType', scheduleType);
    if (!showCompleted) params.set('isCompleted', 'false');
    if (!showCancelled) params.set('isActive', 'true');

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
  }, [currentDate, scheduleType, showCompleted, showCancelled]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  const thisMonth = () => {
    const now = new Date();
    setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  // カレンダーのナビゲーション連動
  const handleCalendarNavigate = useCallback((date: Date) => {
    setCurrentDate(new Date(date.getFullYear(), date.getMonth(), 1));
  }, []);

  const handleSelectEvent = useCallback(
    (id: string) => {
      router.push(`/schedule/${id}`);
    },
    [router]
  );

  const monthLabel = formatDateWithOptions(currentDate, { year: 'numeric', month: 'long' });

  return (
    <>
      <Link href="/" className="text-sm text-blue-600 hover:underline">
        ← ダッシュボードに戻る
      </Link>
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">スケジュール</h1>
        {!error && (
          <div className="flex gap-2">
            <Link
              href="/schedule/print"
              className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
            >
              ハガキ印刷
            </Link>
            <button
              onClick={() => setViewMode(viewMode === 'list' ? 'calendar' : 'list')}
              className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
            >
              {viewMode === 'list' ? 'カレンダー表示に切替' : 'リスト表示に切替'}
            </button>
          </div>
        )}
      </div>

      {/* リスト表示の場合のみ月ナビゲーション表示（カレンダーは内蔵ナビ使用） */}
      {viewMode === 'list' && (
        <div className="mt-4 flex items-center gap-3">
          <button onClick={prevMonth} className="rounded border px-3 py-1 text-sm hover:bg-gray-50">
            前月
          </button>
          <button onClick={thisMonth} className="rounded border px-3 py-1 text-sm hover:bg-gray-50">
            今月
          </button>
          <button onClick={nextMonth} className="rounded border px-3 py-1 text-sm hover:bg-gray-50">
            翌月
          </button>
          <span className="text-lg font-semibold">{monthLabel}</span>
        </div>
      )}

      {/* フィルタ */}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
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

      {error && (
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* カレンダー表示 */}
      {viewMode === 'calendar' && (
        <div className="mt-4">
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
            <p className="mt-6 text-gray-500">読み込み中...</p>
          ) : error ? null : schedules.length === 0 ? (
            <p className="mt-6 text-gray-500">この月のスケジュールはありません</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 font-medium">日付</th>
                    <th className="px-4 py-3 font-medium">種別</th>
                    <th className="px-4 py-3 font-medium">ラベル</th>
                    <th className="px-4 py-3 font-medium">門徒</th>
                    <th className="px-4 py-3 font-medium">故人</th>
                    <th className="px-4 py-3 font-medium">状態</th>
                    <th className="px-4 py-3 font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((s) => (
                    <tr key={s.id} className="border-b hover:bg-gray-50">
                      <td className="px-4 py-3">
                        {formatDate(s.scheduledDate)}
                        {s.scheduledTime && (
                          <span className="ml-1 text-gray-500">{s.scheduledTime}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {scheduleTypeLabels[s.scheduleType] || s.scheduleType}
                      </td>
                      <td className="px-4 py-3">{s.label}</td>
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
                      <td className="px-4 py-3">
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
                      <td className="px-4 py-3">
                        <Link
                          href={`/schedule/${s.id}`}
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
      )}
    </>
  );
}
