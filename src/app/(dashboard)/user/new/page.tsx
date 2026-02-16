'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toHiragana, isKatakana } from 'wanakana';
import { createUserSchema, type CreateUserFormData } from '@/features/user';
import { useToast } from '@/components/Toast';

type Temple = { id: string; name: string };

// ユーザー登録画面（PRD 4.10.2）
export default function UserNewPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [temples, setTemples] = useState<Temple[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      role: 'staff',
    },
  });

  // 寺院一覧を取得（所属寺院セレクト用）
  useEffect(() => {
    fetch('/api/temple')
      .then((res) => res.json())
      .then((data) => {
        if (data.temples) setTemples(data.temples);
      })
      .catch(() => {});
  }, []);

  // カタカナ→ひらがな自動変換
  const nameKanaValue = watch('nameKana');
  useEffect(() => {
    if (nameKanaValue && isKatakana(nameKanaValue)) {
      setValue('nameKana', toHiragana(nameKanaValue));
    }
  }, [nameKanaValue, setValue]);

  const onSubmit = async (data: CreateUserFormData) => {
    setIsSubmitting(true);
    setServerError('');

    try {
      const res = await fetch('/api/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errorData = await res.json();
        setServerError(errorData.error || '登録に失敗しました');
        return;
      }

      showToast('ユーザーを登録しました');
      router.push('/user');
    } catch {
      setServerError('通信エラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Link href="/user" className="text-sm text-blue-600 hover:underline">
        ← ユーザー一覧に戻る
      </Link>
      <h1 className="mt-2 text-2xl font-bold">ユーザー登録</h1>

      <div className="mt-6 max-w-lg">
        {serverError && (
          <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">アカウント情報</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">
                メールアドレス <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                {...register('email')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-500">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                初期パスワード <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                {...register('password')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.password && (
                <p className="mt-1 text-sm text-red-500">{errors.password.message}</p>
              )}
              <p className="mt-1 text-xs text-gray-500">8文字以上で入力してください</p>
            </div>
          </fieldset>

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
              <label className="mb-1 block text-sm font-medium">
                役割 <span className="text-red-500">*</span>
              </label>
              <select
                {...register('role')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              >
                <option value="manager">管理者</option>
                <option value="staff">スタッフ</option>
                <option value="viewer">閲覧者</option>
              </select>
              {errors.role && (
                <p className="mt-1 text-sm text-red-500">{errors.role.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                所属寺院 <span className="text-red-500">*</span>
              </label>
              <select
                {...register('templeId')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              >
                <option value="">選択してください</option>
                {temples.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              {errors.templeId && (
                <p className="mt-1 text-sm text-red-500">{errors.templeId.message}</p>
              )}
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
              onClick={() => router.push('/user')}
              className="rounded border px-4 py-2 text-sm hover:bg-gray-50"
            >
              キャンセル
            </button>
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
