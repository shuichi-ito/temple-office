import Link from 'next/link';
import { Breadcrumb } from '@/components/Breadcrumb';
import { buildBreadcrumbs } from '@/lib/breadcrumb-config';

// 設定メニュー画面（PRD 5.1: Dashboard → Settings）
export default function SettingsPage() {
  return (
    <>
      <Breadcrumb items={buildBreadcrumbs('/settings')}
      />
      <h1 className="mt-2 text-2xl font-bold">設定</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          href="/settings/temple"
          className="rounded-lg border bg-white p-6 shadow-sm hover:bg-blue-50"
        >
          <h2 className="text-lg font-semibold">寺院管理</h2>
          <p className="mt-1 text-sm text-gray-500">寺院の登録・編集・削除</p>
        </Link>

        <Link
          href="/user"
          className="rounded-lg border bg-white p-6 shadow-sm hover:bg-blue-50"
        >
          <h2 className="text-lg font-semibold">ユーザー管理</h2>
          <p className="mt-1 text-sm text-gray-500">ユーザーの登録・編集・権限設定</p>
        </Link>

        <Link
          href="/settings/offering-type"
          className="rounded-lg border bg-white p-6 shadow-sm hover:bg-blue-50"
        >
          <h2 className="text-lg font-semibold">お布施種別管理</h2>
          <p className="mt-1 text-sm text-gray-500">お布施種別の追加・編集・表示順変更</p>
        </Link>

        <Link
          href="/settings/backup"
          className="rounded-lg border bg-white p-6 shadow-sm hover:bg-blue-50"
        >
          <h2 className="text-lg font-semibold">バックアップ</h2>
          <p className="mt-1 text-sm text-gray-500">データのエクスポート・バックアップ送信</p>
        </Link>

        <Link
          href="/settings/restore"
          className="rounded-lg border bg-white p-6 shadow-sm hover:bg-blue-50"
        >
          <h2 className="text-lg font-semibold">データ復元</h2>
          <p className="mt-1 text-sm text-gray-500">バックアップZIPからデータを復元</p>
        </Link>

        <Link
          href="/settings/password"
          className="rounded-lg border bg-white p-6 shadow-sm hover:bg-blue-50"
        >
          <h2 className="text-lg font-semibold">パスワード変更</h2>
          <p className="mt-1 text-sm text-gray-500">ログインパスワードの変更</p>
        </Link>
      </div>
    </>
  );
}
