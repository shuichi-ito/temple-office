'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { requestResetSchema, type RequestResetFormData } from '@/features/password-reset';

// パスワードリセット申請画面（PRD 4.1.3）
export default function ForgotPasswordPage() {
  const [serverMessage, setServerMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RequestResetFormData>({
    resolver: zodResolver(requestResetSchema),
  });

  const onSubmit = async (data: RequestResetFormData) => {
    setIsSubmitting(true);
    setServerMessage('');

    try {
      const res = await fetch('/api/password-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await res.json();
      setServerMessage(result.message);
      setSent(true);
    } catch {
      setServerMessage('通信エラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-lg bg-white p-8 shadow">
        <h1 className="mb-6 text-center text-2xl font-bold">パスワードリセット</h1>

        {sent ? (
          <div className="space-y-4">
            <div className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-700">
              {serverMessage}
            </div>
            <p className="text-sm text-gray-600">
              メールが届かない場合は、迷惑メールフォルダをご確認ください。
            </p>
            <Link
              href="/login"
              className="block text-center text-sm text-blue-600 hover:underline"
            >
              ログイン画面に戻る
            </Link>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-gray-600">
              登録済みのメールアドレスを入力してください。パスワードリセット用のリンクをメールで送信します。
            </p>

            {serverMessage && (
              <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
                {serverMessage}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">メールアドレス</label>
                <input
                  type="email"
                  {...register('email')}
                  className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
                />
                {errors.email && (
                  <p className="mt-1 text-sm text-red-500">{errors.email.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isSubmitting ? '送信中...' : 'リセットメールを送信'}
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
