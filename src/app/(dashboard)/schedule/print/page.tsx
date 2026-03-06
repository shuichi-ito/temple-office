'use client';

import { useState, useEffect, useCallback } from 'react';
import { PostcardTemplate } from '@/components/PostcardTemplate';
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

type ScheduleDetail = {
  id: string;
  scheduledDate: string;
  scheduledTime: string | null;
  label: string;
  parishioner: {
    id: string; familyName: string; givenName: string | null;
    address: string; phoneNumber: string | null; postalCode: string | null;
  } | null;
  deceased: {
    id: string; secularName: string; buddhistName: string;
  } | null;
};

type TempleInfo = {
  name: string;
  address: string | null;
  postalCode: string | null;
  phoneNumber: string | null;
};

type PostcardData = {
  parishionerName: string;
  parishionerAddress: string;
  parishionerPostalCode: string | null;
  deceasedBuddhistName: string;
  nenkaLabel: string;
  scheduledDate: string;
  scheduledTime?: string | null;
  templeName: string;
  templeAddress: string;
  templePhone: string;
};

function formatDate(dateStr: string) {
  return formatDateWithOptions(dateStr, {
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

// 法要案内ハガキ印刷ページ（PRD 4.8）
export default function SchedulePrintPage() {
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 日付範囲フィルタ（デフォルト: 今日から4ヶ月先）
  const [fromDate, setFromDate] = useState(() => {
    const now = new Date();
    return toDateInputString(now);
  });
  const [toDate, setToDate] = useState(() => {
    const now = new Date();
    const fourMonthsLater = new Date(now.getFullYear(), now.getMonth() + 4, now.getDate());
    return toDateInputString(fourMonthsLater);
  });

  // 選択状態
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // プレビュー
  const [previewMode, setPreviewMode] = useState(false);
  const [postcards, setPostcards] = useState<PostcardData[]>([]);
  const [preparing, setPreparing] = useState(false);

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
    setSelectedIds(new Set());
    setPreviewMode(false);
  }, [fetchSchedules]);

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

  // プレビュー用データ取得
  async function handlePreview() {
    if (selectedIds.size === 0) return;
    setPreparing(true);
    setError('');

    try {
      // 寺院情報取得
      const templeRes = await fetch('/api/temple/me');
      if (!templeRes.ok) throw new Error('寺院情報の取得に失敗しました');
      const templeData = await templeRes.json();
      const temple: TempleInfo = templeData.temple;

      // 選択されたスケジュールの詳細を取得
      const details: ScheduleDetail[] = [];
      for (const id of selectedIds) {
        const res = await fetch(`/api/schedule/${id}`);
        if (!res.ok) throw new Error('スケジュール詳細の取得に失敗しました');
        const data = await res.json();
        details.push(data.schedule);
      }

      // ハガキデータを構築
      const cards: PostcardData[] = details
        .filter((d) => d.parishioner && d.deceased)
        .map((d) => ({
          parishionerName: `${d.parishioner!.familyName}${d.parishioner!.givenName ? ` ${d.parishioner!.givenName}` : ''}`,
          parishionerAddress: d.parishioner!.address,
          parishionerPostalCode: d.parishioner!.postalCode,
          deceasedBuddhistName: d.deceased!.buddhistName,
          nenkaLabel: d.label,
          scheduledDate: d.scheduledDate,
          scheduledTime: d.scheduledTime,
          templeName: temple.name,
          templeAddress: temple.address ?? '',
          templePhone: temple.phoneNumber ?? '',
        }));

      if (cards.length === 0) {
        setError('印刷可能なスケジュールがありません（門徒・故人情報が必要です）');
        return;
      }

      setPostcards(cards);
      setPreviewMode(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラー');
    } finally {
      setPreparing(false);
    }
  }

  function handlePrint() {
    // スマートフォン判定（User-Agent）
    if (/iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent)) {
      alert('スマートフォンでは印刷できません。パソコンからご利用ください。');
      return;
    }
    window.print();
  }


  // プレビューモード
  if (previewMode) {
    return (
      <>
        <div className="no-print">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold">印刷プレビュー</h1>
            <div className="flex gap-2">
              <button
                onClick={() => setPreviewMode(false)}
                className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
              >
                戻る
              </button>
              <button
                onClick={handlePrint}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
              >
                印刷する
              </button>
            </div>
          </div>
          <p className="mt-2 text-sm text-gray-600">
            {postcards.length}枚のハガキ（通信面＋宛名面）。印刷時は用紙サイズを「ハガキ（100mm × 148mm）」に設定してください。
          </p>
        </div>

        <PostcardTemplate postcards={postcards} />
      </>
    );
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
                      <td className="px-4 py-3">{formatDate(s.scheduledDate)}</td>
                      <td className="px-4 py-3">{s.label}</td>
                      <td className="px-4 py-3">
                        {s.parishioner
                          ? `${s.parishioner.familyName}${s.parishioner.givenName ? ` ${s.parishioner.givenName}` : ''}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {s.deceased ? s.deceased.secularName : '—'}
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
                disabled={selectedIds.size === 0 || preparing}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {preparing ? '準備中...' : `印刷プレビュー（${selectedIds.size}件）`}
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
