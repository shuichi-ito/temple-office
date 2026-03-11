'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useToast } from '@/components/Toast';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { ROLE_LABELS, ROLE_BADGE_STYLES, type Role } from '@/lib/role';
import { formatDateTime } from '@/lib/date-utils';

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
  canCreateParishioner: boolean;
  canEditParishioner: boolean;
  canDeleteParishioner: boolean;
  canViewDeceased: boolean;
  canCreateDeceased: boolean;
  canEditDeceased: boolean;
  canDeleteDeceased: boolean;
  canViewSchedule: boolean;
  canEditSchedule: boolean;
  canCancelSchedule: boolean;
  canCompleteSchedule: boolean;
  canViewOffering: boolean;
  canCreateOffering: boolean;
  canEditOffering: boolean;
  canDeleteOffering: boolean;
  canCloseFiscalYear: boolean;
  canManageTemple: boolean;
  canManageOfferingType: boolean;
  canViewUser: boolean;
  canEditUser: boolean;
};

// 権限グループ定義（PRD 4.10.3）
const permissionGroups = [
  {
    label: '門徒管理',
    items: [
      { key: 'canViewParishioner' as const, label: '閲覧' },
      { key: 'canCreateParishioner' as const, label: '登録' },
      { key: 'canEditParishioner' as const, label: '編集' },
      { key: 'canDeleteParishioner' as const, label: '削除・無効化/有効化' },
    ],
  },
  {
    label: '故人管理',
    items: [
      { key: 'canViewDeceased' as const, label: '閲覧' },
      { key: 'canCreateDeceased' as const, label: '登録' },
      { key: 'canEditDeceased' as const, label: '編集' },
      { key: 'canDeleteDeceased' as const, label: '削除・無効化/有効化' },
    ],
  },
  {
    label: 'スケジュール管理',
    items: [
      { key: 'canViewSchedule' as const, label: '閲覧' },
      { key: 'canEditSchedule' as const, label: '編集' },
      { key: 'canCancelSchedule' as const, label: 'キャンセル' },
      { key: 'canCompleteSchedule' as const, label: '完了 / 完了取消' },
    ],
  },
  {
    label: 'お布施管理',
    items: [
      { key: 'canViewOffering' as const, label: '閲覧' },
      { key: 'canCreateOffering' as const, label: '登録' },
      { key: 'canEditOffering' as const, label: '編集' },
      { key: 'canDeleteOffering' as const, label: '削除' },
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

  useEffect(() => {
    fetch(`/api/user/${id}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'ユーザーの取得に失敗しました');
        }
        return res.json();
      })
      .then(async (userData) => {
        setUser(userData.user);
        // スタッフのみ権限設定を取得
        if (userData.user.role === 'staff') {
          const permRes = await fetch(`/api/user/${id}/permission`);
          if (permRes.ok) {
            const permData = await permRes.json();
            setPermission(permData.permission);
            setEditingPermission(permData.permission);
          }
        }
        setLoading(false);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : '通信エラーが発生しました');
        setLoading(false);
      });
  }, [id]);

  const handleToggleActive = async () => {
    if (!user) return;
    const newActive = !user.isActive;
    const action = newActive ? '有効化' : '無効化';
    if (!confirm(`「${user.name}」を${action}しますか？`)) return;

    try {
      const res = await fetch(`/api/user/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: newActive, updatedAt: user.updatedAt }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || `${action}に失敗しました`);
      }
      const data = await res.json();
      setUser(data.user);
      showToast(`ユーザーを${action}しました`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラーが発生しました', 'error');
    }
  };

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
      showToast('権限を更新しました');
    } catch (e) {
      showToast(e instanceof Error ? e.message : '通信エラーが発生しました', 'error');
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
      <Breadcrumb items={buildBreadcrumbs('/user/[id]', { id })} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          ユーザー詳細: {user.name}
          {!user.isActive && (
            <span className="ml-2 align-middle rounded bg-red-100 px-2 py-0.5 text-sm font-normal text-red-700">
              無効
            </span>
          )}
        </h1>
        <div className="flex gap-2">
          <Link
            href={`/user/${id}/edit`}
            className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-100"
          >
            編集
          </Link>
          {user.isActive ? (
            <button
              onClick={handleToggleActive}
              className="rounded border border-orange-300 bg-white px-4 py-2 text-sm text-orange-600 hover:bg-orange-50"
            >
              無効化
            </button>
          ) : (
            <button
              onClick={handleToggleActive}
              className="rounded border border-green-300 bg-white px-4 py-2 text-sm text-green-600 hover:bg-green-50"
            >
              有効化
            </button>
          )}
          <button
            onClick={handleDelete}
            className="rounded border border-red-300 bg-white px-4 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            削除
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-white p-6 shadow-sm">
      {/* タブ切り替え（対象がスタッフ かつ 閲覧者が管理者の場合のみ権限設定タブを表示） */}
      {user.role === 'staff' && permission !== null && (
        <div className="border-b">
          <nav className="flex gap-4">
            <button
              onClick={() => setTab('info')}
              className={`border-b-2 px-1 pb-2 text-sm font-medium ${
                tab === 'info' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              基本情報
            </button>
            <button
              onClick={() => setTab('permission')}
              className={`border-b-2 px-1 pb-2 text-sm font-medium ${
                tab === 'permission' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              権限設定
            </button>
          </nav>
        </div>
      )}

      {/* 基本情報タブ */}
      {tab === 'info' && (
        <div className="mt-6 space-y-8">
          <section>
            <h2 className="mb-3 border-b pb-1 text-lg font-semibold">基本情報</h2>
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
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
                      ROLE_BADGE_STYLES[user.role as Role] ?? 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {ROLE_LABELS[user.role as Role] ?? user.role}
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
                    ? formatDateTime(user.lastLoginAt)
                    : '未ログイン'}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">作成日時</dt>
                <dd>{formatDateTime(user.createdAt)}</dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">更新日時</dt>
                <dd>{formatDateTime(user.updatedAt)}</dd>
              </div>
              <div>
                <dt className="font-medium text-gray-500">備考</dt>
                <dd className="whitespace-pre-wrap">{user.memo?.trim() || 'なし'}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {/* 権限設定タブ（PRD 4.10.3） */}
      {tab === 'permission' && editingPermission && (
        <div className="mt-6">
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
              className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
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
      </div>

    </>
  );
}
