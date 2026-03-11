'use client';

import { useState, useEffect } from 'react';
import clsx from 'clsx';

const maxWidthStyles = {
  sm: 'max-w-sm',
  md: 'max-w-md',
} as const;

type ModalProps = {
  open: boolean;
  onClose?: () => void;
  maxWidth?: keyof typeof maxWidthStyles;
  children: React.ReactNode;
};

export function Modal({
  open,
  onClose,
  maxWidth = 'sm',
  children,
}: ModalProps) {
  // アニメーション付き開閉: open が false になっても即座に非表示にせず、
  // フェードアウト完了後に DOM から除去する
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setIsVisible(true);
    } else if (isVisible) {
      // 閉じアニメーション（150ms）完了後に非表示
      const timer = setTimeout(() => setIsVisible(false), 150);
      return () => clearTimeout(timer);
    }
  }, [open, isVisible]);

  if (!isVisible && !open) return null;

  return (
    <div
      className={clsx(
        'fixed inset-0 z-50 flex items-center justify-center transition-opacity duration-150',
        open ? 'bg-black/50 opacity-100' : 'pointer-events-none opacity-0',
      )}
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className={clsx(
          'mx-4 w-full rounded-lg bg-white p-6 shadow-lg',
          open && 'animate-scale-in',
          maxWidthStyles[maxWidth],
        )}
      >
        {children}
      </div>
    </div>
  );
}
