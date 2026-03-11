'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';
import { useToast } from '@/components/Toast';
import { changePasswordSchema, type ChangePasswordFormData } from '@/features/user';
import { preventEnterSubmit } from '@/components/ui/FormField';

// パスワード変更画面
export default function PasswordChangePage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangePasswordFormData>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      newPasswordConfirm: '',
    },
  });

  // セッションからユーザーIDを取得
  useEffect(() => {
    fetch('/api/auth/session')
      .then((res) => res.json())
      .then((session) => {
        setCurrentUserId(session?.user?.id || '');
      })
      .catch(() => {
        // セッション取得失敗はフォーム送信時にエラーになる
      });
  }, []);

  const onSubmit = async (data: ChangePasswordFormData) => {
    if (!currentUserId) {
      showToast('セッション情報を取得できませんでした', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/user/${currentUserId}/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        showToast(errorData.error || 'パスワードの変更に失敗しました', 'error');
        return;
      }

      showToast('パスワードを変更しました。再ログインしてください。');
      // パスワード変更後は再ログインを促す
      signOut({ callbackUrl: '/login' });
    } catch {
      showToast('通信エラーが発生しました', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/settings/password')} />
      <h1 className="mt-2 text-2xl font-bold">パスワード変更</h1>

      <div className="mt-4 max-w-lg rounded-lg bg-white p-6 shadow-sm">
        <p className="mb-6 text-sm text-gray-500">
          変更後は自動的にログアウトされます。新しいパスワードで再ログインしてください。
        </p>

        <form onSubmit={handleSubmit(onSubmit)} onKeyDown={preventEnterSubmit} className="space-y-6">
          <div>
            <label className="mb-1 block text-sm font-medium">
              現在のパスワード <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              {...register('currentPassword')}
              className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
            />
            {errors.currentPassword && (
              <p className="mt-1 text-sm text-red-500">
                {errors.currentPassword.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              新しいパスワード <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              {...register('newPassword')}
              className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
            />
            {errors.newPassword && (
              <p className="mt-1 text-sm text-red-500">
                {errors.newPassword.message}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              新しいパスワード（確認） <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              {...register('newPasswordConfirm')}
              className="w-full rounded border px-3 py-2 focus:border-blue-500 focus:outline-none"
            />
            {errors.newPasswordConfirm && (
              <p className="mt-1 text-sm text-red-500">
                {errors.newPasswordConfirm.message}
              </p>
            )}
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => router.push('/settings')}
              className="rounded border px-4 py-2 text-sm hover:bg-gray-100"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? '変更中...' : 'パスワードを変更'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
