'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/Toast';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { preventEnterSubmit } from '@/components/ui/FormField';

type OfferingType = { id: string; name: string };

// お布施記録編集画面（PRD 4.6.4）
export default function OfferingEditPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { showToast } = useToast();

  const [offeringTypes, setOfferingTypes] = useState<OfferingType[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [offeringTypeId, setOfferingTypeId] = useState('');
  const [amount, setAmount] = useState('');
  const [offeringDate, setOfferingDate] = useState('');
  const [isCollected, setIsCollected] = useState(false);
  const [memo, setMemo] = useState('');
  // 楽観的ロック用
  const updatedAtRef = useRef<string>('');

  useEffect(() => {
    Promise.all([
      fetch(`/api/offering/${id}`).then((r) => r.json()),
      fetch('/api/offering-type').then((r) => r.json()),
    ])
      .then(([offeringData, typesData]) => {
        const o = offeringData.offering;
        setOfferingTypeId(o.offeringType.id);
        setAmount(o.amount !== null ? String(o.amount) : '');
        setOfferingDate(o.offeringDate.split('T')[0]);
        setIsCollected(o.isCollected);
        setMemo(o.memo || '');
        updatedAtRef.current = o.updatedAt;
        setOfferingTypes(typesData.offeringTypes ?? []);
      })
      .catch(() => showToast('データの取得に失敗しました', 'error'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/offering/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offeringTypeId,
          amount: isCollected && amount ? Number(amount) : null,
          offeringDate,
          isCollected,
          memo: memo || null,
          updatedAt: updatedAtRef.current,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        showToast(data.error || '更新に失敗しました', 'error');
        return;
      }

      showToast('お布施記録を更新しました');
      router.push(`/offering/${id}`);
    } catch {
      showToast('通信エラーが発生しました', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <p className="text-gray-500">読み込み中...</p>;

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/offering/[id]/edit', { id })} />
      <h1 className="mt-2 text-2xl font-bold">お布施記録編集</h1>

      <div className="mt-4 max-w-lg rounded-lg bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit} onKeyDown={preventEnterSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">お布施種別</label>
            <select
              value={offeringTypeId}
              onChange={(e) => setOfferingTypeId(e.target.value)}
              className="w-full rounded border px-3 py-2 text-sm"
            >
              {offeringTypes.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">日付</label>
            <input
              type="date"
              value={offeringDate}
              onChange={(e) => setOfferingDate(e.target.value)}
              className="w-full rounded border px-3 py-2 text-sm"
            />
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
              <label className="mb-1 block text-sm font-medium">金額</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min="0"
                className="w-full rounded border px-3 py-2 text-sm"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">備考</label>
            <textarea
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              rows={3}
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </div>

          <div className="flex gap-3">
            <Link href={`/offering/${id}`} className="rounded border px-4 py-2 text-sm hover:bg-gray-100">
              キャンセル
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? '更新中...' : '更新'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
