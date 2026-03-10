// スケジュール完了 API（PRD 4.5.3 — お布施記録作成トランザクション）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { scheduleCompleteSchema } from '@/features/schedule';
import { canCompleteSchedule } from '@/lib/role';
import {
  completeSchedule,
} from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** POST /api/schedule/[id]/complete — スケジュール完了 + お布施記録作成 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canCompleteSchedule);
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
    const body = await request.json();
    const validation = validateBody(body, scheduleCompleteSchema);
    if (!validation.ok) return validation.response;

    const result = await completeSchedule({
      scheduleId: id,
      templeId: authResult.session.user.templeId,
      offeringTypeId: validation.data.offeringTypeId,
      amount: validation.data.amount,
      isCollected: validation.data.isCollected,
      memo: validation.data.memo,
      userId: authResult.session.user.id,
    });

    return NextResponse.json({
      message: 'スケジュールを完了し、お布施記録を作成しました',
      schedule: result.schedule,
      offering: result.offering,
    });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['締め済み', 403]]);
  }
}
