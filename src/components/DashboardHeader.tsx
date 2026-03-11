'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Users, Calendar, JapaneseYen, Lock, Settings, Menu, X, LogOut } from 'lucide-react';
import { logout } from '@/app/(dashboard)/actions';

type DashboardHeaderProps = {
  userName: string;
};

const navItems = [
  { href: '/parishioner', label: '門徒', icon: Users },
  { href: '/schedule', label: 'スケジュール', icon: Calendar },
  { href: '/offering', label: 'お布施', icon: JapaneseYen },
  { href: '/fiscal-year', label: '年度締め', icon: Lock },
  { href: '/settings', label: '設定', icon: Settings },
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
    <header className="sticky top-0 z-10 bg-gradient-to-r from-blue-700 to-blue-800 px-4 py-4 md:px-6">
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
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                  pathname.startsWith(item.href)
                    ? 'bg-white/20 font-semibold text-white'
                    : 'text-blue-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                <item.icon className="h-4 w-4" />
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
          {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>

      {/* モバイル: 展開メニュー（CSS transition で滑らかに開閉） */}
      <div
        className={`overflow-hidden transition-all duration-200 md:hidden ${
          menuOpen ? 'mt-4 max-h-96 opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <div className="border-t border-white/30 pt-4">
          <div className="flex flex-col gap-3 text-sm">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`inline-flex items-center gap-2 rounded px-3 py-2 ${
                  pathname.startsWith(item.href)
                    ? 'bg-white/20 font-bold text-white'
                    : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-white/30 pt-4 text-sm">
            <span className="text-blue-100">{userName} さん</span>
            <LogoutButton />
          </div>
        </div>
      </div>
    </header>
  );
}

function LogoutButton() {
  return (
    <form action={logout}>
      <button
        type="submit"
        className="inline-flex items-center gap-1.5 rounded border border-white/30 px-3 py-1 text-sm text-blue-100 transition-colors duration-150 hover:bg-white/10 hover:text-white"
      >
        <LogOut className="h-3.5 w-3.5" />
        ログアウト
      </button>
    </form>
  );
}
