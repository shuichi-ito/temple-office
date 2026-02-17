// お布施集計 API（PRD 4.6.5）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { offeringStatsSchema } from '@/features/offering';
import { canViewOffering } from '@/lib/role';
import {
  getOfferingMultiStats,
} from '@/features/offering/offering.service';

/** GET /api/offering/stats — 種別別お布施集計 */
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(canViewOffering);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { searchParams } = new URL(request.url);
    const validation = validateBody({
      from: searchParams.get('from') ?? undefined,
      to: searchParams.get('to') ?? undefined,
      parishionerId: searchParams.get('parishionerId') ?? undefined,
    }, offeringStatsSchema);
    if (!validation.ok) return validation.response;

    const stats = await getOfferingMultiStats({
      templeId: session.user.templeId,
      from: new Date(validation.data.from),
      to: new Date(validation.data.to),
      parishionerId: validation.data.parishionerId,
    });

    return NextResponse.json(stats);
  } catch (error) {
    return handleError(error);
  }
}
