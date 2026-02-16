'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useParams } from 'next/navigation';
import { toHiragana, isKatakana } from 'wanakana';
import { updateUserSchema, type UpdateUserFormData } from '@/features/user';
import { useToast } from '@/components/Toast';

const roleLabels: Record<string, string> = {
  owner: 'オーナー',
  manager: '管理者',
  staff: 'スタッフ',
  viewer: '閲覧者',
};

// ユーザー編集画面（PRD 4.10.4）
export default function UserEditPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [serverError, setServerError] = useState('');
  const { showToast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentRole, setCurrentRole] = useState('');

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
        setServerError(e instanceof Error ? e.message : '通信エラーが発生しました');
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
    setServerError('');

    try {
      const res = await fetch(`/api/user/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errorData = await res.json();
        setServerError(errorData.error || '更新に失敗しました');
        return;
      }

      showToast('ユーザー情報を更新しました');
      router.push(`/user/${id}`);
    } catch {
      setServerError('通信エラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return <p className="text-gray-500">読み込み中...</p>;
  }

  return (
    <>
      <h1 className="text-2xl font-bold">ユーザー編集</h1>

      <div className="mt-6 max-w-lg">
        {serverError && (
          <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            {serverError}
          </div>
        )}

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
                {Object.entries(roleLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              {currentRole === 'owner' && (
                <p className="mt-1 text-xs text-gray-500">
                  オーナーの役割変更は制限されます
                </p>
              )}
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
              className="rounded border px-4 py-2 text-sm hover:bg-gray-50"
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
