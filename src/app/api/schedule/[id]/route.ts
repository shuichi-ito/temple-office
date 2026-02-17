// スケジュール詳細・編集 API（PRD 4.5.2, 4.5.4）
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { scheduleEditSchema } from '@/features/schedule';
import {
  canViewSchedule,
  canEditSchedule,
  getScheduleById,
  editSchedule,
} from '@/features/schedule/schedule.service';

type RouteParams = { params: Promise<{ id: string }> };

/** GET /api/schedule/[id] — スケジュール詳細 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canViewSchedule(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const schedule = await getScheduleById(id);

    return NextResponse.json({ schedule });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === 'スケジュールが見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/** PATCH /api/schedule/[id] — スケジュール単一編集（日付変更） */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: '認証が必要です' }, { status: 401 });
    }
    if (!canEditSchedule(session.user.role)) {
      return NextResponse.json({ error: '権限がありません' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = scheduleEditSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { errors: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
        { status: 400 }
      );
    }

    const schedule = await editSchedule(
      id,
      new Date(parsed.data.scheduledDate),
      parsed.data.scheduledTime,
      parsed.data.memo,
      session.user.id
    );

    return NextResponse.json({ message: 'スケジュールを更新しました', schedule });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'サーバーエラーが発生しました';
    const status = message === 'スケジュールが見つかりません' ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
