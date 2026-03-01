'use client';

import { useState, useEffect } from 'react';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';

type OfferingType = {
  id: string;
  name: string;
  displayOrder: number;
  isActive: boolean;
  memo: string | null;
  updatedAt: string;
};

type EditingType = {
  id?: string; // undefined = 新規
  name: string;
  displayOrder: number;
  memo: string;
  updatedAt?: string;
};

// お布施種別管理画面（PRD 4.6.1）
export default function OfferingTypeManagePage() {
  const [types, setTypes] = useState<OfferingType[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // 編集モード
  const [editing, setEditing] = useState<EditingType | null>(null);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState('');

  const fetchTypes = async () => {
    setLoading(true);
    setFetchError('');
    try {
      const res = await fetch('/api/offering-type');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'お布施種別の取得に失敗しました');
      }
      const data = await res.json();
      setTypes(data.offeringTypes);
    } catch (e) {
      setFetchError(e instanceof Error ? e.message : '通信エラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTypes();
  }, []);

  // 新規追加モード
  const handleNew = () => {
    const maxOrder = types.length > 0
      ? Math.max(...types.map((t) => t.displayOrder))
      : 0;
    setEditing({
      name: '',
      displayOrder: maxOrder + 10,
      memo: '',
    });
    setNameError('');
    setSuccessMessage('');
  };

  // 編集モード
  const handleEdit = (type: OfferingType) => {
    setEditing({
      id: type.id,
      name: type.name,
      displayOrder: type.displayOrder,
      memo: type.memo || '',
      updatedAt: type.updatedAt,
    });
    setNameError('');
    setSuccessMessage('');
  };

  // 保存
  const handleSave = async () => {
    if (!editing) return;
    if (!editing.name.trim()) {
      setNameError('種別名を入力してください');
      return;
    }
    setSaving(true);
    setError('');
    setNameError('');
    setSuccessMessage('');

    try {
      const isNew = !editing.id;
      const url = isNew ? '/api/offering-type' : `/api/offering-type/${editing.id}`;
      const method = isNew ? 'POST' : 'PATCH';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editing.name,
          displayOrder: editing.displayOrder,
          memo: editing.memo || undefined,
          ...(editing.updatedAt && { updatedAt: editing.updatedAt }),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '保存に失敗しました');
      }

      setSuccessMessage(isNew ? 'お布施種別を登録しました' : 'お布施種別を更新しました');
      setEditing(null);
      await fetchTypes();
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラーが発生しました');
    } finally {
      setSaving(false);
    }
  };

  // 無効化（PATCH で isActive = false）
  const handleDeactivate = async (type: OfferingType) => {
    if (!confirm(`「${type.name}」を無効化しますか？`)) return;

    try {
      const res = await fetch(`/api/offering-type/${type.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: false, updatedAt: type.updatedAt }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '無効化に失敗しました');
      }
      setSuccessMessage(`「${type.name}」を無効化しました`);
      await fetchTypes();
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラーが発生しました');
    }
  };

  // 有効化（PATCH で isActive = true）
  const handleActivate = async (type: OfferingType) => {
    try {
      const res = await fetch(`/api/offering-type/${type.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: true, updatedAt: type.updatedAt }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '有効化に失敗しました');
      }
      setSuccessMessage(`「${type.name}」を有効化しました`);
      await fetchTypes();
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラーが発生しました');
    }
  };

  // 削除（DELETE で論理削除。お布施記録がある場合は不可）
  const handleDelete = async () => {
    if (!editing?.id) return;
    const typeName = editing.name;
    if (!confirm(`「${typeName}」を削除しますか？\n※過去のお布施記録がある場合は削除できません。`)) return;

    try {
      const res = await fetch(`/api/offering-type/${editing.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || '削除に失敗しました');
      }
      setSuccessMessage(`「${typeName}」を削除しました`);
      setEditing(null);
      await fetchTypes();
    } catch (e) {
      setError(e instanceof Error ? e.message : '通信エラーが発生しました');
    }
  };

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/settings/offering-type')} />
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold">お布施種別管理</h1>
        {!editing && !fetchError && (
          <button
            onClick={handleNew}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
          >
            新規追加
          </button>
        )}
      </div>

      {(fetchError || error) && (
        <div className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {fetchError || error}
        </div>
      )}

      {successMessage && (
        <div className="mt-4 rounded border border-green-300 bg-green-50 p-3 text-sm text-green-700">
          {successMessage}
        </div>
      )}

      {/* 編集フォーム */}
      {editing && (
        <div className="mt-4 max-w-lg rounded border bg-white p-4 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">
            {editing.id ? 'お布施種別を編集' : 'お布施種別を追加'}
          </h2>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium">
                種別名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={editing.name}
                onChange={(e) => {
                  setEditing({ ...editing, name: e.target.value });
                  if (nameError) setNameError('');
                }}
                className={`w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none ${nameError ? 'border-red-500' : ''}`}
              />
              {nameError && <p className="mt-1 text-sm text-red-600">{nameError}</p>}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">表示順</label>
              <input
                type="number"
                value={editing.displayOrder}
                onChange={(e) => setEditing({ ...editing, displayOrder: parseInt(e.target.value) || 0 })}
                className="w-32 rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">備考</label>
              <textarea
                value={editing.memo}
                onChange={(e) => setEditing({ ...editing, memo: e.target.value })}
                rows={2}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setEditing(null)}
                className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
              >
                キャンセル
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? '保存中...' : '保存'}
              </button>
              {editing.id && (
                <button
                  onClick={handleDelete}
                  className="ml-auto rounded border border-red-300 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  削除
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 種別一覧テーブル */}
      {loading ? (
        <div className="mt-4 rounded-lg bg-white p-4 shadow-sm">
          <p className="text-gray-500">読み込み中...</p>
        </div>
      ) : fetchError ? null : types.length === 0 ? (
        <div className="mt-4 rounded-lg bg-white p-4 shadow-sm">
          <p className="text-gray-500">お布施種別が登録されていません</p>
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-lg bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-100">
                <tr>
                  <th className="px-4 py-2 font-medium">表示順</th>
                  <th className="px-4 py-2 font-medium">種別名</th>
                  <th className="px-4 py-2 font-medium">状態</th>
                  <th className="px-4 py-2 font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {types.map((t) => (
                  <tr
                    key={t.id}
                    className={`border-b ${!t.isActive ? 'bg-gray-100 text-gray-400' : 'hover:bg-blue-50'}`}
                  >
                    <td className="px-4 py-3">{t.displayOrder}</td>
                    <td className="px-4 py-3 font-medium">{t.name}</td>
                    <td className="px-4 py-3">
                      {t.isActive ? (
                        <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">有効</span>
                      ) : (
                        <span className="rounded bg-gray-200 px-2 py-0.5 text-xs text-gray-600">無効</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(t)}
                          className="rounded border px-3 py-1 text-xs hover:bg-gray-100"
                        >
                          編集
                        </button>
                        {t.isActive ? (
                          <button
                            onClick={() => handleDeactivate(t)}
                            className="rounded border border-red-300 px-3 py-1 text-xs text-red-600 hover:bg-red-50"
                          >
                            無効化
                          </button>
                        ) : (
                          <button
                            onClick={() => handleActivate(t)}
                            className="rounded border border-green-200 px-3 py-1 text-xs text-green-600 hover:bg-green-50"
                          >
                            有効化
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </>
  );
}
