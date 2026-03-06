'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { PostcardTemplate } from '@/components/PostcardTemplate';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';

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

function PrintPreviewContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [postcards, setPostcards] = useState<PostcardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // URLのidsパラメータからスケジュールIDを取得
  const idsParam = searchParams.get('ids');
  const ids = idsParam ? idsParam.split(',').filter(Boolean) : [];

  useEffect(() => {
    if (ids.length === 0) {
      setLoading(false);
      setError('印刷対象が選択されていません');
      return;
    }

    async function fetchPreviewData() {
      setLoading(true);
      setError('');

      try {
        // 寺院情報取得
        const templeRes = await fetch('/api/temple/me');
        if (!templeRes.ok) throw new Error('寺院情報の取得に失敗しました');
        const templeData = await templeRes.json();
        const temple: TempleInfo = templeData.temple;

        // 選択されたスケジュールの詳細を取得
        const details: ScheduleDetail[] = [];
        for (const id of ids) {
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
      } catch (e) {
        setError(e instanceof Error ? e.message : '通信エラー');
      } finally {
        setLoading(false);
      }
    }

    fetchPreviewData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsParam]);

  function handlePrint() {
    if (/iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent)) {
      alert('スマートフォンでは印刷できません。パソコンからご利用ください。');
      return;
    }
    window.print();
  }

  if (loading) {
    return (
      <>
        <Breadcrumb items={buildBreadcrumbs('/schedule/print/preview')} />
        <p className="mt-4 text-gray-500">プレビューを準備中...</p>
      </>
    );
  }

  if (error) {
    return (
      <>
        <Breadcrumb items={buildBreadcrumbs('/schedule/print/preview')} />
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
        <button
          onClick={() => router.back()}
          className="mt-4 rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
        >
          戻る
        </button>
      </>
    );
  }

  return (
    <>
      <div className="no-print">
        <Breadcrumb items={buildBreadcrumbs('/schedule/print/preview')} />
        <div className="mt-2 flex items-center justify-between">
          <h1 className="text-2xl font-bold">印刷プレビュー</h1>
          <div className="flex gap-2">
            <button
              onClick={() => router.back()}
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
          {postcards.length}枚のハガキ（宛名面＋通信面）。印刷時は用紙サイズを「ハガキ（100mm × 148mm）」に設定してください。
        </p>
      </div>

      <PostcardTemplate postcards={postcards} />
    </>
  );
}

// useSearchParams() は Suspense 境界が必要
export default function PrintPreviewPage() {
  return (
    <Suspense fallback={<p className="mt-4 text-gray-500">読み込み中...</p>}>
      <PrintPreviewContent />
    </Suspense>
  );
}
