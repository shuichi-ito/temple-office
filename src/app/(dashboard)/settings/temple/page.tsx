'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';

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

// 寺院一覧の実装（useSearchParams を使うため Suspense で囲む必要がある）
function TempleListContent() {
  const searchParams = useSearchParams();

  const [temples, setTemples] = useState<Temple[]>([]);
  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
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

  // 初期表示: URLにsearchパラメータがあればその値で検索
  const initialSearch = searchParams.get('search');
  useEffect(() => {
    fetchTemples(initialSearch || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // フィルタ状態をURLに同期（ブラウザバック時の復元用）
  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    const qs = params.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (qs ? '?' + qs : ''));
  }, [search]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = search.trim();
    setSearch(trimmed);
    fetchTemples(trimmed);
  };

  const typeLabel = (type: string) => (type === 'temple' ? '寺院' : '個人事業');

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/settings/temple')} />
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

      <div className="mt-4 overflow-hidden rounded-lg bg-white shadow-sm">
        <div className="border-b p-4">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative w-full md:w-64">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="寺院名で検索"
                className="w-full rounded border px-3 py-2 pr-8 text-sm focus:border-blue-500 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => { setSearch(''); fetchTemples(); }}
                  className="absolute right-1 top-1/2 -translate-y-1/2 px-2 py-1 text-gray-400 hover:text-gray-600"
                  aria-label="検索クリア"
                >
                  ✕
                </button>
              )}
            </div>
            <button
              type="submit"
              className="whitespace-nowrap rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
            >
              検索
            </button>
          </form>
        </div>

        {error && (
          <div className="p-4">
            <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-4">
            <p className="text-gray-500">読み込み中...</p>
          </div>
        ) : error ? null : temples.length === 0 ? (
          <div className="p-4">
            <p className="text-gray-500">
              {search ? '該当する寺院が見つかりません' : '寺院が登録されていません'}
            </p>
          </div>
        ) : (
          <div>
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-100">
                <tr>
                  <th className="px-4 py-3 font-medium">寺院名</th>
                  <th className="px-4 py-3 font-medium">種別</th>
                  <th className="px-4 py-3 font-medium">住所</th>
                  <th className="px-4 py-3 font-medium">電話番号</th>
                  <th className="px-4 py-3 font-medium">年度</th>
                </tr>
              </thead>
              <tbody>
                {temples.map((temple) => (
                  <tr key={temple.id} className="border-b hover:bg-blue-50">
                    <td className="px-4 py-3">
                      <Link href={`/settings/temple/${temple.id}`} className="inline text-blue-600 hover:underline">
                        <span className="block">{temple.name}</span>
                        <span className="block text-xs text-gray-400">{temple.nameKana}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">{typeLabel(temple.type)}</td>
                    <td className="px-4 py-3">
                      {temple.address ? (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(temple.address)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          {temple.address}
                        </a>
                      ) : (
                        <span className="text-gray-400">--</span>
                      )}
                    </td>
                    <td className="break-all px-4 py-3 text-gray-600">{temple.phoneNumber || '—'}</td>
                    <td className="px-4 py-3">{temple.fiscalYearStartMonth}月</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

// 寺院一覧画面（PRD 4.2.1）
// useSearchParams を使うため Suspense でラップ（CLAUDE.md: Vercelビルド時の注意）
export default function TempleListPage() {
  return (
    <Suspense fallback={<p className="mt-6 text-gray-500">読み込み中...</p>}>
      <TempleListContent />
    </Suspense>
  );
}
