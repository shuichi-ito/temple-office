// 年度締め実行 API（PRD 4.7.1）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { closeFiscalYearSchema } from '@/features/fiscal-year';
import {
  canCloseFiscalYear,
  closeFiscalYear,
} from '@/features/fiscal-year/fiscal-year.service';

/** POST /api/fiscal-year/close — 年度締め実行 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canCloseFiscalYear(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const body = await request.json();
    const parsed = closeFiscalYearSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const closing = await closeFiscalYear(
      session.user.templeId,
      parsed.data.fiscalYear,
      session.user.id
    );

    return NextResponse.json(
      { message: `${parsed.data.fiscalYear}年度を締めました`, closing },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message.includes('締め済み') ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
