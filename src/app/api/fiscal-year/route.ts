// 年度締め一覧 API（PRD 4.7.3）
import { NextResponse } from 'next/server';
import { requireAuth, handleError } from '@/lib/api-utils';
import { canCloseFiscalYear } from '@/lib/role';
import {
  getFiscalYearClosings,
} from '@/features/fiscal-year/fiscal-year.service';

/** GET /api/fiscal-year — 年度締め一覧取得 */
export async function GET() {
  try {
    const authResult = await requireAuth(canCloseFiscalYear);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const closings = await getFiscalYearClosings(session.user.templeId);

    return NextResponse.json({ closings });
  } catch (error) {
    return handleError(error);
  }
}
