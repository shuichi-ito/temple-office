'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { toHiragana, isKatakana } from 'wanakana';
import { createTempleSchema, type CreateTempleFormData } from '@/features/temple';
import { useToast } from '@/components/Toast';

// 寺院編集画面（PRD 4.2.3）
// 編集は全フィールドを送るため createTempleSchema を使用
export default function TempleEditPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { showToast } = useToast();

  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<CreateTempleFormData>({
    resolver: zodResolver(createTempleSchema),
  });

  // 既存データを取得してフォームにセット
  useEffect(() => {
    fetch(`/api/temple/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error('寺院の取得に失敗しました');
        return res.json();
      })
      .then((data) => {
        reset({
          name: data.temple.name,
          nameKana: data.temple.nameKana,
          type: data.temple.type,
          fiscalYearStartMonth: data.temple.fiscalYearStartMonth,
          postalCode: data.temple.postalCode || '',
          address: data.temple.address || '',
          phoneNumber: data.temple.phoneNumber || '',
          memo: data.temple.memo || '',
        });
        setLoading(false);
      })
      .catch((e) => {
        setServerError(e.message);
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

  const onSubmit = async (data: CreateTempleFormData) => {
    setIsSubmitting(true);
    setServerError('');

    try {
      const res = await fetch(`/api/temple/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errorData = await res.json();
        setServerError(errorData.error || '更新に失敗しました');
        return;
      }

      showToast('寺院情報を更新しました');
      router.push('/settings/temple');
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
      <Link href="/settings/temple" className="text-sm text-blue-600 hover:underline">
        ← 寺院一覧に戻る
      </Link>
      <h1 className="mt-2 text-2xl font-bold">寺院編集</h1>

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
                寺院名 <span className="text-red-500">*</span>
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
                寺院名ふりがな <span className="text-red-500">*</span>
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
                種別 <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-4">
                <label className="flex items-center gap-1">
                  <input type="radio" value="temple" {...register('type')} />
                  寺院
                </label>
                <label className="flex items-center gap-1">
                  <input type="radio" value="personal" {...register('type')} />
                  個人事業
                </label>
              </div>
              {errors.type && (
                <p className="mt-1 text-sm text-red-500">{errors.type.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                会計年度開始月 <span className="text-red-500">*</span>
              </label>
              <select
                {...register('fiscalYearStartMonth', { valueAsNumber: true })}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {m}月
                  </option>
                ))}
              </select>
              {errors.fiscalYearStartMonth && (
                <p className="mt-1 text-sm text-red-500">{errors.fiscalYearStartMonth.message}</p>
              )}
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">連絡先</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">郵便番号</label>
              <input
                type="text"
                {...register('postalCode')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">住所</label>
              <input
                type="text"
                {...register('address')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">電話番号</label>
              <input
                type="text"
                {...register('phoneNumber')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </fieldset>

          <div>
            <label className="mb-1 block text-sm font-medium">備考</label>
            <textarea
              {...register('memo')}
              rows={3}
              className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => router.push('/settings/temple')}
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
