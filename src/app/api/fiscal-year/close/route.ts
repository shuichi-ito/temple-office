// 年度締め実行 API（PRD 4.7.1）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { closeFiscalYearSchema } from '@/features/fiscal-year';
import { canCloseFiscalYear } from '@/lib/role';
import {
  closeFiscalYear,
} from '@/features/fiscal-year/fiscal-year.service';

/** POST /api/fiscal-year/close — 年度締め実行 */
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(canCloseFiscalYear);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const body = await request.json();
    const validation = validateBody(body, closeFiscalYearSchema);
    if (!validation.ok) return validation.response;

    const closing = await closeFiscalYear(
      session.user.templeId,
      validation.data.fiscalYear,
      session.user.id
    );

    return NextResponse.json(
      { message: `${validation.data.fiscalYear}年度を締めました`, closing },
      { status: 200 }
    );
  } catch (error) {
    return handleError(error, [['締め済み', 409]]);
  }
}
