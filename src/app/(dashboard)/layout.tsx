import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { isSetupComplete } from '@/features/auth/auth.service';
import { DashboardHeader } from '@/components/DashboardHeader';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // セットアップ未完了 → /setup へ
  const setupDone = await isSetupComplete();
  if (!setupDone) {
    redirect('/setup');
  }

  // 未ログイン → /login へ
  const session = await auth();
  if (!session) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen">
      <DashboardHeader userName={session.user.name ?? ''} />
      <main className="p-4 pb-10 md:p-6 md:pb-12">{children}</main>
    </div>
  );
}
