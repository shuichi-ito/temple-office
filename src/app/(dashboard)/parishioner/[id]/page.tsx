'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/Toast';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { formatDate, toDateInputString } from '@/lib/date-utils';
import { getAddressMapUrl, getGraveMapUrl } from '@/lib/google-maps';

type ParishionerDetail = {
  id: string;
  templeId: string;
  familyName: string;
  familyNameKana: string;
  givenName: string | null;
  givenNameKana: string | null;
  postalCode: string | null;
  address: string;
  phoneNumber: string | null;
  successorName: string | null;
  successorPhone: string | null;
  monthlyMemorialDay: number | null;
  monthlyVisitEnabled: boolean;
  isShared: boolean;
  isActive: boolean;
  memo: string | null;
  createdAt: string;
  updatedAt: string;
};

type DeceasedItem = {
  id: string;
  secularName: string;
  secularNameKana: string;
  buddhistName: string;
  deathDate: string;
  birthDate: string | null;
  graveAddress: string | null;
  graveCemeteryName: string | null;
};

type ScheduleItem = {
  id: string;
  scheduledDate: string;
  label: string;
  scheduleType: string;
  isCompleted: boolean;
  isActive: boolean;
};

type OfferingItem = {
  id: string;
  offeringDate: string;
  amount: number | null;
  isCollected: boolean;
  offeringType: { id: string; name: string };
};

/** 享年計算（満年齢） */
function calculateAge(birthDate: string, deathDate: string): number | null {
  const birth = new Date(birthDate);
  const death = new Date(deathDate);
  let age = death.getFullYear() - birth.getFullYear();
  const monthDiff = death.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && death.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

/** 墓のGoogleマップURL生成（PRD 4.4.3） */
function getDeceasedGraveMapUrl(deceased: DeceasedItem): string | null {
  return getGraveMapUrl(deceased.graveAddress, deceased.graveCemeteryName);
}

// 門徒詳細画面（PRD 4.3.3, 5.2.5）
export default function ParishionerDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { showToast } = useToast();

  const [parishioner, setParishioner] = useState<ParishionerDetail | null>(null);
  const [deceasedList, setDeceasedList] = useState<DeceasedItem[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [offerings, setOfferings] = useState<OfferingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // 今後1年分のスケジュール取得用パラメータ
    const today = new Date();
    const oneYearLater = new Date(today);
    oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);
    const fromStr = toDateInputString(today);
    const toStr = toDateInputString(oneYearLater);

    Promise.all([
      fetch(`/api/parishioner/${id}`).then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || '門徒の取得に失敗しました');
        }
        return res.json();
      }),
      fetch(`/api/parishioner/${id}/deceased`).then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || '故人一覧の取得に失敗しました');
        }
        return res.json();
      }),
      fetch(`/api/schedule?from=${fromStr}&to=${toStr}&parishionerId=${id}&isActive=true`).then((res) => {
        if (!res.ok) return { schedules: [] };
        return res.json();
      }),
      fetch(`/api/offering?parishionerId=${id}`).then((res) => {
        if (!res.ok) return { offerings: [] };
        return res.json();
      }),
    ])
      .then(([parishionerData, deceasedData, scheduleData, offeringData]) => {
        setParishioner(parishionerData.parishioner);
        setDeceasedList(deceasedData.deceased);
        setSchedules(scheduleData.schedules ?? []);
        setOfferings(offeringData.offerings ?? []);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, [id]);

  const handleDelete = async () => {
    if (!parishioner) return;
    const fullName = `${parishioner.familyName}${parishioner.givenName ? ` ${parishioner.givenName}` : ''}`;
    if (!confirm(`「${fullName}」を削除しますか？`)) return;

    try {
      const res = await fetch(`/api/parishioner/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '削除に失敗しました');
      }
      showToast('門徒を削除しました');
      router.push('/parishioner');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラーが発生しました', 'error');
    }
  };

  const handleToggleActive = async () => {
    if (!parishioner) return;
    const newActive = !parishioner.isActive;
    const action = newActive ? '有効化' : '無効化';
    const fullName = `${parishioner.familyName}${parishioner.givenName ? ` ${parishioner.givenName}` : ''}`;
    if (!confirm(`「${fullName}」を${action}しますか？`)) return;

    try {
      const res = await fetch(`/api/parishioner/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: newActive, updatedAt: parishioner.updatedAt }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || `${action}に失敗しました`);
      }
      const data = await res.json();
      setParishioner(data.parishioner);
      showToast(`門徒を${action}しました`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラーが発生しました', 'error');
    }
  };

  if (loading) {
    return <p className="text-gray-500">読み込み中...</p>;
  }

  if (error || !parishioner) {
    return (
      <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
        {error || '門徒が見つかりません'}
      </div>
    );
  }

  const fullName = `${parishioner.familyName}${parishioner.givenName ? ` ${parishioner.givenName}` : ''}`;
  const fullNameKana = `${parishioner.familyNameKana}${parishioner.givenNameKana ? ` ${parishioner.givenNameKana}` : ''}`;

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/parishioner/[id]', { id })} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          門徒詳細: {fullName} 様
          {!parishioner.isActive && (
            <span className="ml-2 align-middle rounded bg-red-100 px-2 py-0.5 text-sm font-normal text-red-700">
              無効
            </span>
          )}
        </h1>
        <div className="flex gap-2">
          <Link
            href={`/parishioner/${id}/edit`}
            className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
          >
            編集
          </Link>
          {parishioner.isActive ? (
            <button
              onClick={handleToggleActive}
              className="rounded border border-orange-300 bg-white px-4 py-2 text-sm text-orange-600 hover:bg-orange-50"
            >
              無効化
            </button>
          ) : (
            <button
              onClick={handleToggleActive}
              className="rounded border border-green-300 bg-white px-4 py-2 text-sm text-green-600 hover:bg-green-50"
            >
              有効化
            </button>
          )}
          <button
            onClick={handleDelete}
            className="rounded border border-red-300 bg-white px-4 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            削除
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-white p-6 shadow-sm">
        <div className="space-y-8">
        {/* 基本情報セクション */}
        <section>
          <h2 className="mb-3 border-b pb-1 text-lg font-semibold">基本情報</h2>
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-gray-500">姓名</dt>
              <dd>{fullName}（{fullNameKana}）</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">住所</dt>
              <dd>
                <div className="flex items-center gap-2">
                  <span>
                    {parishioner.postalCode && <span>〒{parishioner.postalCode} </span>}
                    {parishioner.address}
                  </span>
                  <a
                    href={getAddressMapUrl(parishioner.address)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded border px-3 py-1 text-xs text-green-600 hover:bg-green-50"
                  >
                    地図
                  </a>
                </div>
              </dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">電話番号</dt>
              <dd>{parishioner.phoneNumber || '—'}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">月忌日</dt>
              <dd>
                {parishioner.monthlyMemorialDay
                  ? `毎月${parishioner.monthlyMemorialDay}日${parishioner.monthlyVisitEnabled ? '' : '（無効）'}`
                  : 'なし'}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">他寺院との共有</dt>
              <dd>{parishioner.isShared ? '共有する' : '共有しない'}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">備考</dt>
              <dd className="whitespace-pre-wrap">{parishioner.memo?.trim() || 'なし'}</dd>
            </div>
          </dl>
        </section>

        {/* 継承者情報セクション */}
        <section>
          <h2 className="mb-3 border-b pb-1 text-lg font-semibold">継承者情報</h2>
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-gray-500">継承者名</dt>
              <dd>{parishioner.successorName?.trim() || 'なし'}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">継承者電話番号</dt>
              <dd>{parishioner.successorPhone?.trim() || 'なし'}</dd>
            </div>
          </dl>
        </section>

        {/* 紐づく故人セクション */}
        <section>
          <div className="mb-3 flex items-center justify-between border-b pb-1">
            <h2 className="text-lg font-semibold">故人</h2>
            <Link
              href={`/parishioner/${id}/deceased/new`}
              className="rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700"
            >
              故人を追加
            </Link>
          </div>
          {deceasedList.length === 0 ? (
            <p className="text-sm text-gray-400">故人が登録されていません</p>
          ) : (
            <div className="space-y-2">
              {deceasedList.map((d) => {
                const age = d.birthDate ? calculateAge(d.birthDate, d.deathDate) : null;
                const mapUrl = getDeceasedGraveMapUrl(d);
                const deathDateStr = formatDate(d.deathDate);

                return (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded border p-3 text-sm"
                  >
                    <div className="leading-relaxed">
                      <Link
                        href={`/parishioner/${id}/deceased/${d.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {d.secularName}（{d.secularNameKana}）
                      </Link>
                      <span className="ml-6 text-gray-500">法名: {d.buddhistName}</span>
                      <span className="ml-6 text-gray-500">命日: {deathDateStr}</span>
                      {age !== null && (
                        <span className="ml-6 text-gray-500">享年{age}歳</span>
                      )}
                      {(d.graveCemeteryName || d.graveAddress) && (
                        <span className="ml-6 text-gray-500">
                          墓: {d.graveCemeteryName || d.graveAddress}
                        </span>
                      )}
                    </div>
                    {mapUrl && (
                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border px-3 py-1 text-xs text-green-600 hover:bg-green-50"
                      >
                        地図
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 今後のスケジュール */}
        <section>
          <h2 className="mb-3 border-b pb-1 text-lg font-semibold">今後のスケジュール</h2>
          <div className="space-y-1">
            {schedules.length === 0 ? (
              <p className="text-sm text-gray-400">今後1年間の予定はありません</p>
            ) : (
              schedules.slice(0, 5).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded border px-3 py-2 text-sm"
                >
                  <span>
                    <Link
                      href={`/schedule/${s.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      {formatDate(s.scheduledDate)}
                    </Link>
                    <span className="ml-6">{s.label}</span>
                  </span>
                  {s.isCompleted ? (
                    <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">完了</span>
                  ) : (
                    <span className="rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">予定</span>
                  )}
                </div>
              ))
            )}
            <Link
              href={`/schedule?parishionerId=${id}`}
              className="mt-3 block text-sm text-blue-600 hover:underline"
            >
              スケジュール一覧を見る
            </Link>
          </div>
        </section>

        {/* お布施履歴 */}
        <section>
          <h2 className="mb-3 border-b pb-1 text-lg font-semibold">お布施履歴</h2>
          {offerings.length === 0 ? (
            <p className="text-sm text-gray-400">お布施記録はありません</p>
          ) : (
            <div>
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-gray-100">
                  <tr>
                    <th className="px-3 py-2 font-medium">日付</th>
                    <th className="px-3 py-2 font-medium">種別</th>
                    <th className="px-3 py-2 font-medium">金額</th>
                    <th className="px-3 py-2 font-medium">状態</th>
                    <th className="px-3 py-2 font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {offerings.slice(0, 5).map((o) => (
                    <tr key={o.id} className="border-b">
                      <td className="px-3 py-2">{formatDate(o.offeringDate)}</td>
                      <td className="px-3 py-2 text-gray-600">{o.offeringType.name}</td>
                      <td className="px-3 py-2">
                        {o.amount !== null ? `${o.amount.toLocaleString('ja-JP')}円` : '—'}
                      </td>
                      <td className="px-3 py-2">
                        {o.isCollected ? (
                          <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">受領済み</span>
                        ) : (
                          <span className="rounded bg-orange-100 px-2 py-0.5 text-xs text-orange-700">未受領</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <Link href={`/offering/${o.id}`} className="rounded border px-3 py-1 text-xs hover:bg-gray-100">
                          詳細
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {offerings.length > 5 && (
                <Link
                  href={`/offering?parishionerId=${id}`}
                  className="mt-3 block text-sm text-blue-600 hover:underline"
                >
                  すべてのお布施記録を表示（{offerings.length}件）
                </Link>
              )}
            </div>
          )}
        </section>
        </div>
      </div>

    </>
  );
}
