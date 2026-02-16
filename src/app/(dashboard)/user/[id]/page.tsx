'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/Toast';

type UserDetail = {
  id: string;
  email: string;
  name: string;
  nameKana: string;
  role: string;
  templeId: string;
  templeName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  memo: string | null;
  createdAt: string;
  updatedAt: string;
};

type Permission = {
  canViewParishioner: boolean;
  canEditParishioner: boolean;
  canViewDeceased: boolean;
  canEditDeceased: boolean;
  canViewSchedule: boolean;
  canEditSchedule: boolean;
  canCompleteSchedule: boolean;
  canViewOffering: boolean;
  canEditOffering: boolean;
  canExportOffering: boolean;
  canCloseFiscalYear: boolean;
  canUnlockFiscalYear: boolean;
  canManageTemple: boolean;
  canManageOfferingType: boolean;
  canViewUser: boolean;
  canEditUser: boolean;
  canDeleteUser: boolean;
};

const roleLabels: Record<string, string> = {
  owner: 'オーナー',
  manager: '管理者',
  staff: 'スタッフ',
  viewer: '閲覧者',
};

// 権限グループ定義（PRD 4.10.3）
const permissionGroups = [
  {
    label: '門徒管理',
    items: [
      { key: 'canViewParishioner' as const, label: '閲覧' },
      { key: 'canEditParishioner' as const, label: '登録・編集・削除' },
    ],
  },
  {
    label: '故人管理',
    items: [
      { key: 'canViewDeceased' as const, label: '閲覧' },
      { key: 'canEditDeceased' as const, label: '登録・編集・削除' },
    ],
  },
  {
    label: 'スケジュール管理',
    items: [
      { key: 'canViewSchedule' as const, label: '閲覧' },
      { key: 'canEditSchedule' as const, label: '登録・編集・削除' },
      { key: 'canCompleteSchedule' as const, label: '完了（徴収記録作成）' },
    ],
  },
  {
    label: '徴収管理',
    items: [
      { key: 'canViewOffering' as const, label: '閲覧' },
      { key: 'canEditOffering' as const, label: '登録・編集・削除' },
      { key: 'canExportOffering' as const, label: 'エクスポート' },
    ],
  },
  {
    label: '年度締め',
    items: [
      { key: 'canCloseFiscalYear' as const, label: '年度締め実行' },
      { key: 'canUnlockFiscalYear' as const, label: '年度締め解除' },
    ],
  },
  {
    label: 'マスタ管理',
    items: [
      { key: 'canManageTemple' as const, label: '寺院マスタ' },
      { key: 'canManageOfferingType' as const, label: '徴収種別マスタ' },
    ],
  },
  {
    label: 'ユーザー管理',
    items: [
      { key: 'canViewUser' as const, label: 'ユーザー一覧閲覧' },
      { key: 'canEditUser' as const, label: 'ユーザー登録・編集' },
      { key: 'canDeleteUser' as const, label: 'ユーザー削除' },
    ],
  },
];

// ユーザー詳細画面（PRD 4.10.3, 5.2.11）
export default function UserDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { showToast } = useToast();

  const [user, setUser] = useState<UserDetail | null>(null);
  const [permission, setPermission] = useState<Permission | null>(null);
  const [editingPermission, setEditingPermission] = useState<Permission | null>(null);
  const [tab, setTab] = useState<'info' | 'permission'>('info');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    Promise.all([
      fetch(`/api/user/${id}`).then((res) => {
        if (!res.ok) throw new Error('ユーザーの取得に失敗しました');
        return res.json();
      }),
      fetch(`/api/user/${id}/permission`).then((res) => {
        if (!res.ok) return { permission: null };
        return res.json();
      }),
    ])
      .then(([userData, permData]) => {
        setUser(userData.user);
        setPermission(permData.permission);
        setEditingPermission(permData.permission);
        setLoading(false);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : '通信エラーが発生しました');
        setLoading(false);
      });
  }, [id]);

  const handleDelete = async () => {
    if (!user) return;
    if (!confirm(`「${user.name}」を削除しますか？`)) return;

    try {
      const res = await fetch(`/api/user/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '削除に失敗しました');
      }
      showToast('ユーザーを削除しました');
      router.push('/user');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラーが発生しました', 'error');
    }
  };

  const handlePermissionChange = (key: keyof Permission, value: boolean) => {
    if (!editingPermission) return;
    setEditingPermission({ ...editingPermission, [key]: value });
  };

  const handleSavePermission = async () => {
    if (!editingPermission) return;
    setSaving(true);
    setSaveMessage('');

    try {
      const res = await fetch(`/api/user/${id}/permission`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingPermission),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '権限の更新に失敗しました');
      }

      setPermission(editingPermission);
      setSaveMessage('権限を更新しました');
    } catch (e) {
      setSaveMessage(e instanceof Error ? e.message : '通信エラーが発生しました');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-gray-500">読み込み中...</p>;
  }

  if (error || !user) {
    return (
      <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
        {error || 'ユーザーが見つかりません'}
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">ユーザー詳細: {user.name}</h1>
        <div className="flex gap-2">
          <Link
            href={`/user/${id}/edit`}
            className="rounded border px-4 py-2 text-sm hover:bg-gray-50"
          >
            編集
          </Link>
          <button
            onClick={handleDelete}
            className="rounded border border-red-200 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            削除
          </button>
        </div>
      </div>

      {/* タブ切り替え */}
      <div className="mt-6 border-b">
        <nav className="flex gap-4">
          <button
            onClick={() => setTab('info')}
            className={`border-b-2 px-1 pb-2 text-sm font-medium ${
              tab === 'info' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            基本情報
          </button>
          {/* オーナー以外のユーザーにのみ権限タブを表示（PRD 4.10.3） */}
          {user.role !== 'owner' && (
            <button
              onClick={() => setTab('permission')}
              className={`border-b-2 px-1 pb-2 text-sm font-medium ${
                tab === 'permission' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              権限設定
            </button>
          )}
        </nav>
      </div>

      {/* 基本情報タブ */}
      {tab === 'info' && (
        <div className="mt-6 space-y-8">
          <section>
            <h2 className="mb-3 border-b pb-1 text-lg font-semibold">基本情報</h2>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium text-gray-500">名前</dt>
                <dd>{user.name}（{user.nameKana}）</dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">メールアドレス</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">役割</dt>
                <dd>
                  <span
                    className={`rounded px-2 py-0.5 text-xs ${
                      user.role === 'owner'
                        ? 'bg-purple-100 text-purple-700'
                        : user.role === 'manager'
                          ? 'bg-blue-100 text-blue-700'
                          : user.role === 'staff'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {roleLabels[user.role] || user.role}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">所属寺院</dt>
                <dd>{user.templeName}</dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">アカウント状態</dt>
                <dd>
                  {user.isActive ? (
                    <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">有効</span>
                  ) : (
                    <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-700">無効</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">最終ログイン</dt>
                <dd>
                  {user.lastLoginAt
                    ? new Date(user.lastLoginAt).toLocaleString('ja-JP')
                    : '未ログイン'}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">作成日時</dt>
                <dd>{new Date(user.createdAt).toLocaleString('ja-JP')}</dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">更新日時</dt>
                <dd>{new Date(user.updatedAt).toLocaleString('ja-JP')}</dd>
              </div>
            </dl>
          </section>

          {user.memo && (
            <section>
              <h2 className="mb-3 border-b pb-1 text-lg font-semibold">備考</h2>
              <p className="whitespace-pre-wrap text-sm">{user.memo}</p>
            </section>
          )}
        </div>
      )}

      {/* 権限設定タブ（PRD 4.10.3） */}
      {tab === 'permission' && user.role !== 'owner' && editingPermission && (
        <div className="mt-6">
          {saveMessage && (
            <div
              className={`mb-4 rounded border p-3 text-sm ${
                saveMessage.includes('更新しました')
                  ? 'border-green-300 bg-green-50 text-green-700'
                  : 'border-red-300 bg-red-50 text-red-700'
              }`}
            >
              {saveMessage}
            </div>
          )}

          <div className="space-y-6">
            {permissionGroups.map((group) => (
              <div key={group.label} className="rounded border p-4">
                <h3 className="mb-3 font-semibold">{group.label}</h3>
                <div className="space-y-2">
                  {group.items.map((item) => (
                    <label key={item.key} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={editingPermission[item.key]}
                        onChange={(e) => handlePermissionChange(item.key, e.target.checked)}
                      />
                      <span className="text-sm">{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex gap-3">
            <button
              onClick={() => setEditingPermission(permission)}
              className="rounded border px-4 py-2 text-sm hover:bg-gray-50"
            >
              リセット
            </button>
            <button
              onClick={handleSavePermission}
              disabled={saving}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? '保存中...' : '権限を保存'}
            </button>
          </div>
        </div>
      )}

      <div className="mt-8">
        <Link href="/user" className="text-sm text-blue-600 hover:underline">
          ユーザー一覧に戻る
        </Link>
      </div>
    </>
  );
}
