// 年度締め一覧 API（PRD 4.7.3）
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import {
  canCloseFiscalYear,
  getFiscalYearClosings,
} from '@/features/fiscal-year/fiscal-year.service';

/** GET /api/fiscal-year — 年度締め一覧取得 */
export async function GET() {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canCloseFiscalYear(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const closings = await getFiscalYearClosings(session.user.templeId);

    return NextResponse.json({ closings });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
