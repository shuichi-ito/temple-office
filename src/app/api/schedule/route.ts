// スケジュール一覧 API（PRD 4.5.1）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { scheduleSearchSchema } from '@/features/schedule';
import {
  canViewSchedule,
  getSchedules,
} from '@/features/schedule/schedule.service';

/** GET /api/schedule — スケジュール一覧（from/to 必須） */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canViewSchedule(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = scheduleSearchSchema.safeParse({
      from: searchParams.get('from') ?? undefined,
      to: searchParams.get('to') ?? undefined,
      scheduleType: searchParams.get('scheduleType') ?? undefined,
      isCompleted: searchParams.get('isCompleted') ?? undefined,
      isActive: searchParams.get('isActive') ?? undefined,
      parishionerId: searchParams.get('parishionerId') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const schedules = await getSchedules({
      templeId: session.user.templeId,
      from: new Date(parsed.data.from),
      to: new Date(parsed.data.to),
      scheduleType: parsed.data.scheduleType as 'monthly' | 'nenka' | 'sevendays' | 'hyakkaichi' | 'custom' | undefined,
      isCompleted: parsed.data.isCompleted,
      isActive: parsed.data.isActive,
      parishionerId: parsed.data.parishionerId,
    });

    return NextResponse.json({ schedules });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
