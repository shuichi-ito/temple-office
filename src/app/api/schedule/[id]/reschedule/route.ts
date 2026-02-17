// スケジュール一括変更 API（PRD 4.5.4 — 指定日以降を再生成）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { scheduleRescheduleSchema } from '@/features/schedule';
import { canEditSchedule } from '@/lib/role';
import {
  getScheduleById,
  rescheduleMonthlyFromDate,
} from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** POST /api/schedule/[id]/reschedule — 月参りの一括変更 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const authResult = await requireAuth(canEditSchedule);
    if (!authResult.ok) return authResult.response;

    const { id } = await params;
    const body = await request.json();
    const validation = validateBody(body, scheduleRescheduleSchema);
    if (!validation.ok) return validation.response;

    // 元のスケジュールからテンプレートIDと門徒IDを取得
    const schedule = await getScheduleById(id);
    if (!schedule.templateId) {
      return NextResponse.json(
        { error: 'テンプレートに紐づかないスケジュールは一括変更できません' },
        { status: 400 }
      );
    }
    if (schedule.scheduleType !== 'monthly') {
      return NextResponse.json(
        { error: '一括変更は月参りスケジュールのみ対応しています' },
        { status: 400 }
      );
    }

    const newTemplate = await rescheduleMonthlyFromDate(
      schedule.templateId,
      validation.data.newDay,
      new Date(validation.data.effectiveFrom),
      authResult.session.user.templeId,
      schedule.parishioner?.id ?? '',
      authResult.session.user.id
    );

    return NextResponse.json({
      message: 'スケジュールを一括変更しました',
      template: newTemplate,
    });
  } catch (error) {
    return handleError(error, [['見つかりません', 404]]);
  }
}
