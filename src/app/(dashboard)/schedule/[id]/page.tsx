'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/Toast';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { formatDate, formatDateWithOptions } from '@/lib/date-utils';
import { getAddressMapUrl, getGraveMapUrl } from '@/lib/google-maps';

type ScheduleDetail = {
  id: string;
  templateId: string | null;
  scheduledDate: string;
  scheduledTime: string | null;
  label: string;
  scheduleType: string;
  isActive: boolean;
  isCompleted: boolean;
  completedAt: string | null;
  isModified: boolean;
  offeringId: string | null;
  offeringAmount: number | null;
  offeringIsCollected: boolean;
  memo: string | null;
  updatedAt: string;
  parishioner: {
    id: string; familyName: string; givenName: string | null;
    address: string; phoneNumber: string | null;
  } | null;
  deceased: {
    id: string; secularName: string; buddhistName: string;
    deathDate: string; graveAddress: string | null; graveCemeteryName: string | null;
  } | null;
};

type OfferingType = { id: string; name: string; code: string };

const scheduleTypeLabels: Record<string, string> = {
  monthly: '月参り', nenka: '年回法要', sevendays: '七日法要',
  hyakkaichi: '百箇日', custom: 'その他',
};

/** 仮想スケジュールIDかどうか判定 */
function isVirtualId(id: string): boolean {
  return id.startsWith('virtual-');
}

// スケジュール詳細画面（PRD 4.5.2, 5.2.8）
export default function ScheduleDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { showToast } = useToast();

  const [schedule, setSchedule] = useState<ScheduleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 完了モーダル
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [offeringTypes, setOfferingTypes] = useState<OfferingType[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState('');
  const [amount, setAmount] = useState('');
  const [isCollected, setIsCollected] = useState(true);
  const [completeMemo, setCompleteMemo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completeAttempted, setCompleteAttempted] = useState(false);

  // 日付・時刻・備考編集
  const [editingDate, setEditingDate] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [editingTime, setEditingTime] = useState(false);
  const [editingMemo, setEditingMemo] = useState(false);
  const [newMemo, setNewMemo] = useState('');

  useEffect(() => {
    fetch(`/api/schedule/${id}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || '取得に失敗しました');
        }
        return res.json();
      })
      .then((data) => setSchedule(data.schedule))
      .catch((e) => setError(e instanceof Error ? e.message : '通信エラー'))
      .finally(() => setLoading(false));
  }, [id]);

  const openCompleteModal = async () => {
    // 予定日より前に完了する場合は確認ダイアログを表示
    const scheduledDate = schedule!.scheduledDate.split('T')[0];
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    if (todayStr < scheduledDate) {
      if (!confirm(`予定日（${scheduledDate}）より前に完了しようとしています。\n必要があれば予定日を変更してください。\nこのまま完了しますか？`)) {
        return;
      }
    }

    // お布施種別一覧を取得
    try {
      const res = await fetch('/api/offering-type');
      if (res.ok) {
        const data = await res.json();
        setOfferingTypes(data.offeringTypes);
      }
    } catch { /* ignore */ }
    setCompleteAttempted(false);
    setShowCompleteModal(true);
  };

  const handleComplete = async () => {
    setCompleteAttempted(true);
    if (isCollected && !amount) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/schedule/${id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offeringTypeId: selectedTypeId || undefined,
          amount: isCollected && amount ? Number(amount) : null,
          isCollected,
          memo: completeMemo || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '完了処理に失敗しました');
      }
      const data = await res.json();
      setShowCompleteModal(false);
      showToast('スケジュールを完了しました');
      // 仮想→実体化でIDが変わった場合はリダイレクト
      if (data.schedule?.id && data.schedule.id !== id) {
        router.replace(`/schedule/${data.schedule.id}`);
      } else {
        window.location.reload();
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラー', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!confirm('このスケジュールをキャンセルしますか？')) return;
    try {
      // 仮想スケジュールの場合は updatedAt を送らない（楽観的ロックスキップ）
      const body: Record<string, unknown> = {};
      if (!isVirtualId(id) && schedule!.updatedAt) {
        body.updatedAt = schedule!.updatedAt;
      }
      const res = await fetch(`/api/schedule/${id}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'キャンセルに失敗しました');
      }
      const data = await res.json();
      showToast('スケジュールをキャンセルしました');
      // 仮想→実体化でIDが変わった場合はリダイレクト
      if (data.schedule?.id && data.schedule.id !== id) {
        router.replace(`/schedule/${data.schedule.id}`);
      } else {
        window.location.reload();
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラー', 'error');
    }
  };

  const handleRestore = async () => {
    if (!confirm('キャンセルを解除してスケジュールを復元しますか？')) return;
    try {
      const body: Record<string, unknown> = {};
      if (schedule!.updatedAt) {
        body.updatedAt = schedule!.updatedAt;
      }
      const res = await fetch(`/api/schedule/${id}/restore`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'キャンセル解除に失敗しました');
      }
      showToast('キャンセルを解除しました');
      window.location.reload();
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラー', 'error');
    }
  };

  const handleUncomplete = async () => {
    // 徴収済みの場合は警告付き確認
    const message = schedule?.offeringIsCollected
      ? 'このスケジュールには徴収済みのお布施があります。完了を取り消すとお布施記録も削除されます。よろしいですか？'
      : 'スケジュールの完了を取り消しますか？お布施記録も削除されます。';
    if (!confirm(message)) return;
    try {
      const body: Record<string, unknown> = {};
      if (schedule!.updatedAt) {
        body.updatedAt = schedule!.updatedAt;
      }
      const res = await fetch(`/api/schedule/${id}/uncomplete`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '完了取消に失敗しました');
      }
      const data = await res.json();
      showToast('スケジュールの完了を取り消しました');
      // 月参りの場合はレコードが削除されるので一覧にリダイレクト
      if (data.deleted) {
        router.push('/schedule');
      } else {
        window.location.reload();
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラー', 'error');
    }
  };

  const saveDate = async (date: string) => {
    try {
      // 仮想スケジュールの場合は updatedAt を送らない
      const body: Record<string, unknown> = { scheduledDate: date };
      if (!isVirtualId(id) && schedule!.updatedAt) {
        body.updatedAt = schedule!.updatedAt;
      }
      const res = await fetch(`/api/schedule/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '更新に失敗しました');
      }
      const data = await res.json();
      setEditingDate(false);
      showToast('日付を変更しました');
      // 仮想→実体化でIDが変わった場合はリダイレクト
      if (data.schedule?.id && data.schedule.id !== id) {
        router.replace(`/schedule/${data.schedule.id}`);
      } else {
        window.location.reload();
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラー', 'error');
    }
  };

  const handleDateEdit = async () => {
    if (!newDate) return;
    // 同じ日付なら変更なし
    if (newDate === schedule!.scheduledDate.split('T')[0]) {
      setEditingDate(false);
      return;
    }

    // ダブルブッキングチェック: 変更先日付の同時刻に有効なスケジュールがあるか検索
    // 時刻未設定の場合はチェック不要（時刻が重複しないため）
    const currentTime = schedule!.scheduledTime;
    if (currentTime) try {
      const params = new URLSearchParams({ from: newDate, to: newDate, isActive: 'true' });
      const res = await fetch(`/api/schedule?${params}`);
      if (res.ok) {
        const data = await res.json();
        type ConflictSchedule = {
          id: string;
          scheduledTime: string | null;
          isCompleted: boolean;
          label: string;
          parishioner: { familyName: string; givenName: string | null } | null;
        };
        const conflicts = (data.schedules as ConflictSchedule[]).filter(
          (s) => s.id !== id && s.scheduledTime === currentTime && !s.isCompleted
        );
        if (conflicts.length > 0) {
          const names = conflicts.map((s) => {
            const name = s.parishioner
              ? `${s.parishioner.familyName}${s.parishioner.givenName ? ` ${s.parishioner.givenName}` : ''}`
              : '';
            return `${s.label}${name ? `（${name}）` : ''}`;
          }).join('、');
          const timeLabel = currentTime ? ` ${currentTime}` : '';
          if (!confirm(`${newDate}${timeLabel} に既に予定があります:\n${names}\n\nこのまま保存しますか？`)) {
            return;
          }
        }
      }
    } catch {
      // チェック失敗時は保存を続行（チェックはベストエフォート）
    }

    await saveDate(newDate);
  };

  const saveTime = async (time: string | null) => {
    try {
      // 仮想スケジュールの場合は updatedAt を送らない
      const body: Record<string, unknown> = {
        scheduledDate: schedule!.scheduledDate.split('T')[0],
        scheduledTime: time,
      };
      if (!isVirtualId(id) && schedule!.updatedAt) {
        body.updatedAt = schedule!.updatedAt;
      }
      const res = await fetch(`/api/schedule/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '更新に失敗しました');
      }
      const data = await res.json();
      setEditingTime(false);
      showToast(time ? '時刻を設定しました' : '時刻をクリアしました');
      if (data.schedule?.id && data.schedule.id !== id) {
        router.replace(`/schedule/${data.schedule.id}`);
      } else {
        window.location.reload();
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラー', 'error');
    }
  };

  const handleTimeSave = async (time: string | null) => {
    // 時刻クリアの場合はチェック不要
    if (!time) {
      await saveTime(time);
      return;
    }

    // ダブルブッキングチェック: 同日・同時刻の有効なスケジュールを検索
    try {
      const dateStr = schedule!.scheduledDate.split('T')[0];
      const params = new URLSearchParams({ from: dateStr, to: dateStr, isActive: 'true' });
      const res = await fetch(`/api/schedule?${params}`);
      if (res.ok) {
        const data = await res.json();
        type ConflictSchedule = {
          id: string;
          scheduledTime: string | null;
          isCompleted: boolean;
          label: string;
          parishioner: { familyName: string; givenName: string | null } | null;
        };
        const conflicts = (data.schedules as ConflictSchedule[]).filter(
          (s) => s.id !== id && s.scheduledTime === time && !s.isCompleted
        );
        if (conflicts.length > 0) {
          const names = conflicts.map((s) => {
            const name = s.parishioner
              ? `${s.parishioner.familyName}${s.parishioner.givenName ? ` ${s.parishioner.givenName}` : ''}`
              : '';
            return `${s.label}${name ? `（${name}）` : ''}`;
          }).join('、');
          if (!confirm(`同日 ${time} に既に予定があります:\n${names}\n\nこのまま保存しますか？`)) {
            return;
          }
        }
      }
    } catch {
      // チェック失敗時は保存を続行（チェックはベストエフォート）
    }

    await saveTime(time);
  };

  const saveMemo = async (memo: string) => {
    try {
      // 仮想スケジュールの場合は updatedAt を送らない
      const body: Record<string, unknown> = {
        scheduledDate: schedule!.scheduledDate.split('T')[0],
        memo: memo || null,
      };
      if (!isVirtualId(id) && schedule!.updatedAt) {
        body.updatedAt = schedule!.updatedAt;
      }
      const res = await fetch(`/api/schedule/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '更新に失敗しました');
      }
      const data = await res.json();
      setEditingMemo(false);
      showToast('備考を更新しました');
      if (data.schedule?.id && data.schedule.id !== id) {
        router.replace(`/schedule/${data.schedule.id}`);
      } else {
        window.location.reload();
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラー', 'error');
    }
  };

  if (loading) return <p className="text-gray-500">読み込み中...</p>;
  if (error || !schedule) {
    return (
      <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
        {error || 'スケジュールが見つかりません'}
      </div>
    );
  }

  const dateStr = formatDateWithOptions(schedule.scheduledDate, {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/schedule/[id]', { id })} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">スケジュール詳細</h1>
        <div className="flex gap-2">
          {schedule.isActive && !schedule.isCompleted && (
            <>
              <button
                onClick={openCompleteModal}
                className="rounded bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700"
              >
                完了
              </button>
              <button
                onClick={handleCancel}
                className="rounded border border-red-300 bg-white px-4 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                キャンセル
              </button>
            </>
          )}
          {schedule.isCompleted && (
            <button
              onClick={handleUncomplete}
              className="rounded border border-orange-300 bg-white px-4 py-2 text-sm text-orange-600 hover:bg-orange-50"
            >
              完了取消
            </button>
          )}
          {!schedule.isActive && !schedule.isCompleted && (
            <button
              onClick={handleRestore}
              className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
            >
              キャンセル解除
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-white p-6 shadow-sm">
        <div className="space-y-6">
        {/* スケジュール情報 */}
        <section>
          <h2 className="mb-3 border-b pb-1 text-lg font-semibold">スケジュール情報</h2>
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-gray-500">予定日</dt>
              <dd className="flex items-center gap-2">
                {dateStr}
                {schedule.isActive && !schedule.isCompleted && !editingDate && (
                  <button
                    onClick={() => {
                      setNewDate(schedule.scheduledDate.split('T')[0]);
                      setEditingDate(true);
                    }}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    変更
                  </button>
                )}
              </dd>
              {editingDate && (
                <div className="mt-1 flex gap-2">
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="rounded border px-2 py-1 text-sm"
                  />
                  <button onClick={handleDateEdit} className="rounded bg-blue-600 px-2 py-1 text-xs text-white">
                    保存
                  </button>
                  <button onClick={() => setEditingDate(false)} className="text-xs text-gray-500">
                    取消
                  </button>
                </div>
              )}
            </div>
            <div>
              <dt className="font-medium text-gray-500">時刻</dt>
              <dd className="flex items-center gap-2">
                {schedule.scheduledTime ?? '未設定'}
                {schedule.isActive && !schedule.isCompleted && !editingTime && (
                  <button
                    onClick={() => {
                      setNewTime(schedule.scheduledTime ?? '');
                      setEditingTime(true);
                    }}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    {schedule.scheduledTime ? '変更' : '設定'}
                  </button>
                )}
              </dd>
              {editingTime && (
                <div className="mt-1 flex gap-2">
                  <input
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="rounded border px-2 py-1 text-sm"
                  />
                  <button onClick={() => handleTimeSave(newTime || null)} className="rounded bg-blue-600 px-2 py-1 text-xs text-white">
                    保存
                  </button>
                  {schedule.scheduledTime && (
                    <button
                      onClick={() => handleTimeSave(null)}
                      className="text-xs text-red-500 hover:underline"
                    >
                      クリア
                    </button>
                  )}
                  <button onClick={() => setEditingTime(false)} className="text-xs text-gray-500">
                    取消
                  </button>
                </div>
              )}
            </div>
            <div>
              <dt className="font-medium text-gray-500">種別</dt>
              <dd>{scheduleTypeLabels[schedule.scheduleType] || schedule.scheduleType}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">ラベル</dt>
              <dd>{schedule.label}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">状態</dt>
              <dd>
                {!schedule.isActive ? 'キャンセル済み'
                  : schedule.isCompleted ? `完了（${schedule.completedAt ? formatDate(schedule.completedAt) : ''}）`
                  : '予定'}
                {schedule.isModified && ' （変更済み）'}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-medium text-gray-500">備考</dt>
              <dd className="whitespace-pre-wrap">
                {!editingMemo ? (
                  <span className="flex items-center gap-2">
                    {schedule.memo?.trim() || 'なし'}
                    {schedule.isActive && !schedule.isCompleted && (
                      <button
                        onClick={() => {
                          setNewMemo(schedule.memo ?? '');
                          setEditingMemo(true);
                        }}
                        className="text-xs text-blue-600 hover:underline"
                      >
                        変更
                      </button>
                    )}
                  </span>
                ) : (
                  <div className="mt-1 space-y-1">
                    <textarea
                      value={newMemo}
                      onChange={(e) => setNewMemo(e.target.value)}
                      rows={3}
                      className="w-full rounded border px-2 py-1 text-sm"
                    />
                    <div className="flex gap-2">
                      <button onClick={() => saveMemo(newMemo)} className="rounded bg-blue-600 px-2 py-1 text-xs text-white">
                        保存
                      </button>
                      <button onClick={() => setEditingMemo(false)} className="text-xs text-gray-500">
                        取消
                      </button>
                    </div>
                  </div>
                )}
              </dd>
            </div>
          </dl>
        </section>

        {/* 門徒情報 */}
        {schedule.parishioner && (
          <section>
            <h2 className="mb-3 border-b pb-1 text-lg font-semibold">門徒情報</h2>
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium text-gray-500">姓名</dt>
                <dd>
                  <Link href={`/parishioner/${schedule.parishioner.id}`} className="text-blue-600 hover:underline">
                    {schedule.parishioner.familyName}
                    {schedule.parishioner.givenName ? ` ${schedule.parishioner.givenName}` : ''}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">住所</dt>
                <dd>
                  {schedule.parishioner.address}
                  <a
                    href={getAddressMapUrl(schedule.parishioner.address)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 rounded border px-3 py-1 text-xs text-green-600 hover:bg-green-50"
                  >
                    地図
                  </a>
                </dd>
              </div>
              {schedule.parishioner.phoneNumber && (
                <div>
                  <dt className="font-medium text-gray-500">電話番号</dt>
                  <dd>{schedule.parishioner.phoneNumber}</dd>
                </div>
              )}
            </dl>
          </section>
        )}

        {/* 故人情報 */}
        {schedule.deceased && (
          <section>
            <h2 className="mb-3 border-b pb-1 text-lg font-semibold">故人情報</h2>
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium text-gray-500">俗名</dt>
                <dd>
                  {schedule.parishioner ? (
                    <Link
                      href={`/parishioner/${schedule.parishioner.id}/deceased/${schedule.deceased.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {schedule.deceased.secularName}
                    </Link>
                  ) : (
                    schedule.deceased.secularName
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">法名</dt>
                <dd>{schedule.deceased.buddhistName}</dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">命日</dt>
                <dd>{formatDate(schedule.deceased.deathDate)}</dd>
              </div>
              {getGraveMapUrl(schedule.deceased.graveAddress, schedule.deceased.graveCemeteryName) && (
                <div>
                  <dt className="font-medium text-gray-500">墓</dt>
                  <dd>
                    {schedule.deceased.graveCemeteryName || schedule.deceased.graveAddress}
                    <a
                      href={getGraveMapUrl(schedule.deceased.graveAddress, schedule.deceased.graveCemeteryName)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-2 rounded border px-3 py-1 text-xs text-green-600 hover:bg-green-50"
                    >
                      地図
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </section>
        )}

        {/* 紐づくお布施記録 */}
        {schedule.offeringId && (
          <section>
            <h2 className="mb-3 border-b pb-1 text-lg font-semibold">お布施記録</h2>
            <p className="text-sm">
              {schedule.offeringAmount != null
                ? `${schedule.offeringAmount.toLocaleString()}円`
                : <span className="text-red-600">金額未設定</span>}
              （<Link
                href={`/offering/${schedule.offeringId}`}
                className="text-blue-600 hover:underline"
              >
                詳細表示
              </Link>）
            </p>
          </section>
        )}
        </div>
      </div>

      {/* 完了モーダル（PRD 4.5.3） */}
      {showCompleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded bg-white p-6 shadow-lg">
            <h3 className="text-lg font-semibold">スケジュール完了</h3>
            <p className="mt-1 text-sm text-gray-500">
              {schedule.label} — {dateStr}
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">お布施種別</label>
                <select
                  value={selectedTypeId}
                  onChange={(e) => setSelectedTypeId(e.target.value)}
                  className="w-full rounded border px-3 py-2 text-sm"
                >
                  <option value="">自動推定</option>
                  {offeringTypes.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={isCollected}
                    onChange={(e) => setIsCollected(e.target.checked)}
                  />
                  受領済み
                </label>
              </div>

              {isCollected && (
                <div>
                  <label className="mb-1 block text-sm font-medium">
                    金額<span className="ml-1 text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    min="0"
                    className={`w-full rounded border px-3 py-2 text-sm ${completeAttempted && !amount ? 'border-red-300' : ''}`}
                    placeholder="金額を入力"
                  />
                  {completeAttempted && !amount && (
                    <p className="mt-1 text-xs text-red-500">金額を入力してください</p>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1 block text-sm font-medium">備考</label>
                <textarea
                  value={completeMemo}
                  onChange={(e) => setCompleteMemo(e.target.value)}
                  rows={2}
                  className="w-full rounded border px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setShowCompleteModal(false)}
                className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
              >
                キャンセル
              </button>
              <button
                onClick={handleComplete}
                disabled={submitting}
                className="rounded bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700 disabled:opacity-50"
              >
                {submitting ? '処理中...' : '完了する'}
              </button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
