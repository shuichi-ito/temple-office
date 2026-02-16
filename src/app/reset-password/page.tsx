'use client';

import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { resetPasswordSchema, type ResetPasswordFormData } from '@/features/password-reset';

// パスワード変更画面（PRD 4.1.3）
export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token },
  });

  const onSubmit = async (data: ResetPasswordFormData) => {
    setIsSubmitting(true);
    setServerError('');

    try {
      const res = await fetch('/api/password-reset/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const errorData = await res.json();
        setServerError(errorData.error || 'パスワードの変更に失敗しました');
        return;
      }

      setCompleted(true);
    } catch {
      setServerError('通信エラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md rounded-lg bg-white p-8 shadow">
          <h1 className="mb-4 text-center text-2xl font-bold">パスワード変更</h1>
          <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            無効なリンクです。メールのリンクを再度クリックするか、パスワードリセットを再申請してください。
          </div>
          <div className="mt-4 text-center">
            <Link href="/forgot-password" className="text-sm text-blue-600 hover:underline">
              パスワードリセットを再申請
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-lg bg-white p-8 shadow">
        <h1 className="mb-6 text-center text-2xl font-bold">新しいパスワードの設定</h1>

        {completed ? (
          <div className="space-y-4">
            <div className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-700">
              パスワードを変更しました。新しいパスワードでログインしてください。
            </div>
            <Link
              href="/login"
              className="block w-full rounded bg-blue-600 px-4 py-2 text-center text-white hover:bg-blue-700"
            >
              ログイン画面へ
            </Link>
          </div>
        ) : (
          <>
            {serverError && (
              <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <input type="hidden" {...register('token')} />

              <div>
                <label className="mb-1 block text-sm font-medium">新しいパスワード</label>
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

              <div>
                <label className="mb-1 block text-sm font-medium">新しいパスワード（確認）</label>
                <input
                  type="password"
                  {...register('passwordConfirm')}
                  className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
                {errors.passwordConfirm && (
                  <p className="mt-1 text-sm text-red-500">{errors.passwordConfirm.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isSubmitting ? '変更中...' : 'パスワードを変更'}
              </button>
            </form>

            <div className="mt-4 text-center">
              <Link href="/login" className="text-sm text-blue-600 hover:underline">
                ログイン画面に戻る
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
