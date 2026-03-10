// お布施記録一覧・手動登録 API（PRD 4.6.2, 4.6.3）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { createOfferingSchema, offeringSearchSchema } from '@/features/offering';
import { canViewOffering, canCreateOffering } from '@/lib/role';
import {
  getOfferings,
  registerOffering,
} from '@/features/offering/offering.service';
import { getTempleById } from '@/features/temple/temple.service';

/** GET /api/offering — お布施記録一覧 */
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(canViewOffering);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const { searchParams } = new URL(request.url);
    const validation = validateBody({
      from: searchParams.get('from') ?? undefined,
      to: searchParams.get('to') ?? undefined,
      offeringTypeId: searchParams.get('offeringTypeId') ?? undefined,
      isCollected: searchParams.get('isCollected') ?? undefined,
      parishionerId: searchParams.get('parishionerId') ?? undefined,
      fiscalYear: searchParams.get('fiscalYear') ?? undefined,
    }, offeringSearchSchema);
    if (!validation.ok) return validation.response;

    const offerings = await getOfferings({
      templeId: session.user.templeId,
      from: validation.data.from ? new Date(validation.data.from) : undefined,
      to: validation.data.to ? new Date(validation.data.to) : undefined,
      offeringTypeId: validation.data.offeringTypeId,
      isCollected: validation.data.isCollected,
      parishionerId: validation.data.parishionerId,
      fiscalYear: validation.data.fiscalYear,
    });

    return NextResponse.json({ offerings });
  } catch (error) {
    return handleError(error);
  }
}

/** POST /api/offering — 手動お布施記録登録 */
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth(canCreateOffering);
    if (!authResult.ok) return authResult.response;
    const { session } = authResult;

    const body = await request.json();
    const validation = validateBody(body, createOfferingSchema);
    if (!validation.ok) return validation.response;

    const temple = await getTempleById(session.user.templeId);
    const offering = await registerOffering(
      validation.data,
      session.user.templeId,
      temple.fiscalYearStartMonth,
      session.user.id
    );

    return NextResponse.json(
      { message: 'お布施記録を登録しました', offering },
      { status: 201 }
    );
  } catch (error) {
    return handleError(error, [['締め済み', 403]]);
  }
}
