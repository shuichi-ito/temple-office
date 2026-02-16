'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { toHiragana, isKatakana } from 'wanakana';
import { setupSchema, type SetupFormData } from '@/features/auth';

export default function SetupPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checking, setChecking] = useState(true);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<SetupFormData>({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      templeType: 'temple',
      fiscalYearStartMonth: 4,
    },
  });

  // セットアップ済みならログイン画面へリダイレクト
  useEffect(() => {
    fetch('/api/setup')
      .then((res) => res.json())
      .then((data) => {
        if (data.isSetupComplete) {
          router.replace('/login');
        } else {
          setChecking(false);
        }
      })
      .catch(() => setChecking(false));
  }, [router]);

  // カタカナ→ひらがな自動変換
  const nameKanaValue = watch('nameKana');
  const templeNameKanaValue = watch('templeNameKana');

  useEffect(() => {
    if (nameKanaValue && isKatakana(nameKanaValue)) {
      setValue('nameKana', toHiragana(nameKanaValue));
    }
  }, [nameKanaValue, setValue]);

  useEffect(() => {
    if (templeNameKanaValue && isKatakana(templeNameKanaValue)) {
      setValue('templeNameKana', toHiragana(templeNameKanaValue));
    }
  }, [templeNameKanaValue, setValue]);

  const onSubmit = async (data: SetupFormData) => {
    setIsSubmitting(true);
    setServerError('');

    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errorData = await res.json();
        setServerError(errorData.error || 'セットアップに失敗しました');
        return;
      }

      router.push('/login?setup=complete');
    } catch {
      setServerError('通信エラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">読み込み中...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-lg rounded-lg bg-white p-8 shadow">
        <h1 className="mb-6 text-center text-2xl font-bold">初期セットアップ</h1>

        {serverError && (
          <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* セットアップコード */}
          <div>
            <label className="mb-1 block text-sm font-medium">
              セットアップコード <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              {...register('setupCode')}
              className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
            />
            {errors.setupCode && (
              <p className="mt-1 text-sm text-red-500">{errors.setupCode.message}</p>
            )}
          </div>

          {/* オーナーアカウント情報 */}
          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">オーナーアカウント情報</legend>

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
                パスワード <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                {...register('password')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.password && (
                <p className="mt-1 text-sm text-red-500">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                パスワード（確認） <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                {...register('passwordConfirm')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.passwordConfirm && (
                <p className="mt-1 text-sm text-red-500">{errors.passwordConfirm.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                名前 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('name')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.name && <p className="mt-1 text-sm text-red-500">{errors.name.message}</p>}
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
          </fieldset>

          {/* 寺院情報 */}
          <fieldset className="space-y-4">
            <legend className="text-lg font-semibold">最初の寺院情報</legend>

            <div>
              <label className="mb-1 block text-sm font-medium">
                寺院名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('templeName')}
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.templeName && (
                <p className="mt-1 text-sm text-red-500">{errors.templeName.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                寺院名ふりがな <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('templeNameKana')}
                placeholder="ひらがなで入力"
                className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
              {errors.templeNameKana && (
                <p className="mt-1 text-sm text-red-500">{errors.templeNameKana.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                種別 <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-4">
                <label className="flex items-center gap-1">
                  <input type="radio" value="temple" {...register('templeType')} />
                  寺院
                </label>
                <label className="flex items-center gap-1">
                  <input type="radio" value="personal" {...register('templeType')} />
                  個人事業
                </label>
              </div>
              {errors.templeType && (
                <p className="mt-1 text-sm text-red-500">{errors.templeType.message}</p>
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

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? '処理中...' : 'セットアップ完了'}
          </button>
        </form>
      </div>
    </div>
  );
}
