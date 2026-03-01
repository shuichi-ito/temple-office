'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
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
        <div className="mt-3 rounded-lg border bg-white shadow-sm">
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
              <CalendarEmptyIcon />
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
                            <CheckIcon /> 完了
                          </span>
                        ) : (
                          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-600">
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
            className="group flex flex-col items-center gap-2 rounded-lg border bg-white p-5 shadow-sm transition-all hover:border-blue-300 hover:shadow-md"
          >
            <div className="rounded-full bg-blue-50 p-3 transition-colors group-hover:bg-blue-100">
              <UsersIcon className="h-6 w-6 text-blue-600" />
            </div>
            <span className="text-sm font-medium text-gray-700">門徒一覧</span>
          </Link>
          <Link
            href="/schedule"
            className="group flex flex-col items-center gap-2 rounded-lg border bg-white p-5 shadow-sm transition-all hover:border-blue-300 hover:shadow-md"
          >
            <div className="rounded-full bg-indigo-50 p-3 transition-colors group-hover:bg-indigo-100">
              <CalendarIcon className="h-6 w-6 text-indigo-600" />
            </div>
            <span className="text-sm font-medium text-gray-700">スケジュール</span>
          </Link>
          <Link
            href="/offering/new"
            className="group flex flex-col items-center gap-2 rounded-lg border bg-white p-5 shadow-sm transition-all hover:border-blue-300 hover:shadow-md"
          >
            <div className="rounded-full bg-emerald-50 p-3 transition-colors group-hover:bg-emerald-100">
              <YenIcon className="h-6 w-6 text-emerald-600" />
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
              icon={<UsersIcon />}
              label="門徒数"
              value={String(data.parishionerCount)}
              color="blue"
            />
            <StatCard
              icon={<AlertIcon />}
              label="未受領（直近30日）"
              value={`${data.offeringStats.uncollectedCount}件`}
              color="pink"
            />
            <StatCard
              icon={<YenIcon />}
              label="今月のお布施額"
              value={`${data.offeringStats.collectedAmount.toLocaleString('ja-JP')}円`}
              sub={`${data.offeringStats.collectedCount}件`}
              color="emerald"
            />
            <StatCard
              icon={<YenIcon />}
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
  blue: { bg: 'bg-blue-50', icon: 'text-blue-500', value: 'text-blue-700', border: 'border-l-blue-500' },
  emerald: { bg: 'bg-emerald-50', icon: 'text-emerald-500', value: 'text-emerald-700', border: 'border-l-emerald-500' },
  yellow: { bg: 'bg-yellow-50', icon: 'text-yellow-500', value: 'text-yellow-700', border: 'border-l-yellow-400' },
  pink: { bg: 'bg-pink-50/60', icon: 'text-pink-400', value: 'text-pink-600', border: 'border-l-pink-300' },
  gray: { bg: 'bg-gray-50', icon: 'text-gray-400', value: 'text-gray-700', border: 'border-l-gray-300' },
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
    <div className={`rounded-lg border border-l-4 ${c.border} ${c.bg} p-4 shadow-sm`}>
      <div className="flex items-center gap-2">
        <span className={c.icon}>{icon}</span>
        <p className="text-xs font-medium text-gray-500">{label}</p>
      </div>
      <p className={`mt-2 text-xl font-bold ${c.value}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-gray-400">{sub}</p>}
    </div>
  );
}

// ─── SVG アイコン ───

function UsersIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
    </svg>
  );
}

function YenIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4l8 8m0 0l8-8m-8 8v8m-4-4h8m-8-4h8" />
    </svg>
  );
}

function AlertIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
    </svg>
  );
}

function CalendarIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 9v9.75" />
    </svg>
  );
}

function CalendarEmptyIcon() {
  return (
    <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 9v9.75m-9-6.75h.008v.008H12v-.008ZM12 15h.008v.008H12V15Zm0 2.25h.008v.008H12v-.008Z" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  );
}
