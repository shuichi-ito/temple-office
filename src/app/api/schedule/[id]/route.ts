// スケジュール詳細・編集 API（PRD 4.5.2, 4.5.4）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { scheduleEditSchema } from '@/features/schedule';
import { canViewSchedule, canEditSchedule } from '@/lib/role';
import {
  getScheduleById,
  editSchedule,
} from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/schedule/[id] — スケジュール詳細 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canViewSchedule);
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
    const schedule = await getScheduleById(id);

    return NextResponse.json({ schedule });
  } catch (error) {
    return handleError(error, [['見つかりません', 404]]);
  }
}

/** PATCH /api/schedule/[id] — スケジュール単一編集（日付変更） */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canEditSchedule);
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
    const body = await request.json();
    const { updatedAt: clientUpdatedAt, ...editData } = body;
    const validation = validateBody(editData, scheduleEditSchema);
    if (!validation.ok) return validation.response;

    const schedule = await editSchedule(
      id,
      new Date(validation.data.scheduledDate),
      validation.data.scheduledTime,
      validation.data.memo,
      authResult.session.user.id,
      clientUpdatedAt
    );

    return NextResponse.json({ message: 'スケジュールを更新しました', schedule });
  } catch (error) {
    return handleError(error, [['見つかりません', 404], ['他のユーザー', 409]]);
  }
}
