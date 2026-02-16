'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/Toast';

type Temple = {
  id: string;
  name: string;
  nameKana: string;
  type: string;
  postalCode: string | null;
  address: string | null;
  phoneNumber: string | null;
  fiscalYearStartMonth: number;
};

// 寺院一覧画面（PRD 4.2.1）
export default function TempleListPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [temples, setTemples] = useState<Temple[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTemples = async (searchQuery?: string) => {
    setLoading(true);
    setError('');
    try {
      const url = searchQuery
        ? `/api/temple?search=${encodeURIComponent(searchQuery)}`
        : '/api/temple';
      const res = await fetch(url);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '取得に失敗しました');
      }
      const data = await res.json();
      setTemples(data.temples);
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemples();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = search.trim();
    setSearch(trimmed);
    fetchTemples(trimmed);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`「${name}」を削除しますか？`)) return;

    try {
      const res = await fetch(`/api/temple/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '削除に失敗しました');
      }
      showToast('寺院を削除しました');
      fetchTemples(search);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラーが発生しました', 'error');
    }
  };

  const typeLabel = (type: string) => (type === 'temple' ? '寺院' : '個人事業');

  return (
    <>
      <Link href="/settings" className="text-sm text-blue-600 hover:underline">
        ← 設定に戻る
      </Link>
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">寺院一覧</h1>
        {!error && (
          <Link
            href="/settings/temple/new"
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
          >
            新規登録
          </Link>
        )}
      </div>

      <form onSubmit={handleSearch} className="mt-4 flex gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="寺院名で検索"
          className="w-full rounded border px-3 py-2 text-sm focus:border-blue-500 focus:outline-none md:w-64"
        />
        <button
          type="submit"
          className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-50"
        >
          検索
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-gray-500">読み込み中...</p>
      ) : error ? null : temples.length === 0 ? (
        <p className="mt-6 text-gray-500">
          {search ? '該当する寺院が見つかりません' : '寺院が登録されていません'}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-gray-50">
              <tr>
                <th className="px-4 py-3 font-medium">寺院名</th>
                <th className="px-4 py-3 font-medium">種別</th>
                <th className="px-4 py-3 font-medium">住所</th>
                <th className="px-4 py-3 font-medium">電話番号</th>
                <th className="px-4 py-3 font-medium">会計年度</th>
                <th className="px-4 py-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {temples.map((temple) => (
                <tr key={temple.id} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div>{temple.name}</div>
                    <div className="text-xs text-gray-400">{temple.nameKana}</div>
                  </td>
                  <td className="px-4 py-3">{typeLabel(temple.type)}</td>
                  <td className="px-4 py-3 text-gray-600">{temple.address || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{temple.phoneNumber || '—'}</td>
                  <td className="px-4 py-3">{temple.fiscalYearStartMonth}月開始</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        onClick={() => router.push(`/settings/temple/${temple.id}/edit`)}
                        className="rounded border px-3 py-1 text-xs hover:bg-gray-100"
                      >
                        編集
                      </button>
                      <button
                        onClick={() => handleDelete(temple.id, temple.name)}
                        className="rounded border border-red-200 px-3 py-1 text-xs text-red-600 hover:bg-red-50"
                      >
                        削除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
