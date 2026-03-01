'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logout } from '@/app/(dashboard)/actions';

type DashboardHeaderProps = {
  userName: string;
};

const navItems = [
  { href: '/parishioner', label: '門徒' },
  { href: '/schedule', label: 'スケジュール' },
  { href: '/offering', label: 'お布施' },
  { href: '/fiscal-year', label: '年度締め' },
  { href: '/settings', label: '設定' },
];

export function DashboardHeader({ userName }: DashboardHeaderProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  // スクロール時にモバイルメニューを閉じる
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  useEffect(() => {
    if (!menuOpen) return;
    window.addEventListener('scroll', closeMenu, { passive: true });
    return () => window.removeEventListener('scroll', closeMenu);
  }, [menuOpen, closeMenu]);

  return (
    <header className="sticky top-0 z-10 bg-blue-700 px-4 py-4 md:px-6">
      <nav className="flex items-center justify-between">
        <Link href="/" className="text-xl font-bold text-white hover:text-blue-100">
          寺院管理システム
        </Link>

        {/* PC: ナビリンク + ユーザー情報 */}
        <div className="hidden items-center gap-6 md:flex">
          <div className="flex items-center gap-2 text-sm">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  pathname.startsWith(item.href)
                    ? 'bg-white/20 font-semibold text-white'
                    : 'text-blue-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-3 border-l border-white/30 pl-4 text-sm">
            <span className="text-blue-100">{userName} さん</span>
            <LogoutButton />
          </div>
        </div>

        {/* モバイル: ハンバーガーボタン */}
        <button
          type="button"
          className="md:hidden p-2 text-blue-100 hover:text-white"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="メニュー"
          aria-expanded={menuOpen}
        >
          {menuOpen ? (
            // 閉じるアイコン（×）
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            // ハンバーガーアイコン（≡）
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </nav>

      {/* モバイル: 展開メニュー */}
      {menuOpen && (
        <div className="mt-4 border-t border-white/30 pt-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`rounded px-3 py-2 ${
                  pathname.startsWith(item.href)
                    ? 'bg-white/20 font-bold text-white'
                    : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-white/30 pt-4 text-sm">
            <span className="text-blue-100">{userName} さん</span>
            <LogoutButton />
          </div>
        </div>
      )}
    </header>
  );
}

function LogoutButton() {
  return (
    <form action={logout}>
      <button
        type="submit"
        className="rounded border border-white/30 px-3 py-1 text-sm text-blue-100 hover:bg-white/10 hover:text-white"
      >
        ログアウト
      </button>
    </form>
  );
}
