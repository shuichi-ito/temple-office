'use client';

import { ToastProvider } from './Toast';
import type { ReactNode } from 'react';

/** クライアントサイドのProvider群をまとめるラッパー */
export function Providers({ children }: { children: ReactNode }) {
  return <ToastProvider>{children}</ToastProvider>;
}
