'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

type ScheduleItem = {
  id: string;
  scheduledDate: string;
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

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const fmt = (d: Date) => d.toLocaleDateString('ja-JP', { month: 'long', day: 'numeric' });
  const dateRangeStr = `${fmt(today)}〜${fmt(tomorrow)}`;

  return (
    <>
      <h1 className="text-2xl font-bold">ダッシュボード</h1>

      {/* 今日・明日のスケジュール */}
      <section className="mt-6">
        <h2 className="text-lg font-semibold">今日・明日のスケジュール（{dateRangeStr}）</h2>
        {loading ? (
          <p className="mt-2 text-sm text-gray-500">読み込み中...</p>
        ) : !data || data.upcomingSchedules.length === 0 ? (
          <p className="mt-2 text-sm text-gray-400">直近の予定はありません</p>
        ) : (
          <div className="mt-2 space-y-1">
            {data.upcomingSchedules.map((s) => {
              const dateObj = new Date(s.scheduledDate);
              const isToday = dateObj.toDateString() === today.toDateString();
              return (
                <Link
                  key={s.id}
                  href={`/schedule/${s.id}`}
                  className="flex items-center justify-between rounded border px-3 py-2 text-sm hover:bg-gray-50"
                >
                  <span className="flex items-center gap-3">
                    <span className={`rounded px-1.5 py-0.5 text-xs ${isToday ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>
                      {isToday ? '今日' : '明日'}
                    </span>
                    <span className="text-gray-500">
                      {scheduleTypeLabels[s.scheduleType] || s.scheduleType}
                    </span>
                    <span className="font-medium">{s.label}</span>
                    {s.parishioner && (
                      <span className="text-gray-500">
                        — {s.parishioner.familyName}
                        {s.parishioner.givenName ? ` ${s.parishioner.givenName}` : ''}
                      </span>
                    )}
                  </span>
                  {s.isCompleted ? (
                    <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">完了</span>
                  ) : (
                    <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">予定</span>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* クイックアクセス */}
      <section className="mt-6">
        <h2 className="text-lg font-semibold">クイックアクセス</h2>
        <div className="mt-2 grid grid-cols-3 gap-3">
          <Link
            href="/parishioner"
            className="rounded border bg-white p-4 text-center text-sm hover:border-blue-300 hover:bg-blue-50"
          >
            <span className="block text-2xl">&#128209;</span>
            <span className="mt-1 block text-gray-700">門徒一覧</span>
          </Link>
          <Link
            href="/schedule"
            className="rounded border bg-white p-4 text-center text-sm hover:border-blue-300 hover:bg-blue-50"
          >
            <span className="block text-2xl">&#128197;</span>
            <span className="mt-1 block text-gray-700">スケジュール</span>
          </Link>
          <Link
            href="/offering/new"
            className="rounded border bg-white p-4 text-center text-sm hover:border-blue-300 hover:bg-blue-50"
          >
            <span className="block text-2xl">&#165;</span>
            <span className="mt-1 block text-gray-700">お布施登録</span>
          </Link>
        </div>
      </section>

      {/* 統計 */}
      <section className="mt-6">
        <h2 className="text-lg font-semibold">統計</h2>
        {loading ? (
          <p className="mt-2 text-sm text-gray-500">読み込み中...</p>
        ) : data ? (
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="門徒数" value={String(data.parishionerCount)} />
            <StatCard
              label="今月のお布施額"
              value={`${data.offeringStats.collectedAmount.toLocaleString('ja-JP')}円`}
              sub={`${data.offeringStats.collectedCount}件`}
            />
            <StatCard
              label="先月のお布施額"
              value={`${data.offeringStats.lastMonthCollectedAmount.toLocaleString('ja-JP')}円`}
              sub={`${data.offeringStats.lastMonthCollectedCount}件`}
            />
            <StatCard
              label="未受領（直近30日）"
              value={`${data.offeringStats.uncollectedCount}件`}
              variant={data.offeringStats.uncollectedCount > 0 ? 'warning' : 'default'}
            />
          </div>
        ) : (
          <p className="mt-2 text-sm text-red-500">統計の取得に失敗しました</p>
        )}
      </section>
    </>
  );
}

function StatCard({
  label,
  value,
  sub,
  variant = 'default',
}: {
  label: string;
  value: string;
  sub?: string;
  variant?: 'default' | 'warning';
}) {
  return (
    <div className="rounded border bg-white p-4 text-center">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`mt-1 text-xl font-bold ${variant === 'warning' ? 'text-orange-600' : 'text-blue-600'}`}>
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-gray-400">{sub}</p>}
    </div>
  );
}
