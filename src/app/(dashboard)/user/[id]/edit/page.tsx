'use client';

import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useParams } from 'next/navigation';
import { toHiragana, isKatakana } from 'wanakana';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { updateUserSchema, type UpdateUserFormData } from '@/features/user';
import { useToast } from '@/components/Toast';
import { ROLE_LABELS } from '@/lib/role';

// ユーザー編集画面（PRD 4.10.4）
export default function UserEditPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const { showToast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentRole, setCurrentRole] = useState('');
  // 楽観的ロック用
  const updatedAtRef = useRef<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<UpdateUserFormData>({
    resolver: zodResolver(updateUserSchema),
  });

  // 既存データを取得してフォームにセット
  useEffect(() => {
    fetch(`/api/user/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error('ユーザーの取得に失敗しました');
        return res.json();
      })
      .then((data) => {
        const u = data.user;
        setCurrentRole(u.role);
        updatedAtRef.current = u.updatedAt;
        reset({
          name: u.name,
          nameKana: u.nameKana,
          role: u.role,
          isActive: u.isActive,
          memo: u.memo || '',
        });
        setLoading(false);
      })
      .catch((e) => {
        showToast(e instanceof Error ? e.message : '通信エラーが発生しました', 'error');
        setLoading(false);
      });
  }, [id, reset]);

  // カタカナ→ひらがな自動変換
  const nameKanaValue = watch('nameKana');
  useEffect(() => {
    if (nameKanaValue && isKatakana(nameKanaValue)) {
      setValue('nameKana', toHiragana(nameKanaValue));
    }
  }, [nameKanaValue, setValue]);

  const onSubmit = async (data: UpdateUserFormData) => {
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/user/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, updatedAt: updatedAtRef.current }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        showToast(errorData.error || '更新に失敗しました', 'error');
        return;
      }

      showToast('ユーザー情報を更新しました');
      router.push(`/user/${id}`);
    } catch {
      showToast('通信エラーが発生しました', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return <p className="text-gray-500">読み込み中...</p>;
  }

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/user/[id]/edit', { id })} />
      <h1 className="mt-2 text-2xl font-bold">ユーザー編集</h1>

      <div className="mt-4 max-w-lg rounded-lg bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">基本情報</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">
                名前 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('name')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-sm text-red-500">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                ふりがな <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('nameKana')}
                placeholder="ひらがなで入力"
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.nameKana && (
                <p className="mt-1 text-sm text-red-500">{errors.nameKana.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">役割</label>
              <select
                {...register('role')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              >
                {Object.entries(ROLE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="flex items-center gap-2">
                <input type="checkbox" {...register('isActive')} />
                <span className="text-sm">アカウント有効</span>
              </label>
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">その他</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">備考</label>
              <textarea
                {...register('memo')}
                rows={3}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </fieldset>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => router.push(`/user/${id}`)}
              className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
            >
              キャンセル
            </button>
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
