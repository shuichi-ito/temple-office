// スケジュールキャンセル API（PRD 4.5.2）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, handleError } from '@/lib/api-utils';
import { canEditSchedule } from '@/lib/role';
import {
  cancelSchedule,
} from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** PATCH /api/schedule/[id]/cancel — スケジュールキャンセル（isActive=false） */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canEditSchedule);
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
    const schedule = await cancelSchedule(id, authResult.session.user.id);

    return NextResponse.json({ message: 'スケジュールをキャンセルしました', schedule });
  } catch (error) {
    return handleError(error, [['見つかりません', 404]]);
  }
}
