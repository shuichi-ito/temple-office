'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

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

const roleLabels: Record<string, string> = {
  owner: 'オーナー',
  manager: '管理者',
  staff: 'スタッフ',
  viewer: '閲覧者',
};

// ユーザー一覧画面（PRD 4.10.1, 5.2.11）
export default function UserListPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/user')
      .then((res) => {
        if (!res.ok) throw new Error('ユーザー一覧の取得に失敗しました');
        return res.json();
      })
      .then((data) => {
        setUsers(data.users);
        setLoading(false);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : '通信エラーが発生しました');
        setLoading(false);
      });
  }, []);

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">ユーザー管理</h1>
        <Link
          href="/user/new"
          className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
        >
          新規登録
        </Link>
      </div>

      {error && (
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-gray-500">読み込み中...</p>
      ) : users.length === 0 ? (
        <p className="mt-6 text-gray-500">ユーザーが登録されていません</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 font-medium">名前</th>
                <th className="px-4 py-2 font-medium">メールアドレス</th>
                <th className="px-4 py-2 font-medium">役割</th>
                <th className="px-4 py-2 font-medium">所属寺院</th>
                <th className="px-4 py-2 font-medium">状態</th>
                <th className="px-4 py-2 font-medium">最終ログイン</th>
                <th className="px-4 py-2 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div>{u.name}</div>
                    <div className="text-xs text-gray-400">{u.nameKana}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{u.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-2 py-0.5 text-xs ${
                        u.role === 'owner'
                          ? 'bg-purple-100 text-purple-700'
                          : u.role === 'manager'
                            ? 'bg-blue-100 text-blue-700'
                            : u.role === 'staff'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {roleLabels[u.role] || u.role}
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
                  <td className="px-4 py-3 text-gray-600">
                    {u.lastLoginAt
                      ? new Date(u.lastLoginAt).toLocaleDateString('ja-JP')
                      : '未ログイン'}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/user/${u.id}`}
                      className="rounded border px-3 py-1 text-xs hover:bg-gray-100"
                    >
                      詳細
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-8">
        <Link href="/settings" className="text-sm text-blue-600 hover:underline">
          設定に戻る
        </Link>
      </div>
    </>
  );
}
