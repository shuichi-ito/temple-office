// スケジュール一覧 API（PRD 4.5.1）
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, validateBody, handleError } from '@/lib/api-utils';
import { scheduleSearchSchema } from '@/features/schedule';
import { canViewSchedule } from '@/lib/role';
import {
  getSchedules,
} from '@/features/schedule/schedule.service';

/** GET /api/schedule — スケジュール一覧（from/to 必須） */
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth(canViewSchedule);
    if (!authResult.ok) return authResult.response;

    const { searchParams } = new URL(request.url);
    const validation = validateBody(
      {
        from: searchParams.get('from') ?? undefined,
        to: searchParams.get('to') ?? undefined,
        scheduleType: searchParams.get('scheduleType') ?? undefined,
        isCompleted: searchParams.get('isCompleted') ?? undefined,
        isActive: searchParams.get('isActive') ?? undefined,
        parishionerId: searchParams.get('parishionerId') ?? undefined,
      },
      scheduleSearchSchema
    );
    if (!validation.ok) return validation.response;

    const schedules = await getSchedules({
      templeId: authResult.session.user.templeId,
      from: new Date(validation.data.from),
      to: new Date(validation.data.to),
      scheduleType: validation.data.scheduleType as 'monthly' | 'nenka' | 'sevendays' | 'hyakkaichi' | 'custom' | undefined,
      isCompleted: validation.data.isCompleted,
      isActive: validation.data.isActive,
      parishionerId: validation.data.parishionerId,
    });

    return NextResponse.json({ schedules });
  } catch (error) {
    return handleError(error);
  }
}
