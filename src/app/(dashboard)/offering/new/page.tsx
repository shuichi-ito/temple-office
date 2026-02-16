'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/Toast';

type OfferingType = { id: string; name: string };
type ParishionerOption = { id: string; familyName: string; givenName: string | null };

// 手動お布施登録画面（PRD 4.6.3）
export default function OfferingNewPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [offeringTypes, setOfferingTypes] = useState<OfferingType[]>([]);
  const [parishioners, setParishioners] = useState<ParishionerOption[]>([]);
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // フォーム
  const [parishionerId, setParishionerId] = useState('');
  const [offeringTypeId, setOfferingTypeId] = useState('');
  const [amount, setAmount] = useState('');
  const [offeringDate, setOfferingDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isCollected, setIsCollected] = useState(true);
  const [memo, setMemo] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/offering-type').then((r) => r.json()),
      fetch('/api/parishioner').then((r) => r.json()),
    ])
      .then(([typesData, parishData]) => {
        setOfferingTypes(typesData.offeringTypes ?? []);
        setParishioners(parishData.parishioners ?? []);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setServerError('');

    try {
      const res = await fetch('/api/offering', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parishionerId,
          offeringTypeId,
          amount: isCollected && amount ? Number(amount) : null,
          offeringDate,
          isCollected,
          memo: memo || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setServerError(data.error || data.errors?.[0]?.message || '登録に失敗しました');
        return;
      }

      showToast('お布施記録を登録しました');
      router.push('/offering');
    } catch {
      setServerError('通信エラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Link href="/offering" className="text-sm text-blue-600 hover:underline">
        ← お布施記録一覧に戻る
      </Link>
      <h1 className="mt-2 text-2xl font-bold">お布施記録 手動登録</h1>

      <div className="mt-6 max-w-lg">
        {serverError && (
          <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">
              門徒 <span className="text-red-500">*</span>
            </label>
            <select
              value={parishionerId}
              onChange={(e) => setParishionerId(e.target.value)}
              required
              className="w-full rounded border px-3 py-2 text-sm"
            >
              <option value="">選択してください</option>
              {parishioners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.familyName}{p.givenName ? ` ${p.givenName}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              お布施種別 <span className="text-red-500">*</span>
            </label>
            <select
              value={offeringTypeId}
              onChange={(e) => setOfferingTypeId(e.target.value)}
              required
              className="w-full rounded border px-3 py-2 text-sm"
            >
              <option value="">選択してください</option>
              {offeringTypes.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              日付 <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={offeringDate}
              onChange={(e) => setOfferingDate(e.target.value)}
              required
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
              <label className="mb-1 block text-sm font-medium">
                金額 <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min="0"
                required={isCollected}
                className="w-full rounded border px-3 py-2 text-sm"
                placeholder="金額を入力"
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
            <Link href="/offering" className="rounded border px-4 py-2 text-sm hover:bg-gray-50">
              キャンセル
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? '登録中...' : '登録'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
