'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/Toast';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { formatDateTime } from '@/lib/date-utils';

type TempleDetail = {
  id: string;
  name: string;
  nameKana: string;
  type: string;
  fiscalYearStartMonth: number;
  postalCode: string | null;
  address: string | null;
  phoneNumber: string | null;
  memo: string | null;
  createdAt: string;
  updatedAt: string;
};

const typeLabel = (type: string) => (type === 'temple' ? '寺院' : '個人事業');

// 寺院詳細画面（PRD 4.2.3）
export default function TempleDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { showToast } = useToast();

  const [temple, setTemple] = useState<TempleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/temple/${id}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || '寺院の取得に失敗しました');
        }
        return res.json();
      })
      .then((data) => {
        setTemple(data.temple);
        setLoading(false);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : '通信エラーが発生しました');
        setLoading(false);
      });
  }, [id]);

  const handleDelete = async () => {
    if (!temple) return;
    if (!confirm(`「${temple.name}」を削除しますか？`)) return;

    try {
      const res = await fetch(`/api/temple/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '削除に失敗しました');
      }
      showToast('寺院を削除しました');
      router.push('/settings/temple');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラーが発生しました', 'error');
    }
  };

  if (loading) {
    return <p className="text-gray-500">読み込み中...</p>;
  }

  if (error || !temple) {
    return (
      <>
        <Breadcrumb items={buildBreadcrumbs('/settings/temple')} />
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error || '寺院が見つかりません'}
        </div>
      </>
    );
  }

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/settings/temple/[id]', { id })} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">寺院詳細: {temple.name}</h1>
        <div className="flex gap-2">
          <Link
            href={`/settings/temple/${id}/edit`}
            className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
          >
            編集
          </Link>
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
        <section>
          <h2 className="mb-3 border-b pb-1 text-lg font-semibold">基本情報</h2>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-gray-500">寺院名</dt>
              <dd>{temple.name}（{temple.nameKana}）</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">種別</dt>
              <dd>{typeLabel(temple.type)}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">会計年度開始月</dt>
              <dd>{temple.fiscalYearStartMonth}月</dd>
            </div>
          </dl>
        </section>

        <section>
          <h2 className="mb-3 border-b pb-1 text-lg font-semibold">連絡先</h2>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-gray-500">住所</dt>
              <dd>
                {temple.address ? (
                  <div className="flex items-center gap-2">
                    <span>
                      {temple.postalCode && <span>〒{temple.postalCode} </span>}
                      {temple.address}
                    </span>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(temple.address)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded border px-3 py-1 text-xs text-green-600 hover:bg-green-50"
                    >
                      地図
                    </a>
                  </div>
                ) : (
                  'なし'
                )}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">電話番号</dt>
              <dd>{temple.phoneNumber || 'なし'}</dd>
            </div>
          </dl>
        </section>

        <section>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-gray-500">作成日時</dt>
              <dd>{formatDateTime(temple.createdAt)}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">更新日時</dt>
              <dd>{formatDateTime(temple.updatedAt)}</dd>
            </div>
            <div>
              <dt className="font-medium text-gray-500">備考</dt>
              <dd className="whitespace-pre-wrap">{temple.memo?.trim() || 'なし'}</dd>
            </div>
          </dl>
        </section>
        </div>
      </div>
    </>
  );
}
