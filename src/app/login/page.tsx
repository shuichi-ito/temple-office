'use client';

import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { loginSchema, type LoginFormData } from '@/features/auth';

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setupComplete = searchParams.get('setup') === 'complete';

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsSubmitting(true);
    setServerError('');

    try {
      // 1. カスタムログインAPI（ロックアウト判定 + 失敗カウント付き）
      const loginRes = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.email, password: data.password }),
      });

      if (!loginRes.ok) {
        const errorData = await loginRes.json();

        if (loginRes.status === 423 && errorData.lockedUntil) {
          // アカウントロック: 残り時間を計算して表示
          const lockedUntil = new Date(errorData.lockedUntil);
          const remainingMs = lockedUntil.getTime() - Date.now();
          const remainingMin = Math.max(1, Math.ceil(remainingMs / 60000));
          setServerError(
            `アカウントがロックされています。${remainingMin}分後に再度お試しください。`,
          );
        } else {
          setServerError(errorData.error || 'メールアドレスまたはパスワードが正しくありません');
        }
        return;
      }

      // 2. 認証成功 → Auth.js でセッション作成
      const result = await signIn('credentials', {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        setServerError('セッションの作成に失敗しました');
        return;
      }

      router.push('/');
      router.refresh();
    } catch {
      setServerError('通信エラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-lg bg-white p-8 shadow">
        <h1 className="mb-6 text-center text-2xl font-bold">寺院管理システム ログイン</h1>

        {setupComplete && (
          <div className="mb-4 rounded border border-green-300 bg-green-50 p-3 text-sm text-green-700">
            セットアップが完了しました。登録した情報でログインしてください。
          </div>
        )}

        {serverError && (
          <div className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            {serverError}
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

          <div>
            <label className="mb-1 block text-sm font-medium">パスワード</label>
            <input
              type="password"
              {...register('password')}
              className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-500">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? 'ログイン中...' : 'ログイン'}
          </button>
        </form>

        <div className="mt-4 text-center">
          <Link href="/forgot-password" className="text-sm text-blue-600 hover:underline">
            パスワードをお忘れですか？
          </Link>
        </div>
      </div>
    </div>
  );
}
