'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Users, AlertTriangle, Calendar, CalendarX, Check, JapaneseYen } from 'lucide-react';
import { formatDateWithOptions } from '@/lib/date-utils';

type ScheduleItem = {
  id: string;
  scheduledDate: string;
  scheduledTime: string | null;
  label: string;
  scheduleType: string;
  isCompleted: boolean;
  parishioner: { id: string; familyName: string; givenName: string | null } | null;
  deceased: { id: string; secularName: string } | null;
};

type DashboardData = {
  parishionerCount: number;
  upcomingSchedules: ScheduleItem[];
  offeringStats: {
    collectedCount: number;
    collectedAmount: number;
    lastMonthCollectedCount: number;
    lastMonthCollectedAmount: number;
    uncollectedCount: number;
  };
};

const scheduleTypeLabels: Record<string, string> = {
  monthly: '月忌',
  nenka: '年回法要',
  sevendays: '七日法要',
  hyakkaichi: '百箇日',
  custom: 'その他',
};

// ダッシュボード（ホーム画面）— PRD 5.2.3
export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dashboard')
      .then((res) => res.json())
      .then((d) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const router = useRouter();
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const fmt = (d: Date) => formatDateWithOptions(d, { month: 'long', day: 'numeric' });
  const dateRangeStr = `${fmt(today)}〜${fmt(tomorrow)}`;

  return (
    <>
      <h1 className="text-2xl font-bold">ダッシュボード</h1>

      {/* 今日・明日のスケジュール */}
      <section className="mt-6">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">今日・明日のスケジュール</h2>
          <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-500">{dateRangeStr}</span>
        </div>
        <div className="mt-3 overflow-hidden rounded-lg border bg-white shadow-sm">
          {loading ? (
            <div className="p-4">
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-10 animate-pulse rounded bg-gray-100" />
                ))}
              </div>
            </div>
          ) : !data || data.upcomingSchedules.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-gray-400">
              <CalendarX className="h-10 w-10" strokeWidth={1} />
              <p className="mt-2 text-sm">直近の予定はありません</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <tbody className="divide-y">
                {data.upcomingSchedules.map((s) => {
                  const dateObj = new Date(s.scheduledDate);
                  const isToday = dateObj.toDateString() === today.toDateString();
                  return (
                    <tr
                      key={s.id}
                      className="cursor-pointer transition-colors hover:bg-blue-50"
                      onClick={() => router.push(`/schedule/${s.id}`)}
                    >
                      <td className="w-16 py-3 pl-4 pr-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${isToday ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>
                          {isToday ? '今日' : '明日'}
                        </span>
                      </td>
                      <td className="px-2 py-3 font-medium">
                        {s.label}
                        {s.scheduledTime && (
                          <span className="ml-1 text-xs font-normal text-gray-500">{s.scheduledTime}</span>
                        )}
                      </td>
                      <td className="px-2 py-3">
                        {s.parishioner && (
                          <>
                            {s.parishioner.familyName}
                            {s.parishioner.givenName ? ` ${s.parishioner.givenName}` : ''}
                          </>
                        )}
                      </td>
                      <td className="w-20 py-3 pl-2 pr-4 text-center whitespace-nowrap">
                        {s.isCompleted ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-green-700">
                            <Check className="h-3 w-3" /> 完了
                          </span>
                        ) : (
                          <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                            予定
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* クイックアクセス */}
      <section className="mt-8">
        <h2 className="text-lg font-semibold">クイックアクセス</h2>
        <div className="mt-3 grid grid-cols-3 gap-4">
          <Link
            href="/parishioner"
            className="flex flex-col items-center gap-2 rounded-lg border bg-white p-5 shadow-sm hover:bg-blue-50"
          >
            <div className="rounded-full bg-blue-100 p-3">
              <Users className="h-6 w-6 text-blue-700" />
            </div>
            <span className="text-sm font-medium text-gray-700">門徒一覧</span>
          </Link>
          <Link
            href="/schedule"
            className="flex flex-col items-center gap-2 rounded-lg border bg-white p-5 shadow-sm hover:bg-blue-50"
          >
            <div className="rounded-full bg-blue-100 p-3">
              <Calendar className="h-6 w-6 text-blue-700" />
            </div>
            <span className="text-sm font-medium text-gray-700">スケジュール</span>
          </Link>
          <Link
            href="/offering/new"
            className="flex flex-col items-center gap-2 rounded-lg border bg-white p-5 shadow-sm hover:bg-blue-50"
          >
            <div className="rounded-full bg-blue-100 p-3">
              <JapaneseYen className="h-6 w-6 text-blue-700" />
            </div>
            <span className="text-sm font-medium text-gray-700">お布施登録</span>
          </Link>
        </div>
      </section>

      {/* 統計カード */}
      <section className="mt-8">
        <h2 className="text-lg font-semibold">統計</h2>
        {loading ? (
          <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-lg bg-gray-100" />
            ))}
          </div>
        ) : data ? (
          <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatCard
              icon={<Users className="h-5 w-5" />}
              label="門徒数"
              value={String(data.parishionerCount)}
              color="blue"
            />
            <StatCard
              icon={<AlertTriangle className="h-5 w-5" />}
              label="未受領（直近30日）"
              value={`${data.offeringStats.uncollectedCount}件`}
              color="pink"
            />
            <StatCard
              icon={<JapaneseYen className="h-5 w-5" />}
              label="今月のお布施額"
              value={`${data.offeringStats.collectedAmount.toLocaleString('ja-JP')}円`}
              sub={`${data.offeringStats.collectedCount}件`}
              color="emerald"
            />
            <StatCard
              icon={<JapaneseYen className="h-5 w-5" />}
              label="先月のお布施額"
              value={`${data.offeringStats.lastMonthCollectedAmount.toLocaleString('ja-JP')}円`}
              sub={`${data.offeringStats.lastMonthCollectedCount}件`}
              color="yellow"
            />
          </div>
        ) : (
          <p className="text-sm text-red-500">統計の取得に失敗しました</p>
        )}
      </section>
    </>
  );
}

// ─── 統計カード ───

const colorMap = {
  blue: { bg: 'bg-blue-50', icon: 'text-blue-500', value: 'text-blue-700', border: 'border-l-blue-500', ring: 'border-blue-500' },
  emerald: { bg: 'bg-emerald-50', icon: 'text-emerald-500', value: 'text-emerald-700', border: 'border-l-emerald-500', ring: 'border-emerald-500' },
  yellow: { bg: 'bg-yellow-50', icon: 'text-yellow-500', value: 'text-yellow-700', border: 'border-l-yellow-400', ring: 'border-yellow-400' },
  pink: { bg: 'bg-pink-50/60', icon: 'text-pink-400', value: 'text-pink-600', border: 'border-l-pink-300', ring: 'border-pink-300' },
  gray: { bg: 'bg-gray-50', icon: 'text-gray-400', value: 'text-gray-700', border: 'border-l-gray-300', ring: 'border-gray-300' },
};

function StatCard({
  icon,
  label,
  value,
  sub,
  color = 'blue',
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  color?: keyof typeof colorMap;
}) {
  const c = colorMap[color];
  return (
    <div className={`rounded-lg border ${c.ring} border-l-4 ${c.border} ${c.bg} p-4 shadow-sm`}>
      <div className="flex items-center gap-2">
        <span className={c.icon}>{icon}</span>
        <p className="text-xs font-medium text-gray-500">{label}</p>
      </div>
      <p className={`mt-2 text-xl font-bold ${c.value}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-gray-400">{sub}</p>}
    </div>
  );
}
