'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ROLE_LABELS, ROLE_BADGE_STYLES, type Role } from '@/lib/role';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { formatDate } from '@/lib/date-utils';

type User = {
  id: string;
  email: string;
  name: string;
  nameKana: string;
  role: string;
  templeName: string;
  isActive: boolean;
  lastLoginAt: string | null;
};

// ユーザー一覧の実装（useSearchParams を使うため Suspense で囲む必要がある）
function UserListContent() {
  const searchParams = useSearchParams();

  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState(() => searchParams.get('search') ?? '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchUsers = async (searchQuery?: string) => {
    setLoading(true);
    setError('');
    try {
      const url = searchQuery
        ? `/api/user?search=${encodeURIComponent(searchQuery)}`
        : '/api/user';
      const res = await fetch(url);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || '取得に失敗しました');
      }
      const data = await res.json();
      setUsers(data.users);
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  // 初期表示: URLにsearchパラメータがあればその値で検索
  const initialSearch = searchParams.get('search');
  useEffect(() => {
    fetchUsers(initialSearch || undefined);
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
    fetchUsers(trimmed);
  };

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/user')} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">ユーザー一覧</h1>
        {!error && (
          <Link
            href="/user/new"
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
                placeholder="ユーザー名で検索"
                className="w-full rounded border px-3 py-2 pr-8 text-sm focus:border-blue-500 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => { setSearch(''); fetchUsers(); }}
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
        ) : error ? null : users.length === 0 ? (
          <div className="p-4">
            <p className="text-gray-500">
              {search ? '該当するユーザーが見つかりません' : 'ユーザーが登録されていません'}
            </p>
          </div>
        ) : (
          <div>
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-100">
                <tr>
                  <th className="px-4 py-3 font-medium">名前</th>
                  <th className="px-4 py-3 font-medium">役割</th>
                  <th className="px-4 py-3 font-medium">所属寺院</th>
                  <th className="px-4 py-3 font-medium">状態</th>
                  <th className="px-4 py-3 font-medium">最終ログイン</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b hover:bg-blue-50">
                    <td className="px-4 py-3">
                      <Link href={`/user/${u.id}`} className="inline text-blue-600 hover:underline">
                        <span className="block">{u.name}</span>
                        <span className="block text-xs text-gray-400">{u.nameKana}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded px-2 py-0.5 text-xs ${
                          ROLE_BADGE_STYLES[u.role as Role] ?? 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {ROLE_LABELS[u.role as Role] ?? u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{u.templeName}</td>
                    <td className="px-4 py-3">
                      {u.isActive ? (
                        <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">有効</span>
                      ) : (
                        <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-700">無効</span>
                      )}
                    </td>
                    <td className="break-all px-4 py-3 text-gray-600">
                      {u.lastLoginAt
                        ? formatDate(u.lastLoginAt)
                        : '未ログイン'}
                    </td>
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

// ユーザー一覧画面（PRD 4.10.1, 5.2.11）
// useSearchParams を使うため Suspense でラップ（CLAUDE.md: Vercelビルド時の注意）
export default function UserListPage() {
  return (
    <Suspense fallback={<p className="mt-6 text-gray-500">読み込み中...</p>}>
      <UserListContent />
    </Suspense>
  );
}
