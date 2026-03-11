'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/Toast';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { formatDate } from '@/lib/date-utils';

type OfferingDetail = {
  id: string;
  offeringDate: string;
  amount: number | null;
  isCollected: boolean;
  collectedAt: string | null;
  fiscalYear: number;
  memo: string | null;
  parishioner: { id: string; familyName: string; givenName: string | null; address: string };
  offeringType: { id: string; name: string; code: string };
  deceased: { id: string; secularName: string; buddhistName: string } | null;
  hasLinkedSchedule: boolean;
};

// お布施記録詳細画面（PRD 4.6.4）
export default function OfferingDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { showToast } = useToast();

  const [offering, setOffering] = useState<OfferingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/offering/${id}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || '取得に失敗しました');
        }
        return res.json();
      })
      .then((data) => setOffering(data.offering))
      .catch((e) => setError(e instanceof Error ? e.message : '通信エラー'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!offering) return;

    // 受領済みの場合は税務影響を警告する強い確認
    if (offering.isCollected) {
      if (!confirm('この受領済みお布施記録を削除しますか？\n\n受領済みの記録を削除すると、会計データや税務申告に影響する可能性があります。')) return;
    } else {
      if (!confirm('このお布施記録を削除しますか？')) return;
    }

    try {
      const url = offering.isCollected
        ? `/api/offering/${id}?force=true`
        : `/api/offering/${id}`;
      const res = await fetch(url, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '削除に失敗しました');
      }
      const data = await res.json();
      const message = data.action === 'reset'
        ? '受領情報をリセットしました'
        : 'お布施記録を削除しました';
      showToast(message);
      router.push('/offering');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラー', 'error');
    }
  };

  if (loading) return <p className="text-gray-500">読み込み中...</p>;
  if (error || !offering) {
    return (
      <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
        {error || 'お布施記録が見つかりません'}
      </div>
    );
  }

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/offering/[id]', { id })} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">お布施記録詳細</h1>
        <div className="flex gap-2">
          <Link
            href={`/offering/${id}/edit`}
            className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
          >
            編集
          </Link>
          {/* 未受領+スケジュール紐づきありの場合は削除不可（リセット済みのため） */}
          {!(offering.hasLinkedSchedule && !offering.isCollected) && (
            <button
              onClick={handleDelete}
              className="rounded border border-red-300 bg-white px-4 py-2 text-sm text-red-600 hover:bg-red-50"
            >
              削除
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-white p-6 shadow-sm">
        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-gray-500">日付</dt>
            <dd>{formatDate(offering.offeringDate)}</dd>
          </div>
          <div>
            <dt className="font-medium text-gray-500">種別</dt>
            <dd>{offering.offeringType.name}</dd>
          </div>
          <div>
            <dt className="font-medium text-gray-500">門徒</dt>
            <dd>
              <Link href={`/parishioner/${offering.parishioner.id}`} className="text-blue-600 hover:underline">
                {offering.parishioner.familyName}
                {offering.parishioner.givenName ? ` ${offering.parishioner.givenName}` : ''}
              </Link>
            </dd>
          </div>
          {offering.deceased && (
            <div>
              <dt className="font-medium text-gray-500">故人</dt>
              <dd>{offering.deceased.secularName}（{offering.deceased.buddhistName}）</dd>
            </div>
          )}
          <div>
            <dt className="font-medium text-gray-500">金額</dt>
            <dd>{offering.amount !== null ? `${offering.amount.toLocaleString('ja-JP')}円` : '—'}</dd>
          </div>
          <div>
            <dt className="font-medium text-gray-500">状態</dt>
            <dd>
              {offering.isCollected ? (
                <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">
                  受領済み
                  {offering.collectedAt && `（${formatDate(offering.collectedAt)}）`}
                </span>
              ) : (
                <span className="rounded bg-orange-100 px-2 py-0.5 text-xs text-orange-700">未受領</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-gray-500">会計年度</dt>
            <dd>{offering.fiscalYear}年度</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-gray-500">備考</dt>
            <dd className="whitespace-pre-wrap">{offering.memo?.trim() || 'なし'}</dd>
          </div>
        </dl>
      </div>

    </>
  );
}
